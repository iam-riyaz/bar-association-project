import { randomBytes } from "crypto";
import { z } from "zod";
import type { ComplaintPriority, ComplaintStatus, Prisma } from "@prisma/client";
import { apiSuccess, handleApiError } from "@/lib/api/response";
import { getRequestClientMeta } from "@/lib/api/pagination";
import {
  parseAdvancedFilters,
  buildDateRangeFilter,
  buildAdvancedPaginationMeta,
} from "@/lib/api/advanced-search";
import { recordAuditLog, requireMemberAuth } from "@/lib/auth/session";
import { prisma } from "@/lib/db/prisma";

const createComplaintSchema = z.object({
  category: z.string().trim().min(2).max(80),
  subject: z.string().trim().min(4).max(200),
  description: z.string().trim().min(10).max(4000),
  priority: z.enum(["LOW", "MEDIUM", "HIGH", "URGENT"]).default("MEDIUM"),
  attachmentKey: z.string().trim().max(300).optional(),
});

export async function GET(request: Request) {
  try {
    const session = await requireMemberAuth();
    const { searchParams } = new URL(request.url);
    const filters = parseAdvancedFilters(searchParams, {
      defaultPageSize: 20,
      allowedSortFields: ["createdAt", "resolvedAt", "priority", "status", "complaintNumber"],
      defaultSortBy: "createdAt",
      defaultSortOrder: "desc",
    });

    const statusParam = (searchParams.get("status") || filters.status)?.trim().toUpperCase() as
      | ComplaintStatus
      | "ALL"
      | undefined;
    const priorityParam = searchParams.get("priority")?.trim().toUpperCase() as
      | ComplaintPriority
      | "ALL"
      | undefined;
    const categoryParam = (searchParams.get("category") || filters.category)?.trim();

    const where: Prisma.ComplaintWhereInput = {
      memberId: session.memberId,
      deletedAt: null,
      ...(statusParam && statusParam !== "ALL" ? { status: statusParam as ComplaintStatus } : {}),
      ...(priorityParam && priorityParam !== "ALL"
        ? { priority: priorityParam as ComplaintPriority }
        : {}),
      ...(categoryParam && categoryParam !== "ALL"
        ? { category: { contains: categoryParam, mode: "insensitive" } }
        : {}),
    };

    if (filters.startDate || filters.endDate) {
      const dateFilter = buildDateRangeFilter(filters.startDate, filters.endDate);
      if (dateFilter) {
        where.createdAt = dateFilter;
      }
    }

    if (filters.q) {
      const q = filters.q;
      where.OR = [
        { complaintNumber: { contains: q, mode: "insensitive" } },
        { subject: { contains: q, mode: "insensitive" } },
        { description: { contains: q, mode: "insensitive" } },
        { category: { contains: q, mode: "insensitive" } },
      ];
    }

    const [total, items] = await Promise.all([
      prisma.complaint.count({ where }),
      prisma.complaint.findMany({
        where,
        skip: filters.skip,
        take: filters.take,
        orderBy: { [filters.sortBy]: filters.sortOrder },
        select: {
          id: true,
          complaintNumber: true,
          category: true,
          subject: true,
          priority: true,
          status: true,
          officialResponse: true,
          resolutionSummary: true,
          resolvedAt: true,
          createdAt: true,
          updatedAt: true,
        },
      }),
    ]);

    return apiSuccess(
      items,
      200,
      buildAdvancedPaginationMeta(total, filters.page, filters.pageSize)
    );
  } catch (error) {
    return handleApiError(error);
  }
}

export async function POST(request: Request) {
  try {
    const session = await requireMemberAuth();
    const { ipAddress, userAgent } = getRequestClientMeta(request);
    const data = createComplaintSchema.parse(await request.json());

    const complaintNumber = `CMP-${new Date().getFullYear()}-${randomBytes(3).toString("hex").toUpperCase()}`;
    const complaint = await prisma.complaint.create({
      data: {
        complaintNumber,
        memberId: session.memberId,
        category: data.category,
        subject: data.subject,
        description: data.description,
        priority: data.priority,
        attachmentKey: data.attachmentKey ?? null,
        status: "SUBMITTED",
      },
    });

    await recordAuditLog({
      actorId: session.userId,
      action: "COMPLAINT_SUBMITTED",
      entityType: "Complaint",
      entityId: complaint.id,
      ipAddress,
      userAgent,
      details: { complaintNumber, category: data.category },
    });

    return apiSuccess(complaint, 201);
  } catch (error) {
    return handleApiError(error);
  }
}
