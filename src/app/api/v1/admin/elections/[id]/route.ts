import { randomBytes } from "crypto";
import { z } from "zod";
import { apiSuccess, AppError, handleApiError } from "@/lib/api/response";
import { getRequestClientMeta } from "@/lib/api/pagination";
import { PERMISSIONS } from "@/lib/auth/permissions";
import { recordAuditLog, requirePermission } from "@/lib/auth/session";
import { prisma } from "@/lib/db/prisma";

const electionActionSchema = z.discriminatedUnion("action", [
  z.object({
    action: z.literal("UPDATE_STATUS"),
    status: z.enum([
      "DRAFT",
      "SCHEDULED",
      "NOMINATION_OPEN",
      "NOMINATION_CLOSED",
      "VOTER_LIST_PUBLISHED",
      "COMPLETED",
      "CANCELLED",
    ]),
  }),
  z.object({
    action: z.literal("ADD_NOMINATION"),
    memberId: z.string().min(1),
    position: z.string().trim().min(2).max(100),
    proposerMemberNo: z.string().trim().min(3).max(50),
    seconderMemberNo: z.string().trim().min(3).max(50),
    manifesto: z.string().trim().max(2000).optional(),
  }),
  z.object({
    action: z.literal("REVIEW_NOMINATION"),
    nominationId: z.string().min(1),
    status: z.enum(["UNDER_SCRUTINY", "APPROVED", "REJECTED", "WITHDRAWN"]),
    scrutinyRemarks: z.string().trim().max(500).optional(),
  }),
  z.object({
    action: z.literal("GENERATE_VOTER_LIST"),
  }),
  z.object({
    action: z.literal("PUBLISH_RESULT"),
    candidateId: z.string().min(1),
    votesCount: z.coerce.number().int().nonnegative(),
    isWinner: z.boolean().default(false),
  }),
]);

export async function GET(
  _request: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    await requirePermission(PERMISSIONS.ELECTIONS_VIEW);
    const { id } = await context.params;
    const election = await prisma.election.findFirst({
      where: { id, deletedAt: null },
      include: {
        candidates: {
          include: {
            member: { select: { membershipNumber: true, fullName: true } },
            nomination: true,
            result: true,
          },
        },
        voterList: {
          take: 100,
          include: { member: { select: { membershipNumber: true, fullName: true } } },
        },
        results: true,
      },
    });
    if (!election) throw new AppError("ELECTION_NOT_FOUND", "Election not found.", 404);
    return apiSuccess(election);
  } catch (error) {
    return handleApiError(error);
  }
}

export async function PATCH(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const { ipAddress, userAgent } = getRequestClientMeta(request);
    const { id } = await context.params;
    const data = electionActionSchema.parse(await request.json());

    const requiredPerm =
      data.action === "ADD_NOMINATION"
        ? PERMISSIONS.ELECTIONS_CREATE
        : data.action === "REVIEW_NOMINATION"
          ? data.status === "APPROVED"
            ? PERMISSIONS.ELECTIONS_APPROVE
            : PERMISSIONS.ELECTIONS_REJECT
          : PERMISSIONS.ELECTIONS_PUBLISH;
    const actor = await requirePermission(requiredPerm);

    const election = await prisma.election.findFirst({ where: { id, deletedAt: null } });
    if (!election) throw new AppError("ELECTION_NOT_FOUND", "Election not found.", 404);

    if (data.action === "UPDATE_STATUS") {
      const updated = await prisma.election.update({
        where: { id },
        data: { status: data.status },
      });
      await recordAuditLog({
        actorId: actor.userId,
        action: `ELECTION_STATUS_${data.status}`,
        entityType: "Election",
        entityId: id,
        ipAddress,
        userAgent,
      });
      return apiSuccess(updated);
    }

    if (data.action === "ADD_NOMINATION") {
      const member = await prisma.member.findFirst({
        where: { id: data.memberId, status: "ACTIVE", deletedAt: null },
        include: { category: true },
      });
      if (!member || !member.category.isVotingEligible) {
        throw new AppError(
          "INELIGIBLE_CANDIDATE",
          "Only active members in a voting-eligible category may file nominations.",
          400
        );
      }

      const nomination = await prisma.$transaction(async (tx) => {
        const candidate = await tx.candidate.create({
          data: {
            electionId: id,
            memberId: member.id,
            position: data.position,
            manifesto: data.manifesto ?? null,
          },
        });
        return tx.nomination.create({
          data: {
            electionId: id,
            candidateId: candidate.id,
            nominationNumber: `NOM-${election.sessionYear}-${randomBytes(3).toString("hex").toUpperCase()}`,
            proposerMemberNo: data.proposerMemberNo.toUpperCase(),
            seconderMemberNo: data.seconderMemberNo.toUpperCase(),
            status: "SUBMITTED",
          },
          include: { candidate: true },
        });
      });

      await recordAuditLog({
        actorId: actor.userId,
        action: "ELECTION_NOMINATION_ADDED",
        entityType: "Nomination",
        entityId: nomination.id,
        ipAddress,
        userAgent,
      });
      return apiSuccess(nomination, 201);
    }

    if (data.action === "REVIEW_NOMINATION") {
      const nom = await prisma.nomination.findFirst({
        where: { id: data.nominationId, electionId: id },
      });
      if (!nom) throw new AppError("NOMINATION_NOT_FOUND", "Nomination not found.", 404);

      const updated = await prisma.$transaction(async (tx) => {
        const updatedNom = await tx.nomination.update({
          where: { id: nom.id },
          data: {
            status: data.status,
            scrutinyRemarks: data.scrutinyRemarks ?? null,
            reviewedById: actor.userId,
            reviewedAt: new Date(),
          },
        });
        await tx.candidate.update({
          where: { id: nom.candidateId },
          data: { isApproved: data.status === "APPROVED" },
        });
        return updatedNom;
      });

      await recordAuditLog({
        actorId: actor.userId,
        action: `ELECTION_NOMINATION_${data.status}`,
        entityType: "Nomination",
        entityId: nom.id,
        ipAddress,
        userAgent,
      });
      return apiSuccess(updated);
    }

    if (data.action === "GENERATE_VOTER_LIST") {
      const eligibleMembers = await prisma.member.findMany({
        where: {
          deletedAt: null,
          status: "ACTIVE",
          category: { isVotingEligible: true },
        },
        orderBy: { membershipNumber: "asc" },
      });

      const createdCount = await prisma.$transaction(async (tx) => {
        await tx.voterList.deleteMany({ where: { electionId: id } });
        if (eligibleMembers.length > 0) {
          await tx.voterList.createMany({
            data: eligibleMembers.map((m, idx) => ({
              electionId: id,
              memberId: m.id,
              voterSerialNumber: `VL-${election.sessionYear}-${String(idx + 1).padStart(5, "0")}`,
              isEligible: true,
            })),
          });
        }
        await tx.election.update({
          where: { id },
          data: { status: "VOTER_LIST_PUBLISHED" },
        });
        return eligibleMembers.length;
      });

      await recordAuditLog({
        actorId: actor.userId,
        action: "ELECTION_VOTER_LIST_GENERATED",
        entityType: "Election",
        entityId: id,
        ipAddress,
        userAgent,
        details: { eligibleVotersCount: createdCount },
      });
      return apiSuccess({ generated: true, eligibleVotersCount: createdCount });
    }

    // PUBLISH_RESULT
    const candidate = await prisma.candidate.findFirst({
      where: { id: data.candidateId, electionId: id, isApproved: true },
    });
    if (!candidate) {
      throw new AppError("CANDIDATE_NOT_FOUND", "Approved candidate not found for this election.", 404);
    }

    const result = await prisma.electionResult.upsert({
      where: { candidateId: candidate.id },
      update: {
        votesCount: data.votesCount,
        isWinner: data.isWinner,
        publishedAt: new Date(),
      },
      create: {
        electionId: id,
        candidateId: candidate.id,
        position: candidate.position,
        votesCount: data.votesCount,
        isWinner: data.isWinner,
        publishedAt: new Date(),
      },
    });

    await recordAuditLog({
      actorId: actor.userId,
      action: "ELECTION_RESULT_PUBLISHED",
      entityType: "ElectionResult",
      entityId: result.id,
      ipAddress,
      userAgent,
      details: { candidateId: candidate.id, votesCount: data.votesCount, isWinner: data.isWinner },
    });

    return apiSuccess(result);
  } catch (error) {
    return handleApiError(error);
  }
}
