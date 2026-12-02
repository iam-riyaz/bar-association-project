import { randomBytes } from "crypto";
import { z } from "zod";
import { apiSuccess, AppError, handleApiError } from "@/lib/api/response";
import { getRequestClientMeta } from "@/lib/api/pagination";
import { generateOpaqueToken } from "@/lib/auth/password";
import { PERMISSIONS } from "@/lib/auth/permissions";
import { recordAuditLog, requirePermission } from "@/lib/auth/session";
import { prisma } from "@/lib/db/prisma";

const reviewInternSchema = z.object({
  status: z.enum(["UNDER_REVIEW", "APPROVED", "REJECTED", "EXPIRED", "REVOKED"]),
  remarks: z.string().trim().max(500).optional(),
});

export async function PATCH(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const { ipAddress, userAgent } = getRequestClientMeta(request);
    const { id } = await context.params;
    const data = reviewInternSchema.parse(await request.json());
    const actor = await requirePermission(
      data.status === "APPROVED" ? PERMISSIONS.INTERNS_APPROVE : PERMISSIONS.INTERNS_REJECT
    );

    const existing = await prisma.internRegistration.findFirst({ where: { id, deletedAt: null } });
    if (!existing) throw new AppError("INTERN_NOT_FOUND", "Intern registration not found.", 404);

    const isApproving = data.status === "APPROVED";
    const registrationNumber =
      existing.registrationNumber ??
      (isApproving
        ? `INT-${new Date().getFullYear()}-${randomBytes(3).toString("hex").toUpperCase()}`
        : null);
    const verificationToken =
      existing.verificationToken ?? (isApproving ? generateOpaqueToken(24) : null);

    const updated = await prisma.internRegistration.update({
      where: { id },
      data: {
        status: data.status,
        registrationNumber,
        verificationToken,
        remarks: data.remarks ?? existing.remarks,
        reviewedById: actor.userId,
        reviewedAt: new Date(),
      },
    });

    await recordAuditLog({
      actorId: actor.userId,
      action: `INTERN_${data.status}`,
      entityType: "InternRegistration",
      entityId: id,
      ipAddress,
      userAgent,
      details: { registrationNumber, status: data.status },
    });

    return apiSuccess(updated);
  } catch (error) {
    return handleApiError(error);
  }
}
