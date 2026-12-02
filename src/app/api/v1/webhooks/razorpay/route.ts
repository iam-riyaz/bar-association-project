import { apiSuccess, AppError, handleApiError } from "@/lib/api/response";
import { recordAuditLog } from "@/lib/auth/session";
import { prisma } from "@/lib/db/prisma";
import { paymentGateway } from "@/lib/payments/razorpay";
import { generateSequentialReceiptNumber } from "@/lib/payments/receipt";

export async function POST(request: Request) {
  try {
    const rawBody = await request.text();
    const signature = request.headers.get("x-razorpay-signature") ?? "";

    if (!signature || !paymentGateway.verifyWebhookSignature(rawBody, signature)) {
      throw new AppError("INVALID_WEBHOOK_SIGNATURE", "Webhook signature verification failed.", 401);
    }

    const event = JSON.parse(rawBody) as {
      event?: string;
      payload?: {
        payment?: {
          entity?: {
            id?: string;
            order_id?: string;
            status?: string;
          };
        };
      };
    };

    const orderId = event.payload?.payment?.entity?.order_id;
    const paymentId = event.payload?.payment?.entity?.id;

    if (!orderId) {
      return apiSuccess({ received: true, ignored: true });
    }

    const payment = await prisma.payment.findUnique({
      where: { gatewayOrderId: orderId },
      include: { member: true, feeCategory: true, receipt: true },
    });

    if (!payment) {
      return apiSuccess({ received: true, matched: false });
    }

    if (event.event === "payment.captured" && payment.status !== "CAPTURED") {
      await prisma.$transaction(async (tx) => {
        await tx.payment.update({
          where: { id: payment.id },
          data: {
            status: "CAPTURED",
            gatewayPaymentId: paymentId ?? payment.gatewayPaymentId,
            paidAt: new Date(),
          },
        });

        if (!payment.receipt) {
          const receiptNumber = await generateSequentialReceiptNumber(tx);

          await tx.receipt.create({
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
                gatewayPaymentId: paymentId,
                amount: String(payment.amount),
              },
            },
          });
        }
      });

      await recordAuditLog({
        action: "PAYMENT_CAPTURED_WEBHOOK",
        entityType: "Payment",
        entityId: payment.id,
        details: { orderId, paymentId },
      });
    } else if (event.event === "payment.failed" && payment.status !== "CAPTURED") {
      await prisma.payment.update({
        where: { id: payment.id },
        data: { status: "FAILED" },
      });
    }

    return apiSuccess({ received: true, processed: true });
  } catch (error) {
    return handleApiError(error);
  }
}
