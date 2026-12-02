import { z } from "zod";
import { apiSuccess, AppError, handleApiError } from "@/lib/api/response";
import { getRequestClientMeta } from "@/lib/api/pagination";
import { recordAuditLog, requireMemberAuth } from "@/lib/auth/session";
import { prisma } from "@/lib/db/prisma";
import { paymentGateway } from "@/lib/payments/razorpay";
import { generateSequentialReceiptNumber } from "@/lib/payments/receipt";

const verifySchema = z.object({
  gatewayOrderId: z.string().min(5),
  gatewayPaymentId: z.string().min(5),
  gatewaySignature: z.string().min(10),
});

export async function POST(request: Request) {
  try {
    const session = await requireMemberAuth();
    const { ipAddress, userAgent } = getRequestClientMeta(request);
    const data = verifySchema.parse(await request.json());

    const payment = await prisma.payment.findUnique({
      where: { gatewayOrderId: data.gatewayOrderId },
      include: {
        member: true,
        feeCategory: true,
        receipt: true,
      },
    });

    if (!payment || payment.memberId !== session.memberId) {
      throw new AppError("PAYMENT_NOT_FOUND", "Payment order not found.", 404);
    }

    if (payment.status === "CAPTURED" && payment.receipt) {
      return apiSuccess({ payment, receipt: payment.receipt, idempotent: true });
    }

    // Cryptographic signature verification — never trust client status alone
    const isValid = paymentGateway.verifySignature({
      providerOrderId: data.gatewayOrderId,
      providerPaymentId: data.gatewayPaymentId,
      signature: data.gatewaySignature,
    });

    if (!isValid) {
      await prisma.payment.update({
        where: { id: payment.id },
        data: { status: "FAILED", remarks: "Invalid payment signature" },
      });
      throw new AppError("INVALID_PAYMENT_SIGNATURE", "Payment signature verification failed.", 400);
    }

    const result = await prisma.$transaction(async (tx) => {
      const updatedPayment = await tx.payment.update({
        where: { id: payment.id },
        data: {
          status: "CAPTURED",
          gatewayPaymentId: data.gatewayPaymentId,
          gatewaySignature: data.gatewaySignature,
          paidAt: new Date(),
        },
      });

      const receiptNumber = await generateSequentialReceiptNumber(tx);

      const receipt = await tx.receipt.create({
        data: {
          receiptNumber,
          paymentId: payment.id,
          memberId: payment.memberId,
          amount: payment.amount,
          currency: payment.currency,
          snapshotJson: {
            receiptNumber,
            memberName: payment.member.fullName,
            membershipNumber: payment.member.membershipNumber,
            feeCategory: payment.feeCategory.name,
            paymentMode: payment.paymentMode,
            gatewayPaymentId: data.gatewayPaymentId,
            amount: String(payment.amount),
            currency: payment.currency,
          },
        },
      });

      await tx.notification.create({
        data: {
          userId: session.userId,
          channel: "IN_APP",
          templateCode: "PAYMENT_RECEIPT_ISSUED",
          title: "Payment Successful & Receipt Issued",
          message: `Payment of INR ${String(payment.amount)} for ${payment.feeCategory.name} confirmed. Receipt No.: ${receiptNumber}.`,
          dedupeKey: `receipt-${receipt.id}`,
        },
      });

      return { payment: updatedPayment, receipt };
    });

    await recordAuditLog({
      actorId: session.userId,
      action: "PAYMENT_CAPTURED_ONLINE",
      entityType: "Payment",
      entityId: payment.id,
      ipAddress,
      userAgent,
      details: { receiptNumber: result.receipt.receiptNumber, amount: String(payment.amount) },
    });

    return apiSuccess(result);
  } catch (error) {
    return handleApiError(error);
  }
}
