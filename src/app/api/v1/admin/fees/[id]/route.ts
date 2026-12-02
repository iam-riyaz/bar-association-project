import { z } from "zod";
import { apiSuccess, AppError, handleApiError } from "@/lib/api/response";
import { getRequestClientMeta } from "@/lib/api/pagination";
import { PERMISSIONS } from "@/lib/auth/permissions";
import { recordAuditLog, requirePermission } from "@/lib/auth/session";
import { prisma } from "@/lib/db/prisma";

const updateFeeSchema = z.object({
  amount: z.coerce.number().positive().optional(),
  effectiveUntil: z.string().nullable().optional(),
  isActive: z.boolean().optional(),
});

export async function PATCH(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const actor = await requirePermission(PERMISSIONS.FEES_MANAGE);
    const { ipAddress, userAgent } = getRequestClientMeta(request);
    const { id } = await context.params;
    const data = updateFeeSchema.parse(await request.json());

    const existing = await prisma.feeStructure.findUnique({ where: { id } });
    if (!existing) throw new AppError("FEE_NOT_FOUND", "Fee structure not found.", 404);

    const updated = await prisma.feeStructure.update({
      where: { id },
      data: {
        ...(data.amount !== undefined ? { amount: data.amount.toFixed(2) } : {}),
        ...(data.effectiveUntil !== undefined
          ? { effectiveUntil: data.effectiveUntil ? new Date(data.effectiveUntil) : null }
          : {}),
        ...(data.isActive !== undefined ? { isActive: data.isActive } : {}),
      },
    });

    await recordAuditLog({
      actorId: actor.userId,
      action: "FEE_STRUCTURE_UPDATED",
      entityType: "FeeStructure",
      entityId: id,
      ipAddress,
      userAgent,
      details: data,
    });

    return apiSuccess(updated);
  } catch (error) {
    return handleApiError(error);
  }
}
