import { z } from "zod";
import { apiSuccess, AppError, handleApiError } from "@/lib/api/response";
import { getRequestClientMeta } from "@/lib/api/pagination";
import { recordAuditLog, requireMemberAuth } from "@/lib/auth/session";
import { prisma } from "@/lib/db/prisma";

const updateProfileSchema = z.object({
  residentialAddress: z.string().trim().min(5).max(500).optional(),
  chamberAddress: z.string().trim().max(500).nullable().optional(),
  photoUrl: z.string().trim().max(500).nullable().optional(),
  showInPublicDirectory: z.boolean().optional(),
});

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    const session = await requireMemberAuth();

    const [member, recentPayments, pendingPaymentsCount, unreadNotifications, activeVehiclePasses] =
      await Promise.all([
        prisma.member.findUnique({
          where: { id: session.memberId },
          include: {
            category: true,
            idCards: { where: { status: "ACTIVE" }, orderBy: { issuedAt: "desc" }, take: 1 },
            histories: { orderBy: { effectiveFrom: "desc" }, take: 10 },
            documents: {
              where: { deletedAt: null },
              select: {
                id: true,
                documentType: true,
                fileName: true,
                verificationStatus: true,
                createdAt: true,
              },
            },
          },
        }),
        prisma.payment.findMany({
          where: { memberId: session.memberId },
          orderBy: { createdAt: "desc" },
          take: 5,
          include: {
            feeCategory: { select: { name: true } },
            receipt: { select: { id: true, receiptNumber: true } },
          },
        }),
        prisma.payment.count({
          where: { memberId: session.memberId, status: { in: ["PENDING", "INITIATED"] } },
        }),
        prisma.notification.count({
          where: { userId: session.userId, readAt: null },
        }),
        prisma.vehiclePass.count({
          where: { memberId: session.memberId, status: "APPROVED", deletedAt: null },
        }),
      ]);

    if (!member) throw new AppError("MEMBER_NOT_FOUND", "Member profile not found.", 404);

    return apiSuccess({
      profile: member,
      summary: {
        membershipNumber: member.membershipNumber,
        status: member.status,
        validUntil: member.validUntil,
        pendingPaymentsCount,
        unreadNotifications,
        activeVehiclePasses,
      },
      recentPayments,
    });
  } catch (error) {
    return handleApiError(error);
  }
}

export async function PATCH(request: Request) {
  try {
    const session = await requireMemberAuth();
    const { ipAddress, userAgent } = getRequestClientMeta(request);
    const data = updateProfileSchema.parse(await request.json());

    // Only permitted non-sensitive profile fields may be self-updated; sensitive legal fields require admin review
    const updated = await prisma.member.update({
      where: { id: session.memberId },
      data: {
        ...(data.residentialAddress !== undefined
          ? { residentialAddress: data.residentialAddress }
          : {}),
        ...(data.chamberAddress !== undefined ? { chamberAddress: data.chamberAddress } : {}),
        ...(data.photoUrl !== undefined ? { photoUrl: data.photoUrl } : {}),
        ...(data.showInPublicDirectory !== undefined
          ? { showInPublicDirectory: data.showInPublicDirectory }
          : {}),
      },
      include: { category: true },
    });

    await recordAuditLog({
      actorId: session.userId,
      action: "MEMBER_PROFILE_SELF_UPDATED",
      entityType: "Member",
      entityId: session.memberId,
      ipAddress,
      userAgent,
      details: data,
    });

    return apiSuccess(updated);
  } catch (error) {
    return handleApiError(error);
  }
}
