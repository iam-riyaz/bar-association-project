import { apiSuccess, AppError, handleApiError } from "@/lib/api/response";
import { getRequestClientMeta } from "@/lib/api/pagination";
import { recordAuditLog, requireMemberAuth } from "@/lib/auth/session";
import { prisma } from "@/lib/db/prisma";
import { getServerEnv } from "@/lib/env";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    const session = await requireMemberAuth();
    const env = getServerEnv();

    const card = await prisma.membershipIdCard.findFirst({
      where: { memberId: session.memberId, status: "ACTIVE" },
      orderBy: { issuedAt: "desc" },
      include: {
        member: {
          select: {
            membershipNumber: true,
            enrollmentNumber: true,
            fullName: true,
            photoUrl: true,
            status: true,
            validUntil: true,
            category: { select: { name: true } },
          },
        },
      },
    });

    if (!card) {
      throw new AppError("ID_CARD_NOT_FOUND", "No active digital membership ID card found.", 404);
    }

    return apiSuccess({
      id: card.id,
      cardNumber: card.cardNumber,
      status: card.status,
      issuedAt: card.issuedAt,
      validUntil: card.validUntil,
      qrVerificationUrl: `${env.NEXT_PUBLIC_APP_URL}/api/v1/public/verify?type=member&token=${card.verificationToken}`,
      member: card.member,
    });
  } catch (error) {
    return handleApiError(error);
  }
}

export async function POST(request: Request) {
  try {
    const session = await requireMemberAuth();
    const { ipAddress, userAgent } = getRequestClientMeta(request);

    await recordAuditLog({
      actorId: session.userId,
      action: "ID_CARD_REPLACEMENT_REQUESTED",
      entityType: "Member",
      entityId: session.memberId,
      ipAddress,
      userAgent,
    });

    return apiSuccess(
      {
        requested: true,
        message: "ID card replacement request recorded for administrative review.",
      },
      202
    );
  } catch (error) {
    return handleApiError(error);
  }
}
