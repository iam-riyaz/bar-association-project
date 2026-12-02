import { z } from "zod";
import { apiSuccess, AppError, handleApiError } from "@/lib/api/response";
import { getRequestClientMeta } from "@/lib/api/pagination";
import { enforceRateLimit } from "@/lib/api/rate-limit";
import { hashPassword, verifyPassword } from "@/lib/auth/password";
import { recordAuditLog, requireAuth } from "@/lib/auth/session";
import { prisma } from "@/lib/db/prisma";

const changePasswordSchema = z.object({
  currentPassword: z.string().min(6),
  newPassword: z.string().min(8).max(128),
});

export async function POST(request: Request) {
  try {
    const session = await requireAuth();
    enforceRateLimit(`auth:change-password:${session.userId}`, 6, 60_000);
    const { ipAddress, userAgent } = getRequestClientMeta(request);
    const body = await request.json();
    const { currentPassword, newPassword } = changePasswordSchema.parse(body);

    const user = await prisma.user.findUnique({ where: { id: session.userId } });
    if (!user || !verifyPassword(currentPassword, user.passwordHash)) {
      throw new AppError("INVALID_PASSWORD", "Current password is incorrect.", 400);
    }

    await prisma.$transaction(async (tx) => {
      await tx.user.update({
        where: { id: user.id },
        data: { passwordHash: hashPassword(newPassword) },
      });
      await tx.session.updateMany({
        where: {
          userId: user.id,
          id: { not: session.sessionId },
          revokedAt: null,
        },
        data: { revokedAt: new Date() },
      });
    });

    await recordAuditLog({
      actorId: session.userId,
      action: "AUTH_PASSWORD_CHANGED",
      entityType: "User",
      entityId: session.userId,
      ipAddress,
      userAgent,
    });

    return apiSuccess({ passwordChanged: true });
  } catch (error) {
    return handleApiError(error);
  }
}
