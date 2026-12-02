import { randomBytes } from "crypto";
import { z } from "zod";
import { apiSuccess, AppError, handleApiError } from "@/lib/api/response";
import { getRequestClientMeta } from "@/lib/api/pagination";
import { generateOpaqueToken } from "@/lib/auth/password";
import { PERMISSIONS } from "@/lib/auth/permissions";
import { recordAuditLog, requirePermission } from "@/lib/auth/session";
import { prisma } from "@/lib/db/prisma";

const reviewClerkSchema = z.object({
  status: z.enum(["UNDER_REVIEW", "APPROVED", "REJECTED", "EXPIRED", "REVOKED"]),
  validUntil: z.string().optional(),
  remarks: z.string().trim().max(500).optional(),
});

export async function PATCH(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const { ipAddress, userAgent } = getRequestClientMeta(request);
    const { id } = await context.params;
    const data = reviewClerkSchema.parse(await request.json());
    const actor = await requirePermission(
      data.status === "APPROVED" ? PERMISSIONS.CLERKS_APPROVE : PERMISSIONS.CLERKS_REJECT
    );

    const existing = await prisma.clerkRegistration.findFirst({ where: { id, deletedAt: null } });
    if (!existing) throw new AppError("CLERK_NOT_FOUND", "Clerk registration not found.", 404);

    const isApproving = data.status === "APPROVED";
    const registrationNumber =
      existing.registrationNumber ??
      (isApproving
        ? `CLK-${new Date().getFullYear()}-${randomBytes(3).toString("hex").toUpperCase()}`
        : null);
    const verificationToken =
      existing.verificationToken ?? (isApproving ? generateOpaqueToken(24) : null);

    const updated = await prisma.clerkRegistration.update({
      where: { id },
      data: {
        status: data.status,
        registrationNumber,
        verificationToken,
        validFrom: isApproving ? existing.validFrom ?? new Date() : existing.validFrom,
        validUntil: data.validUntil
          ? new Date(data.validUntil)
          : isApproving
            ? new Date(Date.now() + 365 * 24 * 60 * 60 * 1000)
            : existing.validUntil,
        remarks: data.remarks ?? existing.remarks,
        reviewedById: actor.userId,
        reviewedAt: new Date(),
      },
    });

    await recordAuditLog({
      actorId: actor.userId,
      action: `CLERK_${data.status}`,
      entityType: "ClerkRegistration",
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
