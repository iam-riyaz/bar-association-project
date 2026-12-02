import { z } from "zod";
import { apiSuccess, handleApiError } from "@/lib/api/response";
import { getRequestClientMeta } from "@/lib/api/pagination";
import { enforceRateLimit } from "@/lib/api/rate-limit";
import { generateOpaqueToken, hashToken } from "@/lib/auth/password";
import { recordAuditLog } from "@/lib/auth/session";
import { prisma } from "@/lib/db/prisma";

const forgotPasswordSchema = z.object({
  email: z.string().trim().email("Valid email address is required"),
});

export async function POST(request: Request) {
  try {
    const { ipAddress, userAgent } = getRequestClientMeta(request);
    enforceRateLimit(`auth:forgot:${ipAddress}`, 10, 60_000);

    const body = await request.json();
    const { email } = forgotPasswordSchema.parse(body);

    const user = await prisma.user.findFirst({
      where: { email: email.toLowerCase(), deletedAt: null, status: "ACTIVE" },
      select: { id: true, email: true },
    });

    let devResetToken: string | undefined;

    if (user) {
      // Invalidate any previously issued unused tokens for this user
      await prisma.passwordResetToken.updateMany({
        where: { userId: user.id, usedAt: null },
        data: { usedAt: new Date() },
      });

      const rawToken = generateOpaqueToken(32);
      const tokenHash = hashToken(rawToken);
      const expiresAt = new Date(Date.now() + 30 * 60 * 1000); // 30 minutes

      await prisma.passwordResetToken.create({
        data: {
          userId: user.id,
          tokenHash,
          expiresAt,
        },
      });

      await recordAuditLog({
        actorId: user.id,
        action: "AUTH_PASSWORD_RESET_REQUESTED",
        entityType: "User",
        entityId: user.id,
        ipAddress,
        userAgent,
      });

      if (process.env.NODE_ENV !== "production") {
        devResetToken = rawToken;
      }
    }

    return apiSuccess({
      message:
        "If an active account exists for that email address, password reset instructions have been issued.",
      ...(devResetToken ? { devResetToken } : {}),
    });
  } catch (error) {
    return handleApiError(error);
  }
}
