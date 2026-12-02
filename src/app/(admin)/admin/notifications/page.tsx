import { AccessDeniedView } from "@/components/shared/AccessDeniedView";
import { ROUTES } from "@/config/routes";
import { checkAdminPagePermission } from "@/lib/auth/page-guard";
import { PERMISSIONS } from "@/lib/auth/permissions";
import { hasPermission } from "@/lib/auth/session";
import { prisma } from "@/lib/db/prisma";
import {
  isSmsProviderConfigured,
  isWhatsAppBusinessAuthorized,
} from "@/lib/notifications/dispatcher";
import { sanitizeRecipientForAudit } from "@/lib/notifications/privacy";
import { INSTITUTIONAL_TEMPLATES } from "@/lib/notifications/templates";
import {
  NotificationCenterClient,
  AdminNotificationRecord,
  AdminNotificationStats,
} from "@/components/admin/notifications/NotificationCenterClient";

export const dynamic = "force-dynamic";

export default async function AdminNotificationsPage() {
  const guard = await checkAdminPagePermission(
    PERMISSIONS.NOTIFICATIONS_SEND,
    ROUTES.ADMIN.NOTIFICATIONS
  );
  if (!guard.allowed) {
    return (
      <AccessDeniedView
        reason={guard.reason}
        userRole={guard.reason === "forbidden_portal" ? guard.userRole : guard.session.role}
        requiredPermissions={guard.reason === "missing_permission" ? guard.required : []}
      />
    );
  }
  const session = guard.session;

  const now = new Date();
  const startOfToday = new Date(now.getFullYear(), now.getMonth(), now.getDate());

  const hasContactClearance =
    session.role === "SUPER_ADMIN" ||
    hasPermission(session, PERMISSIONS.MEMBERS_EDIT) ||
    hasPermission(session, PERMISSIONS.USERS_VIEW);

  const [total, rawItems, todayCount, failedCount, deliveredCount, channelGroups] =
    await Promise.all([
      prisma.notification.count(),
      prisma.notification.findMany({
        take: 20,
        orderBy: { createdAt: "desc" },
        include: {
          user: {
            select: {
              id: true,
              fullName: true,
              email: true,
              mobile: true,
              member: { select: { membershipNumber: true, status: true } },
            },
          },
        },
      }),
      prisma.notification.count({ where: { createdAt: { gte: startOfToday } } }),
      prisma.notification.count({ where: { deliveryStatus: "FAILED" } }),
      prisma.notification.count({
        where: { deliveryStatus: { in: ["DELIVERED", "SENT", "READ"] } },
      }),
      prisma.notification.groupBy({
        by: ["channel"],
        _count: { _all: true },
      }),
    ]);

  const sanitizedItems: AdminNotificationRecord[] = rawItems.map((n) => {
    const sanitizedUser = sanitizeRecipientForAudit(n.user, hasContactClearance);
    return {
      id: n.id,
      userId: n.userId,
      channel: n.channel as "IN_APP" | "EMAIL" | "SMS" | "WHATSAPP",
      templateCode: n.templateCode,
      title: n.title,
      message: n.message,
      dedupeKey: n.dedupeKey,
      deliveryStatus: n.deliveryStatus as "QUEUED" | "SENT" | "DELIVERED" | "FAILED" | "READ",
      readAt: n.readAt ? n.readAt.toISOString() : null,
      metadata: n.metadata as Record<string, unknown> | null,
      createdAt: n.createdAt.toISOString(),
      updatedAt: n.updatedAt.toISOString(),
      recipient: {
        id: n.user.id,
        fullName: sanitizedUser.fullName,
        maskedEmail: sanitizedUser.maskedEmail,
        maskedMobile: sanitizedUser.maskedMobile,
        membershipNumber: n.user.member?.membershipNumber ?? null,
        memberStatus: n.user.member?.status ?? null,
      },
    };
  });

  const channelStats = {
    IN_APP: 0,
    EMAIL: 0,
    SMS: 0,
    WHATSAPP: 0,
  };
  channelGroups.forEach((cg) => {
    if (cg.channel in channelStats) {
      channelStats[cg.channel as keyof typeof channelStats] = cg._count._all;
    }
  });

  const totalAll = deliveredCount + failedCount;
  const deliveryRatePercent = totalAll > 0 ? Math.round((deliveredCount / totalAll) * 100) : 100;

  const stats: AdminNotificationStats = {
    totalDispatched: total,
    todayDispatched: todayCount,
    deliveredCount,
    failedCount,
    deliveryRatePercent,
    channelStats,
    smsConfigured: isSmsProviderConfigured(),
    whatsAppAuthorized: isWhatsAppBusinessAuthorized(),
  };

  return (
    <main className="mx-auto max-w-7xl px-4 py-8 sm:px-6">
      <NotificationCenterClient
        initialTemplates={Object.values(INSTITUTIONAL_TEMPLATES)}
        initialStats={stats}
        initialItems={sanitizedItems}
        initialTotal={total}
        actorRole={session.role}
      />
    </main>
  );
}
