import { z } from "zod";
import { apiSuccess, AppError, handleApiError } from "@/lib/api/response";
import { getRequestClientMeta } from "@/lib/api/pagination";
import { PERMISSIONS } from "@/lib/auth/permissions";
import { recordAuditLog, requirePermission } from "@/lib/auth/session";
import { prisma } from "@/lib/db/prisma";

const patchSchema = z.object({
  kind: z.enum(["SESSION", "MEMBER"]).default("SESSION"),
  title: z.string().trim().min(2).max(160).optional(),
  isCurrent: z.boolean().optional(),
  designation: z.string().trim().min(2).max(100).optional(),
  displayOrder: z.coerce.number().int().optional(),
});

export async function PATCH(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const actor = await requirePermission(PERMISSIONS.COMMITTEES_MANAGE);
    const { ipAddress, userAgent } = getRequestClientMeta(request);
    const { id } = await context.params;
    const data = patchSchema.parse(await request.json());

    if (data.kind === "MEMBER") {
      const existing = await prisma.committeeMember.findFirst({ where: { id, deletedAt: null } });
      if (!existing) throw new AppError("NOT_FOUND", "Committee member not found.", 404);
      const updated = await prisma.committeeMember.update({
        where: { id },
        data: {
          ...(data.designation !== undefined ? { designation: data.designation } : {}),
          ...(data.displayOrder !== undefined ? { displayOrder: data.displayOrder } : {}),
        },
      });
      await recordAuditLog({
        actorId: actor.userId,
        action: "COMMITTEE_MEMBER_UPDATED",
        entityType: "CommitteeMember",
        entityId: id,
        ipAddress,
        userAgent,
      });
      return apiSuccess(updated);
    }

    const existing = await prisma.committeeSession.findFirst({ where: { id, deletedAt: null } });
    if (!existing) throw new AppError("NOT_FOUND", "Committee session not found.", 404);

    const updated = await prisma.committeeSession.update({
      where: { id },
      data: {
        ...(data.title !== undefined ? { title: data.title } : {}),
        ...(data.isCurrent !== undefined ? { isCurrent: data.isCurrent } : {}),
      },
    });

    await recordAuditLog({
      actorId: actor.userId,
      action: "COMMITTEE_SESSION_UPDATED",
      entityType: "CommitteeSession",
      entityId: id,
      ipAddress,
      userAgent,
    });
    return apiSuccess(updated);
  } catch (error) {
    return handleApiError(error);
  }
}

export async function DELETE(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const actor = await requirePermission(PERMISSIONS.COMMITTEES_MANAGE);
    const { ipAddress, userAgent } = getRequestClientMeta(request);
    const { id } = await context.params;
    const { searchParams } = new URL(request.url);
    const kind = searchParams.get("kind")?.toUpperCase() === "MEMBER" ? "MEMBER" : "SESSION";

    if (kind === "MEMBER") {
      await prisma.committeeMember.update({ where: { id }, data: { deletedAt: new Date() } });
    } else {
      await prisma.committeeSession.update({ where: { id }, data: { deletedAt: new Date(), isCurrent: false } });
    }

    await recordAuditLog({
      actorId: actor.userId,
      action: `COMMITTEE_${kind}_DELETED`,
      entityType: kind === "MEMBER" ? "CommitteeMember" : "CommitteeSession",
      entityId: id,
      ipAddress,
      userAgent,
    });
    return apiSuccess({ deleted: true, id });
  } catch (error) {
    return handleApiError(error);
  }
}
