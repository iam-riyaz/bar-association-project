import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { ROUTES } from "@/config/routes";
import { prisma } from "@/lib/db/prisma";
import type { PermissionCode } from "./permissions";
import { getCurrentSession, hasPermission, type SessionUser } from "./session";
import { sanitizeRedirectTarget } from "./redirects";

export interface NavUserContext {
  userId: string;
  fullName: string;
  email: string;
  role: string;
  portalType: "ADMIN" | "MEMBER";
  memberId: string | null;
  membershipNumber: string | null;
  membershipStatus: string | null;
  photoUrl: string | null;
  permissions: string[];
  unreadNotifications: number;
}

export async function getRequestedPath(fallback: string): Promise<string> {
  const hdrs = await headers();
  const path = hdrs.get("x-pathname");
  return path && path.startsWith("/") ? path : fallback;
}

/**
 * Fetches complete, real session + profile summary for rendering navigation headers,
 * sidebars, and account dropdown menus across Public, Member, and Admin portals.
 */
export async function getNavigationUserContext(
  preferredPortal?: "ADMIN" | "MEMBER"
): Promise<NavUserContext | null> {
  const session = await getCurrentSession(preferredPortal);
  if (!session) return null;

  const [member, unreadNotifications] = await Promise.all([
    session.memberId
      ? prisma.member.findUnique({
          where: { id: session.memberId },
          select: {
            membershipNumber: true,
            status: true,
            photoUrl: true,
          },
        })
      : Promise.resolve(null),
    prisma.notification.count({
      where: { userId: session.userId, readAt: null },
    }),
  ]);

  return {
    userId: session.userId,
    fullName: session.fullName,
    email: session.email,
    role: session.role,
    portalType: session.portalType,
    memberId: session.memberId,
    membershipNumber: member?.membershipNumber ?? null,
    membershipStatus: member?.status ?? null,
    photoUrl: member?.photoUrl ?? null,
    permissions: session.permissions,
    unreadNotifications,
  };
}

/**
 * Used on login / register pages to automatically redirect already-authenticated users
 * to their respective dashboard (or safe validated ?next= destination).
 */
export async function redirectIfAuthenticated(params: {
  preferredPortal?: "ADMIN" | "MEMBER";
  rawNext?: string | null;
}): Promise<void> {
  const session = await getCurrentSession(params.preferredPortal);
  if (!session) return;

  const target = sanitizeRedirectTarget({
    rawNext: params.rawNext,
    portal: session.portalType,
    role: session.role,
    permissions: session.permissions,
  });
  redirect(target);
}

/**
 * Server Component guard for /member/* pages.
 * Redirects unauthenticated or expired sessions directly to Member Login with ?next=.
 */
export async function requireMemberPageSession(
  fallbackPath: string = ROUTES.MEMBER.DASHBOARD
): Promise<SessionUser & { memberId: string }> {
  const session = await getCurrentSession("MEMBER");
  if (!session || !session.memberId) {
    const requestedPath = await getRequestedPath(fallbackPath);
    const reasonParam = session && !session.memberId ? "&reason=no_member_profile" : "";
    redirect(`${ROUTES.AUTH.MEMBER_LOGIN}?next=${encodeURIComponent(requestedPath)}${reasonParam}`);
  }
  return { ...session, memberId: session.memberId };
}

export type AdminPageAuthResult =
  | { status: "authorized"; session: SessionUser }
  | { status: "forbidden_portal"; memberSession: SessionUser };

/**
 * Server Component guard for /admin/* pages.
 * - Unauthenticated or expired session -> redirects to /auth/admin/login?next=...
 * - Member logged into MEMBER portal trying to access /admin/* -> returns forbidden_portal (403 view)
 * - Valid admin/staff session -> returns authorized + session
 */
export async function requireAdminPageSession(
  fallbackPath: string = ROUTES.ADMIN.DASHBOARD
): Promise<AdminPageAuthResult> {
  const adminSession = await getCurrentSession("ADMIN");
  if (adminSession && adminSession.role !== "MEMBER") {
    return { status: "authorized", session: adminSession };
  }

  const memberSession = await getCurrentSession("MEMBER");
  if (memberSession) {
    return { status: "forbidden_portal", memberSession };
  }

  const requestedPath = await getRequestedPath(fallbackPath);
  redirect(`${ROUTES.AUTH.ADMIN_LOGIN}?next=${encodeURIComponent(requestedPath)}`);
}

export type AdminPermissionCheckResult =
  | { allowed: true; session: SessionUser }
  | { allowed: false; reason: "forbidden_portal"; userRole: string }
  | { allowed: false; reason: "missing_permission"; session: SessionUser; required: PermissionCode[] };

/**
 * Permission-aware guard for individual /admin/* pages.
 * Redirects guests/expired sessions cleanly, and returns structured denied state
 * for unauthorized roles so pages render AccessDeniedView instead of throwing 500 error.
 */
export async function checkAdminPagePermission(
  required: PermissionCode | PermissionCode[],
  fallbackPath: string = ROUTES.ADMIN.DASHBOARD
): Promise<AdminPermissionCheckResult> {
  const auth = await requireAdminPageSession(fallbackPath);
  if (auth.status === "forbidden_portal") {
    return {
      allowed: false,
      reason: "forbidden_portal",
      userRole: auth.memberSession.role,
    };
  }

  const requiredList = Array.isArray(required) ? required : [required];
  const hasAny =
    auth.session.role === "SUPER_ADMIN" ||
    requiredList.some((perm) => hasPermission(auth.session, perm));

  if (!hasAny) {
    return {
      allowed: false,
      reason: "missing_permission",
      session: auth.session,
      required: requiredList,
    };
  }

  return { allowed: true, session: auth.session };
}
