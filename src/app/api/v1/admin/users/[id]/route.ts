import { z } from "zod";
import { apiSuccess, AppError, handleApiError } from "@/lib/api/response";
import { getRequestClientMeta } from "@/lib/api/pagination";
import { PERMISSIONS } from "@/lib/auth/permissions";
import { recordAuditLog, requirePermission } from "@/lib/auth/session";
import { prisma } from "@/lib/db/prisma";

const updateUserSchema = z.object({
  fullName: z.string().trim().min(2).max(120).optional(),
  mobile: z.string().trim().min(10).max(15).nullable().optional(),
  status: z.enum(["ACTIVE", "INACTIVE", "SUSPENDED", "LOCKED"]).optional(),
  roleCode: z.string().trim().min(2).max(50).optional(),
});

export async function GET(
  _request: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    await requirePermission(PERMISSIONS.USERS_VIEW);
    const { id } = await context.params;
    const user = await prisma.user.findFirst({
      where: { id, deletedAt: null },
      select: {
        id: true,
        email: true,
        mobile: true,
        fullName: true,
        status: true,
        lastLoginAt: true,
        createdAt: true,
        role: { select: { id: true, code: true, name: true } },
        member: { select: { id: true, membershipNumber: true, status: true } },
      },
    });
    if (!user) throw new AppError("USER_NOT_FOUND", "User not found.", 404);
    return apiSuccess(user);
  } catch (error) {
    return handleApiError(error);
  }
}

export async function PATCH(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const actor = await requirePermission(PERMISSIONS.USERS_EDIT);
    const { ipAddress, userAgent } = getRequestClientMeta(request);
    const { id } = await context.params;
    const data = updateUserSchema.parse(await request.json());

    const existing = await prisma.user.findFirst({
      where: { id, deletedAt: null },
      include: { role: true },
    });
    if (!existing) throw new AppError("USER_NOT_FOUND", "User not found.", 404);

    if (existing.role.code === "SUPER_ADMIN" && actor.role !== "SUPER_ADMIN") {
      throw new AppError(
        "FORBIDDEN",
        "Only a Super Admin can modify another Super Admin account.",
        403
      );
    }

    let roleId: string | undefined;
    const nextRoleCode = data.roleCode?.toUpperCase();
    if (nextRoleCode) {
      if (nextRoleCode === "SUPER_ADMIN" && actor.role !== "SUPER_ADMIN") {
        throw new AppError("FORBIDDEN", "Only a Super Admin can assign the Super Admin role.", 403);
      }
      const role = await prisma.role.findUnique({ where: { code: nextRoleCode } });
      if (!role) throw new AppError("ROLE_NOT_FOUND", `Role "${data.roleCode}" not found.`, 404);
      roleId = role.id;
    }

    // Prevent accidentally demoting or deactivating the last active Super Admin
    const isDemotingSuperAdmin =
      existing.role.code === "SUPER_ADMIN" &&
      ((nextRoleCode && nextRoleCode !== "SUPER_ADMIN") ||
        (data.status && data.status !== "ACTIVE"));

    if (isDemotingSuperAdmin) {
      const activeSuperAdmins = await prisma.user.count({
        where: { deletedAt: null, status: "ACTIVE", role: { code: "SUPER_ADMIN" } },
      });
      if (activeSuperAdmins <= 1) {
        throw new AppError(
          "LAST_SUPER_ADMIN_PROTECTED",
          "Cannot demote or deactivate the last active Super Admin account.",
          400
        );
      }
    }

    const updated = await prisma.user.update({
      where: { id },
      data: {
        ...(data.fullName !== undefined ? { fullName: data.fullName } : {}),
        ...(data.mobile !== undefined ? { mobile: data.mobile } : {}),
        ...(data.status !== undefined ? { status: data.status } : {}),
        ...(roleId ? { roleId } : {}),
      },
      select: {
        id: true,
        email: true,
        mobile: true,
        fullName: true,
        status: true,
        role: { select: { id: true, code: true, name: true } },
      },
    });

    await recordAuditLog({
      actorId: actor.userId,
      action: nextRoleCode && nextRoleCode !== existing.role.code ? "USER_ROLE_CHANGED" : "USER_UPDATED",
      entityType: "User",
      entityId: id,
      ipAddress,
      userAgent,
      details: {
        previousRole: existing.role.code,
        newRole: updated.role.code,
        changes: data,
      },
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
    const actor = await requirePermission(PERMISSIONS.USERS_DELETE);
    const { ipAddress, userAgent } = getRequestClientMeta(request);
    const { id } = await context.params;

    if (actor.userId === id) {
      throw new AppError("SELF_DELETE_FORBIDDEN", "You cannot deactivate your own account.", 400);
    }

    const existing = await prisma.user.findFirst({
      where: { id, deletedAt: null },
      include: { role: true },
    });
    if (!existing) throw new AppError("USER_NOT_FOUND", "User not found.", 404);

    if (existing.role.code === "SUPER_ADMIN") {
      if (actor.role !== "SUPER_ADMIN") {
        throw new AppError("FORBIDDEN", "Only a Super Admin can deactivate a Super Admin account.", 403);
      }
      const activeSuperAdmins = await prisma.user.count({
        where: { deletedAt: null, status: "ACTIVE", role: { code: "SUPER_ADMIN" } },
      });
      if (activeSuperAdmins <= 1) {
        throw new AppError(
          "LAST_SUPER_ADMIN_PROTECTED",
          "Cannot delete the last active Super Admin account.",
          400
        );
      }
    }

    await prisma.$transaction(async (tx) => {
      await tx.user.update({
        where: { id },
        data: { deletedAt: new Date(), status: "INACTIVE" },
      });
      await tx.session.updateMany({
        where: { userId: id, revokedAt: null },
        data: { revokedAt: new Date() },
      });
    });

    await recordAuditLog({
      actorId: actor.userId,
      action: "USER_SOFT_DELETED",
      entityType: "User",
      entityId: id,
      ipAddress,
      userAgent,
      details: { targetRole: existing.role.code, email: existing.email },
    });

    return apiSuccess({ deleted: true, id });
  } catch (error) {
    return handleApiError(error);
  }
}
