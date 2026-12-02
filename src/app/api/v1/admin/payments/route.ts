import { randomUUID } from "crypto";
import { Prisma, type PaymentMode, type PaymentStatus } from "@prisma/client";
import { z } from "zod";
import { apiSuccess, AppError, handleApiError } from "@/lib/api/response";
import { getRequestClientMeta } from "@/lib/api/pagination";
import {
  parseAdvancedFilters,
  buildDateRangeFilter,
  buildAdvancedPaginationMeta,
} from "@/lib/api/advanced-search";
import { PERMISSIONS } from "@/lib/auth/permissions";
import { hasPermission, recordAuditLog, requirePermission } from "@/lib/auth/session";
import { prisma } from "@/lib/db/prisma";
import { generateSequentialReceiptNumber } from "@/lib/payments/receipt";

const manualPaymentSchema = z.object({
  memberId: z.string().min(1, "Member is required"),
  feeCategoryCode: z.string().trim().min(2).max(50).optional(),
  categoryCode: z.string().trim().min(2).max(50).optional(),
  amount: z.coerce.number().positive("Amount must be positive"),
  paymentMode: z.enum(["CASH", "CHEQUE", "DD", "DEMAND_DRAFT", "BANK_TRANSFER", "UPI_MANUAL", "RAZORPAY"]).default("CASH"),
  referenceNumber: z.string().trim().max(120).optional(),
  remarks: z.string().trim().max(300).optional(),
  idempotencyKey: z.string().trim().min(8).max(120).optional(),
  paidAt: z.string().optional(),
}).refine((data) => Boolean(data.feeCategoryCode || data.categoryCode), {
  message: "Either feeCategoryCode or categoryCode must be provided",
  path: ["feeCategoryCode"],
});

export async function GET(request: Request) {
  try {
    const actor = await requirePermission(PERMISSIONS.PAYMENTS_VIEW);
    const { searchParams } = new URL(request.url);
    const filters = parseAdvancedFilters(searchParams, {
      defaultPageSize: 20,
      allowedSortFields: ["createdAt", "paidAt", "amount", "status", "paymentMode"],
      defaultSortBy: "createdAt",
      defaultSortOrder: "desc",
    });

    const statusParam = (searchParams.get("status") || filters.status)?.trim().toUpperCase() as
      | PaymentStatus
      | "ALL"
      | undefined;
    const categoryParam = (
      searchParams.get("feeCategoryCode") ||
      searchParams.get("categoryCode") ||
      filters.category
    )?.trim().toUpperCase();
    const modeParam = searchParams.get("paymentMode")?.trim().toUpperCase() as
      | PaymentMode
      | "DEMAND_DRAFT"
      | "ALL"
      | undefined;
    const format = searchParams.get("format");

    const minAmountRaw = searchParams.get("minAmount");
    const maxAmountRaw = searchParams.get("maxAmount");

    // Financial export permission check if CSV requested
    if (format === "csv") {
      if (!hasPermission(actor, PERMISSIONS.PAYMENTS_EXPORT)) {
        throw new AppError("FORBIDDEN", "Financial export requires payments:export permission.", 403);
      }
    }

    const where: Prisma.PaymentWhereInput = {};

    if (statusParam && (statusParam as string) !== "ALL") {
      where.status = statusParam as PaymentStatus;
    }

    if (categoryParam && categoryParam !== "ALL") {
      where.feeCategory = { code: categoryParam };
    }

    if (modeParam && (modeParam as string) !== "ALL") {
      where.paymentMode = (modeParam as string) === "DEMAND_DRAFT" ? "DD" : (modeParam as PaymentMode);
    }

    if (filters.startDate || filters.endDate) {
      const dateFilter = buildDateRangeFilter(filters.startDate, filters.endDate);
      if (dateFilter) {
        where.OR = [{ paidAt: dateFilter }, { createdAt: dateFilter }];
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
      const qClause = [
        { referenceNumber: { contains: q, mode: "insensitive" as const } },
        { gatewayOrderId: { contains: q, mode: "insensitive" as const } },
        { gatewayPaymentId: { contains: q, mode: "insensitive" as const } },
        { receipt: { receiptNumber: { contains: q, mode: "insensitive" as const } } },
        { member: { fullName: { contains: q, mode: "insensitive" as const } } },
        { member: { membershipNumber: { contains: q, mode: "insensitive" as const } } },
        { member: { enrollmentNumber: { contains: q, mode: "insensitive" as const } } },
      ];
      if (where.OR) {
        where.AND = [{ OR: where.OR }, { OR: qClause }];
        delete where.OR;
      } else {
        where.OR = qClause;
      }
    }

    // Handle CSV export streaming
    if (format === "csv") {
      const allRows = await prisma.payment.findMany({
        where,
        orderBy: { createdAt: "desc" },
        include: {
          member: { select: { fullName: true, membershipNumber: true, enrollmentNumber: true } },
          feeCategory: { select: { code: true, name: true } },
          receipt: { select: { receiptNumber: true, issuedAt: true } },
          adjustments: true,
          recordedBy: { select: { fullName: true } },
        },
      });

      const headers = [
        "Receipt Number",
        "Payment Date",
        "Member Name",
        "Membership Number",
        "Enrollment Number",
        "Fee Category Code",
        "Fee Category Name",
        "Payment Mode",
        "Reference Number",
        "Gross Amount (INR)",
        "Refunded Amount (INR)",
        "Net Amount (INR)",
        "Status",
        "Recorded / Cashier",
      ];

      const rows = allRows.map((p) => {
        const gross = Number(p.amount);
        const refundTotal = p.adjustments
          .filter((a) => a.type === "REFUND")
          .reduce((sum, a) => sum + Number(a.amount), 0);
        const net = Math.max(0, gross - refundTotal);

        return [
          `"${p.receipt?.receiptNumber ?? "N/A"}"`,
          `"${p.paidAt ? p.paidAt.toISOString().slice(0, 10) : p.createdAt.toISOString().slice(0, 10)}"`,
          `"${p.member.fullName.replace(/"/g, '""')}"`,
          `"${p.member.membershipNumber}"`,
          `"${p.member.enrollmentNumber}"`,
          `"${p.feeCategory.code}"`,
          `"${p.feeCategory.name.replace(/"/g, '""')}"`,
          `"${p.paymentMode}"`,
          `"${p.referenceNumber ?? p.gatewayPaymentId ?? ""}"`,
          gross.toFixed(2),
          refundTotal.toFixed(2),
          net.toFixed(2),
          `"${p.status}"`,
          `"${p.recordedBy?.fullName ?? "System / Gateway"}"`,
        ];
      });

      const csvContent = [headers.join(","), ...rows.map((r) => r.join(","))].join("\n");
      return new Response(csvContent, {
        status: 200,
        headers: {
          "Content-Type": "text/csv; charset=utf-8",
          "Content-Disposition": `attachment; filename="bams_financial_ledger_${Date.now()}.csv"`,
        },
      });
    }

    const now = new Date();
    const todayStart = new Date(now.getFullYear(), now.getMonth(), now.getDate());
    const monthStart = new Date(now.getFullYear(), now.getMonth(), 1);
    const currentFiscalYearStart =
      now.getMonth() >= 3
        ? new Date(now.getFullYear(), 3, 1)
        : new Date(now.getFullYear() - 1, 3, 1);

    const [
      total,
      payments,
      dailyAgg,
      monthlyAgg,
      yearlyAgg,
      totalAgg,
      pendingAgg,
      refundedAgg,
      categoriesGroup,
      modesGroup,
    ] = await Promise.all([
      prisma.payment.count({ where }),
      prisma.payment.findMany({
        where,
        skip: filters.skip,
        take: filters.take,
        orderBy: { [filters.sortBy]: filters.sortOrder },
        include: {
          member: {
            select: {
              id: true,
              fullName: true,
              membershipNumber: true,
              enrollmentNumber: true,
              category: { select: { name: true, code: true } },
            },
          },
          feeCategory: { select: { id: true, code: true, name: true } },
          receipt: { select: { id: true, receiptNumber: true, issuedAt: true } },
          adjustments: {
            include: { approvedBy: { select: { fullName: true } } },
          },
          recordedBy: { select: { id: true, fullName: true, email: true } },
        },
      }),
      // Daily Collection (Today)
      prisma.payment.aggregate({
        where: { status: "CAPTURED", paidAt: { gte: todayStart } },
        _sum: { amount: true },
        _count: true,
      }),
      // Monthly Collection (Current Month)
      prisma.payment.aggregate({
        where: { status: "CAPTURED", paidAt: { gte: monthStart } },
        _sum: { amount: true },
        _count: true,
      }),
      // Yearly Collection (Current Indian Fiscal Year)
      prisma.payment.aggregate({
        where: { status: "CAPTURED", paidAt: { gte: currentFiscalYearStart } },
        _sum: { amount: true },
        _count: true,
      }),
      // Total Lifetime Captured
      prisma.payment.aggregate({
        where: { status: "CAPTURED" },
        _sum: { amount: true },
        _count: true,
      }),
      // Pending Payments
      prisma.payment.aggregate({
        where: { status: { in: ["PENDING", "INITIATED"] } },
        _sum: { amount: true },
        _count: true,
      }),
      // Refunded Amount
      prisma.paymentAdjustment.aggregate({
        where: { type: "REFUND" },
        _sum: { amount: true },
        _count: true,
      }),
      // Category Breakdown
      prisma.payment.groupBy({
        by: ["feeCategoryId"],
        where: { status: "CAPTURED" },
        _sum: { amount: true },
        _count: true,
      }),
      // Payment Mode Breakdown
      prisma.payment.groupBy({
        by: ["paymentMode"],
        where: { status: "CAPTURED" },
        _sum: { amount: true },
        _count: true,
      }),
    ]);

    // Build 12-Month Monthly Trend
    const monthlyTrend: Array<{ month: string; label: string; amount: number; count: number }> = [];
    const monthNames = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
    for (let i = 11; i >= 0; i--) {
      const d = new Date(now.getFullYear(), now.getMonth() - i, 1);
      const mKey = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`;
      const mLabel = `${monthNames[d.getMonth()]} ${d.getFullYear()}`;
      monthlyTrend.push({ month: mKey, label: mLabel, amount: 0, count: 0 });
    }

    const pastYearStart = new Date(now.getFullYear(), now.getMonth() - 11, 1);
    const pastYearPayments = await prisma.payment.findMany({
      where: { status: "CAPTURED", paidAt: { gte: pastYearStart } },
      select: { amount: true, paidAt: true },
    });

    pastYearPayments.forEach((p) => {
      if (p.paidAt) {
        const pKey = `${p.paidAt.getFullYear()}-${String(p.paidAt.getMonth() + 1).padStart(2, "0")}`;
        const found = monthlyTrend.find((m) => m.month === pKey);
        if (found) {
          found.amount += Number(p.amount);
          found.count += 1;
        }
      }
    });

    // Hydrate categories for breakdown
    const allCategories = await prisma.feeCategory.findMany({ select: { id: true, code: true, name: true } });
    const catMap = new Map(allCategories.map((c) => [c.id, c]));

    const categoryBreakdown = categoriesGroup.map((cg) => {
      const cat = catMap.get(cg.feeCategoryId);
      return {
        categoryId: cg.feeCategoryId,
        code: cat?.code ?? "OTHER",
        name: cat?.name ?? "General Association Fees",
        amount: Number(cg._sum.amount ?? 0),
        count: cg._count,
      };
    });

    const paymentMethodBreakdown = modesGroup.map((mg) => ({
      mode: mg.paymentMode,
      amount: Number(mg._sum.amount ?? 0),
      count: mg._count,
    }));

    const metrics = {
      dailyCollection: Number(dailyAgg._sum.amount ?? 0),
      dailyCount: dailyAgg._count,
      monthlyCollection: Number(monthlyAgg._sum.amount ?? 0),
      monthlyCount: monthlyAgg._count,
      yearlyCollection: Number(yearlyAgg._sum.amount ?? 0),
      yearlyCount: yearlyAgg._count,
      totalCollection: Number(totalAgg._sum.amount ?? 0),
      totalCount: totalAgg._count,
      pendingAmount: Number(pendingAgg._sum.amount ?? 0),
      pendingCount: pendingAgg._count,
      refundedAmount: Number(refundedAgg._sum.amount ?? 0),
      refundedCount: refundedAgg._count,
      categoryBreakdown,
      paymentMethodBreakdown,
      monthlyTrend,
    };

    return apiSuccess({ payments, metrics }, 200, buildAdvancedPaginationMeta(total, filters.page, filters.pageSize));
  } catch (error) {
    return handleApiError(error);
  }
}

export async function POST(request: Request) {
  try {
    const actor = await requirePermission(PERMISSIONS.PAYMENTS_CREATE);
    const { ipAddress, userAgent } = getRequestClientMeta(request);
    const data = manualPaymentSchema.parse(await request.json());
    const idempotencyKey = data.idempotencyKey ?? randomUUID();

    const existing = await prisma.payment.findUnique({
      where: { idempotencyKey },
      include: {
        receipt: true,
        member: { select: { fullName: true, membershipNumber: true } },
        feeCategory: true,
      },
    });
    if (existing) {
      return apiSuccess({ payment: existing, receipt: existing.receipt, idempotent: true });
    }

    const resolvedCategoryCode = (data.feeCategoryCode || data.categoryCode)!.toUpperCase();
    const [member, feeCategory] = await Promise.all([
      prisma.member.findFirst({
        where: { id: data.memberId, deletedAt: null },
        include: { category: true },
      }),
      prisma.feeCategory.findUnique({ where: { code: resolvedCategoryCode } }),
    ]);

    if (!member) throw new AppError("MEMBER_NOT_FOUND", "Member not found.", 404);
    if (!feeCategory) throw new AppError("INVALID_FEE_CATEGORY", "Fee category not found.", 404);

    const paymentMode = data.paymentMode === "DEMAND_DRAFT" ? "DD" : data.paymentMode;
    const paidAtDate = data.paidAt ? new Date(data.paidAt) : new Date();

    const result = await prisma.$transaction(async (tx) => {
      const payment = await tx.payment.create({
        data: {
          memberId: member.id,
          feeCategoryId: feeCategory.id,
          amount: data.amount.toFixed(2),
          currency: "INR",
          paymentMode,
          status: "CAPTURED",
          idempotencyKey,
          referenceNumber: data.referenceNumber ?? null,
          remarks: data.remarks ?? null,
          paidAt: paidAtDate,
          recordedById: actor.userId,
        },
        include: {
          feeCategory: true,
          member: {
            select: {
              fullName: true,
              membershipNumber: true,
              enrollmentNumber: true,
              category: { select: { name: true } },
            },
          },
        },
      });

      const receiptNumber = await generateSequentialReceiptNumber(tx, paidAtDate);

      const receipt = await tx.receipt.create({
        data: {
          receiptNumber,
          paymentId: payment.id,
          memberId: member.id,
          amount: payment.amount,
          currency: "INR",
          issuedAt: paidAtDate,
          snapshotJson: {
            receiptNumber,
            memberName: member.fullName,
            membershipNumber: member.membershipNumber,
            enrollmentNumber: member.enrollmentNumber,
            feeCategory: feeCategory.name,
            paymentMode,
            referenceNumber: data.referenceNumber ?? null,
            amount: String(payment.amount),
            recordedBy: actor.fullName,
          },
        },
      });

      return { payment, receipt };
    });

    // Notify member if user account is linked
    if (member.userId) {
      await prisma.notification.create({
        data: {
          userId: member.userId,
          channel: "IN_APP",
          templateCode: "PAYMENT_SUCCESS",
          title: `Payment Confirmed: ${result.receipt.receiptNumber}`,
          message: `Official Receipt ${result.receipt.receiptNumber} issued for INR ${Number(data.amount).toFixed(2)} (${feeCategory.name}). Cleared via ${paymentMode}.`,
          dedupeKey: `receipt-${result.receipt.id}`,
        },
      });
    }

    await recordAuditLog({
      actorId: actor.userId,
      action: "PAYMENT_RECORDED_MANUAL",
      entityType: "Payment",
      entityId: result.payment.id,
      ipAddress,
      userAgent,
      details: {
        receiptNumber: result.receipt.receiptNumber,
        amount: data.amount,
        mode: paymentMode,
        memberId: member.id,
        category: feeCategory.code,
      },
    });

    return apiSuccess(result, 201);
  } catch (error) {
    return handleApiError(error);
  }
}
