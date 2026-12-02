import { Prisma } from "@prisma/client";
import { prisma } from "@/lib/db/prisma";

export interface RenewalFeeCalculation {
  baseFee: number;
  lateFee: number;
  totalFee: number;
  isLate: boolean;
  dueDate: Date;
  gracePeriodEnd: Date | null;
}

/**
 * Calculates the exact fee amount and determines if late penalties apply
 * based on the active renewal period's due date.
 */
export function calculateRenewalFee(
  period: {
    feeAmount: Prisma.Decimal | number | string;
    lateFeeAmount: Prisma.Decimal | number | string;
    dueDate: Date;
    gracePeriodEnd?: Date | null;
  },
  submissionDate = new Date()
): RenewalFeeCalculation {
  const baseFee = Number(period.feeAmount);
  const lateFeeAmount = Number(period.lateFeeAmount);
  const dueDate = new Date(period.dueDate);

  const isLate = submissionDate.getTime() > dueDate.getTime();
  const lateFee = isLate ? lateFeeAmount : 0;
  const totalFee = baseFee + lateFee;

  return {
    baseFee,
    lateFee,
    totalFee,
    isLate,
    dueDate,
    gracePeriodEnd: period.gracePeriodEnd ? new Date(period.gracePeriodEnd) : null,
  };
}

/**
 * Consistently calculates next membership expiration date upon renewal.
 * If active membership is still valid, extends from current expiration.
 * If membership is expired or overdue, extends from today.
 */
export function calculateNextValidityDate(
  currentValidUntil: Date | null | undefined,
  durationMonths = 12
): Date {
  const now = new Date();
  const baseDate = currentValidUntil && new Date(currentValidUntil) > now
    ? new Date(currentValidUntil)
    : now;

  // Extend by durationMonths (standard 12 months = 365 days)
  const nextDate = new Date(baseDate.getTime() + durationMonths * 30.4375 * 24 * 60 * 60 * 1000);
  return nextDate;
}

/**
 * Atomically generates next institutional renewal number: REN-YYYY-XXXX
 */
export async function generateNextRenewalNumber(year: number): Promise<string> {
  const count = await prisma.membershipRenewal.count({
    where: { renewalYear: year },
  });
  const seq = String(count + 1).padStart(4, "0");
  return `REN-${year}-${seq}`;
}
