import { randomUUID } from "crypto";
import { z } from "zod";
import { apiSuccess, AppError, handleApiError } from "@/lib/api/response";
import { enforceRateLimit } from "@/lib/api/rate-limit";
import { requireMemberAuth } from "@/lib/auth/session";
import { prisma } from "@/lib/db/prisma";
import { paymentGateway } from "@/lib/payments/razorpay";

const createOrderSchema = z.object({
  feeCategoryCode: z.string().trim().min(2).max(50),
  idempotencyKey: z.string().trim().min(8).max(120).optional(),
  remarks: z.string().trim().max(300).optional(),
});

export async function POST(request: Request) {
  try {
    const session = await requireMemberAuth();
    enforceRateLimit(`member:payment-order:${session.memberId}`, 15, 60_000);
    const data = createOrderSchema.parse(await request.json());
    const idempotencyKey = data.idempotencyKey ?? randomUUID();

    // Idempotency check prevents duplicate payment orders
    const existing = await prisma.payment.findUnique({
      where: { idempotencyKey },
      include: { feeCategory: true },
    });
    if (existing) {
      if (existing.memberId !== session.memberId) {
        throw new AppError("FORBIDDEN", "Idempotency key belongs to another transaction.", 403);
      }
      return apiSuccess(existing, 200);
    }

    const member = await prisma.member.findUnique({
      where: { id: session.memberId },
      select: { id: true, categoryId: true, membershipNumber: true },
    });
    if (!member) throw new AppError("MEMBER_NOT_FOUND", "Member not found.", 404);

    const feeCategory = await prisma.feeCategory.findUnique({
      where: { code: data.feeCategoryCode.toUpperCase() },
    });
    if (!feeCategory || !feeCategory.isActive) {
      throw new AppError("INVALID_FEE_CATEGORY", "Fee category not found or inactive.", 404);
    }

    const now = new Date();
    const structure =
      (await prisma.feeStructure.findFirst({
        where: {
          feeCategoryId: feeCategory.id,
          membershipCategoryId: member.categoryId,
          isActive: true,
          effectiveFrom: { lte: now },
        },
        orderBy: { effectiveFrom: "desc" },
      })) ??
      (await prisma.feeStructure.findFirst({
        where: {
          feeCategoryId: feeCategory.id,
          membershipCategoryId: null,
          isActive: true,
          effectiveFrom: { lte: now },
        },
        orderBy: { effectiveFrom: "desc" },
      }));

    if (!structure) {
      throw new AppError("FEE_NOT_CONFIGURED", "No active fee structure configured for this category.", 400);
    }

    // Server-calculated payable amount (never accept arbitrary amount from frontend)
    const amountNum = Number(structure.amount);
    const amountInPaise = Math.round(amountNum * 100);

    const gatewayOrder = await paymentGateway.createOrder({
      amountInPaise,
      currency: "INR",
      receiptRef: `${member.membershipNumber}-${Date.now()}`,
      idempotencyKey,
      notes: {
        memberId: member.id,
        feeCategory: feeCategory.code,
      },
    });

    const payment = await prisma.payment.create({
      data: {
        memberId: member.id,
        feeCategoryId: feeCategory.id,
        feeStructureId: structure.id,
        amount: structure.amount,
        currency: structure.currency,
        paymentMode: "RAZORPAY",
        status: "INITIATED",
        idempotencyKey,
        gatewayOrderId: gatewayOrder.providerOrderId,
        remarks: data.remarks ?? null,
      },
      include: { feeCategory: true },
    });

    return apiSuccess(
      {
        payment,
        gatewayOrder,
      },
      201
    );
  } catch (error) {
    return handleApiError(error);
  }
}
