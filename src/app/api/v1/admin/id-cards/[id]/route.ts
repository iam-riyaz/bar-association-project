import { z } from "zod";
import { apiSuccess, AppError, handleApiError } from "@/lib/api/response";
import { getRequestClientMeta } from "@/lib/api/pagination";
import { PERMISSIONS } from "@/lib/auth/permissions";
import { recordAuditLog, requirePermission } from "@/lib/auth/session";
import { prisma } from "@/lib/db/prisma";

const updateCardSchema = z.object({
  status: z.enum(["ACTIVE", "EXPIRED", "REVOKED", "REPLACED"]),
  revocationReason: z.string().trim().max(300).optional(),
});

export async function PATCH(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const actor = await requirePermission(PERMISSIONS.ID_CARDS_MANAGE);
    const { ipAddress, userAgent } = getRequestClientMeta(request);
    const { id } = await context.params;
    const data = updateCardSchema.parse(await request.json());

    const card = await prisma.membershipIdCard.findUnique({ where: { id } });
    if (!card) throw new AppError("ID_CARD_NOT_FOUND", "ID card not found.", 404);

    const updated = await prisma.membershipIdCard.update({
      where: { id },
      data: {
        status: data.status,
        revokedAt: data.status === "REVOKED" ? new Date() : card.revokedAt,
        revocationReason: data.revocationReason ?? card.revocationReason,
      },
    });

    await recordAuditLog({
      actorId: actor.userId,
      action: `ID_CARD_${data.status}`,
      entityType: "MembershipIdCard",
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
