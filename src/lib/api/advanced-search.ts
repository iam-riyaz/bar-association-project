/**
 * Centralized Advanced Search, Filtering, Sorting and Pagination Utility
 * for the Bar Association Management System (BAMS).
 */

export interface AdvancedFilterOptions {
  defaultPageSize?: number;
  allowedSortFields?: string[];
  defaultSortBy?: string;
  defaultSortOrder?: "asc" | "desc";
}

export interface ParsedAdvancedFilters {
  page: number;
  pageSize: number;
  skip: number;
  take: number;
  q: string;
  startDate: Date | null;
  endDate: Date | null;
  sortBy: string;
  sortOrder: "asc" | "desc";
  status?: string;
  category?: string;
  type?: string;
  rawParams: URLSearchParams;
}

export interface AdvancedPaginationMeta {
  total: number;
  page: number;
  pageSize: number;
  totalPages: number;
  hasPrevPage: boolean;
  hasNextPage: boolean;
  startIndex: number;
  endIndex: number;
  [key: string]: unknown;
}

/**
 * Parses search parameters into a structured, validated query object.
 */
export function parseAdvancedFilters(
  searchParams: URLSearchParams,
  options: AdvancedFilterOptions = {}
): ParsedAdvancedFilters {
  const defaultPageSize = options.defaultPageSize ?? 20;
  const rawPage = Number.parseInt(searchParams.get("page") ?? "1", 10);
  const rawPageSize = Number.parseInt(
    searchParams.get("pageSize") ?? String(defaultPageSize),
    10
  );

  const page = Number.isFinite(rawPage) && rawPage > 0 ? rawPage : 1;
  const pageSize =
    Number.isFinite(rawPageSize) && rawPageSize > 0
      ? Math.min(rawPageSize, 100)
      : defaultPageSize;

  const q = (searchParams.get("q") ?? "").trim().slice(0, 120);

  // Parse Date Range (startDate/endDate or from/to)
  const rawStart = searchParams.get("startDate") ?? searchParams.get("from");
  const rawEnd = searchParams.get("endDate") ?? searchParams.get("to");

  let startDate: Date | null = null;
  if (rawStart) {
    const parsed = new Date(rawStart);
    if (!Number.isNaN(parsed.getTime())) {
      // Start of day
      parsed.setHours(0, 0, 0, 0);
      startDate = parsed;
    }
  }

  let endDate: Date | null = null;
  if (rawEnd) {
    const parsed = new Date(rawEnd);
    if (!Number.isNaN(parsed.getTime())) {
      // Inclusive end of day
      parsed.setHours(23, 59, 59, 999);
      endDate = parsed;
    }
  }

  // Parse Sorting
  const allowedSort = new Set(options.allowedSortFields ?? ["createdAt"]);
  const rawSortBy = searchParams.get("sortBy")?.trim();
  const defaultSortBy = options.defaultSortBy ?? "createdAt";
  const sortBy = rawSortBy && allowedSort.has(rawSortBy) ? rawSortBy : defaultSortBy;

  const rawSortOrder = searchParams.get("sortOrder")?.toLowerCase();
  const sortOrder: "asc" | "desc" =
    rawSortOrder === "asc"
      ? "asc"
      : rawSortOrder === "desc"
        ? "desc"
        : options.defaultSortOrder ?? "desc";

  // Filter params (normalized)
  const rawStatus = searchParams.get("status")?.trim().toUpperCase();
  const status = rawStatus && rawStatus !== "ALL" ? rawStatus : undefined;

  const rawCategory = (
    searchParams.get("category") ?? searchParams.get("categoryCode")
  )?.trim().toUpperCase();
  const category = rawCategory && rawCategory !== "ALL" ? rawCategory : undefined;

  const rawType = (
    searchParams.get("type") ?? searchParams.get("documentType") ?? searchParams.get("vehicleType")
  )?.trim().toUpperCase();
  const type = rawType && rawType !== "ALL" ? rawType : undefined;

  return {
    page,
    pageSize,
    skip: (page - 1) * pageSize,
    take: pageSize,
    q,
    startDate,
    endDate,
    sortBy,
    sortOrder,
    status,
    category,
    type,
    rawParams: searchParams,
  };
}

/**
 * Builds Prisma compatible date range object `{ gte?: Date, lte?: Date }`.
 */
export function buildDateRangeFilter(startDate: Date | null, endDate: Date | null) {
  if (!startDate && !endDate) return undefined;
  return {
    ...(startDate ? { gte: startDate } : {}),
    ...(endDate ? { lte: endDate } : {}),
  };
}

/**
 * Generates unified pagination metadata matching BAMS response standards.
 */
export function buildAdvancedPaginationMeta(
  total: number,
  page: number,
  pageSize: number,
  extra?: Record<string, unknown>
): AdvancedPaginationMeta {
  const totalPages = Math.max(1, Math.ceil(total / pageSize));
  const startIndex = total > 0 ? (page - 1) * pageSize + 1 : 0;
  const endIndex = Math.min(page * pageSize, total);

  return {
    total,
    page,
    pageSize,
    totalPages,
    hasPrevPage: page > 1,
    hasNextPage: page < totalPages,
    startIndex,
    endIndex,
    ...extra,
  };
}
