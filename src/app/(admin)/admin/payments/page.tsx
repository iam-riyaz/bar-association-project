import Link from "next/link";
import { AccessDeniedView } from "@/components/shared/AccessDeniedView";
import { SectionHeader } from "@/components/ui";
import { ROUTES } from "@/config/routes";
import { checkAdminPagePermission } from "@/lib/auth/page-guard";
import { PERMISSIONS } from "@/lib/auth/permissions";
import { prisma } from "@/lib/db/prisma";
import { FinancialDashboardClient, FinancialMetrics, PaymentRow, OutstandingDueMember } from "@/components/admin/payments/FinancialDashboardClient";

export const dynamic = "force-dynamic";

export default async function AdminPaymentsPage() {
  const guard = await checkAdminPagePermission(
    [PERMISSIONS.PAYMENTS_VIEW, PERMISSIONS.FEES_MANAGE],
    ROUTES.ADMIN.PAYMENTS
  );
  if (!guard.allowed) {
    return (
      <AccessDeniedView
        reason={guard.reason}
        userRole={guard.reason === "forbidden_portal" ? guard.userRole : guard.session.role}
        requiredPermissions={guard.reason === "missing_permission" ? guard.required : []}
      />
    );
  }

  const now = new Date();
  const startOfToday = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const startOfMonth = new Date(now.getFullYear(), now.getMonth(), 1);

  // Financial Year (starts April 1)
  const fyYear = now.getMonth() >= 3 ? now.getFullYear() : now.getFullYear() - 1;
  const startOfYear = new Date(fyYear, 3, 1);

  // Prefetch data in parallel
  const [
    totalPaymentsCount,
    rawPayments,
    dailySum,
    monthlySum,
    yearlySum,
    totalCapturedSum,
    pendingSum,
    adjustmentsSum,
    allCaptured,
    feeCategories,
    activeFeeStructure,
    potentialDueMembers,
  ] = await Promise.all([
    prisma.payment.count(),
    prisma.payment.findMany({
      take: 10,
      skip: 0,
      orderBy: { createdAt: "desc" },
      include: {
        member: {
          select: {
            id: true,
            fullName: true,
            membershipNumber: true,
            enrollmentNumber: true,
            mobile: true,
          },
        },
        feeCategory: { select: { id: true, code: true, name: true } },
        feeStructure: { select: { id: true, amount: true } },
        receipt: { select: { id: true, receiptNumber: true, issuedAt: true } },
        adjustments: {
          select: { id: true, type: true, amount: true, reason: true, createdAt: true },
          orderBy: { createdAt: "desc" },
        },
        recordedBy: { select: { id: true, fullName: true, email: true } },
      },
    }),
    prisma.payment.aggregate({
      where: { status: "CAPTURED", createdAt: { gte: startOfToday } },
      _sum: { amount: true },
    }),
    prisma.payment.aggregate({
      where: { status: "CAPTURED", createdAt: { gte: startOfMonth } },
      _sum: { amount: true },
    }),
    prisma.payment.aggregate({
      where: { status: "CAPTURED", createdAt: { gte: startOfYear } },
      _sum: { amount: true },
    }),
    prisma.payment.aggregate({
      where: { status: "CAPTURED" },
      _sum: { amount: true },
    }),
    prisma.payment.aggregate({
      where: { status: { in: ["PENDING", "INITIATED"] } },
      _sum: { amount: true },
    }),
    prisma.paymentAdjustment.aggregate({
      where: { type: "REFUND" },
      _sum: { amount: true },
    }),
    prisma.payment.findMany({
      where: { status: "CAPTURED" },
      select: {
        amount: true,
        paymentMode: true,
        createdAt: true,
        feeCategory: { select: { code: true, name: true } },
      },
    }),
    prisma.feeCategory.findMany({
      orderBy: { code: "asc" },
      include: {
        structures: {
          orderBy: { effectiveFrom: "desc" },
          include: { membershipCategory: { select: { code: true, name: true } } },
        },
      },
    }),
    prisma.feeStructure.findFirst({
      where: {
        isActive: true,
        feeCategory: { code: { in: ["RENEWAL", "ANNUAL_MEMBERSHIP"] } },
      },
      orderBy: { effectiveFrom: "desc" },
    }),
    prisma.member.findMany({
      where: {
        status: { in: ["ACTIVE", "EXPIRED", "SUSPENDED"] },
        category: { code: { not: "LIFE" } },
      },
      select: {
        id: true,
        fullName: true,
        membershipNumber: true,
        enrollmentNumber: true,
        mobile: true,
        status: true,
        validUntil: true,
        category: { select: { code: true, name: true } },
      },
    }),
  ]);

  // Aggregate breakdown
  const paymentMethodBreakdown: Record<string, { count: number; total: number }> = {};
  const categoryBreakdown: Record<string, { count: number; total: number }> = {};

  allCaptured.forEach((p) => {
    const mode = p.paymentMode || "OTHER";
    if (!paymentMethodBreakdown[mode]) paymentMethodBreakdown[mode] = { count: 0, total: 0 };
    paymentMethodBreakdown[mode].count += 1;
    paymentMethodBreakdown[mode].total += Number(p.amount);

    const catName = p.feeCategory?.code || "UNCLASSIFIED";
    if (!categoryBreakdown[catName]) categoryBreakdown[catName] = { count: 0, total: 0 };
    categoryBreakdown[catName].count += 1;
    categoryBreakdown[catName].total += Number(p.amount);
  });

  // 12-Month trend
  const monthlyTrend: Array<{ month: string; amount: number; count: number }> = [];
  for (let i = 11; i >= 0; i--) {
    const d = new Date(now.getFullYear(), now.getMonth() - i, 1);
    const mStr = d.toLocaleDateString("en-IN", { month: "short", year: "2-digit" });
    const nextD = new Date(d.getFullYear(), d.getMonth() + 1, 1);

    const matchTxs = allCaptured.filter(
      (tx) => tx.createdAt >= d && tx.createdAt < nextD
    );
    const mSum = matchTxs.reduce((sum, tx) => sum + Number(tx.amount), 0);
    monthlyTrend.push({ month: mStr, amount: mSum, count: matchTxs.length });
  }

  const standardFeeAmount = activeFeeStructure ? Number(activeFeeStructure.amount) : 2500;

  // Compute Outstanding Dues
  const overdueMembersList: OutstandingDueMember[] = [];
  potentialDueMembers.forEach((m) => {
    let isOverdue = false;
    let daysOverdue = 0;
    if (m.validUntil) {
      const vDate = new Date(m.validUntil);
      if (vDate < now) {
        isOverdue = true;
        daysOverdue = Math.floor((now.getTime() - vDate.getTime()) / (1000 * 60 * 60 * 24));
      }
    } else {
      isOverdue = true;
      daysOverdue = 30;
    }

    if (isOverdue) {
      const latePenalty = daysOverdue > 30 ? Math.min(2000, Math.floor(daysOverdue / 30) * 200) : 0;
      const totalDue = standardFeeAmount + latePenalty;
      overdueMembersList.push({
        id: m.id,
        fullName: m.fullName,
        membershipNumber: m.membershipNumber,
        enrollmentNumber: m.enrollmentNumber,
        mobile: m.mobile,
        status: m.status,
        category: m.category,
        validUntil: m.validUntil ? m.validUntil.toISOString() : null,
        daysOverdue,
        standardFee: standardFeeAmount,
        latePenalty,
        totalDue,
      });
    }
  });

  const aggregateDues = overdueMembersList.reduce((sum, m) => sum + m.totalDue, 0);

  const initialMetrics: FinancialMetrics = {
    dailyCollection: Number(dailySum._sum.amount || 0),
    monthlyCollection: Number(monthlySum._sum.amount || 0),
    yearlyCollection: Number(yearlySum._sum.amount || 0),
    totalCollection: Number(totalCapturedSum._sum.amount || 0),
    pendingAmount: Number(pendingSum._sum.amount || 0),
    refundedAmount: Number(adjustmentsSum._sum.amount || 0),
    paymentMethodBreakdown,
    categoryBreakdown,
    monthlyTrend,
  };

  const formattedPayments: PaymentRow[] = rawPayments.map((p) => ({
    id: p.id,
    memberId: p.memberId,
    amount: Number(p.amount),
    currency: p.currency,
    status: p.status,
    paymentMode: p.paymentMode,
    gatewayOrderId: p.gatewayOrderId,
    gatewayPaymentId: p.gatewayPaymentId,
    referenceNumber: p.referenceNumber,
    paidAt: p.paidAt ? p.paidAt.toISOString() : null,
    createdAt: p.createdAt.toISOString(),
    member: p.member,
    feeCategory: p.feeCategory,
    feeStructure: p.feeStructure ? { id: p.feeStructure.id, amount: Number(p.feeStructure.amount) } : null,
    receipt: p.receipt
      ? {
          id: p.receipt.id,
          receiptNumber: p.receipt.receiptNumber,
          issuedAt: p.receipt.issuedAt.toISOString(),
        }
      : null,
    adjustments: p.adjustments.map((a) => ({
      id: a.id,
      type: a.type,
      amount: Number(a.amount),
      reason: a.reason,
      createdAt: a.createdAt.toISOString(),
    })),
    recordedBy: p.recordedBy,
  }));

  const formattedFeeCategories = feeCategories.map((cat) => ({
    id: cat.id,
    code: cat.code,
    name: cat.name,
    structures: cat.structures.map((st) => ({
      id: st.id,
      amount: Number(st.amount),
      membershipCategory: st.membershipCategory,
      effectiveFrom: st.effectiveFrom.toISOString(),
      effectiveUntil: st.effectiveUntil ? st.effectiveUntil.toISOString() : null,
      isActive: st.isActive,
    })),
  }));

  const initialPagination = {
    page: 1,
    pageSize: 10,
    total: totalPaymentsCount,
    totalPages: Math.ceil(totalPaymentsCount / 10) || 1,
  };

  const initialDues = {
    summary: {
      totalOverdueMembers: overdueMembersList.length,
      aggregateDuesAmount: aggregateDues,
      activeFeeAmount: standardFeeAmount,
    },
    members: overdueMembersList.slice(0, 20),
    pagination: {
      page: 1,
      pageSize: 20,
      total: overdueMembersList.length,
      totalPages: Math.ceil(overdueMembersList.length / 20) || 1,
    },
  };

  return (
    <main className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8 space-y-6">
      <SectionHeader
        eyebrow="Treasury Division"
        title="Accounting, Payments & Fee Schedules"
        actions={
          <Link
            href={ROUTES.ADMIN.RENEWALS}
            className="inline-flex h-9 items-center rounded-lg border border-[#E2E7EE] bg-white px-3.5 text-xs font-medium text-[#202631] transition hover:border-[#3979D5]/40 hover:bg-[#EAF1FC]"
          >
            Renewals Center &rarr;
          </Link>
        }
      />

      {/* Main Financial Management Client */}
      <FinancialDashboardClient
        initialPayments={formattedPayments}
        initialPagination={initialPagination}
        initialMetrics={initialMetrics}
        initialFeeCategories={formattedFeeCategories}
        initialDues={initialDues}
      />
    </main>
  );
}
