import { z } from "zod";
import { apiSuccess, AppError, handleApiError } from "@/lib/api/response";
import { buildPaginationMeta, getRequestClientMeta, parsePagination } from "@/lib/api/pagination";
import { hashPassword } from "@/lib/auth/password";
import { PERMISSIONS } from "@/lib/auth/permissions";
import { recordAuditLog, requirePermission } from "@/lib/auth/session";
import { prisma } from "@/lib/db/prisma";

const createUserSchema = z.object({
  email: z.string().trim().email(),
  mobile: z.string().trim().min(10).max(15).optional(),
  fullName: z.string().trim().min(2).max(120),
  password: z.string().min(8).max(128),
  roleCode: z.string().trim().min(2).max(50),
});

export async function GET(request: Request) {
  try {
    await requirePermission(PERMISSIONS.USERS_VIEW);
    const { searchParams } = new URL(request.url);
    const { page, pageSize, skip, take, q, sortOrder } = parsePagination(searchParams);
    const roleCode = searchParams.get("role")?.trim().toUpperCase();

    const where = {
      deletedAt: null,
      ...(roleCode ? { role: { code: roleCode } } : {}),
      ...(q
        ? {
            OR: [
              { fullName: { contains: q, mode: "insensitive" as const } },
              { email: { contains: q, mode: "insensitive" as const } },
              { mobile: { contains: q } },
            ],
          }
        : {}),
    };

    const [total, items] = await Promise.all([
      prisma.user.count({ where }),
      prisma.user.findMany({
        where,
        skip,
        take,
        orderBy: { createdAt: sortOrder },
        select: {
          id: true,
          email: true,
          mobile: true,
          fullName: true,
          status: true,
          lastLoginAt: true,
          createdAt: true,
          role: { select: { id: true, code: true, name: true } },
          member: { select: { id: true, membershipNumber: true } },
        },
      }),
    ]);

    return apiSuccess(items, 200, buildPaginationMeta(total, page, pageSize));
  } catch (error) {
    return handleApiError(error);
  }
}

export async function POST(request: Request) {
  try {
    const actor = await requirePermission(PERMISSIONS.USERS_CREATE);
    const { ipAddress, userAgent } = getRequestClientMeta(request);
    const body = await request.json();
    const data = createUserSchema.parse(body);

    const requestedRoleCode = data.roleCode.toUpperCase();
    if (requestedRoleCode === "SUPER_ADMIN" && actor.role !== "SUPER_ADMIN") {
      throw new AppError(
        "FORBIDDEN",
        "Only an existing Super Admin can create a Super Admin account.",
        403
      );
    }

    const role = await prisma.role.findUnique({ where: { code: requestedRoleCode } });
    if (!role) {
      throw new AppError("ROLE_NOT_FOUND", `Role "${data.roleCode}" does not exist.`, 404);
    }

    const existing = await prisma.user.findFirst({
      where: {
        OR: [
          { email: data.email.toLowerCase() },
          ...(data.mobile ? [{ mobile: data.mobile }] : []),
        ],
      },
    });
    if (existing) {
      throw new AppError("DUPLICATE_USER", "A user with this email or mobile already exists.", 409);
    }

    const user = await prisma.user.create({
      data: {
        email: data.email.toLowerCase(),
        mobile: data.mobile ?? null,
        fullName: data.fullName,
        passwordHash: hashPassword(data.password),
        roleId: role.id,
        emailVerifiedAt: new Date(),
      },
      select: {
        id: true,
        email: true,
        mobile: true,
        fullName: true,
        status: true,
        createdAt: true,
        role: { select: { id: true, code: true, name: true } },
      },
    });

    await recordAuditLog({
      actorId: actor.userId,
      action: "USER_CREATED",
      entityType: "User",
      entityId: user.id,
      ipAddress,
      userAgent,
      details: { roleCode: role.code, email: user.email },
    });

    return apiSuccess(user, 201);
  } catch (error) {
    return handleApiError(error);
  }
}
