import { z } from "zod";
import { apiSuccess, AppError, handleApiError } from "@/lib/api/response";
import { getRequestClientMeta } from "@/lib/api/pagination";
import { PERMISSIONS } from "@/lib/auth/permissions";
import { recordAuditLog, requirePermission } from "@/lib/auth/session";
import { prisma } from "@/lib/db/prisma";

const createRoleSchema = z.object({
  code: z
    .string()
    .trim()
    .min(2)
    .max(50)
    .regex(/^[A-Z0-9_]+$/, "Role code must be uppercase letters, numbers, and underscores"),
  name: z.string().trim().min(2).max(100),
  description: z.string().trim().max(300).optional(),
  permissionCodes: z.array(z.string()).default([]),
});

export async function GET() {
  try {
    await requirePermission(PERMISSIONS.ROLES_VIEW);
    const [roles, permissions] = await Promise.all([
      prisma.role.findMany({
        orderBy: [{ isSystem: "desc" }, { name: "asc" }],
        include: {
          permissions: { include: { permission: true } },
          _count: { select: { users: true } },
        },
      }),
      prisma.permission.findMany({ orderBy: [{ module: "asc" }, { code: "asc" }] }),
    ]);

    return apiSuccess({
      roles: roles.map((r) => ({
        id: r.id,
        code: r.code,
        name: r.name,
        description: r.description,
        isSystem: r.isSystem,
        usersCount: r._count.users,
        permissions: r.permissions.map((rp) => rp.permission.code),
      })),
      permissions,
    });
  } catch (error) {
    return handleApiError(error);
  }
}

export async function POST(request: Request) {
  try {
    const actor = await requirePermission(PERMISSIONS.ROLES_MANAGE);
    const { ipAddress, userAgent } = getRequestClientMeta(request);
    const data = createRoleSchema.parse(await request.json());

    const exists = await prisma.role.findUnique({ where: { code: data.code } });
    if (exists) throw new AppError("DUPLICATE_ROLE", "Role code already exists.", 409);

    const permissions = await prisma.permission.findMany({
      where: { code: { in: data.permissionCodes } },
    });

    const role = await prisma.role.create({
      data: {
        code: data.code,
        name: data.name,
        description: data.description ?? null,
        isSystem: false,
        permissions: {
          create: permissions.map((p) => ({ permissionId: p.id })),
        },
      },
      include: { permissions: { include: { permission: true } } },
    });

    await recordAuditLog({
      actorId: actor.userId,
      action: "ROLE_CREATED",
      entityType: "Role",
      entityId: role.id,
      ipAddress,
      userAgent,
      details: { code: role.code, permissions: permissions.map((p) => p.code) },
    });

    return apiSuccess(
      {
        id: role.id,
        code: role.code,
        name: role.name,
        description: role.description,
        isSystem: role.isSystem,
        permissions: role.permissions.map((rp) => rp.permission.code),
      },
      201
    );
  } catch (error) {
    return handleApiError(error);
  }
}
