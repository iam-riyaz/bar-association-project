import { apiSuccess, AppError, handleApiError } from "@/lib/api/response";
import { buildPaginationMeta, parsePagination } from "@/lib/api/pagination";
import { prisma } from "@/lib/db/prisma";

const CMS_CACHE_HEADERS = {
  "Cache-Control": "public, s-maxage=60, stale-while-revalidate=300",
};

export async function GET(request: Request) {
  try {
    const { searchParams } = new URL(request.url);
    const type = (searchParams.get("type") ?? "homepage").toLowerCase();
    const { page, pageSize, skip, take } = parsePagination(searchParams, 12);

    if (type === "homepage") {
      const [notices, news, events, currentCommittee, documents, settings] = await Promise.all([
        prisma.notice.findMany({
          where: { status: "PUBLISHED", deletedAt: null },
          orderBy: [{ isPinned: "desc" }, { publishedAt: "desc" }],
          take: 6,
        }),
        prisma.news.findMany({
          where: { status: "PUBLISHED", deletedAt: null },
          orderBy: { publishedAt: "desc" },
          take: 4,
        }),
        prisma.event.findMany({
          where: { status: "PUBLISHED", deletedAt: null },
          orderBy: { startsAt: "asc" },
          take: 4,
        }),
        prisma.committeeSession.findFirst({
          where: { isCurrent: true, sessionType: "GOVERNING", deletedAt: null },
          include: {
            members: {
              where: { deletedAt: null },
              orderBy: { displayOrder: "asc" },
            },
          },
        }),
        prisma.document.findMany({
          where: { status: "PUBLISHED", isPublic: true, deletedAt: null },
          orderBy: { createdAt: "desc" },
          take: 6,
        }),
        prisma.systemSetting.findMany({ where: { isPublic: true } }),
      ]);

      return apiSuccess({ notices, news, events, currentCommittee, documents, settings }, 200, undefined, CMS_CACHE_HEADERS);
    }

    if (type === "notices") {
      const where = { status: "PUBLISHED" as const, deletedAt: null };
      const [total, items] = await Promise.all([
        prisma.notice.count({ where }),
        prisma.notice.findMany({
          where,
          skip,
          take,
          orderBy: [{ isPinned: "desc" }, { publishedAt: "desc" }],
        }),
      ]);
      return apiSuccess(items, 200, buildPaginationMeta(total, page, pageSize), CMS_CACHE_HEADERS);
    }

    if (type === "news") {
      const where = { status: "PUBLISHED" as const, deletedAt: null };
      const [total, items] = await Promise.all([
        prisma.news.count({ where }),
        prisma.news.findMany({ where, skip, take, orderBy: { publishedAt: "desc" } }),
      ]);
      return apiSuccess(items, 200, buildPaginationMeta(total, page, pageSize), CMS_CACHE_HEADERS);
    }

    if (type === "events") {
      const where = { status: "PUBLISHED" as const, deletedAt: null };
      const [total, items] = await Promise.all([
        prisma.event.count({ where }),
        prisma.event.findMany({ where, skip, take, orderBy: { startsAt: "desc" } }),
      ]);
      return apiSuccess(items, 200, buildPaginationMeta(total, page, pageSize), CMS_CACHE_HEADERS);
    }

    if (type === "gallery") {
      const where = { status: "PUBLISHED" as const, deletedAt: null };
      const [total, items] = await Promise.all([
        prisma.galleryAlbum.count({ where }),
        prisma.galleryAlbum.findMany({
          where,
          skip,
          take,
          orderBy: { createdAt: "desc" },
          include: { images: { orderBy: { displayOrder: "asc" } } },
        }),
      ]);
      return apiSuccess(items, 200, buildPaginationMeta(total, page, pageSize), CMS_CACHE_HEADERS);
    }

    if (type === "documents") {
      const where = { status: "PUBLISHED" as const, isPublic: true, deletedAt: null };
      const [total, items] = await Promise.all([
        prisma.document.count({ where }),
        prisma.document.findMany({ where, skip, take, orderBy: { createdAt: "desc" } }),
      ]);
      return apiSuccess(items, 200, buildPaginationMeta(total, page, pageSize), CMS_CACHE_HEADERS);
    }

    if (type === "committees") {
      const items = await prisma.committeeSession.findMany({
        where: { deletedAt: null },
        orderBy: [{ isCurrent: "desc" }, { startDate: "desc" }],
        include: { members: { where: { deletedAt: null }, orderBy: { displayOrder: "asc" } } },
      });
      return apiSuccess(items, 200, undefined, CMS_CACHE_HEADERS);
    }

    if (type === "elections") {
      const items = await prisma.election.findMany({
        where: { deletedAt: null, status: { not: "DRAFT" } },
        orderBy: { createdAt: "desc" },
        include: {
          candidates: {
            where: { isApproved: true },
            include: { member: { select: { membershipNumber: true, fullName: true } }, result: true },
          },
          _count: { select: { voterList: true } },
        },
      });
      return apiSuccess(items, 200, undefined, CMS_CACHE_HEADERS);
    }

    throw new AppError("INVALID_CMS_TYPE", `Unsupported public CMS type "${type}".`, 400);
  } catch (error) {
    return handleApiError(error);
  }
}
