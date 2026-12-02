export interface ParsedPagination {
  page: number;
  pageSize: number;
  skip: number;
  take: number;
  q: string;
  sortOrder: "asc" | "desc";
}

export function parsePagination(searchParams: URLSearchParams, defaultPageSize = 20): ParsedPagination {
  const rawPage = Number.parseInt(searchParams.get("page") ?? "1", 10);
  const rawPageSize = Number.parseInt(searchParams.get("pageSize") ?? String(defaultPageSize), 10);

  const page = Number.isFinite(rawPage) && rawPage > 0 ? rawPage : 1;
  const pageSize =
    Number.isFinite(rawPageSize) && rawPageSize > 0 ? Math.min(rawPageSize, 100) : defaultPageSize;
  const q = (searchParams.get("q") ?? "").trim().slice(0, 120);
  const sortOrder = searchParams.get("sortOrder")?.toLowerCase() === "asc" ? "asc" : "desc";

  return {
    page,
    pageSize,
    skip: (page - 1) * pageSize,
    take: pageSize,
    q,
    sortOrder,
  };
}

export function buildPaginationMeta(
  total: number,
  page: number,
  pageSize: number,
  extra?: Record<string, unknown>
) {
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

export function getRequestClientMeta(request: Request) {
  const forwarded = request.headers.get("x-forwarded-for");
  const ipAddress = forwarded ? forwarded.split(",")[0]?.trim() ?? "unknown" : "127.0.0.1";
  const userAgent = request.headers.get("user-agent") ?? "unknown";
  return { ipAddress, userAgent };
}
