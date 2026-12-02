import { z } from "zod";
import { apiSuccess, AppError, handleApiError } from "@/lib/api/response";
import { getRequestClientMeta } from "@/lib/api/pagination";
import { PERMISSIONS } from "@/lib/auth/permissions";
import { recordAuditLog, requirePermission } from "@/lib/auth/session";
import { prisma } from "@/lib/db/prisma";

const adjustmentSchema = z.object({
  type: z.enum(["WAIVER", "REFUND", "LATE_FEE", "CORRECTION"]),
  amount: z.coerce.number().positive("Adjustment amount must be positive"),
  reason: z.string().trim().min(5, "A justification of at least 5 characters is required").max(500),
});

export async function GET(
  _request: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    await requirePermission(PERMISSIONS.PAYMENTS_VIEW);
    const { id } = await context.params;

    const adjustments = await prisma.paymentAdjustment.findMany({
      where: { paymentId: id },
      include: { approvedBy: { select: { id: true, fullName: true, email: true } } },
      orderBy: { createdAt: "desc" },
    });

    return apiSuccess(adjustments);
  } catch (error) {
    return handleApiError(error);
  }
}

export async function POST(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const actor = await requirePermission(PERMISSIONS.PAYMENTS_ADJUST);
    const { ipAddress, userAgent } = getRequestClientMeta(request);
    const { id } = await context.params;
    const data = adjustmentSchema.parse(await request.json());

    const payment = await prisma.payment.findUnique({
      where: { id },
      include: {
        receipt: true,
        member: { select: { id: true, fullName: true, membershipNumber: true, userId: true } },
        adjustments: true,
      },
    });

    if (!payment) {
      throw new AppError("PAYMENT_NOT_FOUND", "Payment transaction not found.", 404);
    }

    if (payment.status === "FAILED" || payment.status === "CANCELLED") {
      throw new AppError("INVALID_PAYMENT_STATUS", "Adjustments cannot be recorded against failed or cancelled transactions.", 400);
    }

    // Calculate remaining refundable balance
    const priorRefunds = payment.adjustments
      .filter((a) => a.type === "REFUND")
      .reduce((sum, a) => sum + Number(a.amount), 0);
    const remainingBalance = Number(payment.amount) - priorRefunds;

    if (data.type === "REFUND" && data.amount > remainingBalance) {
      throw new AppError(
        "REFUND_EXCEEDS_BALANCE",
        `Refund of INR ${data.amount} exceeds the remaining transaction balance of INR ${remainingBalance.toFixed(2)}.`,
        400
      );
    }

    const result = await prisma.$transaction(async (tx) => {
      // 1. Record immutable adjustment entry
      const adjustment = await tx.paymentAdjustment.create({
        data: {
          paymentId: payment.id,
          type: data.type,
          amount: data.amount.toFixed(2),
          reason: data.reason,
          approvedById: actor.userId,
        },
        include: {
          approvedBy: { select: { id: true, fullName: true, email: true } },
        },
      });

      // 2. If full refund, update payment status to REFUNDED
      let updatedStatus = payment.status;
      if (data.type === "REFUND" && Math.abs(remainingBalance - data.amount) < 0.01) {
        updatedStatus = "REFUNDED";
        await tx.payment.update({
          where: { id: payment.id },
          data: { status: "REFUNDED" },
        });
      }

      return { adjustment, updatedStatus };
    });

    // Notify member of adjustment
    if (payment.member.userId) {
      await prisma.notification.create({
        data: {
          userId: payment.member.userId,
          templateCode: `PAYMENT_${data.type}`,
          title: `Financial Adjustment (${data.type}): ${payment.receipt?.receiptNumber ?? payment.id.slice(0, 8)}`,
          message: `An official ${data.type.toLowerCase()} of INR ${data.amount.toFixed(2)} has been authorized for transaction ${payment.receipt?.receiptNumber ?? ""}. Reason: ${data.reason}`,
          channel: "IN_APP",
          deliveryStatus: "DELIVERED",
        },
      });
    }

    await recordAuditLog({
      actorId: actor.userId,
      action: `PAYMENT_ADJUSTMENT_${data.type}`,
      entityType: "PaymentAdjustment",
      entityId: result.adjustment.id,
      ipAddress,
      userAgent,
      details: {
        paymentId: payment.id,
        receiptNumber: payment.receipt?.receiptNumber,
        type: data.type,
        amount: data.amount,
        priorRefunds,
        remainingBalance: remainingBalance - (data.type === "REFUND" ? data.amount : 0),
        reason: data.reason,
        updatedPaymentStatus: result.updatedStatus,
      },
    });

    return apiSuccess({ adjustment: result.adjustment, paymentStatus: result.updatedStatus }, 201);
  } catch (error) {
    return handleApiError(error);
  }
}
