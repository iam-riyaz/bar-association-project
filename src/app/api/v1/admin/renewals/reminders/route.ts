import { apiSuccess, handleApiError } from "@/lib/api/response";
import { getRequestClientMeta } from "@/lib/api/pagination";
import { PERMISSIONS } from "@/lib/auth/permissions";
import { recordAuditLog, requirePermission } from "@/lib/auth/session";
import { prisma } from "@/lib/db/prisma";
import { computeRenewalStatus } from "@/lib/members/helpers";

export async function POST(request: Request) {
  try {
    const actor = await requirePermission(PERMISSIONS.MEMBERS_EDIT);
    const { ipAddress, userAgent } = getRequestClientMeta(request);

    // Find all active members who are not life members
    const members = await prisma.member.findMany({
      where: {
        deletedAt: null,
        status: { in: ["ACTIVE", "EXPIRED"] },
        validUntil: { not: null },
      },
      include: {
        user: { select: { id: true } },
      },
    });

    const activePeriod = await prisma.renewalPeriod.findFirst({
      where: { isActive: true },
      orderBy: { year: "desc" },
    });
    const currentYear = activePeriod?.year ?? new Date().getFullYear();

    let notificationsSent = 0;
    const remindersCreated = [];

    for (const member of members) {
      if (!member.user) continue;

      const { renewalStatus, daysUntilExpiry } = computeRenewalStatus(member);
      if (renewalStatus !== "DUE_SOON" && renewalStatus !== "OVERDUE") continue;

      const title =
        renewalStatus === "OVERDUE"
          ? `Membership Overdue / Expired: ${currentYear} Renewal Required`
          : `Membership Renewal Reminder: ${daysUntilExpiry} Days Remaining`;

      const message =
        renewalStatus === "OVERDUE"
          ? `Your bar association membership expired on ${member.validUntil ? new Date(member.validUntil).toLocaleDateString() : "recently"}. Please complete your annual renewal application and clear subscription dues to restore good standing.`
          : `Your bar association membership expires in ${daysUntilExpiry} days (${member.validUntil ? new Date(member.validUntil).toLocaleDateString() : ""}). Annual renewal window is now open.`;

      // 24-hour deduplication
      const recentNotif = await prisma.notification.findFirst({
        where: {
          userId: member.user.id,
          title,
          createdAt: { gte: new Date(Date.now() - 24 * 60 * 60 * 1000) },
        },
      });

      if (!recentNotif) {
        const notif = await prisma.notification.create({
          data: {
            userId: member.user.id,
            templateCode: "RENEWAL_REMINDER",
            title,
            message,
            channel: "IN_APP",
            deliveryStatus: "DELIVERED",
          },
        });
        notificationsSent += 1;
        remindersCreated.push({
          memberId: member.id,
          membershipNumber: member.membershipNumber,
          notificationId: notif.id,
          status: renewalStatus,
        });
      }
    }

    await recordAuditLog({
      actorId: actor.userId,
      action: "RENEWAL_REMINDERS_SENT",
      entityType: "MembershipRenewal",
      entityId: "BATCH",
      ipAddress,
      userAgent,
      details: {
        totalScanned: members.length,
        notificationsSent,
      },
    });

    return apiSuccess({
      totalScanned: members.length,
      notificationsSent,
      reminders: remindersCreated,
    });
  } catch (error) {
    return handleApiError(error);
  }
}
