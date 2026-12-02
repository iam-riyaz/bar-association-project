import { z } from "zod";
import { apiSuccess, AppError, handleApiError } from "@/lib/api/response";
import { getRequestClientMeta } from "@/lib/api/pagination";
import { PERMISSIONS } from "@/lib/auth/permissions";
import { recordAuditLog, requirePermission } from "@/lib/auth/session";
import { prisma } from "@/lib/db/prisma";

const createFeeSchema = z.object({
  categoryCode: z.string().trim().min(2).max(50),
  categoryName: z.string().trim().min(2).max(120).optional(),
  membershipCategoryCode: z.string().trim().optional(),
  amount: z.coerce.number().positive(),
  effectiveFrom: z.string().min(4),
  effectiveUntil: z.string().nullable().optional(),
});

export async function GET() {
  try {
    await requirePermission(PERMISSIONS.FEES_MANAGE);
    const categories = await prisma.feeCategory.findMany({
      orderBy: { code: "asc" },
      include: {
        structures: {
          orderBy: { effectiveFrom: "desc" },
          include: { membershipCategory: { select: { code: true, name: true } } },
        },
      },
    });
    return apiSuccess(categories);
  } catch (error) {
    return handleApiError(error);
  }
}

export async function POST(request: Request) {
  try {
    const actor = await requirePermission(PERMISSIONS.FEES_MANAGE);
    const { ipAddress, userAgent } = getRequestClientMeta(request);
    const data = createFeeSchema.parse(await request.json());

    const code = data.categoryCode.toUpperCase();
    const feeCategory = await prisma.feeCategory.upsert({
      where: { code },
      update: {},
      create: { code, name: data.categoryName ?? code },
    });

    let membershipCategoryId: string | null = null;
    if (data.membershipCategoryCode) {
      const mc = await prisma.membershipCategory.findUnique({
        where: { code: data.membershipCategoryCode.toUpperCase() },
      });
      if (!mc) throw new AppError("INVALID_CATEGORY", "Membership category not found.", 404);
      membershipCategoryId = mc.id;
    }

    const structure = await prisma.feeStructure.create({
      data: {
        feeCategoryId: feeCategory.id,
        membershipCategoryId,
        amount: data.amount.toFixed(2),
        effectiveFrom: new Date(data.effectiveFrom),
        effectiveUntil: data.effectiveUntil ? new Date(data.effectiveUntil) : null,
        isActive: true,
      },
      include: { feeCategory: true, membershipCategory: true },
    });

    await recordAuditLog({
      actorId: actor.userId,
      action: "FEE_STRUCTURE_CREATED",
      entityType: "FeeStructure",
      entityId: structure.id,
      ipAddress,
      userAgent,
      details: { feeCategory: code, amount: data.amount },
    });

    return apiSuccess(structure, 201);
  } catch (error) {
    return handleApiError(error);
  }
}
