import { apiSuccess, handleApiError } from "@/lib/api/response";
import { requireAuth } from "@/lib/auth/session";
import { prisma } from "@/lib/db/prisma";

export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  try {
    const { searchParams } = new URL(request.url);
    const portalParam = searchParams.get("portal")?.toUpperCase();
    const preferredPortal =
      portalParam === "ADMIN" || portalParam === "MEMBER" ? portalParam : undefined;

    const session = await requireAuth(preferredPortal);

    const [member, unreadNotifications] = await Promise.all([
      session.memberId
        ? prisma.member.findUnique({
            where: { id: session.memberId },
            select: {
              id: true,
              membershipNumber: true,
              enrollmentNumber: true,
              status: true,
              validUntil: true,
              photoUrl: true,
              category: { select: { code: true, name: true } },
            },
          })
        : Promise.resolve(null),
      prisma.notification.count({
        where: { userId: session.userId, readAt: null },
      }),
    ]);

    return apiSuccess({
      user: {
        userId: session.userId,
        email: session.email,
        fullName: session.fullName,
        role: session.role,
        portalType: session.portalType,
        permissions: session.permissions,
        unreadNotifications,
      },
      member,
    });
  } catch (error) {
    return handleApiError(error);
  }
}
