import { z } from "zod";
import { apiSuccess, AppError, handleApiError } from "@/lib/api/response";
import { getRequestClientMeta } from "@/lib/api/pagination";
import { PERMISSIONS } from "@/lib/auth/permissions";
import { recordAuditLog, requirePermission } from "@/lib/auth/session";
import { prisma } from "@/lib/db/prisma";

const updateRoleSchema = z.object({
  name: z.string().trim().min(2).max(100).optional(),
  description: z.string().trim().max(300).nullable().optional(),
  permissionCodes: z.array(z.string()).optional(),
});

export async function PATCH(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const actor = await requirePermission(PERMISSIONS.ROLES_MANAGE);
    const { ipAddress, userAgent } = getRequestClientMeta(request);
    const { id } = await context.params;
    const data = updateRoleSchema.parse(await request.json());

    const role = await prisma.role.findUnique({
      where: { id },
      include: { permissions: { include: { permission: true } } },
    });
    if (!role) throw new AppError("ROLE_NOT_FOUND", "Role not found.", 404);

    // Hard server-side lock: Super Admin permissions can NEVER be removed or reduced
    if (role.code === "SUPER_ADMIN") {
      await recordAuditLog({
        actorId: actor.userId,
        action: "SUPER_ADMIN_MODIFICATION_BLOCKED",
        entityType: "Role",
        entityId: id,
        ipAddress,
        userAgent,
        details: { attemptedPayload: data },
      });
      throw new AppError(
        "SUPER_ADMIN_IMMUTABLE",
        "Super Admin permissions are permanently locked and cannot be modified or removed.",
        403
      );
    }

    const previousCodes = role.permissions.map((rp) => rp.permission.code);
    let nextCodes = previousCodes;

    const updated = await prisma.$transaction(async (tx) => {
      if (data.permissionCodes) {
        const perms = await tx.permission.findMany({
          where: { code: { in: data.permissionCodes } },
        });
        nextCodes = perms.map((p) => p.code);
        await tx.rolePermission.deleteMany({ where: { roleId: id } });
        if (perms.length > 0) {
          await tx.rolePermission.createMany({
            data: perms.map((p) => ({ roleId: id, permissionId: p.id })),
          });
        }
      }

      return tx.role.update({
        where: { id },
        data: {
          ...(data.name !== undefined ? { name: data.name } : {}),
          ...(data.description !== undefined ? { description: data.description } : {}),
        },
        include: { permissions: { include: { permission: true } } },
      });
    });

    const addedPermissions = nextCodes.filter((c) => !previousCodes.includes(c));
    const removedPermissions = previousCodes.filter((c) => !nextCodes.includes(c));

    await recordAuditLog({
      actorId: actor.userId,
      action: "ROLE_PERMISSIONS_UPDATED",
      entityType: "Role",
      entityId: id,
      ipAddress,
      userAgent,
      details: {
        roleCode: role.code,
        addedPermissions,
        removedPermissions,
        totalPermissions: nextCodes.length,
      },
    });

    return apiSuccess({
      id: updated.id,
      code: updated.code,
      name: updated.name,
      description: updated.description,
      isSystem: updated.isSystem,
      permissions: updated.permissions.map((rp) => rp.permission.code),
    });
  } catch (error) {
    return handleApiError(error);
  }
}

export async function DELETE(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const actor = await requirePermission(PERMISSIONS.ROLES_MANAGE);
    const { ipAddress, userAgent } = getRequestClientMeta(request);
    const { id } = await context.params;

    const role = await prisma.role.findUnique({
      where: { id },
      include: { _count: { select: { users: true } } },
    });
    if (!role) throw new AppError("ROLE_NOT_FOUND", "Role not found.", 404);
    if (role.isSystem || role.code === "SUPER_ADMIN") {
      throw new AppError("SYSTEM_ROLE_PROTECTED", "Built-in system roles cannot be deleted.", 403);
    }
    if (role._count.users > 0) {
      throw new AppError(
        "ROLE_IN_USE",
        "Reassign all active users before deleting this custom role.",
        409
      );
    }

    await prisma.role.delete({ where: { id } });

    await recordAuditLog({
      actorId: actor.userId,
      action: "ROLE_DELETED",
      entityType: "Role",
      entityId: id,
      ipAddress,
      userAgent,
      details: { roleCode: role.code },
    });

    return apiSuccess({ deleted: true, id });
  } catch (error) {
    return handleApiError(error);
  }
}
