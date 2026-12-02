import { PaymentMode, Prisma } from "@prisma/client";
import { apiSuccess, handleApiError } from "@/lib/api/response";
import {
  parseAdvancedFilters,
  buildDateRangeFilter,
  buildAdvancedPaginationMeta,
} from "@/lib/api/advanced-search";
import { PERMISSIONS } from "@/lib/auth/permissions";
import { hasPermission, requireAuth } from "@/lib/auth/session";
import { prisma } from "@/lib/db/prisma";

export async function GET(request: Request) {
  try {
    const session = await requireAuth();
    const isFinanceStaff = hasPermission(session, PERMISSIONS.PAYMENTS_VIEW);

    const { searchParams } = new URL(request.url);
    const filters = parseAdvancedFilters(searchParams, {
      defaultPageSize: 20,
      allowedSortFields: ["issuedAt", "receiptNumber", "amount", "createdAt"],
      defaultSortBy: "issuedAt",
      defaultSortOrder: "desc",
    });

    const categoryParam = (
      searchParams.get("feeCategoryCode") ||
      searchParams.get("categoryCode") ||
      filters.category
    )?.trim().toUpperCase();
    const modeParam = searchParams.get("paymentMode")?.trim().toUpperCase();
    const minAmountRaw = searchParams.get("minAmount");
    const maxAmountRaw = searchParams.get("maxAmount");
    const requestedMemberId = searchParams.get("memberId")?.trim();

    const where: Prisma.ReceiptWhereInput = {};

    // Authorization & Tenant Scoping
    if (!isFinanceStaff) {
      if (!session.memberId) {
        return apiSuccess([], 200, buildAdvancedPaginationMeta(0, filters.page, filters.pageSize));
      }
      where.memberId = session.memberId;
    } else if (requestedMemberId) {
      where.memberId = requestedMemberId;
    }

    if (categoryParam && categoryParam !== "ALL") {
      where.payment = {
        ...((where.payment as Prisma.PaymentWhereInput) || {}),
        feeCategory: { code: categoryParam },
      };
    }

    if (modeParam && modeParam !== "ALL") {
      where.payment = {
        ...((where.payment as Prisma.PaymentWhereInput) || {}),
        paymentMode: modeParam === "DEMAND_DRAFT" ? "DD" : (modeParam as PaymentMode),
      };
    }

    if (filters.startDate || filters.endDate) {
      const dateFilter = buildDateRangeFilter(filters.startDate, filters.endDate);
      if (dateFilter) {
        where.issuedAt = dateFilter;
      }
    }

    if (minAmountRaw || maxAmountRaw) {
      const amountFilter: Prisma.DecimalFilter = {};
      if (minAmountRaw) {
        const minVal = Number(minAmountRaw);
        if (!Number.isNaN(minVal)) amountFilter.gte = minVal;
      }
      if (maxAmountRaw) {
        const maxVal = Number(maxAmountRaw);
        if (!Number.isNaN(maxVal)) amountFilter.lte = maxVal;
      }
      where.amount = amountFilter;
    }

    if (filters.q) {
      const q = filters.q;
      where.OR = [
        { receiptNumber: { contains: q, mode: "insensitive" } },
        { payment: { referenceNumber: { contains: q, mode: "insensitive" } } },
        { payment: { gatewayPaymentId: { contains: q, mode: "insensitive" } } },
        { member: { fullName: { contains: q, mode: "insensitive" } } },
        { member: { membershipNumber: { contains: q, mode: "insensitive" } } },
        { member: { enrollmentNumber: { contains: q, mode: "insensitive" } } },
      ];
    }

    const [total, receipts] = await Promise.all([
      prisma.receipt.count({ where }),
      prisma.receipt.findMany({
        where,
        skip: filters.skip,
        take: filters.take,
        orderBy: { [filters.sortBy]: filters.sortOrder },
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
      }),
    ]);

    return apiSuccess(
      receipts,
      200,
      buildAdvancedPaginationMeta(total, filters.page, filters.pageSize)
    );
  } catch (error) {
    return handleApiError(error);
  }
}
