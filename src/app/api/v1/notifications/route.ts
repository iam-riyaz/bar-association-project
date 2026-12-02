import { z } from "zod";
import { NotificationChannel, Prisma } from "@prisma/client";
import { apiSuccess, handleApiError } from "@/lib/api/response";
import { buildPaginationMeta, parsePagination } from "@/lib/api/pagination";
import { requireAuth } from "@/lib/auth/session";
import { prisma } from "@/lib/db/prisma";

const markReadSchema = z.object({
  notificationIds: z.array(z.string()).optional(),
  markAllRead: z.boolean().optional(),
});

export async function GET(request: Request) {
  try {
    const session = await requireAuth();
    const { searchParams } = new URL(request.url);
    const { page, pageSize, skip, take, q } = parsePagination(searchParams);

    const channelParam = searchParams.get("channel")?.toUpperCase();
    const unreadOnly = searchParams.get("unreadOnly") === "true";

    const where: Prisma.NotificationWhereInput = {
      userId: session.userId,
      ...(unreadOnly ? { readAt: null } : {}),
      ...(channelParam && ["IN_APP", "EMAIL", "SMS", "WHATSAPP"].includes(channelParam)
        ? { channel: channelParam as NotificationChannel }
        : {}),
      ...(q
        ? {
            OR: [
              { title: { contains: q, mode: "insensitive" } },
              { message: { contains: q, mode: "insensitive" } },
              { templateCode: { contains: q, mode: "insensitive" } },
            ],
          }
        : {}),
    };

    const [total, unreadCount, items] = await Promise.all([
      prisma.notification.count({ where }),
      prisma.notification.count({ where: { userId: session.userId, readAt: null } }),
      prisma.notification.findMany({
        where,
        skip,
        take,
        orderBy: { createdAt: "desc" },
      }),
    ]);

    return apiSuccess(
      { unreadCount, items },
      200,
      buildPaginationMeta(total, page, pageSize)
    );
  } catch (error) {
    return handleApiError(error);
  }
}

export async function PATCH(request: Request) {
  try {
    const session = await requireAuth();
    const data = markReadSchema.parse(await request.json());

    const result = await prisma.notification.updateMany({
      where: {
        userId: session.userId,
        readAt: null,
        ...(data.markAllRead
          ? {}
          : data.notificationIds?.length
            ? { id: { in: data.notificationIds } }
            : { id: "__none__" }),
      },
      data: { readAt: new Date(), deliveryStatus: "READ" },
    });

    return apiSuccess({ updatedCount: result.count });
  } catch (error) {
    return handleApiError(error);
  }
}
