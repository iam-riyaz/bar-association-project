import { DocumentVerificationStatus, Prisma } from "@prisma/client";
import { apiSuccess, handleApiError } from "@/lib/api/response";
import {
  parseAdvancedFilters,
  buildDateRangeFilter,
  buildAdvancedPaginationMeta,
} from "@/lib/api/advanced-search";
import { PERMISSIONS } from "@/lib/auth/permissions";
import { requirePermission } from "@/lib/auth/session";
import { prisma } from "@/lib/db/prisma";
import { computeDocumentExpiryStatus, getDocumentCategoryLabel } from "@/lib/documents/constants";

export async function GET(request: Request) {
  try {
    await requirePermission(PERMISSIONS.DOCUMENTS_VIEW);

    const { searchParams } = new URL(request.url);
    const filters = parseAdvancedFilters(searchParams, {
      defaultPageSize: 20,
      allowedSortFields: ["createdAt", "expiresAt", "documentType", "verificationStatus", "fileName", "title", "version"],
      defaultSortBy: "createdAt",
      defaultSortOrder: "desc",
    });

    const verificationStatus = (searchParams.get("verificationStatus") || filters.status)?.trim();
    const documentType = (searchParams.get("documentType") || filters.type)?.trim();
    const memberId = searchParams.get("memberId")?.trim();
    const applicationId = searchParams.get("applicationId")?.trim();
    const isLatestParam = searchParams.get("isLatest");
    const expiryStatus = searchParams.get("expiryStatus")?.trim(); // VALID, EXPIRING_SOON, EXPIRED

    const now = new Date();
    const in30Days = new Date(Date.now() + 30 * 24 * 60 * 60 * 1000);

    const where: Prisma.MemberDocumentWhereInput = {
      deletedAt: null,
      ...(isLatestParam === "false" ? {} : isLatestParam === "all" ? {} : { isLatest: true }),
      ...(verificationStatus && verificationStatus !== "ALL"
        ? { verificationStatus: verificationStatus as DocumentVerificationStatus }
        : {}),
      ...(documentType && documentType !== "ALL" ? { documentType } : {}),
      ...(memberId ? { memberId } : {}),
      ...(applicationId ? { applicationId } : {}),
    };

    // Date Range filtering on createdAt
    const createdAtFilter = buildDateRangeFilter(filters.startDate, filters.endDate);
    if (createdAtFilter) {
      where.createdAt = createdAtFilter;
    }

    // Expiry date filtering
    const expiresFrom = searchParams.get("expiresFrom");
    const expiresTo = searchParams.get("expiresTo");
    if (expiresFrom || expiresTo) {
      const expStart = expiresFrom ? new Date(expiresFrom) : null;
      const expEnd = expiresTo ? new Date(expiresTo) : null;
      where.expiresAt = buildDateRangeFilter(expStart, expEnd);
    } else if (expiryStatus === "EXPIRED") {
      where.expiresAt = { lt: now };
    } else if (expiryStatus === "EXPIRING_SOON") {
      where.expiresAt = { gte: now, lte: in30Days };
    } else if (expiryStatus === "VALID") {
      where.expiresAt = { gt: in30Days };
    }

    if (filters.q) {
      where.OR = [
        { fileName: { contains: filters.q, mode: "insensitive" } },
        { title: { contains: filters.q, mode: "insensitive" } },
        { documentType: { contains: filters.q, mode: "insensitive" } },
        {
          member: {
            OR: [
              { fullName: { contains: filters.q, mode: "insensitive" } },
              { membershipNumber: { contains: filters.q, mode: "insensitive" } },
              { enrollmentNumber: { contains: filters.q, mode: "insensitive" } },
            ],
          },
        },
        {
          application: {
            OR: [
              { fullName: { contains: filters.q, mode: "insensitive" } },
              { applicationNumber: { contains: filters.q, mode: "insensitive" } },
            ],
          },
        },
      ];
    }

    const orderBy: Prisma.MemberDocumentOrderByWithRelationInput[] = [
      { [filters.sortBy]: filters.sortOrder },
      ...(filters.sortBy !== "createdAt" ? [{ createdAt: "desc" as const }] : []),
    ];

    const [total, documents, pendingCount, verifiedCount, rejectedCount, expiringSoonCount, expiredCount] =
      await Promise.all([
        prisma.memberDocument.count({ where }),
        prisma.memberDocument.findMany({
          where,
          include: {
            member: {
              select: {
                id: true,
                fullName: true,
                membershipNumber: true,
                enrollmentNumber: true,
                status: true,
              },
            },
            application: {
              select: {
                id: true,
                applicationNumber: true,
                fullName: true,
                status: true,
              },
            },
            verifiedBy: {
              select: {
                id: true,
                fullName: true,
                email: true,
              },
            },
            uploader: {
              select: {
                id: true,
                fullName: true,
                email: true,
              },
            },
          },
          orderBy,
          skip: filters.skip,
          take: filters.take,
        }),
        prisma.memberDocument.count({
          where: { deletedAt: null, isLatest: true, verificationStatus: "PENDING" },
        }),
        prisma.memberDocument.count({
          where: { deletedAt: null, isLatest: true, verificationStatus: "VERIFIED" },
        }),
        prisma.memberDocument.count({
          where: { deletedAt: null, isLatest: true, verificationStatus: "REJECTED" },
        }),
        prisma.memberDocument.count({
          where: {
            deletedAt: null,
            isLatest: true,
            expiresAt: { gte: now, lte: in30Days },
          },
        }),
        prisma.memberDocument.count({
          where: {
            deletedAt: null,
            isLatest: true,
            expiresAt: { lt: now },
          },
        }),
      ]);

    const enriched = documents.map((doc) => {
      const expiryInfo = computeDocumentExpiryStatus(doc.expiresAt);
      return {
        ...doc,
        categoryLabel: getDocumentCategoryLabel(doc.documentType),
        expiryInfo,
      };
    });

    return apiSuccess(
      {
        documents: enriched,
        metrics: {
          totalLatest: pendingCount + verifiedCount + rejectedCount,
          pending: pendingCount,
          verified: verifiedCount,
          rejected: rejectedCount,
          expiringSoon: expiringSoonCount,
          expired: expiredCount,
        },
      },
      200,
      buildAdvancedPaginationMeta(total, filters.page, filters.pageSize)
    );
  } catch (error) {
    return handleApiError(error);
  }
}
