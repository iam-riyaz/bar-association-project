import { apiSuccess, handleApiError } from "@/lib/api/response";
import { buildPaginationMeta, parsePagination } from "@/lib/api/pagination";
import { requireMemberAuth } from "@/lib/auth/session";
import { prisma } from "@/lib/db/prisma";

export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  try {
    const session = await requireMemberAuth();
    const { searchParams } = new URL(request.url);
    const { page, pageSize, skip, take } = parsePagination(searchParams);

    const [total, payments, activeFeeSchedules] = await Promise.all([
      prisma.payment.count({ where: { memberId: session.memberId } }),
      prisma.payment.findMany({
        where: { memberId: session.memberId },
        skip,
        take,
        orderBy: { createdAt: "desc" },
        include: {
          feeCategory: { select: { code: true, name: true } },
          receipt: { select: { id: true, receiptNumber: true, issuedAt: true } },
          adjustments: true,
        },
      }),
      prisma.feeStructure.findMany({
        where: { isActive: true, effectiveFrom: { lte: new Date() } },
        include: { feeCategory: { select: { code: true, name: true } } },
        orderBy: { effectiveFrom: "desc" },
      }),
    ]);

    return apiSuccess(
      { payments, activeFeeSchedules },
      200,
      buildPaginationMeta(total, page, pageSize)
    );
  } catch (error) {
    return handleApiError(error);
  }
}
