import { ROUTES } from "@/config/routes";
import { requireMemberPageSession } from "@/lib/auth/page-guard";
import { prisma } from "@/lib/db/prisma";
import {
  MemberNotificationsClient,
  MemberNotificationItem,
} from "@/components/member/MemberNotificationsClient";

export const dynamic = "force-dynamic";

export default async function MemberNotificationsPage() {
  const session = await requireMemberPageSession(ROUTES.MEMBER.NOTIFICATIONS);

  const [total, unreadCount, rawItems] = await Promise.all([
    prisma.notification.count({ where: { userId: session.userId } }),
    prisma.notification.count({ where: { userId: session.userId, readAt: null } }),
    prisma.notification.findMany({
      where: { userId: session.userId },
      take: 15,
      orderBy: { createdAt: "desc" },
    }),
  ]);

  const items: MemberNotificationItem[] = rawItems.map((n) => ({
    id: n.id,
    userId: n.userId,
    channel: n.channel,
    templateCode: n.templateCode,
    title: n.title,
    message: n.message,
    deliveryStatus: n.deliveryStatus,
    readAt: n.readAt ? n.readAt.toISOString() : null,
    createdAt: n.createdAt.toISOString(),
  }));

  return (
    <main className="mx-auto max-w-5xl px-4 py-8 sm:px-6">
      <MemberNotificationsClient
        initialItems={items}
        initialUnreadCount={unreadCount}
        initialTotal={total}
        memberFullName={session.fullName}
      />
    </main>
  );
}
