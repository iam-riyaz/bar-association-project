export interface PaginationParams {
  page: number;
  pageSize: number;
}

export interface PaginatedResult<T> {
  items: T[];
  total: number;
  page: number;
  pageSize: number;
  totalPages: number;
}

export type EntityStatus = "ACTIVE" | "EXPIRED" | "SUSPENDED" | "PENDING" | "REVOKED";
