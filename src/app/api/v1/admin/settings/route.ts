import { z } from "zod";
import type { Prisma } from "@prisma/client";
import { apiSuccess, handleApiError } from "@/lib/api/response";
import { getRequestClientMeta } from "@/lib/api/pagination";
import { PERMISSIONS } from "@/lib/auth/permissions";
import { recordAuditLog, requirePermission } from "@/lib/auth/session";
import { prisma } from "@/lib/db/prisma";

const upsertSettingSchema = z.object({
  key: z.string().trim().min(2).max(100),
  value: z.unknown(),
  group: z.string().trim().min(2).max(50).default("GENERAL"),
  description: z.string().trim().max(300).optional(),
  isPublic: z.boolean().default(false),
});

export async function GET() {
  try {
    await requirePermission(PERMISSIONS.SETTINGS_MANAGE);
    const settings = await prisma.systemSetting.findMany({
      orderBy: [{ group: "asc" }, { key: "asc" }],
    });
    return apiSuccess(settings);
  } catch (error) {
    return handleApiError(error);
  }
}

export async function PATCH(request: Request) {
  try {
    const actor = await requirePermission(PERMISSIONS.SETTINGS_MANAGE);
    const { ipAddress, userAgent } = getRequestClientMeta(request);
    const data = upsertSettingSchema.parse(await request.json());

    const setting = await prisma.systemSetting.upsert({
      where: { key: data.key },
      update: {
        value: data.value as Prisma.InputJsonValue,
        group: data.group,
        description: data.description,
        isPublic: data.isPublic,
        updatedBy: actor.userId,
      },
      create: {
        key: data.key,
        value: data.value as Prisma.InputJsonValue,
        group: data.group,
        description: data.description,
        isPublic: data.isPublic,
        updatedBy: actor.userId,
      },
    });

    await recordAuditLog({
      actorId: actor.userId,
      action: "SYSTEM_SETTING_UPDATED",
      entityType: "SystemSetting",
      entityId: setting.id,
      ipAddress,
      userAgent,
      details: { key: data.key, group: data.group, isPublic: data.isPublic },
    });

    return apiSuccess(setting);
  } catch (error) {
    return handleApiError(error);
  }
}
