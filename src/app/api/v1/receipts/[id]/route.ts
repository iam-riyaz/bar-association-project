import { apiSuccess, AppError, handleApiError } from "@/lib/api/response";
import { PERMISSIONS } from "@/lib/auth/permissions";
import { hasPermission, requireAuth } from "@/lib/auth/session";
import { prisma } from "@/lib/db/prisma";

export async function GET(
  _request: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const session = await requireAuth();
    const { id } = await context.params;

    const receipt = await prisma.receipt.findUnique({
      where: { id },
      include: {
        payment: {
          include: {
            feeCategory: { select: { code: true, name: true } },
            adjustments: true,
          },
        },
        member: {
          select: {
            id: true,
            membershipNumber: true,
            fullName: true,
            enrollmentNumber: true,
          },
        },
      },
    });

    if (!receipt) throw new AppError("RECEIPT_NOT_FOUND", "Receipt not found.", 404);

    const isOwner = Boolean(session.memberId && receipt.memberId === session.memberId);
    const isFinanceStaff = hasPermission(session, PERMISSIONS.PAYMENTS_VIEW);

    if (!isOwner && !isFinanceStaff) {
      throw new AppError("FORBIDDEN", "You are not authorized to access this receipt.", 403);
    }

    return apiSuccess(receipt);
  } catch (error) {
    return handleApiError(error);
  }
}
