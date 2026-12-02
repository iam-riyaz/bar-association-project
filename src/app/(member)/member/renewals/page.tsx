import Link from "next/link";
import { SectionHeader } from "@/components/ui";
import { ROUTES } from "@/config/routes";
import { requireMemberPageSession } from "@/lib/auth/page-guard";
import { prisma } from "@/lib/db/prisma";
import { computeRenewalStatus } from "@/lib/members/helpers";
import { calculateRenewalFee } from "@/lib/renewals/helpers";
import { MemberRenewalClient, type MemberRenewalData } from "@/components/member/MemberRenewalClient";

export const dynamic = "force-dynamic";

export default async function MemberRenewalsPage() {
  const session = await requireMemberPageSession(ROUTES.MEMBER.RENEWALS);

  const member = await prisma.member.findUnique({
    where: { id: session.memberId },
    include: {
      category: true,
      idCards: { where: { status: "ACTIVE" }, take: 1 },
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

  const { renewalStatus, daysUntilExpiry } = computeRenewalStatus(member);
  const currentYear = new Date().getFullYear();

  // Active Renewal Period
  const activePeriod = await prisma.renewalPeriod.findFirst({
    where: { isActive: true },
    orderBy: { year: "desc" },
  });

  const feeBreakdown = activePeriod
    ? calculateRenewalFee(activePeriod)
    : {
        baseFee: 1200,
        lateFee: 0,
        totalFee: 1200,
        isLate: false,
        dueDate: new Date(`${currentYear}-03-31T23:59:59Z`),
        gracePeriodEnd: null,
      };

  // Pending Renewal
  const pendingRenewal = await prisma.membershipRenewal.findFirst({
    where: {
      memberId: member.id,
      deletedAt: null,
      status: { in: ["PENDING", "UNDER_REVIEW", "PAYMENT_PENDING"] },
    },
    include: {
      payment: { include: { receipt: true } },
      documents: {
        select: { id: true, fileName: true, verificationStatus: true },
      },
    },
    orderBy: { createdAt: "desc" },
  });

  // Past Renewals
  const pastRenewals = await prisma.membershipRenewal.findMany({
    where: {
      memberId: member.id,
      deletedAt: null,
    },
    include: {
      payment: { include: { receipt: true } },
      reviewedBy: { select: { fullName: true } },
    },
    orderBy: { createdAt: "desc" },
    take: 10,
  });

  // Prepare serialized initial data
  const initialData = {
    member: {
      id: member.id,
      fullName: member.fullName,
      membershipNumber: member.membershipNumber,
      category: member.category.name,
      categoryCode: member.category.code,
      status: member.status,
      validUntil: member.validUntil ? member.validUntil.toISOString() : null,
      renewalStatus,
      daysUntilExpiry,
      isLifetime: member.category.code === "LIFE" || !member.validUntil,
    },
    activePeriod: activePeriod
      ? {
          id: activePeriod.id,
          title: activePeriod.title,
          year: activePeriod.year,
          dueDate: activePeriod.dueDate.toISOString(),
          gracePeriodEnd: activePeriod.gracePeriodEnd ? activePeriod.gracePeriodEnd.toISOString() : null,
          feeAmount: Number(activePeriod.feeAmount),
          lateFeeAmount: Number(activePeriod.lateFeeAmount),
        }
      : null,
    feeBreakdown: {
      baseFee: feeBreakdown.baseFee,
      lateFee: feeBreakdown.lateFee,
      totalFee: feeBreakdown.totalFee,
      isLate: feeBreakdown.isLate,
      dueDate: feeBreakdown.dueDate.toISOString(),
      gracePeriodEnd: feeBreakdown.gracePeriodEnd ? feeBreakdown.gracePeriodEnd.toISOString() : null,
    },
    pendingRenewal: pendingRenewal
      ? {
          id: pendingRenewal.id,
          renewalNumber: pendingRenewal.renewalNumber,
          renewalYear: pendingRenewal.renewalYear,
          currentValidUntil: pendingRenewal.currentValidUntil
            ? pendingRenewal.currentValidUntil.toISOString()
            : null,
          requestedValidUntil: pendingRenewal.requestedValidUntil
            ? pendingRenewal.requestedValidUntil.toISOString()
            : null,
          status: pendingRenewal.status,
          amount: Number(pendingRenewal.amount),
          lateFee: Number(pendingRenewal.lateFee),
          declarationSigned: pendingRenewal.declarationSigned,
          activePracticeProof: pendingRenewal.activePracticeProof,
          chamberOrOffice: pendingRenewal.chamberOrOffice,
          contactMobile: pendingRenewal.contactMobile,
          contactEmail: pendingRenewal.contactEmail,
          rejectionReason: pendingRenewal.rejectionReason,
          reviewRemarks: pendingRenewal.reviewRemarks,
          createdAt: pendingRenewal.createdAt.toISOString(),
          payment: pendingRenewal.payment
            ? {
                id: pendingRenewal.payment.id,
                amount: Number(pendingRenewal.payment.amount),
                paymentMode: pendingRenewal.payment.paymentMode,
                status: pendingRenewal.payment.status,
                receipt: pendingRenewal.payment.receipt
                  ? {
                      id: pendingRenewal.payment.receipt.id,
                      receiptNumber: pendingRenewal.payment.receipt.receiptNumber,
                      issuedAt: pendingRenewal.payment.receipt.issuedAt.toISOString(),
                    }
                  : null,
              }
            : null,
          documents: pendingRenewal.documents,
        }
      : null,
    pastRenewals: pastRenewals.map((r) => ({
      id: r.id,
      renewalNumber: r.renewalNumber,
      renewalYear: r.renewalYear,
      status: r.status,
      amount: Number(r.amount),
      lateFee: Number(r.lateFee),
      currentValidUntil: r.currentValidUntil ? r.currentValidUntil.toISOString() : null,
      requestedValidUntil: r.requestedValidUntil ? r.requestedValidUntil.toISOString() : null,
      createdAt: r.createdAt.toISOString(),
      payment: r.payment
        ? {
            id: r.payment.id,
            amount: Number(r.payment.amount),
            paymentMode: r.payment.paymentMode,
            receipt: r.payment.receipt
              ? {
                  receiptNumber: r.payment.receipt.receiptNumber,
                  issuedAt: r.payment.receipt.issuedAt.toISOString(),
                }
              : null,
          }
        : null,
      reviewedBy: r.reviewedBy,
    })),
  };

  return (
    <main className="mx-auto max-w-5xl space-y-6 px-4 py-8 sm:px-6">
      <SectionHeader
        eyebrow="Subscription Desk"
        title="Membership Renewal Desk"
        actions={
          <Link
            href={ROUTES.MEMBER.DOCUMENTS}
            className="inline-flex h-9 items-center rounded-lg border border-[#E2E7EE] bg-white px-3.5 text-xs font-medium text-[#202631] transition hover:border-[#3979D5]/40 hover:bg-[#EAF1FC]"
          >
            Manage Documents &rarr;
          </Link>
        }
      />

      <MemberRenewalClient initialData={initialData as unknown as MemberRenewalData} />
    </main>
  );
}
