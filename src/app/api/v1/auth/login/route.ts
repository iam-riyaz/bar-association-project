import { z } from "zod";
import { apiSuccess, AppError, handleApiError } from "@/lib/api/response";
import { getRequestClientMeta } from "@/lib/api/pagination";
import { enforceRateLimit } from "@/lib/api/rate-limit";
import { verifyPassword } from "@/lib/auth/password";
import { createUserSession, recordAuditLog } from "@/lib/auth/session";
import { prisma } from "@/lib/db/prisma";

const loginSchema = z.object({
  identifier: z.string().trim().min(3, "Email, mobile, or membership number is required").max(160),
  password: z.string().min(6, "Password is required").max(128),
  portal: z.enum(["MEMBER", "ADMIN"]).default("MEMBER"),
});

const MAX_FAILED_ATTEMPTS = 5;
const LOCKOUT_MS = 15 * 60 * 1000;

export async function POST(request: Request) {
  try {
    const { ipAddress, userAgent } = getRequestClientMeta(request);
    enforceRateLimit(`auth:login:${ipAddress}`, 120, 60_000);

    const body = await request.json();
    const { identifier, password, portal } = loginSchema.parse(body);
    const normalized = identifier.trim();

    let user = await prisma.user.findFirst({
      where: {
        deletedAt: null,
        OR: [{ email: normalized.toLowerCase() }, { mobile: normalized }],
      },
      include: {
        role: { include: { permissions: { include: { permission: true } } } },
        member: true,
      },
    });

    // For member portal, also allow login by Membership Number
    if (!user && portal === "MEMBER") {
      const member = await prisma.member.findFirst({
        where: { membershipNumber: normalized.toUpperCase(), deletedAt: null },
        include: {
          user: {
            include: {
              role: { include: { permissions: { include: { permission: true } } } },
              member: true,
            },
          },
        },
      });
      if (member?.user && !member.user.deletedAt) {
        user = member.user;
      }
    }

    if (!user) {
      throw new AppError("INVALID_CREDENTIALS", "Invalid login credentials.", 401);
    }

    if (user.lockedUntil && user.lockedUntil > new Date()) {
      throw new AppError(
        "ACCOUNT_LOCKED",
        "Account temporarily locked due to repeated failed login attempts. Try again later.",
        423
      );
    }

    if (user.status !== "ACTIVE") {
      throw new AppError("ACCOUNT_INACTIVE", "This account is not active.", 403);
    }

    // Enforce portal isolation
    if (portal === "ADMIN" && user.role.code === "MEMBER") {
      throw new AppError(
        "PORTAL_MISMATCH",
        "Member accounts must sign in through the Advocate Member Portal.",
        403
      );
    }
    if (portal === "MEMBER" && !user.member && user.role.code !== "MEMBER") {
      throw new AppError(
        "PORTAL_MISMATCH",
        "Administrative accounts must sign in through the Admin Login portal.",
        403
      );
    }

    const passwordValid = verifyPassword(password, user.passwordHash);
    if (!passwordValid) {
      const nextAttempts = user.failedLoginAttempts + 1;
      const shouldLock = nextAttempts >= MAX_FAILED_ATTEMPTS;
      await prisma.user.update({
        where: { id: user.id },
        data: {
          failedLoginAttempts: nextAttempts,
          lockedUntil: shouldLock ? new Date(Date.now() + LOCKOUT_MS) : null,
        },
      });
      await recordAuditLog({
        actorId: user.id,
        action: shouldLock ? "AUTH_ACCOUNT_LOCKED" : "AUTH_LOGIN_FAILED",
        entityType: "User",
        entityId: user.id,
        ipAddress,
        userAgent,
        details: { portal, failedAttempts: nextAttempts },
      });
      throw new AppError("INVALID_CREDENTIALS", "Invalid login credentials.", 401);
    }

    await prisma.user.update({
      where: { id: user.id },
      data: {
        failedLoginAttempts: 0,
        lockedUntil: null,
        lastLoginAt: new Date(),
      },
    });

    const { expiresAt } = await createUserSession({
      userId: user.id,
      portalType: portal,
      ipAddress,
      userAgent,
    });

    await recordAuditLog({
      actorId: user.id,
      action: "AUTH_LOGIN_SUCCESS",
      entityType: "User",
      entityId: user.id,
      ipAddress,
      userAgent,
      details: { portal },
    });

    return apiSuccess({
      user: {
        id: user.id,
        email: user.email,
        fullName: user.fullName,
        role: user.role.code,
        memberId: user.member?.id ?? null,
        membershipNumber: user.member?.membershipNumber ?? null,
        permissions: user.role.permissions.map((rp) => rp.permission.code),
      },
      portal,
      expiresAt: expiresAt.toISOString(),
    });
  } catch (error) {
    return handleApiError(error);
  }
}
