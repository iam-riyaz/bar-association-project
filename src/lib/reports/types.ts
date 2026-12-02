/**
 * Centralized Report Types and Schemas for BAMS Reports and Export Center.
 */

export type ReportType =
  | "members_total"
  | "members_status"
  | "applications"
  | "documents_pending"
  | "renewals"
  | "payments"
  | "outstanding_dues"
  | "vehicle_passes"
  | "clerks_interns"
  | "complaints"
  | "elections"
  | "overview";

export type ExportFormat = "json" | "csv" | "excel" | "xlsx" | "pdf";

export interface ReportFilterParams {
  startDate?: string;
  endDate?: string;
  status?: string;
  category?: string;
  type?: string;
  paymentMode?: string;
  priority?: string;
  sessionYear?: string;
  minAmount?: number;
  maxAmount?: number;
  minDaysOverdue?: number;
  q?: string;
}

export interface ReportColumn {
  key: string;
  header: string;
  width?: number; // approx character width
  align?: "left" | "center" | "right";
  isNumeric?: boolean;
}

export interface ReportMetadata {
  reportType: ReportType;
  title: string;
  description: string;
  generatedAt: string;
  generatedBy: string;
  role: string;
  appliedFilters: Record<string, string>;
  totalRecords: number;
  summaryMetrics: Record<string, string | number>;
}

export interface ReportResult {
  metadata: ReportMetadata;
  columns: ReportColumn[];
  rows: Record<string, unknown>[];
  totalsRow?: Record<string, unknown>;
}
