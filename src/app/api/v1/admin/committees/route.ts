import { z } from "zod";
import type { CommitteeSessionType, Prisma } from "@prisma/client";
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

const createSessionSchema = z.object({
  kind: z.literal("SESSION"),
  title: z.string().trim().min(2).max(160),
  sessionType: z.enum(["GOVERNING", "ELDERS", "SPECIAL"]).default("GOVERNING"),
  startDate: z.string().min(4),
  endDate: z.string().nullable().optional(),
  isCurrent: z.boolean().default(false),
  description: z.string().trim().max(1000).optional(),
});

const createMemberSchema = z.object({
  kind: z.literal("MEMBER"),
  sessionId: z.string().min(1),
  memberId: z.string().nullable().optional(),
  fullName: z.string().trim().min(2).max(120),
  designation: z.string().trim().min(2).max(100),
  displayOrder: z.coerce.number().int().default(100),
  chamberOffice: z.string().trim().max(200).optional(),
  bio: z.string().trim().max(2000).optional(),
  isFormerLeader: z.boolean().default(false),
});

const postSchema = z.discriminatedUnion("kind", [createSessionSchema, createMemberSchema]);

export async function GET(request: Request) {
  try {
    await requirePermission(PERMISSIONS.COMMITTEES_VIEW);
    const { searchParams } = new URL(request.url);
    const filters = parseAdvancedFilters(searchParams, {
      defaultPageSize: 20,
      allowedSortFields: ["startDate", "createdAt", "title"],
      defaultSortBy: "startDate",
      defaultSortOrder: "desc",
    });

    const sessionTypeParam = (
      searchParams.get("sessionType") || filters.type
    )?.trim().toUpperCase() as CommitteeSessionType | "ALL" | undefined;
    const isCurrentParam = searchParams.get("isCurrent");

    const where: Prisma.CommitteeSessionWhereInput = {
      deletedAt: null,
      ...(sessionTypeParam && sessionTypeParam !== "ALL"
        ? { sessionType: sessionTypeParam as CommitteeSessionType }
        : {}),
      ...(isCurrentParam !== null && isCurrentParam !== undefined && isCurrentParam !== "" && isCurrentParam !== "ALL"
        ? { isCurrent: isCurrentParam === "true" }
        : {}),
    };

    if (filters.startDate || filters.endDate) {
      const dateFilter = buildDateRangeFilter(filters.startDate, filters.endDate);
      if (dateFilter) {
        where.startDate = dateFilter;
      }
    }

    if (filters.q) {
      const q = filters.q;
      where.OR = [
        { title: { contains: q, mode: "insensitive" } },
        { description: { contains: q, mode: "insensitive" } },
        {
          members: {
            some: {
              deletedAt: null,
              OR: [
                { fullName: { contains: q, mode: "insensitive" } },
                { designation: { contains: q, mode: "insensitive" } },
              ],
            },
          },
        },
      ];
    }

    const [total, sessions] = await Promise.all([
      prisma.committeeSession.count({ where }),
      prisma.committeeSession.findMany({
        where,
        skip: filters.skip,
        take: filters.take,
        orderBy: [{ isCurrent: "desc" }, { [filters.sortBy]: filters.sortOrder }],
        include: {
          members: {
            where: { deletedAt: null },
            orderBy: { displayOrder: "asc" },
          },
        },
      }),
    ]);

    return apiSuccess(
      sessions,
      200,
      buildAdvancedPaginationMeta(total, filters.page, filters.pageSize)
    );
  } catch (error) {
    return handleApiError(error);
  }
}

export async function POST(request: Request) {
  try {
    const actor = await requirePermission(PERMISSIONS.COMMITTEES_MANAGE);
    const { ipAddress, userAgent } = getRequestClientMeta(request);
    const data = postSchema.parse(await request.json());

    if (data.kind === "SESSION") {
      const session = await prisma.$transaction(async (tx) => {
        if (data.isCurrent) {
          await tx.committeeSession.updateMany({
            where: { sessionType: data.sessionType, isCurrent: true },
            data: { isCurrent: false },
          });
        }
        return tx.committeeSession.create({
          data: {
            title: data.title,
            sessionType: data.sessionType,
            startDate: new Date(data.startDate),
            endDate: data.endDate ? new Date(data.endDate) : null,
            isCurrent: data.isCurrent,
            description: data.description ?? null,
          },
        });
      });

      await recordAuditLog({
        actorId: actor.userId,
        action: "COMMITTEE_SESSION_CREATED",
        entityType: "CommitteeSession",
        entityId: session.id,
        ipAddress,
        userAgent,
        details: { title: session.title },
      });
      return apiSuccess(session, 201);
    }

    const parentSession = await prisma.committeeSession.findFirst({
      where: { id: data.sessionId, deletedAt: null },
    });
    if (!parentSession) {
      throw new AppError("SESSION_NOT_FOUND", "Committee session not found.", 404);
    }

    const cm = await prisma.committeeMember.create({
      data: {
        sessionId: data.sessionId,
        memberId: data.memberId ?? null,
        fullName: data.fullName,
        designation: data.designation,
        displayOrder: data.displayOrder,
        chamberOffice: data.chamberOffice ?? null,
        bio: data.bio ?? null,
        isFormerLeader: data.isFormerLeader,
      },
    });

    await recordAuditLog({
      actorId: actor.userId,
      action: "COMMITTEE_MEMBER_ADDED",
      entityType: "CommitteeMember",
      entityId: cm.id,
      ipAddress,
      userAgent,
      details: { fullName: cm.fullName, designation: cm.designation },
    });

    return apiSuccess(cm, 201);
  } catch (error) {
    return handleApiError(error);
  }
}
