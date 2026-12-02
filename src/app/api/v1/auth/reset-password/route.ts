import { z } from "zod";
import { apiSuccess, AppError, handleApiError } from "@/lib/api/response";
import { getRequestClientMeta } from "@/lib/api/pagination";
import { enforceRateLimit } from "@/lib/api/rate-limit";
import { hashPassword, hashToken } from "@/lib/auth/password";
import { recordAuditLog } from "@/lib/auth/session";
import { prisma } from "@/lib/db/prisma";

const resetPasswordSchema = z.object({
  token: z.string().min(16, "Reset token is required"),
  newPassword: z
    .string()
    .min(8, "Password must be at least 8 characters")
    .max(128, "Password is too long"),
});

export async function POST(request: Request) {
  try {
    const { ipAddress, userAgent } = getRequestClientMeta(request);
    enforceRateLimit(`auth:reset:${ipAddress}`, 10, 60_000);

    const body = await request.json();
    const { token, newPassword } = resetPasswordSchema.parse(body);

    const tokenHash = hashToken(token);
    const resetRecord = await prisma.passwordResetToken.findFirst({
      where: {
        tokenHash,
        usedAt: null,
        expiresAt: { gt: new Date() },
      },
    });

    if (!resetRecord) {
      throw new AppError("INVALID_OR_EXPIRED_TOKEN", "Reset token is invalid or has expired.", 400);
    }

    await prisma.$transaction(async (tx) => {
      await tx.user.update({
        where: { id: resetRecord.userId },
        data: {
          passwordHash: hashPassword(newPassword),
          failedLoginAttempts: 0,
          lockedUntil: null,
        },
      });
      await tx.passwordResetToken.update({
        where: { id: resetRecord.id },
        data: { usedAt: new Date() },
      });
      await tx.session.updateMany({
        where: { userId: resetRecord.userId, revokedAt: null },
        data: { revokedAt: new Date() },
      });
    });

    await recordAuditLog({
      actorId: resetRecord.userId,
      action: "AUTH_PASSWORD_RESET_COMPLETED",
      entityType: "User",
      entityId: resetRecord.userId,
      ipAddress,
      userAgent,
    });

    return apiSuccess({ passwordReset: true });
  } catch (error) {
    return handleApiError(error);
  }
}
