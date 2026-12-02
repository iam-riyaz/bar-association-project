import { apiSuccess, AppError, handleApiError } from "@/lib/api/response";
import { PERMISSIONS } from "@/lib/auth/permissions";
import { requirePermission } from "@/lib/auth/session";
import { prisma } from "@/lib/db/prisma";

export async function GET(
  _request: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    await requirePermission(PERMISSIONS.MEMBERS_VIEW);
    const { id } = await context.params;

    const renewal = await prisma.membershipRenewal.findFirst({
      where: { id, deletedAt: null },
      include: {
        member: {
          include: {
            category: true,
            idCards: { where: { status: "ACTIVE" } },
          },
        },
        period: true,
        payment: {
          include: { receipt: true, recordedBy: { select: { fullName: true } } },
        },
        reviewedBy: {
          select: { id: true, fullName: true, email: true },
        },
        documents: true,
      },
    });

    if (!renewal) {
      throw new AppError("RENEWAL_NOT_FOUND", "Renewal application not found.", 404);
    }

    const auditLogs = await prisma.activityLog.findMany({
      where: {
        entityType: "MembershipRenewal",
        entityId: id,
      },
      include: {
        actor: { select: { fullName: true } },
      },
      orderBy: { createdAt: "desc" },
    });

    return apiSuccess({
      ...renewal,
      auditLogs,
    });
  } catch (error) {
    return handleApiError(error);
  }
}

export async function PATCH(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const actor = await requirePermission(PERMISSIONS.MEMBERS_EDIT);
    const { id } = await context.params;
    const body = await request.json();

    const action = String(body.action ?? "").trim().toUpperCase();
    const rejectionReason = body.rejectionReason?.toString().trim();
    const reviewRemarks = body.reviewRemarks?.toString().trim();

    if (action !== "APPROVE" && action !== "REJECT") {
      throw new AppError("INVALID_ACTION", "Action must be either 'APPROVE' or 'REJECT'.", 400);
    }

    if (action === "REJECT" && (!rejectionReason || rejectionReason.length < 5)) {
      throw new AppError(
        "REASON_REQUIRED",
        "A mandatory rejection reason (at least 5 characters) is required when rejecting a renewal.",
        400
      );
    }

    const renewal = await prisma.membershipRenewal.findFirst({
      where: { id, deletedAt: null },
      include: {
        member: { include: { category: true } },
        payment: true,
      },
    });

    if (!renewal) {
      throw new AppError("RENEWAL_NOT_FOUND", "Renewal application not found.", 404);
    }

    if (renewal.status === "APPROVED") {
      throw new AppError("ALREADY_APPROVED", "This renewal application has already been approved.", 409);
    }

    const result = await prisma.$transaction(async (tx) => {
      if (action === "APPROVE") {
        // Calculate new validity
        const months = renewal.member.category.durationMonths ?? 12;
        const now = new Date();
        const baseDate =
          renewal.member.validUntil && new Date(renewal.member.validUntil) > now
            ? new Date(renewal.member.validUntil)
            : now;
        const newValidUntil = renewal.requestedValidUntil ?? new Date(baseDate.getTime() + months * 30.4375 * 24 * 60 * 60 * 1000);

        // 1. Update Member
        const updatedMember = await tx.member.update({
          where: { id: renewal.memberId },
          data: {
            status: "ACTIVE",
            validUntil: newValidUntil,
          },
        });

        // 2. Synchronize active digital ID card validity
        await tx.membershipIdCard.updateMany({
          where: { memberId: renewal.memberId, status: "ACTIVE" },
          data: { validUntil: newValidUntil },
        });

        // 3. Create Membership History Entry
        await tx.membershipHistory.create({
          data: {
            memberId: renewal.memberId,
            categoryId: renewal.member.categoryId,
            previousStatus: renewal.member.status,
            newStatus: "ACTIVE",
            effectiveFrom: new Date(),
            effectiveUntil: newValidUntil,
            reason: `Renewal application ${renewal.renewalNumber} approved by ${actor.fullName}. Extended until ${newValidUntil.toISOString().slice(0, 10)}.`,
            recordedBy: actor.userId,
          },
        });

        // 4. Update Renewal Application
        const updatedRenewal = await tx.membershipRenewal.update({
          where: { id },
          data: {
            status: "APPROVED",
            reviewRemarks: reviewRemarks ?? "Renewal verified and approved",
            reviewedById: actor.userId,
            reviewedAt: new Date(),
          },
          include: {
            member: true,
            payment: { include: { receipt: true } },
          },
        });

        return { renewal: updatedRenewal, member: updatedMember };
      } else {
        // Reject
        const updatedRenewal = await tx.membershipRenewal.update({
          where: { id },
          data: {
            status: "REJECTED",
            rejectionReason,
            reviewRemarks: reviewRemarks ?? rejectionReason,
            reviewedById: actor.userId,
            reviewedAt: new Date(),
          },
          include: {
            member: true,
            payment: { include: { receipt: true } },
          },
        });

        return { renewal: updatedRenewal, member: renewal.member };
      }
    });

    // Notify member
    if (renewal.member.userId) {
      const isApproved = action === "APPROVE";
      await prisma.notification.create({
        data: {
          userId: renewal.member.userId,
          templateCode: isApproved ? "RENEWAL_APPROVED" : "RENEWAL_REJECTED",
          title: isApproved
            ? `Membership Renewal Approved: ${renewal.renewalNumber}`
            : `Membership Renewal Rejected: ${renewal.renewalNumber}`,
          message: isApproved
            ? `Your membership renewal for ${renewal.renewalYear} has been approved. Your validity has been extended to ${result.renewal.requestedValidUntil ? new Date(result.renewal.requestedValidUntil).toLocaleDateString() : "next term"}.`
            : `Your membership renewal application ${renewal.renewalNumber} was rejected. Reason: ${rejectionReason}. Please contact the secretariat or reapply.`,
          channel: "IN_APP",
          deliveryStatus: "DELIVERED",
        },
      });
    }

    return apiSuccess(result);
  } catch (error) {
    return handleApiError(error);
  }
}
