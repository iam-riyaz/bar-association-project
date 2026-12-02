import Link from "next/link";
import { SectionHeader } from "@/components/ui";
import { ROUTES } from "@/config/routes";
import { requireMemberPageSession } from "@/lib/auth/page-guard";
import { prisma } from "@/lib/db/prisma";
import { MemberPaymentsClient, MemberPaymentItem } from "@/components/member/MemberPaymentsClient";

export const dynamic = "force-dynamic";

export default async function MemberPaymentsPage() {
  const session = await requireMemberPageSession(ROUTES.MEMBER.PAYMENTS);

  const member = await prisma.member.findUnique({
    where: { id: session.memberId },
    include: {
      category: true,
    },
  });

  if (!member) {
    return (
      <main className="mx-auto max-w-4xl px-4 py-12 sm:px-6">
        <div className="rounded-lg border border-rose-200 bg-white p-6 text-center">
          <p className="text-sm font-semibold text-rose-700">Advocate member profile not found.</p>
        </div>
      </main>
    );
  }

  // Fetch payments & fee schedules
  const [paymentsRaw, feeStructuresRaw, renewalFeeStructure] = await Promise.all([
    prisma.payment.findMany({
      where: { memberId: member.id },
      orderBy: { createdAt: "desc" },
      include: {
        feeCategory: { select: { code: true, name: true } },
        receipt: { select: { id: true, receiptNumber: true, issuedAt: true } },
        adjustments: {
          select: { type: true, amount: true, reason: true },
          orderBy: { createdAt: "desc" },
        },
      },
    }),
    prisma.feeStructure.findMany({
      where: { isActive: true },
      include: {
        feeCategory: { select: { code: true, name: true } },
        membershipCategory: { select: { code: true, name: true } },
      },
      orderBy: { effectiveFrom: "desc" },
    }),
    prisma.feeStructure.findFirst({
      where: {
        isActive: true,
        feeCategory: { code: { in: ["RENEWAL", "ANNUAL_MEMBERSHIP"] } },
      },
      orderBy: { effectiveFrom: "desc" },
    }),
  ]);

  // Compute dues
  const now = new Date();
  let isOverdue = false;
  let dueAmount = 0;

  if (member.category.code !== "LIFE") {
    if (!member.validUntil || new Date(member.validUntil) < now) {
      isOverdue = true;
      const baseFee = renewalFeeStructure ? Number(renewalFeeStructure.amount) : 2500;
      let latePenalty = 0;
      if (member.validUntil) {
        const diffDays = Math.floor((now.getTime() - new Date(member.validUntil).getTime()) / (1000 * 60 * 60 * 24));
        if (diffDays > 30) {
          latePenalty = Math.min(2000, Math.floor(diffDays / 30) * 200);
        }
      }
      dueAmount = baseFee + latePenalty;
    }
  }

  const payments: MemberPaymentItem[] = paymentsRaw.map((p) => ({
    id: p.id,
    amount: Number(p.amount),
    currency: p.currency,
    status: p.status,
    paymentMode: p.paymentMode,
    referenceNumber: p.referenceNumber,
    paidAt: p.paidAt ? p.paidAt.toISOString() : null,
    createdAt: p.createdAt.toISOString(),
    feeCategory: p.feeCategory,
    receipt: p.receipt
      ? {
          id: p.receipt.id,
          receiptNumber: p.receipt.receiptNumber,
          issuedAt: p.receipt.issuedAt.toISOString(),
        }
      : null,
    adjustments: p.adjustments.map((a) => ({
      type: a.type,
      amount: Number(a.amount),
      reason: a.reason,
    })),
  }));

  const activeFeeSchedules = feeStructuresRaw.map((st) => ({
    id: st.id,
    amount: Number(st.amount),
    effectiveFrom: st.effectiveFrom.toISOString(),
    feeCategory: st.feeCategory,
    membershipCategory: st.membershipCategory,
  }));

  return (
    <main className="mx-auto max-w-6xl px-4 py-8 sm:px-6 lg:px-8 space-y-6">
      <SectionHeader
        eyebrow="Account & Fees"
        title="Payments & Official Receipts"
        description={`Advocate: ${member.fullName} (${member.membershipNumber})${
          member.enrollmentNumber ? ` · Bar Council Reg: ${member.enrollmentNumber}` : ""
        }`}
        actions={
          <Link
            href={ROUTES.MEMBER.RENEWALS}
            className="inline-flex h-9 items-center rounded-lg border border-[#E2E7EE] bg-white px-3.5 text-xs font-medium text-[#202631] transition hover:border-[#3979D5]/40 hover:bg-[#EAF1FC]"
          >
            Go to Renewal Desk &rarr;
          </Link>
        }
      />

      <MemberPaymentsClient
        member={{
          id: member.id,
          fullName: member.fullName,
          membershipNumber: member.membershipNumber,
          enrollmentNumber: member.enrollmentNumber,
          status: member.status,
          validUntil: member.validUntil ? member.validUntil.toISOString() : null,
          category: {
            code: member.category.code,
            name: member.category.name,
          },
        }}
        payments={payments}
        activeFeeSchedules={activeFeeSchedules}
        dueAmount={dueAmount}
        isOverdue={isOverdue}
      />
    </main>
  );
}
