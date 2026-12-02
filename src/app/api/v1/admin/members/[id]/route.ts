import { z } from "zod";
import { apiSuccess, AppError, handleApiError } from "@/lib/api/response";
import { getRequestClientMeta } from "@/lib/api/pagination";
import { PERMISSIONS } from "@/lib/auth/permissions";
import { hasPermission, recordAuditLog, requirePermission } from "@/lib/auth/session";
import { prisma } from "@/lib/db/prisma";
import { computeRenewalStatus } from "@/lib/members/helpers";

const updateMemberSchema = z.object({
  action: z
    .enum(["UPDATE", "ACTIVATE", "SUSPEND", "DEACTIVATE", "RESTORE", "RENEW"])
    .default("UPDATE"),
  fullName: z.string().trim().min(2).max(120).optional(),
  fatherOrSpouseName: z.string().trim().max(120).nullable().optional(),
  dateOfBirth: z.string().nullable().optional(),
  email: z.string().trim().email().optional(),
  mobile: z
    .string()
    .trim()
    .regex(/^[0-9+\-\s]{10,15}$/, "Enter a valid mobile number")
    .optional(),
  enrollmentNumber: z.string().trim().min(3).max(80).optional(),
  enrollmentDate: z.string().optional(),
  stateBarCouncil: z.string().trim().min(2).max(120).optional(),
  copNumber: z.string().trim().max(80).nullable().optional(),
  status: z.enum(["ACTIVE", "EXPIRED", "SUSPENDED", "RESIGNED", "DECEASED"]).optional(),
  categoryCode: z.string().trim().optional(),
  validUntil: z.string().nullable().optional(),
  residentialAddress: z.string().trim().max(500).nullable().optional(),
  chamberAddress: z.string().trim().max(500).nullable().optional(),
  showInPublicDirectory: z.boolean().optional(),
  reason: z.string().trim().max(500).optional(),
});

export async function GET(
  _request: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const actor = await requirePermission(PERMISSIONS.MEMBERS_VIEW);
    const { id } = await context.params;
    const canViewFinance = hasPermission(actor, PERMISSIONS.PAYMENTS_VIEW);
    const canViewAudit = hasPermission(actor, PERMISSIONS.AUDIT_VIEW) || hasPermission(actor, PERMISSIONS.MEMBERS_VIEW);

    const member = await prisma.member.findUnique({
      where: { id },
      include: {
        category: true,
        histories: {
          orderBy: { effectiveFrom: "desc" },
          include: { category: { select: { code: true, name: true } } },
        },
        documents: {
          where: { deletedAt: null },
          orderBy: { createdAt: "desc" },
          include: { verifiedBy: { select: { fullName: true } } },
        },
        idCards: { orderBy: { issuedAt: "desc" } },
        ...(canViewFinance
          ? {
              payments: {
                orderBy: { createdAt: "desc" },
                include: {
                  feeCategory: { select: { code: true, name: true } },
                  receipt: { select: { id: true, receiptNumber: true, issuedAt: true } },
                  adjustments: true,
                },
              },
            }
          : {}),
      },
    });

    if (!member) throw new AppError("MEMBER_NOT_FOUND", "Member not found.", 404);

    const activityLogs = canViewAudit
      ? await prisma.activityLog.findMany({
          where: { entityType: "Member", entityId: id },
          orderBy: { createdAt: "desc" },
          take: 40,
          include: { actor: { select: { fullName: true, email: true } } },
        })
      : [];

    const renewal = computeRenewalStatus(member);

    return apiSuccess({
      ...member,
      renewalStatus: renewal.renewalStatus,
      daysUntilExpiry: renewal.daysUntilExpiry,
      canViewFinance,
      activityLogs,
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
    const { ipAddress, userAgent } = getRequestClientMeta(request);
    const { id } = await context.params;
    const data = updateMemberSchema.parse(await request.json());

    const actor = await requirePermission(
      data.action === "DEACTIVATE" ? PERMISSIONS.MEMBERS_DELETE : PERMISSIONS.MEMBERS_EDIT
    );

    const existing = await prisma.member.findUnique({
      where: { id },
      include: { category: true },
    });
    if (!existing) throw new AppError("MEMBER_NOT_FOUND", "Member not found.", 404);

    if ((data.action === "SUSPEND" || data.action === "DEACTIVATE") && (!data.reason || data.reason.trim().length < 3)) {
      throw new AppError(
        "REASON_REQUIRED",
        `A brief reason (minimum 3 characters) is required to ${data.action.toLowerCase()} a membership.`,
        400
      );
    }

    // Duplicate detection when editing unique fields
    const nextEmail = data.email?.toLowerCase();
    const nextEnrollment = data.enrollmentNumber?.toUpperCase();
    const nextCop =
      data.copNumber !== undefined ? (data.copNumber?.trim().toUpperCase() || null) : undefined;

    if (nextEmail || data.mobile || nextEnrollment || nextCop) {
      const conflictChecks = [
        ...(nextEmail && nextEmail !== existing.email ? [{ email: nextEmail }] : []),
        ...(data.mobile && data.mobile !== existing.mobile ? [{ mobile: data.mobile }] : []),
        ...(nextEnrollment && nextEnrollment !== existing.enrollmentNumber
          ? [{ enrollmentNumber: nextEnrollment }]
          : []),
        ...(nextCop && nextCop !== existing.copNumber ? [{ copNumber: nextCop }] : []),
      ];

      if (conflictChecks.length > 0) {
        const duplicate = await prisma.member.findFirst({
          where: { id: { not: id }, OR: conflictChecks },
          select: { membershipNumber: true },
        });
        if (duplicate) {
          throw new AppError(
            "DUPLICATE_MEMBER",
            `Updated credentials conflict with existing member ${duplicate.membershipNumber}.`,
            409
          );
        }
      }
    }

    let nextCategory = existing.category;
    if (data.categoryCode && data.categoryCode.toUpperCase() !== existing.category.code) {
      const cat = await prisma.membershipCategory.findUnique({
        where: { code: data.categoryCode.toUpperCase() },
      });
      if (!cat) throw new AppError("INVALID_CATEGORY", "Membership category not found.", 400);
      nextCategory = cat;
    }

    const updated = await prisma.$transaction(async (tx) => {
      let nextStatus = data.status ?? existing.status;
      let nextDeletedAt = existing.deletedAt;
      let nextShowPublic = data.showInPublicDirectory ?? existing.showInPublicDirectory;
      let nextValidUntil =
        data.validUntil !== undefined
          ? data.validUntil
            ? new Date(data.validUntil)
            : null
          : existing.validUntil;
      let historyReason = data.reason ?? "Profile/status update";

      if (data.action === "ACTIVATE") {
        nextStatus = "ACTIVE";
        nextDeletedAt = null;
        nextShowPublic = true;
        historyReason = data.reason ?? "Membership activated by administration";
      } else if (data.action === "SUSPEND") {
        nextStatus = "SUSPENDED";
        nextShowPublic = false;
        historyReason = data.reason ?? "Membership suspended";
      } else if (data.action === "DEACTIVATE") {
        nextDeletedAt = new Date();
        nextShowPublic = false;
        historyReason = data.reason ?? "Membership deactivated";
        if (existing.userId) {
          await tx.session.updateMany({
            where: { userId: existing.userId, revokedAt: null },
            data: { revokedAt: new Date() },
          });
        }
      } else if (data.action === "RESTORE") {
        nextDeletedAt = null;
        nextStatus = "ACTIVE";
        nextShowPublic = true;
        historyReason = data.reason ?? "Deactivated membership restored";
      } else if (data.action === "RENEW") {
        nextStatus = "ACTIVE";
        nextDeletedAt = null;
        const baseDate =
          existing.validUntil && existing.validUntil > new Date()
            ? existing.validUntil
            : new Date();
        const months = nextCategory.durationMonths ?? 12;
        nextValidUntil = data.validUntil
          ? new Date(data.validUntil)
          : new Date(baseDate.getTime() + months * 30 * 24 * 60 * 60 * 1000);
        historyReason =
          data.reason ?? `Membership renewed until ${nextValidUntil.toISOString().slice(0, 10)}`;

        await tx.membershipIdCard.updateMany({
          where: { memberId: id, status: "ACTIVE" },
          data: { validUntil: nextValidUntil },
        });
      }

      const member = await tx.member.update({
        where: { id },
        data: {
          ...(data.fullName !== undefined ? { fullName: data.fullName } : {}),
          ...(data.fatherOrSpouseName !== undefined
            ? { fatherOrSpouseName: data.fatherOrSpouseName }
            : {}),
          ...(data.dateOfBirth !== undefined
            ? { dateOfBirth: data.dateOfBirth ? new Date(data.dateOfBirth) : null }
            : {}),
          ...(nextEmail !== undefined ? { email: nextEmail } : {}),
          ...(data.mobile !== undefined ? { mobile: data.mobile } : {}),
          ...(nextEnrollment !== undefined ? { enrollmentNumber: nextEnrollment } : {}),
          ...(data.enrollmentDate !== undefined
            ? { enrollmentDate: new Date(data.enrollmentDate) }
            : {}),
          ...(data.stateBarCouncil !== undefined ? { stateBarCouncil: data.stateBarCouncil } : {}),
          ...(nextCop !== undefined ? { copNumber: nextCop } : {}),
          ...(data.residentialAddress !== undefined
            ? { residentialAddress: data.residentialAddress }
            : {}),
          ...(data.chamberAddress !== undefined ? { chamberAddress: data.chamberAddress } : {}),
          status: nextStatus,
          categoryId: nextCategory.id,
          validUntil: nextValidUntil,
          deletedAt: nextDeletedAt,
          showInPublicDirectory: nextShowPublic,
        },
        include: { category: true },
      });

      const statusOrCategoryOrLifecycleChanged =
        data.action !== "UPDATE" ||
        nextStatus !== existing.status ||
        nextCategory.id !== existing.categoryId;

      if (statusOrCategoryOrLifecycleChanged) {
        await tx.membershipHistory.create({
          data: {
            memberId: id,
            categoryId: nextCategory.id,
            previousStatus: existing.status,
            newStatus: nextStatus,
            effectiveUntil: nextValidUntil,
            reason: historyReason,
            recordedBy: actor.userId,
          },
        });
      }

      return member;
    });

    const auditAction =
      data.action === "UPDATE" ? "MEMBER_UPDATED" : `MEMBER_${data.action}D`.replace("RESTORED", "RESTORED").replace("RENEWD", "RENEWED").replace("ACTIVATED", "ACTIVATED").replace("SUSPENDD", "SUSPENDED").replace("DEACTIVATED", "DEACTIVATED");

    await recordAuditLog({
      actorId: actor.userId,
      action:
        data.action === "ACTIVATE"
          ? "MEMBER_ACTIVATED"
          : data.action === "SUSPEND"
            ? "MEMBER_SUSPENDED"
            : data.action === "DEACTIVATE"
              ? "MEMBER_DEACTIVATED"
              : data.action === "RESTORE"
                ? "MEMBER_RESTORED"
                : data.action === "RENEW"
                  ? "MEMBER_RENEWED"
                  : auditAction,
      entityType: "Member",
      entityId: id,
      ipAddress,
      userAgent,
      details: {
        action: data.action,
        previousStatus: existing.status,
        newStatus: updated.status,
        reason: data.reason ?? null,
      },
    });

    return apiSuccess({
      ...updated,
      ...computeRenewalStatus(updated),
    });
  } catch (error) {
    return handleApiError(error);
  }
}

export async function DELETE(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const actor = await requirePermission(PERMISSIONS.MEMBERS_DELETE);
    const { ipAddress, userAgent } = getRequestClientMeta(request);
    const { id } = await context.params;

    const existing = await prisma.member.findFirst({ where: { id, deletedAt: null } });
    if (!existing) throw new AppError("MEMBER_NOT_FOUND", "Member not found.", 404);

    await prisma.member.update({
      where: { id },
      data: { deletedAt: new Date(), showInPublicDirectory: false },
    });

    await recordAuditLog({
      actorId: actor.userId,
      action: "MEMBER_SOFT_DELETED",
      entityType: "Member",
      entityId: id,
      ipAddress,
      userAgent,
    });

    return apiSuccess({ deleted: true, id });
  } catch (error) {
    return handleApiError(error);
  }
}
