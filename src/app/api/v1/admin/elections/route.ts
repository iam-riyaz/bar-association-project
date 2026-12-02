import { z } from "zod";
import type { ElectionStatus, Prisma } from "@prisma/client";
import { apiSuccess, handleApiError } from "@/lib/api/response";
import { getRequestClientMeta } from "@/lib/api/pagination";
import {
  parseAdvancedFilters,
  buildDateRangeFilter,
  buildAdvancedPaginationMeta,
} from "@/lib/api/advanced-search";
import { PERMISSIONS } from "@/lib/auth/permissions";
import { recordAuditLog, requirePermission } from "@/lib/auth/session";
import { prisma } from "@/lib/db/prisma";

const createElectionSchema = z.object({
  title: z.string().trim().min(3).max(200),
  sessionYear: z.string().trim().min(4).max(20),
  description: z.string().trim().max(2000).optional(),
  positions: z.array(z.string().trim().min(2).max(80)).min(1),
  nominationStart: z.string().min(4),
  nominationEnd: z.string().min(4),
  scrutinyDate: z.string().optional(),
  pollingDate: z.string().optional(),
});

export async function GET(request: Request) {
  try {
    await requirePermission(PERMISSIONS.ELECTIONS_VIEW);
    const { searchParams } = new URL(request.url);
    const filters = parseAdvancedFilters(searchParams, {
      defaultPageSize: 20,
      allowedSortFields: ["createdAt", "pollingDate", "nominationStart", "title", "sessionYear"],
      defaultSortBy: "createdAt",
      defaultSortOrder: "desc",
    });

    const statusParam = (searchParams.get("status") || filters.status)?.trim().toUpperCase() as
      | ElectionStatus
      | "ALL"
      | undefined;
    const sessionYearParam = searchParams.get("sessionYear")?.trim();

    const where: Prisma.ElectionWhereInput = {
      deletedAt: null,
      ...(statusParam && statusParam !== "ALL" ? { status: statusParam as ElectionStatus } : {}),
      ...(sessionYearParam && sessionYearParam !== "ALL" ? { sessionYear: sessionYearParam } : {}),
    };

    if (filters.startDate || filters.endDate) {
      const dateFilter = buildDateRangeFilter(filters.startDate, filters.endDate);
      if (dateFilter) {
        where.OR = [{ pollingDate: dateFilter }, { createdAt: dateFilter }];
      }
    }

    if (filters.q) {
      const q = filters.q;
      const qClause = [
        { title: { contains: q, mode: "insensitive" as const } },
        { sessionYear: { contains: q, mode: "insensitive" as const } },
        { description: { contains: q, mode: "insensitive" as const } },
      ];
      if (where.OR) {
        where.AND = [{ OR: where.OR }, { OR: qClause }];
        delete where.OR;
      } else {
        where.OR = qClause;
      }
    }

    const [total, elections] = await Promise.all([
      prisma.election.count({ where }),
      prisma.election.findMany({
        where,
        skip: filters.skip,
        take: filters.take,
        orderBy: { [filters.sortBy]: filters.sortOrder },
        include: {
          _count: {
            select: { candidates: true, nominations: true, voterList: true, results: true },
          },
        },
      }),
    ]);

    return apiSuccess(
      elections,
      200,
      buildAdvancedPaginationMeta(total, filters.page, filters.pageSize)
    );
  } catch (error) {
    return handleApiError(error);
  }
}

export async function POST(request: Request) {
  try {
    const actor = await requirePermission(PERMISSIONS.ELECTIONS_CREATE);
    const { ipAddress, userAgent } = getRequestClientMeta(request);
    const data = createElectionSchema.parse(await request.json());

    const election = await prisma.election.create({
      data: {
        title: data.title,
        sessionYear: data.sessionYear,
        description: data.description ?? null,
        positions: data.positions,
        nominationStart: new Date(data.nominationStart),
        nominationEnd: new Date(data.nominationEnd),
        scrutinyDate: data.scrutinyDate ? new Date(data.scrutinyDate) : null,
        pollingDate: data.pollingDate ? new Date(data.pollingDate) : null,
        status: "SCHEDULED",
      },
    });

    await recordAuditLog({
      actorId: actor.userId,
      action: "ELECTION_CREATED",
      entityType: "Election",
      entityId: election.id,
      ipAddress,
      userAgent,
      details: { title: election.title, sessionYear: election.sessionYear },
    });

    return apiSuccess(election, 201);
  } catch (error) {
    return handleApiError(error);
  }
}
