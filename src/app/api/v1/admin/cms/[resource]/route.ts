import { randomBytes } from "crypto";
import { z } from "zod";
import type { ContentStatus, NoticeType, Prisma } from "@prisma/client";
import { apiSuccess, AppError, handleApiError } from "@/lib/api/response";
import { getRequestClientMeta } from "@/lib/api/pagination";
import {
  parseAdvancedFilters,
  buildDateRangeFilter,
  buildAdvancedPaginationMeta,
} from "@/lib/api/advanced-search";
import { PERMISSIONS } from "@/lib/auth/permissions";
import { recordAuditLog, requirePermission } from "@/lib/auth/session";
import { prisma } from "@/lib/db/prisma";
import { slugify } from "@/lib/utils";

const newsSchema = z.object({
  title: z.string().trim().min(3).max(200),
  summary: z.string().trim().max(500).optional(),
  content: z.string().trim().min(5),
  coverImageUrl: z.string().trim().max(500).optional(),
  status: z.enum(["DRAFT", "PUBLISHED", "UNPUBLISHED", "ARCHIVED"]).default("DRAFT"),
});

const noticeSchema = z.object({
  title: z.string().trim().min(3).max(200),
  noticeType: z.enum(["NOTICE", "CIRCULAR", "ANNOUNCEMENT", "ELECTION_NOTICE"]).default("NOTICE"),
  summary: z.string().trim().max(500).optional(),
  content: z.string().trim().min(5),
  attachmentUrl: z.string().trim().max(500).optional(),
  isPinned: z.boolean().default(false),
  status: z.enum(["DRAFT", "PUBLISHED", "UNPUBLISHED", "ARCHIVED"]).default("DRAFT"),
});

const eventSchema = z.object({
  title: z.string().trim().min(3).max(200),
  summary: z.string().trim().max(500).optional(),
  description: z.string().trim().min(5),
  venue: z.string().trim().max(200).optional(),
  startsAt: z.string().min(4),
  endsAt: z.string().optional(),
  status: z.enum(["DRAFT", "PUBLISHED", "UNPUBLISHED", "ARCHIVED"]).default("DRAFT"),
});

const gallerySchema = z.object({
  title: z.string().trim().min(3).max(200),
  description: z.string().trim().max(1000).optional(),
  coverImageUrl: z.string().trim().max(500).optional(),
  eventDate: z.string().optional(),
  status: z.enum(["DRAFT", "PUBLISHED", "UNPUBLISHED", "ARCHIVED"]).default("DRAFT"),
  images: z
    .array(
      z.object({
        title: z.string().trim().max(150).optional(),
        caption: z.string().trim().max(400).optional(),
        imageUrl: z.string().trim().min(3).max(500),
      })
    )
    .default([]),
});

const documentSchema = z.object({
  title: z.string().trim().min(3).max(200),
  category: z.string().trim().min(2).max(60),
  description: z.string().trim().max(500).optional(),
  fileName: z.string().trim().min(2).max(200),
  storageKey: z.string().trim().min(2).max(300),
  mimeType: z.string().trim().default("application/pdf"),
  sizeBytes: z.coerce.number().int().positive().default(1024),
  isPublic: z.boolean().default(true),
  status: z.enum(["DRAFT", "PUBLISHED", "UNPUBLISHED", "ARCHIVED"]).default("PUBLISHED"),
});

function uniqueSlug(title: string): string {
  return `${slugify(title)}-${randomBytes(2).toString("hex")}`;
}

export async function GET(
  request: Request,
  context: { params: Promise<{ resource: string }> }
) {
  try {
    const { resource } = await context.params;
    const key = resource.toLowerCase();
    await requirePermission(key === "enquiries" ? PERMISSIONS.ENQUIRIES_MANAGE : PERMISSIONS.CMS_VIEW);

    const { searchParams } = new URL(request.url);

    if (key === "news") {
      const filters = parseAdvancedFilters(searchParams, {
        defaultPageSize: 20,
        allowedSortFields: ["createdAt", "publishedAt", "title", "status"],
        defaultSortBy: "createdAt",
        defaultSortOrder: "desc",
      });

      const statusParam = (searchParams.get("status") || filters.status)?.trim().toUpperCase() as
        | ContentStatus
        | "ALL"
        | undefined;

      const where: Prisma.NewsWhereInput = {
        deletedAt: null,
        ...(statusParam && statusParam !== "ALL" ? { status: statusParam as ContentStatus } : {}),
      };

      if (filters.startDate || filters.endDate) {
        const dateFilter = buildDateRangeFilter(filters.startDate, filters.endDate);
        if (dateFilter) {
          where.OR = [{ publishedAt: dateFilter }, { createdAt: dateFilter }];
        }
      }

      if (filters.q) {
        const q = filters.q;
        const qClause = [
          { title: { contains: q, mode: "insensitive" as const } },
          { summary: { contains: q, mode: "insensitive" as const } },
          { content: { contains: q, mode: "insensitive" as const } },
        ];
        if (where.OR) {
          where.AND = [{ OR: where.OR }, { OR: qClause }];
          delete where.OR;
        } else {
          where.OR = qClause;
        }
      }

      const [total, items] = await Promise.all([
        prisma.news.count({ where }),
        prisma.news.findMany({
          where,
          skip: filters.skip,
          take: filters.take,
          orderBy: { [filters.sortBy]: filters.sortOrder },
        }),
      ]);
      return apiSuccess(items, 200, buildAdvancedPaginationMeta(total, filters.page, filters.pageSize));
    }

    if (key === "notices") {
      const filters = parseAdvancedFilters(searchParams, {
        defaultPageSize: 20,
        allowedSortFields: ["createdAt", "publishedAt", "title", "isPinned", "noticeType", "status"],
        defaultSortBy: "createdAt",
        defaultSortOrder: "desc",
      });

      const statusParam = (searchParams.get("status") || filters.status)?.trim().toUpperCase() as
        | ContentStatus
        | "ALL"
        | undefined;
      const noticeTypeParam = (
        searchParams.get("noticeType") || filters.type
      )?.trim().toUpperCase() as NoticeType | "ALL" | undefined;
      const isPinnedParam = searchParams.get("isPinned");

      const where: Prisma.NoticeWhereInput = {
        deletedAt: null,
        ...(statusParam && statusParam !== "ALL" ? { status: statusParam as ContentStatus } : {}),
        ...(noticeTypeParam && noticeTypeParam !== "ALL"
          ? { noticeType: noticeTypeParam as NoticeType }
          : {}),
        ...(isPinnedParam !== null && isPinnedParam !== undefined && isPinnedParam !== "" && isPinnedParam !== "ALL"
          ? { isPinned: isPinnedParam === "true" }
          : {}),
      };

      if (filters.startDate || filters.endDate) {
        const dateFilter = buildDateRangeFilter(filters.startDate, filters.endDate);
        if (dateFilter) {
          where.OR = [{ publishedAt: dateFilter }, { createdAt: dateFilter }];
        }
      }

      if (filters.q) {
        const q = filters.q;
        const qClause = [
          { title: { contains: q, mode: "insensitive" as const } },
          { summary: { contains: q, mode: "insensitive" as const } },
          { content: { contains: q, mode: "insensitive" as const } },
        ];
        if (where.OR) {
          where.AND = [{ OR: where.OR }, { OR: qClause }];
          delete where.OR;
        } else {
          where.OR = qClause;
        }
      }

      const orderBy: Prisma.NoticeOrderByWithRelationInput[] = [
        ...(filters.sortBy === "isPinned"
          ? [{ isPinned: filters.sortOrder }]
          : [{ isPinned: "desc" as const }, { [filters.sortBy]: filters.sortOrder }]),
      ];

      const [total, items] = await Promise.all([
        prisma.notice.count({ where }),
        prisma.notice.findMany({
          where,
          skip: filters.skip,
          take: filters.take,
          orderBy,
        }),
      ]);
      return apiSuccess(items, 200, buildAdvancedPaginationMeta(total, filters.page, filters.pageSize));
    }

    // Generic CMS handling for events, gallery, documents, enquiries
    const filters = parseAdvancedFilters(searchParams, {
      defaultPageSize: 20,
      allowedSortFields: ["createdAt", "title"],
      defaultSortBy: "createdAt",
      defaultSortOrder: "desc",
    });

    if (key === "events") {
      const where: Prisma.EventWhereInput = {
        deletedAt: null,
        ...(filters.q
          ? {
              OR: [
                { title: { contains: filters.q, mode: "insensitive" } },
                { summary: { contains: filters.q, mode: "insensitive" } },
                { description: { contains: filters.q, mode: "insensitive" } },
                { venue: { contains: filters.q, mode: "insensitive" } },
              ],
            }
          : {}),
      };
      const [total, items] = await Promise.all([
        prisma.event.count({ where }),
        prisma.event.findMany({
          where,
          skip: filters.skip,
          take: filters.take,
          orderBy: { startsAt: "desc" },
        }),
      ]);
      return apiSuccess(items, 200, buildAdvancedPaginationMeta(total, filters.page, filters.pageSize));
    }
    if (key === "gallery") {
      const where: Prisma.GalleryAlbumWhereInput = {
        deletedAt: null,
        ...(filters.q
          ? {
              OR: [
                { title: { contains: filters.q, mode: "insensitive" } },
                { description: { contains: filters.q, mode: "insensitive" } },
              ],
            }
          : {}),
      };
      const [total, items] = await Promise.all([
        prisma.galleryAlbum.count({ where }),
        prisma.galleryAlbum.findMany({
          where,
          skip: filters.skip,
          take: filters.take,
          orderBy: { createdAt: "desc" },
          include: { images: { orderBy: { displayOrder: "asc" } } },
        }),
      ]);
      return apiSuccess(items, 200, buildAdvancedPaginationMeta(total, filters.page, filters.pageSize));
    }
    if (key === "documents") {
      const where: Prisma.DocumentWhereInput = {
        deletedAt: null,
        ...(filters.q
          ? {
              OR: [
                { title: { contains: filters.q, mode: "insensitive" } },
                { description: { contains: filters.q, mode: "insensitive" } },
                { fileName: { contains: filters.q, mode: "insensitive" } },
              ],
            }
          : {}),
      };
      const [total, items] = await Promise.all([
        prisma.document.count({ where }),
        prisma.document.findMany({
          where,
          skip: filters.skip,
          take: filters.take,
          orderBy: { createdAt: "desc" },
        }),
      ]);
      return apiSuccess(items, 200, buildAdvancedPaginationMeta(total, filters.page, filters.pageSize));
    }
    if (key === "enquiries") {
      const where: Prisma.EnquiryWhereInput = {
        ...(filters.q
          ? {
              OR: [
                { fullName: { contains: filters.q, mode: "insensitive" } },
                { email: { contains: filters.q, mode: "insensitive" } },
                { subject: { contains: filters.q, mode: "insensitive" } },
                { message: { contains: filters.q, mode: "insensitive" } },
              ],
            }
          : {}),
      };
      const [total, items] = await Promise.all([
        prisma.enquiry.count({ where }),
        prisma.enquiry.findMany({
          where,
          skip: filters.skip,
          take: filters.take,
          orderBy: { createdAt: "desc" },
        }),
      ]);
      return apiSuccess(items, 200, buildAdvancedPaginationMeta(total, filters.page, filters.pageSize));
    }

    throw new AppError("INVALID_CMS_RESOURCE", `Unsupported CMS resource "${resource}".`, 404);
  } catch (error) {
    return handleApiError(error);
  }
}

export async function POST(
  request: Request,
  context: { params: Promise<{ resource: string }> }
) {
  try {
    const actor = await requirePermission(PERMISSIONS.CMS_CREATE);
    const { ipAddress, userAgent } = getRequestClientMeta(request);
    const { resource } = await context.params;
    const key = resource.toLowerCase();
    const body = await request.json();

    if (key === "news") {
      const data = newsSchema.parse(body);
      const item = await prisma.news.create({
        data: {
          slug: uniqueSlug(data.title),
          title: data.title,
          summary: data.summary ?? null,
          content: data.content,
          coverImageUrl: data.coverImageUrl ?? null,
          status: data.status,
          publishedAt: data.status === "PUBLISHED" ? new Date() : null,
          authorId: actor.userId,
        },
      });
      await recordAuditLog({ actorId: actor.userId, action: "CMS_NEWS_CREATED", entityType: "News", entityId: item.id, ipAddress, userAgent });
      return apiSuccess(item, 201);
    }

    if (key === "notices") {
      const data = noticeSchema.parse(body);
      const item = await prisma.notice.create({
        data: {
          slug: uniqueSlug(data.title),
          title: data.title,
          noticeType: data.noticeType,
          summary: data.summary ?? null,
          content: data.content,
          attachmentUrl: data.attachmentUrl ?? null,
          isPinned: data.isPinned,
          status: data.status,
          publishedAt: data.status === "PUBLISHED" ? new Date() : null,
          authorId: actor.userId,
        },
      });
      if (data.status === "PUBLISHED") {
        const activeMembers = await prisma.member.findMany({
          where: { deletedAt: null, status: "ACTIVE", userId: { not: null } },
          select: { userId: true },
        });
        for (const m of activeMembers) {
          if (!m.userId) continue;
          await prisma.notification.create({
            data: {
              userId: m.userId,
              channel: "IN_APP",
              templateCode: "CMS_NOTICE_PUBLISHED",
              title: `Circular: ${data.title}`,
              message: data.summary || data.title,
              dedupeKey: `notice-${item.id}:${m.userId}`,
            },
          });
        }
      }

      await recordAuditLog({ actorId: actor.userId, action: "CMS_NOTICE_CREATED", entityType: "Notice", entityId: item.id, ipAddress, userAgent });
      return apiSuccess(item, 201);
    }

    if (key === "events") {
      const data = eventSchema.parse(body);
      const item = await prisma.event.create({
        data: {
          slug: uniqueSlug(data.title),
          title: data.title,
          summary: data.summary ?? null,
          description: data.description,
          venue: data.venue ?? null,
          startsAt: new Date(data.startsAt),
          endsAt: data.endsAt ? new Date(data.endsAt) : null,
          status: data.status,
          publishedAt: data.status === "PUBLISHED" ? new Date() : null,
          authorId: actor.userId,
        },
      });
      await recordAuditLog({ actorId: actor.userId, action: "CMS_EVENT_CREATED", entityType: "Event", entityId: item.id, ipAddress, userAgent });
      return apiSuccess(item, 201);
    }

    if (key === "gallery") {
      const data = gallerySchema.parse(body);
      const item = await prisma.galleryAlbum.create({
        data: {
          slug: uniqueSlug(data.title),
          title: data.title,
          description: data.description ?? null,
          coverImageUrl: data.coverImageUrl ?? null,
          eventDate: data.eventDate ? new Date(data.eventDate) : null,
          status: data.status,
          publishedAt: data.status === "PUBLISHED" ? new Date() : null,
          images: {
            create: data.images.map((img, idx) => ({
              title: img.title ?? null,
              caption: img.caption ?? null,
              imageUrl: img.imageUrl,
              displayOrder: idx,
            })),
          },
        },
        include: { images: true },
      });
      await recordAuditLog({ actorId: actor.userId, action: "CMS_GALLERY_CREATED", entityType: "GalleryAlbum", entityId: item.id, ipAddress, userAgent });
      return apiSuccess(item, 201);
    }

    if (key === "documents") {
      const data = documentSchema.parse(body);
      const item = await prisma.document.create({
        data: {
          slug: uniqueSlug(data.title),
          title: data.title,
          category: data.category.toUpperCase(),
          description: data.description ?? null,
          fileName: data.fileName,
          storageKey: data.storageKey,
          mimeType: data.mimeType,
          sizeBytes: data.sizeBytes,
          isPublic: data.isPublic,
          status: data.status,
          uploadedById: actor.userId,
        },
      });
      await recordAuditLog({ actorId: actor.userId, action: "CMS_DOCUMENT_CREATED", entityType: "Document", entityId: item.id, ipAddress, userAgent });
      return apiSuccess(item, 201);
    }

    throw new AppError("INVALID_CMS_RESOURCE", `Cannot create resource "${resource}" here.`, 404);
  } catch (error) {
    return handleApiError(error);
  }
}
