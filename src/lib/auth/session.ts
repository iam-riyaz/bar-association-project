import { cookies } from "next/headers";
import type { PortalType, Prisma } from "@prisma/client";
import { AppError } from "@/lib/api/response";
import { prisma } from "@/lib/db/prisma";
import { getServerEnv } from "@/lib/env";
import { AUTH_COOKIES, type SystemRole } from "./constants";
import { generateOpaqueToken, hashToken } from "./password";
import type { PermissionCode } from "./permissions";

export interface SessionUser {
  sessionId: string;
  userId: string;
  email: string;
  fullName: string;
  role: SystemRole;
  portalType: PortalType;
  memberId: string | null;
  permissions: string[];
}

export function getCookieNameForPortal(portalType: PortalType): string {
  return portalType === "ADMIN" ? AUTH_COOKIES.ADMIN_SESSION : AUTH_COOKIES.MEMBER_SESSION;
}

export async function createUserSession(params: {
  userId: string;
  portalType: PortalType;
  ipAddress?: string | null;
  userAgent?: string | null;
}): Promise<{ rawToken: string; expiresAt: Date }> {
  const env = getServerEnv();
  const ttlHours =
    params.portalType === "ADMIN" ? env.AUTH_ADMIN_SESSION_TTL_HOURS : env.AUTH_SESSION_TTL_HOURS;
  const expiresAt = new Date(Date.now() + ttlHours * 60 * 60 * 1000);
  const rawToken = generateOpaqueToken(32);
  const tokenHash = hashToken(rawToken);

  await prisma.session.create({
    data: {
      userId: params.userId,
      tokenHash,
      portalType: params.portalType,
      ipAddress: params.ipAddress ?? null,
      userAgent: params.userAgent ?? null,
      expiresAt,
    },
  });

  const cookieStore = await cookies();
  cookieStore.set(getCookieNameForPortal(params.portalType), rawToken, {
    httpOnly: true,
    sameSite: "lax",
    secure: env.NODE_ENV === "production",
    path: "/",
    expires: expiresAt,
  });

  return { rawToken, expiresAt };
}

export async function revokeCurrentSession(portalType?: PortalType): Promise<void> {
  const cookieStore = await cookies();
  const portals: PortalType[] = portalType ? [portalType] : ["ADMIN", "MEMBER"];

  for (const portal of portals) {
    const cookieName = getCookieNameForPortal(portal);
    const rawToken = cookieStore.get(cookieName)?.value;
    if (rawToken) {
      const tokenHash = hashToken(rawToken);
      await prisma.session.updateMany({
        where: { tokenHash, revokedAt: null },
        data: { revokedAt: new Date() },
      });
      cookieStore.delete(cookieName);
    }
  }
}

export async function getCurrentSession(preferredPortal?: PortalType): Promise<SessionUser | null> {
  const cookieStore = await cookies();
  const portalsToCheck: PortalType[] = preferredPortal ? [preferredPortal] : ["ADMIN", "MEMBER"];

  for (const portal of portalsToCheck) {
    const rawToken = cookieStore.get(getCookieNameForPortal(portal))?.value;
    if (!rawToken) continue;

    const tokenHash = hashToken(rawToken);
    const session = await prisma.session.findFirst({
      where: {
        tokenHash,
        portalType: portal,
        revokedAt: null,
        expiresAt: { gt: new Date() },
      },
      include: {
        user: {
          include: {
            role: {
              include: {
                permissions: {
                  include: { permission: true },
                },
              },
            },
            member: { select: { id: true } },
          },
        },
      },
    });

    if (!session || session.user.deletedAt || session.user.status !== "ACTIVE") {
      continue;
    }

    return {
      sessionId: session.id,
      userId: session.user.id,
      email: session.user.email,
      fullName: session.user.fullName,
      role: session.user.role.code as SystemRole,
      portalType: session.portalType,
      memberId: session.user.member?.id ?? null,
      permissions: session.user.role.permissions.map((rp) => rp.permission.code),
    };
  }

  return null;
}

export function hasPermission(session: SessionUser | null, permission: string): boolean {
  if (!session) return false;
  if (session.role === "SUPER_ADMIN") return true;
  return session.permissions.includes(permission);
}

export async function requireAuth(preferredPortal?: PortalType): Promise<SessionUser> {
  const session = await getCurrentSession(preferredPortal);
  if (!session) {
    throw new AppError("UNAUTHORIZED", "Authentication is required to access this resource.", 401);
  }
  return session;
}

export async function requireMemberAuth(): Promise<SessionUser & { memberId: string }> {
  const session = await requireAuth("MEMBER");
  if (!session.memberId) {
    throw new AppError(
      "FORBIDDEN",
      "An active advocate member profile is required for this endpoint.",
      403
    );
  }
  return { ...session, memberId: session.memberId };
}

export async function requirePermission(permission: PermissionCode): Promise<SessionUser> {
  const adminSession = await getCurrentSession("ADMIN");
  if (!adminSession) {
    const memberSession = await getCurrentSession("MEMBER");
    if (memberSession) {
      throw new AppError("FORBIDDEN", "Administrative privileges are required.", 403);
    }
    throw new AppError("UNAUTHORIZED", "Authentication is required to access this resource.", 401);
  }
  if (adminSession.role === "MEMBER") {
    throw new AppError("FORBIDDEN", "Administrative privileges are required.", 403);
  }
  if (!hasPermission(adminSession, permission)) {
    throw new AppError(
      "FORBIDDEN",
      `Insufficient permissions. Required permission: ${permission}.`,
      403
    );
  }
  return adminSession;
}

export async function requireAnyPermission(permissions: PermissionCode[]): Promise<SessionUser> {
  const adminSession = await getCurrentSession("ADMIN");
  if (!adminSession) {
    const memberSession = await getCurrentSession("MEMBER");
    if (memberSession) {
      throw new AppError("FORBIDDEN", "Administrative privileges are required.", 403);
    }
    throw new AppError("UNAUTHORIZED", "Authentication is required to access this resource.", 401);
  }
  if (adminSession.role === "MEMBER") {
    throw new AppError("FORBIDDEN", "Administrative privileges are required.", 403);
  }
  if (!permissions.some((p) => hasPermission(adminSession, p))) {
    throw new AppError("FORBIDDEN", "Insufficient administrative permissions.", 403);
  }
  return adminSession;
}

export async function recordAuditLog(params: {
  actorId?: string | null;
  action: string;
  entityType: string;
  entityId?: string | null;
  ipAddress?: string | null;
  userAgent?: string | null;
  details?: Prisma.InputJsonValue;
}): Promise<void> {
  await prisma.activityLog.create({
    data: {
      actorId: params.actorId ?? null,
      action: params.action,
      entityType: params.entityType,
      entityId: params.entityId ?? null,
      ipAddress: params.ipAddress ?? null,
      userAgent: params.userAgent ?? null,
      details: params.details,
    },
  });
}
