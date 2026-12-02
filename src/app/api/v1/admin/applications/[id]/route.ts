import { randomBytes } from "crypto";
import { z } from "zod";
import { apiSuccess, AppError, handleApiError } from "@/lib/api/response";
import { getRequestClientMeta } from "@/lib/api/pagination";
import { generateOpaqueToken, hashPassword } from "@/lib/auth/password";
import { PERMISSIONS } from "@/lib/auth/permissions";
import { recordAuditLog, requirePermission } from "@/lib/auth/session";
import { prisma } from "@/lib/db/prisma";

const reviewSchema = z.object({
  status: z.enum(["UNDER_REVIEW", "CORRECTION_REQUESTED", "APPROVED", "REJECTED"]),
  reviewRemarks: z.string().trim().max(1000).optional(),
  correctionNotes: z.string().trim().max(1000).optional(),
  initialPassword: z.string().min(8).max(128).optional(),
});

export async function GET(
  _request: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    await requirePermission(PERMISSIONS.APPLICATIONS_VIEW);
    const { id } = await context.params;
    const app = await prisma.membershipApplication.findFirst({
      where: { id, deletedAt: null },
      include: {
        category: true,
        documents: { where: { deletedAt: null } },
        reviewedBy: { select: { id: true, fullName: true } },
        approvedMember: { select: { id: true, membershipNumber: true, status: true } },
      },
    });
    if (!app) throw new AppError("APPLICATION_NOT_FOUND", "Application not found.", 404);
    return apiSuccess(app);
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
    const data = reviewSchema.parse(await request.json());
    const requiredPerm =
      data.status === "APPROVED"
        ? PERMISSIONS.APPLICATIONS_APPROVE
        : PERMISSIONS.APPLICATIONS_REJECT;
    const actor = await requirePermission(requiredPerm);

    const app = await prisma.membershipApplication.findFirst({
      where: { id, deletedAt: null },
      include: { category: true },
    });
    if (!app) throw new AppError("APPLICATION_NOT_FOUND", "Application not found.", 404);
    if (app.status === "APPROVED") {
      throw new AppError("ALREADY_APPROVED", "This application has already been approved.", 409);
    }

    const result = await prisma.$transaction(async (tx) => {
      if (data.status !== "APPROVED") {
        const updatedApp = await tx.membershipApplication.update({
          where: { id: app.id },
          data: {
            status: data.status,
            reviewRemarks: data.reviewRemarks ?? app.reviewRemarks,
            correctionNotes: data.correctionNotes ?? app.correctionNotes,
            reviewedById: actor.userId,
            reviewedAt: new Date(),
          },
        });

        // Trigger rejection/action required notification if user account exists
        const existingUser = await tx.user.findUnique({ where: { email: app.email } });
        if (existingUser) {
          await tx.notification.create({
            data: {
              userId: existingUser.id,
              channel: "IN_APP",
              templateCode: "APPLICATION_REJECTED",
              title: `Membership Application ${data.status === "REJECTED" ? "Rejected" : "Update"}: ${app.applicationNumber}`,
              message: `Your membership application (${app.applicationNumber}) has been marked as ${data.status}. Reason: ${data.reviewRemarks || "Eligibility criteria not satisfied."}`,
              dedupeKey: `app-status-${app.id}:${data.status}`,
            },
          });
        }

        return { application: updatedApp, member: null, idCard: null };
      }

      // Transactional approval: create Member role user (if missing), Member, History, ID Card & Notification
      const memberRole = await tx.role.findUnique({ where: { code: "MEMBER" } });
      if (!memberRole) {
        throw new AppError("SYSTEM_MISCONFIGURED", "System MEMBER role not found.", 500);
      }

      let user = await tx.user.findUnique({ where: { email: app.email } });
      let initialPasswordUsed: string | null = null;

      if (!user) {
        const tempPass = data.initialPassword ?? `Bar@${randomBytes(4).toString("hex")}`;
        initialPasswordUsed = tempPass;
        user = await tx.user.create({
          data: {
            email: app.email,
            mobile: app.mobile,
            fullName: app.fullName,
            passwordHash: hashPassword(tempPass),
            roleId: memberRole.id,
            emailVerifiedAt: new Date(),
          },
        });
      } else if (data.initialPassword) {
        initialPasswordUsed = data.initialPassword;
        await tx.user.update({
          where: { id: user.id },
          data: {
            passwordHash: hashPassword(data.initialPassword),
            status: "ACTIVE",
          },
        });
      }

      const year = new Date().getFullYear();
      const memberCount = await tx.member.count();
      const membershipNumber = `BA-${year}-${String(memberCount + 1).padStart(4, "0")}`;
      const validUntil = app.category.durationMonths
        ? new Date(Date.now() + app.category.durationMonths * 30 * 24 * 60 * 60 * 1000)
        : null;

      const member = await tx.member.create({
        data: {
          userId: user.id,
          membershipNumber,
          enrollmentNumber: app.enrollmentNumber,
          enrollmentDate: app.enrollmentDate,
          stateBarCouncil: app.stateBarCouncil,
          copNumber: app.copNumber,
          categoryId: app.categoryId,
          fullName: app.fullName,
          fatherOrSpouseName: app.fatherOrSpouseName,
          dateOfBirth: app.dateOfBirth,
          email: app.email,
          mobile: app.mobile,
          residentialAddress: app.residentialAddress,
          chamberAddress: app.chamberAddress,
          photoUrl: app.photoUrl,
          signatureUrl: app.signatureUrl,
          status: "ACTIVE",
          validUntil,
        },
      });

      await tx.memberDocument.updateMany({
        where: { applicationId: app.id },
        data: { memberId: member.id },
      });

      await tx.membershipHistory.create({
        data: {
          memberId: member.id,
          categoryId: member.categoryId,
          newStatus: "ACTIVE",
          effectiveFrom: new Date(),
          effectiveUntil: validUntil,
          reason: `Approved from application ${app.applicationNumber}`,
          recordedBy: actor.userId,
        },
      });

      const idCard = await tx.membershipIdCard.create({
        data: {
          memberId: member.id,
          cardNumber: `ID-${membershipNumber}`,
          verificationToken: generateOpaqueToken(24),
          validUntil,
          status: "ACTIVE",
          issuedById: actor.userId,
        },
      });

      const updatedApp = await tx.membershipApplication.update({
        where: { id: app.id },
        data: {
          status: "APPROVED",
          reviewRemarks: data.reviewRemarks ?? "Approved",
          reviewedById: actor.userId,
          reviewedAt: new Date(),
          approvedMemberId: member.id,
        },
      });

      await tx.notification.create({
        data: {
          userId: user.id,
          channel: "IN_APP",
          templateCode: "MEMBERSHIP_APPROVED",
          title: "Membership Application Approved",
          message: `Your membership application (${app.applicationNumber}) has been approved. Permanent Membership No.: ${membershipNumber}.`,
          dedupeKey: `app-approved-${app.id}`,
        },
      });

      return {
        application: updatedApp,
        member,
        idCard,
        initialPassword: initialPasswordUsed,
      };
    });

    await recordAuditLog({
      actorId: actor.userId,
      action: `APPLICATION_${data.status}`,
      entityType: "MembershipApplication",
      entityId: app.id,
      ipAddress,
      userAgent,
      details: {
        applicationNumber: app.applicationNumber,
        status: data.status,
        membershipNumber: result.member?.membershipNumber ?? null,
      },
    });

    return apiSuccess(result);
  } catch (error) {
    return handleApiError(error);
  }
}
