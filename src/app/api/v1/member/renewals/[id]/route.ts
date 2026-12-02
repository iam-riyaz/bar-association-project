import { apiSuccess, AppError, handleApiError } from "@/lib/api/response";
import { requireMemberAuth } from "@/lib/auth/session";
import { prisma } from "@/lib/db/prisma";

export async function GET(
  _request: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const session = await requireMemberAuth();
    const { id } = await context.params;

    const renewal = await prisma.membershipRenewal.findFirst({
      where: { id, memberId: session.memberId, deletedAt: null },
      include: {
        member: { select: { id: true, fullName: true, membershipNumber: true } },
        period: true,
        payment: { include: { receipt: true } },
        documents: true,
        reviewedBy: { select: { fullName: true } },
      },
    });

    if (!renewal) {
      throw new AppError("RENEWAL_NOT_FOUND", "Renewal application not found.", 404);
    }

    return apiSuccess(renewal);
  } catch (error) {
    return handleApiError(error);
  }
}
