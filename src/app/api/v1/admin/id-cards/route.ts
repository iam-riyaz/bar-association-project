import { randomBytes } from "crypto";
import { z } from "zod";
import { apiSuccess, AppError, handleApiError } from "@/lib/api/response";
import { buildPaginationMeta, getRequestClientMeta, parsePagination } from "@/lib/api/pagination";
import { generateOpaqueToken } from "@/lib/auth/password";
import { PERMISSIONS } from "@/lib/auth/permissions";
import { recordAuditLog, requirePermission } from "@/lib/auth/session";
import { prisma } from "@/lib/db/prisma";

const issueCardSchema = z.object({
  memberId: z.string().min(1),
  validUntil: z.string().nullable().optional(),
  replaceExisting: z.boolean().default(true),
});

export async function GET(request: Request) {
  try {
    await requirePermission(PERMISSIONS.ID_CARDS_VIEW);
    const { searchParams } = new URL(request.url);
    const { page, pageSize, skip, take, q } = parsePagination(searchParams);

    const where = q
      ? {
          OR: [
            { cardNumber: { contains: q, mode: "insensitive" as const } },
            { member: { fullName: { contains: q, mode: "insensitive" as const } } },
            { member: { membershipNumber: { contains: q, mode: "insensitive" as const } } },
          ],
        }
      : {};

    const [total, items] = await Promise.all([
      prisma.membershipIdCard.count({ where }),
      prisma.membershipIdCard.findMany({
        where,
        skip,
        take,
        orderBy: { issuedAt: "desc" },
        include: {
          member: { select: { id: true, membershipNumber: true, fullName: true, status: true } },
        },
      }),
    ]);

    return apiSuccess(items, 200, buildPaginationMeta(total, page, pageSize));
  } catch (error) {
    return handleApiError(error);
  }
}

export async function POST(request: Request) {
  try {
    const actor = await requirePermission(PERMISSIONS.ID_CARDS_MANAGE);
    const { ipAddress, userAgent } = getRequestClientMeta(request);
    const data = issueCardSchema.parse(await request.json());

    const member = await prisma.member.findFirst({ where: { id: data.memberId, deletedAt: null } });
    if (!member) throw new AppError("MEMBER_NOT_FOUND", "Member not found.", 404);

    const card = await prisma.$transaction(async (tx) => {
      if (data.replaceExisting) {
        await tx.membershipIdCard.updateMany({
          where: { memberId: member.id, status: "ACTIVE" },
          data: { status: "REPLACED", revokedAt: new Date(), revocationReason: "Regenerated" },
        });
      }

      return tx.membershipIdCard.create({
        data: {
          memberId: member.id,
          cardNumber: `ID-${member.membershipNumber}-${randomBytes(2).toString("hex").toUpperCase()}`,
          verificationToken: generateOpaqueToken(24),
          validUntil: data.validUntil ? new Date(data.validUntil) : member.validUntil,
          status: "ACTIVE",
          issuedById: actor.userId,
        },
      });
    });

    await recordAuditLog({
      actorId: actor.userId,
      action: "ID_CARD_ISSUED",
      entityType: "MembershipIdCard",
      entityId: card.id,
      ipAddress,
      userAgent,
      details: { memberId: member.id, cardNumber: card.cardNumber },
    });

    return apiSuccess(card, 201);
  } catch (error) {
    return handleApiError(error);
  }
}
