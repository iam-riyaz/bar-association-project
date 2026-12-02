import { z } from "zod";
import { apiSuccess, handleApiError } from "@/lib/api/response";
import { getRequestClientMeta } from "@/lib/api/pagination";
import { PERMISSIONS } from "@/lib/auth/permissions";
import { recordAuditLog, requirePermission } from "@/lib/auth/session";
import { prisma } from "@/lib/db/prisma";

const periodSchema = z.object({
  title: z.string().trim().min(3).max(120),
  year: z.coerce.number().int().min(2020).max(2100),
  startDate: z.string().datetime().or(z.string().regex(/^\d{4}-\d{2}-\d{2}/)),
  dueDate: z.string().datetime().or(z.string().regex(/^\d{4}-\d{2}-\d{2}/)),
  gracePeriodEnd: z.string().datetime().or(z.string().regex(/^\d{4}-\d{2}-\d{2}/)).optional(),
  feeAmount: z.coerce.number().positive(),
  lateFeeAmount: z.coerce.number().nonnegative().default(0),
  isActive: z.boolean().default(true),
  description: z.string().trim().max(500).optional(),
});

export async function GET() {
  try {
    await requirePermission(PERMISSIONS.MEMBERS_VIEW);
    const periods = await prisma.renewalPeriod.findMany({
      orderBy: { year: "desc" },
    });
    return apiSuccess(periods);
  } catch (error) {
    return handleApiError(error);
  }
}

export async function POST(request: Request) {
  try {
    const actor = await requirePermission(PERMISSIONS.FEES_MANAGE);
    const { ipAddress, userAgent } = getRequestClientMeta(request);
    const body = await request.json();
    const data = periodSchema.parse(body);

    const period = await prisma.renewalPeriod.upsert({
      where: { year: data.year },
      update: {
        title: data.title,
        startDate: new Date(data.startDate),
        dueDate: new Date(data.dueDate),
        gracePeriodEnd: data.gracePeriodEnd ? new Date(data.gracePeriodEnd) : null,
        feeAmount: data.feeAmount,
        lateFeeAmount: data.lateFeeAmount,
        isActive: data.isActive,
        description: data.description ?? null,
      },
      create: {
        title: data.title,
        year: data.year,
        startDate: new Date(data.startDate),
        dueDate: new Date(data.dueDate),
        gracePeriodEnd: data.gracePeriodEnd ? new Date(data.gracePeriodEnd) : null,
        feeAmount: data.feeAmount,
        lateFeeAmount: data.lateFeeAmount,
        isActive: data.isActive,
        description: data.description ?? null,
      },
    });

    await recordAuditLog({
      actorId: actor.userId,
      action: "RENEWAL_PERIOD_CONFIGURED",
      entityType: "RenewalPeriod",
      entityId: period.id,
      ipAddress,
      userAgent,
      details: {
        year: period.year,
        title: period.title,
        feeAmount: Number(period.feeAmount),
        lateFeeAmount: Number(period.lateFeeAmount),
        isActive: period.isActive,
      },
    });

    return apiSuccess(period, 201);
  } catch (error) {
    return handleApiError(error);
  }
}
