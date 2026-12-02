import { z } from "zod";
import { apiSuccess, AppError, handleApiError } from "@/lib/api/response";
import { getRequestClientMeta } from "@/lib/api/pagination";
import { PERMISSIONS } from "@/lib/auth/permissions";
import { recordAuditLog, requirePermission } from "@/lib/auth/session";
import { prisma } from "@/lib/db/prisma";
import { generateSequentialReceiptNumber } from "@/lib/payments/receipt";

const reconcileSchema = z.object({
  action: z.enum(["RECONCILE", "VERIFY"]).default("RECONCILE"),
  status: z.enum(["CAPTURED", "FAILED"]),
  referenceNumber: z.string().trim().max(120).optional(),
  remarks: z.string().trim().max(500).optional(),
  paidAt: z.string().optional(),
});

export async function GET(
  _request: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    await requirePermission(PERMISSIONS.PAYMENTS_VIEW);
    const { id } = await context.params;

    const payment = await prisma.payment.findUnique({
      where: { id },
      include: {
        member: {
          select: {
            id: true,
            fullName: true,
            membershipNumber: true,
            enrollmentNumber: true,
            mobile: true,
            email: true,
            category: { select: { name: true, code: true } },
          },
        },
        feeCategory: true,
        feeStructure: true,
        receipt: true,
        adjustments: {
          include: { approvedBy: { select: { id: true, fullName: true, email: true } } },
          orderBy: { createdAt: "desc" },
        },
        recordedBy: { select: { id: true, fullName: true, email: true } },
        renewal: { select: { id: true, renewalNumber: true, status: true } },
      },
    });

    if (!payment) {
      throw new AppError("PAYMENT_NOT_FOUND", "Payment record not found.", 404);
    }

    const auditLogs = await prisma.activityLog.findMany({
      where: {
        OR: [
          { entityType: "Payment", entityId: id },
          { entityType: "PaymentAdjustment", entityId: { in: payment.adjustments.map((a) => a.id) } },
        ],
      },
      include: { actor: { select: { fullName: true } } },
      orderBy: { createdAt: "desc" },
    });

    return apiSuccess({ ...payment, auditLogs });
  } catch (error) {
    return handleApiError(error);
  }
}

export async function PATCH(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const actor = await requirePermission(PERMISSIONS.PAYMENTS_CREATE);
    const { ipAddress, userAgent } = getRequestClientMeta(request);
    const { id } = await context.params;
    const data = reconcileSchema.parse(await request.json());

    const payment = await prisma.payment.findUnique({
      where: { id },
      include: {
        member: { select: { id: true, fullName: true, membershipNumber: true, userId: true, enrollmentNumber: true } },
        feeCategory: true,
        receipt: true,
        renewal: true,
      },
    });

    if (!payment) {
      throw new AppError("PAYMENT_NOT_FOUND", "Payment record not found.", 404);
    }

    if (payment.status === "CAPTURED" && data.status === "CAPTURED") {
      throw new AppError("ALREADY_CAPTURED", "This payment has already been captured and reconciled.", 400);
    }

    const paidAtDate = data.paidAt ? new Date(data.paidAt) : new Date();

    const result = await prisma.$transaction(async (tx) => {
      // 1. Update Payment status
      const updatedPayment = await tx.payment.update({
        where: { id },
        data: {
          status: data.status,
          referenceNumber: data.referenceNumber ?? payment.referenceNumber,
          remarks: data.remarks ?? payment.remarks,
          paidAt: data.status === "CAPTURED" ? paidAtDate : payment.paidAt,
        },
        include: {
          member: {
            select: {
              fullName: true,
              membershipNumber: true,
              enrollmentNumber: true,
              category: { select: { name: true, code: true } },
            },
          },
          feeCategory: { select: { code: true, name: true } },
          receipt: true,
        },
      });

      let receipt = payment.receipt;

      // 2. If transitioning to CAPTURED and receipt does not exist yet, issue official receipt
      if (data.status === "CAPTURED" && !receipt) {
        const receiptNumber = await generateSequentialReceiptNumber(tx, paidAtDate);

        receipt = await tx.receipt.create({
          data: {
            receiptNumber,
            paymentId: payment.id,
            memberId: payment.memberId,
            amount: payment.amount,
            currency: payment.currency,
            issuedAt: paidAtDate,
            snapshotJson: {
              receiptNumber,
              memberName: payment.member.fullName,
              membershipNumber: payment.member.membershipNumber,
              enrollmentNumber: payment.member.enrollmentNumber,
              feeCategory: payment.feeCategory.name,
              paymentMode: payment.paymentMode,
              referenceNumber: data.referenceNumber ?? payment.referenceNumber,
              amount: String(payment.amount),
              reconciledBy: actor.fullName,
            },
          },
        });
      }

      // 3. If linked to an annual renewal and captured, advance renewal application to UNDER_REVIEW
      if (data.status === "CAPTURED" && payment.renewal && payment.renewal.status === "PENDING") {
        await tx.membershipRenewal.update({
          where: { id: payment.renewal.id },
          data: { status: "UNDER_REVIEW" },
        });
      }

      return { payment: updatedPayment, receipt };
    });

    // Notify member of reconciliation
    if (payment.member.userId) {
      await prisma.notification.create({
        data: {
          userId: payment.member.userId,
          templateCode: data.status === "CAPTURED" ? "PAYMENT_RECONCILED" : "PAYMENT_RECONCILIATION_FAILED",
          title:
            data.status === "CAPTURED"
              ? `Payment Confirmed: ${result.receipt?.receiptNumber ?? id.slice(0, 8)}`
              : `Payment Reconciliation Notice: ${id.slice(0, 8)}`,
          message:
            data.status === "CAPTURED"
              ? `Your payment of INR ${Number(payment.amount).toFixed(2)} for ${payment.feeCategory.name} has been reconciled. Official receipt issued.`
              : `A payment reconciliation issue was noted for transaction ${id.slice(0, 8)}: ${data.remarks || "Unable to match bank settlement."}`,
          channel: "IN_APP",
          deliveryStatus: "DELIVERED",
        },
      });
    }

    await recordAuditLog({
      actorId: actor.userId,
      action: data.status === "CAPTURED" ? "PAYMENT_RECONCILED" : "PAYMENT_RECONCILIATION_FAILED",
      entityType: "Payment",
      entityId: payment.id,
      ipAddress,
      userAgent,
      details: {
        previousStatus: payment.status,
        newStatus: data.status,
        referenceNumber: data.referenceNumber,
        remarks: data.remarks,
        receiptNumber: result.receipt?.receiptNumber,
      },
    });

    return apiSuccess(result, 200);
  } catch (error) {
    return handleApiError(error);
  }
}

export async function DELETE() {
  // Institutional Charter Enforcement: Financial ledger entries cannot be deleted
  return handleApiError(
    new AppError(
      "FORBIDDEN",
      "Financial ledger transactions are immutable by institutional charter and cannot be deleted. Use authorized refunds or adjustments.",
      403
    )
  );
}
