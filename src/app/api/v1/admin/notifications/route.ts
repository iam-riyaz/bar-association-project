import { z } from "zod";
import { NotificationChannel, NotificationDeliveryStatus, Prisma } from "@prisma/client";
import { apiSuccess, AppError, handleApiError } from "@/lib/api/response";
import { buildPaginationMeta, getRequestClientMeta, parsePagination } from "@/lib/api/pagination";
import { PERMISSIONS } from "@/lib/auth/permissions";
import { hasPermission, recordAuditLog, requirePermission } from "@/lib/auth/session";
import { prisma } from "@/lib/db/prisma";
import {
  dispatchInstitutionalNotification,
  isSmsProviderConfigured,
  isWhatsAppBusinessAuthorized,
} from "@/lib/notifications/dispatcher";
import { sanitizeRecipientForAudit } from "@/lib/notifications/privacy";

const broadcastSchema = z.object({
  userIds: z.array(z.string().min(1)).optional(),
  broadcastToAllActiveMembers: z.boolean().default(false),
  membershipCategoryCode: z.string().trim().optional(),
  channels: z.array(z.enum(["IN_APP", "EMAIL", "SMS", "WHATSAPP"])).min(1).default(["IN_APP"]),
  templateCode: z.string().trim().min(2).max(80).default("GENERAL_ANNOUNCEMENT"),
  title: z.string().trim().min(3, "Title must be at least 3 characters").max(160),
  message: z.string().trim().min(5, "Message must be at least 5 characters").max(2000),
  dedupePrefix: z.string().trim().max(80).optional(),
});

export async function GET(request: Request) {
  try {
    const actor = await requirePermission(PERMISSIONS.NOTIFICATIONS_SEND);
    const { searchParams } = new URL(request.url);
    const { page, pageSize, skip, take, q } = parsePagination(searchParams);

    const channelParam = searchParams.get("channel")?.toUpperCase();
    const statusParam = searchParams.get("deliveryStatus")?.toUpperCase();
    const templateParam = searchParams.get("templateCode")?.trim();

    const where: Prisma.NotificationWhereInput = {
      ...(channelParam && ["IN_APP", "EMAIL", "SMS", "WHATSAPP"].includes(channelParam)
        ? { channel: channelParam as NotificationChannel }
        : {}),
      ...(statusParam && ["QUEUED", "SENT", "DELIVERED", "FAILED", "READ"].includes(statusParam)
        ? { deliveryStatus: statusParam as NotificationDeliveryStatus }
        : {}),
      ...(templateParam ? { templateCode: templateParam } : {}),
      ...(q
        ? {
            OR: [
              { title: { contains: q, mode: "insensitive" } },
              { message: { contains: q, mode: "insensitive" } },
              { templateCode: { contains: q, mode: "insensitive" } },
              { user: { fullName: { contains: q, mode: "insensitive" } } },
            ],
          }
        : {}),
    };

    const now = new Date();
    const startOfToday = new Date(now.getFullYear(), now.getMonth(), now.getDate());

    const [total, rawItems, todayCount, failedCount, deliveredCount, channelGroups] =
      await Promise.all([
        prisma.notification.count({ where }),
        prisma.notification.findMany({
          where,
          skip,
          take,
          orderBy: { createdAt: "desc" },
          include: {
            user: {
              select: {
                id: true,
                fullName: true,
                email: true,
                mobile: true,
                member: { select: { membershipNumber: true, status: true } },
              },
            },
          },
        }),
        prisma.notification.count({ where: { createdAt: { gte: startOfToday } } }),
        prisma.notification.count({ where: { deliveryStatus: "FAILED" } }),
        prisma.notification.count({
          where: { deliveryStatus: { in: ["DELIVERED", "SENT", "READ"] } },
        }),
        prisma.notification.groupBy({
          by: ["channel"],
          _count: { _all: true },
        }),
      ]);

    // Check if actor has full contact view clearance
    const hasClearance =
      actor.role === "SUPER_ADMIN" ||
      hasPermission(actor, PERMISSIONS.MEMBERS_EDIT) ||
      hasPermission(actor, PERMISSIONS.USERS_VIEW);

    // Sanitize member contact details for privacy
    const sanitizedItems = rawItems.map((n) => {
      const sanitizedUser = sanitizeRecipientForAudit(n.user, hasClearance);
      return {
        id: n.id,
        userId: n.userId,
        channel: n.channel,
        templateCode: n.templateCode,
        title: n.title,
        message: n.message,
        dedupeKey: n.dedupeKey,
        deliveryStatus: n.deliveryStatus,
        readAt: n.readAt,
        metadata: n.metadata,
        createdAt: n.createdAt,
        updatedAt: n.updatedAt,
        recipient: {
          id: n.user.id,
          fullName: sanitizedUser.fullName,
          maskedEmail: sanitizedUser.maskedEmail,
          maskedMobile: sanitizedUser.maskedMobile,
          membershipNumber: n.user.member?.membershipNumber ?? null,
          memberStatus: n.user.member?.status ?? null,
        },
      };
    });

    const channelStats: Record<string, number> = {
      IN_APP: 0,
      EMAIL: 0,
      SMS: 0,
      WHATSAPP: 0,
    };
    channelGroups.forEach((cg) => {
      channelStats[cg.channel] = cg._count._all;
    });

    const totalAll = deliveredCount + failedCount;
    const deliveryRatePercent = totalAll > 0 ? Math.round((deliveredCount / totalAll) * 100) : 100;

    const stats = {
      totalDispatched: total,
      todayDispatched: todayCount,
      deliveredCount,
      failedCount,
      deliveryRatePercent,
      channelStats,
      smsConfigured: isSmsProviderConfigured(),
      whatsAppAuthorized: isWhatsAppBusinessAuthorized(),
    };

    return apiSuccess(
      { items: sanitizedItems, stats },
      200,
      buildPaginationMeta(total, page, pageSize)
    );
  } catch (error) {
    return handleApiError(error);
  }
}

export async function POST(request: Request) {
  try {
    const actor = await requirePermission(PERMISSIONS.NOTIFICATIONS_SEND);
    const { ipAddress, userAgent } = getRequestClientMeta(request);
    const data = broadcastSchema.parse(await request.json());

    // 1. Identify Target Recipients
    let targetUserIds: string[] = [];

    if (data.broadcastToAllActiveMembers) {
      const members = await prisma.member.findMany({
        where: {
          deletedAt: null,
          status: "ACTIVE",
          userId: { not: null },
          ...(data.membershipCategoryCode
            ? { category: { code: data.membershipCategoryCode.toUpperCase() } }
            : {}),
        },
        select: { userId: true },
      });
      targetUserIds = members.map((m) => m.userId!).filter(Boolean);
    } else if (data.userIds && data.userIds.length > 0) {
      targetUserIds = data.userIds;
    }

    // Deduplicate target recipients
    const uniqueUserIds = Array.from(new Set(targetUserIds));

    if (uniqueUserIds.length === 0) {
      throw new AppError("NO_RECIPIENTS", "At least one recipient user or audience must be selected.", 400);
    }

    // 2. Dispatch across requested channels
    let totalCreatedCount = 0;
    const channelDispatchTotals: Record<string, number> = {
      IN_APP: 0,
      EMAIL: 0,
      SMS: 0,
      WHATSAPP: 0,
    };
    const failureLogs: Array<{ userId: string; channel: string; reason: string }> = [];

    const dedupeBase = data.dedupePrefix || `broadcast_${Date.now()}`;

    for (const userId of uniqueUserIds) {
      const summary = await dispatchInstitutionalNotification({
        userId,
        templateCode: data.templateCode,
        channels: data.channels as NotificationChannel[],
        dedupeKey: `${dedupeBase}:${userId}`,
        overrideTitle: data.title,
        overrideMessage: data.message,
      });

      for (const res of summary.dispatchedChannels) {
        if (res.deliveryStatus === "SENT" || res.deliveryStatus === "DELIVERED") {
          totalCreatedCount += 1;
          channelDispatchTotals[res.channel] = (channelDispatchTotals[res.channel] || 0) + 1;
        } else if (res.deliveryStatus === "FAILED") {
          failureLogs.push({
            userId,
            channel: res.channel,
            reason: res.failureReason || "DELIVERY_FAILED",
          });
        }
      }
    }

    // 3. Record Audit Log for Institutional Accountability
    await recordAuditLog({
      actorId: actor.userId,
      action: "NOTIFICATIONS_BROADCAST_SENT",
      entityType: "Notification",
      ipAddress,
      userAgent,
      details: {
        templateCode: data.templateCode,
        channels: data.channels,
        totalRecipients: uniqueUserIds.length,
        totalCreatedCount,
        channelDispatchTotals,
        failureCount: failureLogs.length,
        broadcastToAllActiveMembers: data.broadcastToAllActiveMembers,
        membershipCategoryCode: data.membershipCategoryCode ?? null,
      },
    });

    return apiSuccess(
      {
        dispatchedCount: totalCreatedCount,
        dispatchedRecipients: uniqueUserIds.length,
        dispatchedNotificationsCount: totalCreatedCount,
        channelTotals: channelDispatchTotals,
        failureCount: failureLogs.length,
        failures: failureLogs.slice(0, 10), // Sample of failure logs
      },
      201
    );
  } catch (error) {
    return handleApiError(error);
  }
}
