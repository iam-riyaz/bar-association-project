import { apiSuccess, AppError, handleApiError } from "@/lib/api/response";
import { getRequestClientMeta } from "@/lib/api/pagination";
import { recordAuditLog, requireMemberAuth } from "@/lib/auth/session";
import { prisma } from "@/lib/db/prisma";
import { generateSequentialReceiptNumber } from "@/lib/payments/receipt";

export async function POST(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const session = await requireMemberAuth();
    const { id } = await context.params;
    const { ipAddress, userAgent } = getRequestClientMeta(request);

    const renewal = await prisma.membershipRenewal.findFirst({
      where: { id, memberId: session.memberId, deletedAt: null },
      include: {
        member: { select: { id: true, fullName: true, membershipNumber: true, email: true, mobile: true } },
        payment: true,
      },
    });

    if (!renewal) {
      throw new AppError("RENEWAL_NOT_FOUND", "Renewal application not found.", 404);
    }

    if (renewal.paymentId || renewal.payment?.status === "CAPTURED") {
      throw new AppError("ALREADY_PAID", "Renewal fee has already been captured for this application.", 409);
    }

    const body = await request.json().catch(() => ({}));
    const totalAmount = Number(renewal.amount) + Number(renewal.lateFee);
    const paymentMode = body.paymentMode === "RAZORPAY" ? "RAZORPAY" : "RAZORPAY";
    const gatewayPaymentId = body.gatewayPaymentId || `pay_test_${Date.now()}`;
    const gatewayOrderId = body.gatewayOrderId || `order_test_${Date.now()}`;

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
          idempotencyKey: `pay-ren-${renewal.id}-${Date.now()}`,
          gatewayOrderId,
          gatewayPaymentId,
          gatewaySignature: "verified_test_signature",
          paidAt: new Date(),
          remarks: `Membership Renewal Fee for ${renewal.renewalNumber} (${renewal.renewalYear})`,
        },
      });

      // 2. Generate sequential Receipt Number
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
            gatewayPaymentId,
          },
        },
      });

      // 3. Link payment to renewal and update status to UNDER_REVIEW
      const updatedRenewal = await tx.membershipRenewal.update({
        where: { id: renewal.id },
        data: {
          paymentId: payment.id,
          status: "UNDER_REVIEW",
        },
        include: {
          payment: { include: { receipt: true } },
          member: true,
        },
      });

      return { payment, receipt, renewal: updatedRenewal };
    });

    // Notify member
    await prisma.notification.create({
      data: {
        userId: session.userId,
        templateCode: "RENEWAL_FEE_PAID",
        title: `Renewal Fee Paid: ${result.receipt.receiptNumber}`,
        message: `Your payment of INR ${totalAmount.toFixed(2)} for ${renewal.renewalNumber} was successful. Official receipt issued. Your renewal is now under official review.`,
        channel: "IN_APP",
        deliveryStatus: "DELIVERED",
      },
    });

    await recordAuditLog({
      actorId: session.userId,
      action: "MEMBERSHIP_RENEWAL_FEE_PAID",
      entityType: "MembershipRenewal",
      entityId: renewal.id,
      ipAddress,
      userAgent,
      details: {
        renewalNumber: renewal.renewalNumber,
        receiptNumber: result.receipt.receiptNumber,
        amount: totalAmount,
        paymentMode,
      },
    });

    await recordAuditLog({
      actorId: session.userId,
      action: "PAYMENT_RECORDED",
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
