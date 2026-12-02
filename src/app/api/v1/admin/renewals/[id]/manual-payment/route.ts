import { PaymentMode } from "@prisma/client";
import { apiSuccess, AppError, handleApiError } from "@/lib/api/response";
import { getRequestClientMeta } from "@/lib/api/pagination";
import { PERMISSIONS } from "@/lib/auth/permissions";
import { recordAuditLog, requirePermission } from "@/lib/auth/session";
import { prisma } from "@/lib/db/prisma";
import { generateSequentialReceiptNumber } from "@/lib/payments/receipt";

export async function POST(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const actor = await requirePermission(PERMISSIONS.PAYMENTS_CREATE);
    const { id } = await context.params;
    const { ipAddress, userAgent } = getRequestClientMeta(request);
    const body = await request.json();

    const paymentMode = String(body.paymentMode ?? "CASH").toUpperCase() as PaymentMode;
    const referenceNumber = body.referenceNumber?.toString().trim();
    const remarks = body.remarks?.toString().trim();

    const renewal = await prisma.membershipRenewal.findFirst({
      where: { id, deletedAt: null },
      include: {
        member: { select: { id: true, fullName: true, membershipNumber: true } },
        payment: true,
      },
    });

    if (!renewal) {
      throw new AppError("RENEWAL_NOT_FOUND", "Renewal application not found.", 404);
    }

    if (renewal.paymentId || renewal.payment?.status === "CAPTURED") {
      throw new AppError("ALREADY_PAID", "Payment has already been recorded for this renewal application.", 409);
    }

    const totalAmount = Number(renewal.amount) + Number(renewal.lateFee);

    // Get or create RENEWAL fee category
    const feeCategory = await prisma.feeCategory.upsert({
      where: { code: "RENEWAL" },
      update: {},
      create: {
        code: "RENEWAL",
        name: "Membership Renewal Fee",
        description: "Annual subscription renewal fee",
      },
    });

    const result = await prisma.$transaction(async (tx) => {
      // 1. Create Payment
      const payment = await tx.payment.create({
        data: {
          memberId: renewal.memberId,
          feeCategoryId: feeCategory.id,
          amount: totalAmount,
          currency: "INR",
          paymentMode,
          status: "CAPTURED",
          idempotencyKey: `manual-pay-ren-${renewal.id}-${Date.now()}`,
          referenceNumber: referenceNumber || `MANUAL-${Date.now()}`,
          remarks: remarks || `Manual ${paymentMode} payment recorded by ${actor.fullName}`,
          paidAt: new Date(),
          recordedById: actor.userId,
        },
      });

      // 2. Generate Receipt
      const receiptNumber = await generateSequentialReceiptNumber(tx);

      const receipt = await tx.receipt.create({
        data: {
          receiptNumber,
          paymentId: payment.id,
          memberId: renewal.memberId,
          amount: totalAmount,
          currency: "INR",
          snapshotJson: {
            renewalNumber: renewal.renewalNumber,
            renewalYear: renewal.renewalYear,
            memberName: renewal.member.fullName,
            membershipNumber: renewal.member.membershipNumber,
            baseAmount: Number(renewal.amount),
            lateFee: Number(renewal.lateFee),
            totalAmount,
            paidAt: new Date().toISOString(),
            paymentMode,
            recordedBy: actor.fullName,
            referenceNumber,
          },
        },
      });

      // 3. Link Payment to Renewal
      const updatedRenewal = await tx.membershipRenewal.update({
        where: { id: renewal.id },
        data: {
          paymentId: payment.id,
          status: renewal.status === "PENDING" ? "UNDER_REVIEW" : renewal.status,
        },
        include: {
          payment: { include: { receipt: true } },
          member: true,
        },
      });

      return { payment, receipt, renewal: updatedRenewal };
    });

    await recordAuditLog({
      actorId: actor.userId,
      action: "PAYMENT_RECORDED_MANUAL",
      entityType: "Payment",
      entityId: result.payment.id,
      ipAddress,
      userAgent,
      details: {
        renewalNumber: renewal.renewalNumber,
        receiptNumber: result.receipt.receiptNumber,
        amount: totalAmount,
        paymentMode,
      },
    });

    return apiSuccess(result, 201);
  } catch (error) {
    return handleApiError(error);
  }
}
