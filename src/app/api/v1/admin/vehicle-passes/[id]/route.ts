import { randomBytes } from "crypto";
import { z } from "zod";
import { apiSuccess, AppError, handleApiError } from "@/lib/api/response";
import { getRequestClientMeta } from "@/lib/api/pagination";
import { generateOpaqueToken } from "@/lib/auth/password";
import { PERMISSIONS } from "@/lib/auth/permissions";
import { recordAuditLog, requirePermission } from "@/lib/auth/session";
import { prisma } from "@/lib/db/prisma";

const updatePassSchema = z.object({
  status: z.enum(["APPROVED", "REJECTED", "REVOKED", "EXPIRED"]),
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
    const data = updatePassSchema.parse(await request.json());
    const actor = await requirePermission(
      data.status === "APPROVED"
        ? PERMISSIONS.VEHICLE_PASSES_APPROVE
        : PERMISSIONS.VEHICLE_PASSES_REJECT
    );

    const pass = await prisma.vehiclePass.findFirst({
      where: { id, deletedAt: null },
      include: { member: { select: { userId: true } } },
    });
    if (!pass) throw new AppError("VEHICLE_PASS_NOT_FOUND", "Vehicle pass not found.", 404);

    const isApproving = data.status === "APPROVED";
    const passNumber =
      pass.passNumber ??
      (isApproving
        ? `VP-${new Date().getFullYear()}-${randomBytes(3).toString("hex").toUpperCase()}`
        : null);
    const verificationToken =
      pass.verificationToken ?? (isApproving ? generateOpaqueToken(24) : null);

    const updated = await prisma.vehiclePass.update({
      where: { id },
      data: {
        status: data.status,
        passNumber,
        verificationToken,
        validFrom: isApproving ? pass.validFrom ?? new Date() : pass.validFrom,
        validUntil: data.validUntil
          ? new Date(data.validUntil)
          : isApproving
            ? new Date(Date.now() + 365 * 24 * 60 * 60 * 1000)
            : pass.validUntil,
        remarks: data.remarks ?? pass.remarks,
        reviewedById: actor.userId,
        reviewedAt: new Date(),
        revokedAt: data.status === "REVOKED" ? new Date() : pass.revokedAt,
      },
    });

    if (pass.member.userId) {
      await prisma.notification.create({
        data: {
          userId: pass.member.userId,
          channel: "IN_APP",
          templateCode: `VEHICLE_PASS_${data.status}`,
          title: `Vehicle Pass ${data.status}`,
          message: `Vehicle pass for ${pass.vehicleRegNumber} has been updated to ${data.status}.`,
        },
      });
    }

    await recordAuditLog({
      actorId: actor.userId,
      action: `VEHICLE_PASS_${data.status}`,
      entityType: "VehiclePass",
      entityId: id,
      ipAddress,
      userAgent,
      details: { passNumber, status: data.status },
    });

    return apiSuccess(updated);
  } catch (error) {
    return handleApiError(error);
  }
}
