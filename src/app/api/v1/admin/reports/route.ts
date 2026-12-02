import { NextResponse } from "next/server";
import { apiSuccess, AppError, handleApiError } from "@/lib/api/response";
import { PERMISSIONS } from "@/lib/auth/permissions";
import { hasPermission, requirePermission } from "@/lib/auth/session";
import { generateReportData } from "@/lib/reports/data-fetcher";
import { buildCsvReport } from "@/lib/reports/export-csv";
import { buildExcelReport } from "@/lib/reports/export-excel";
import { buildPdfReport } from "@/lib/reports/export-pdf";
import type { ExportFormat, ReportFilterParams, ReportType } from "@/lib/reports/types";

const VALID_REPORT_TYPES: Set<ReportType> = new Set([
  "members_total",
  "members_status",
  "applications",
  "documents_pending",
  "renewals",
  "payments",
  "outstanding_dues",
  "vehicle_passes",
  "clerks_interns",
  "complaints",
  "elections",
  "overview",
]);

export async function GET(request: Request) {
  try {
    const actor = await requirePermission(PERMISSIONS.REPORTS_VIEW);
    const { searchParams } = new URL(request.url);

    const type = (searchParams.get("reportType") ?? searchParams.get("type") ?? "overview").toLowerCase() as ReportType;
    const format = (searchParams.get("format") ?? "json").toLowerCase() as ExportFormat;

    if (!VALID_REPORT_TYPES.has(type)) {
      throw new AppError("INVALID_REPORT_TYPE", `Unsupported report type "${type}".`, 400);
    }

    const isExport = format === "csv" || format === "excel" || format === "xlsx" || format === "pdf";

    // 1. Core export authority guard
    if (isExport && !hasPermission(actor, PERMISSIONS.REPORTS_EXPORT)) {
      throw new AppError("FORBIDDEN", "Report export permission (reports:export) is required to download reports.", 403);
    }

    // 2. Domain Confidentiality Guards
    if (type === "members_total" || type === "members_status" || type === "renewals") {
      if (!hasPermission(actor, PERMISSIONS.MEMBERS_VIEW)) {
        throw new AppError("FORBIDDEN", "Access to member reports requires members:view permission.", 403);
      }
      if (isExport && !hasPermission(actor, PERMISSIONS.MEMBERS_EXPORT)) {
        throw new AppError("FORBIDDEN", "Member report export requires members:export permission.", 403);
      }
    }

    if (type === "applications") {
      if (!hasPermission(actor, PERMISSIONS.APPLICATIONS_VIEW)) {
        throw new AppError("FORBIDDEN", "Application report access requires applications:view permission.", 403);
      }
    }

    if (type === "documents_pending") {
      if (!hasPermission(actor, PERMISSIONS.DOCUMENTS_VIEW)) {
        throw new AppError("FORBIDDEN", "Document compliance report access requires documents:view permission.", 403);
      }
    }

    if (type === "payments" || type === "outstanding_dues") {
      if (!hasPermission(actor, PERMISSIONS.PAYMENTS_VIEW)) {
        throw new AppError("FORBIDDEN", "Financial report access requires payments:view permission.", 403);
      }
      if (isExport && !hasPermission(actor, PERMISSIONS.PAYMENTS_EXPORT)) {
        throw new AppError("FORBIDDEN", "Financial export requires payments:export permission.", 403);
      }
    }

    if (type === "vehicle_passes") {
      if (!hasPermission(actor, PERMISSIONS.VEHICLE_PASSES_VIEW)) {
        throw new AppError("FORBIDDEN", "Vehicle pass report access requires vehicle_passes:view permission.", 403);
      }
    }

    if (type === "clerks_interns") {
      if (!hasPermission(actor, PERMISSIONS.CLERKS_VIEW) && !hasPermission(actor, PERMISSIONS.INTERNS_VIEW)) {
        throw new AppError("FORBIDDEN", "Clerks & interns report requires clerks:view or interns:view permission.", 403);
      }
    }

    if (type === "complaints") {
      if (!hasPermission(actor, PERMISSIONS.COMPLAINTS_VIEW)) {
        throw new AppError("FORBIDDEN", "Confidential complaint reports require complaints:view permission.", 403);
      }
    }

    if (type === "elections") {
      if (!hasPermission(actor, PERMISSIONS.ELECTIONS_VIEW)) {
        throw new AppError("FORBIDDEN", "Election reports require elections:view permission.", 403);
      }
      // Strict authority for election voter turnouts & results
      const allowedElectionRoles = new Set(["SUPER_ADMIN", "ADMIN", "PRESIDENT", "SECRETARY", "ELECTION_OFFICER"]);
      if (!allowedElectionRoles.has(actor.role)) {
        throw new AppError("FORBIDDEN", "Election results export is restricted to executive and election officers.", 403);
      }
    }

    // Extract filters
    const filters: ReportFilterParams = {
      startDate: searchParams.get("startDate") ?? searchParams.get("from") ?? undefined,
      endDate: searchParams.get("endDate") ?? searchParams.get("to") ?? undefined,
      status: searchParams.get("status") ?? undefined,
      category: searchParams.get("category") ?? searchParams.get("feeCategoryCode") ?? undefined,
      type:
        searchParams.get("typeParam") ??
        searchParams.get("itemType") ??
        searchParams.get("subType") ??
        searchParams.get("documentType") ??
        searchParams.get("vehicleType") ??
        searchParams.get("registrationType") ??
        (searchParams.has("reportType") ? searchParams.get("type") : undefined) ??
        undefined,
      paymentMode: searchParams.get("paymentMode") ?? undefined,
      priority: searchParams.get("priority") ?? undefined,
      sessionYear: searchParams.get("sessionYear") ?? undefined,
      minAmount: searchParams.get("minAmount") ? Number(searchParams.get("minAmount")) : undefined,
      maxAmount: searchParams.get("maxAmount") ? Number(searchParams.get("maxAmount")) : undefined,
      q: searchParams.get("q") ?? undefined,
    };

    const actorInfo = {
      userId: actor.userId,
      fullName: actor.fullName,
      email: actor.email,
      role: actor.role,
    };

    // Fast overview handling
    if (type === "overview") {
      const result = await generateReportData("members_total", filters, actorInfo);
      return apiSuccess({
        overview: result.metadata.summaryMetrics,
        timestamp: result.metadata.generatedAt,
      });
    }

    const reportResult = await generateReportData(type, filters, actorInfo);
    const dateStamp = new Date().toISOString().slice(0, 10);
    const filenameBase = `bams-${type.replace(/_/g, "-")}-report-${dateStamp}`;

    // Return CSV
    if (format === "csv") {
      const csvText = buildCsvReport(reportResult);
      return new NextResponse(csvText, {
        status: 200,
        headers: {
          "Content-Type": "text/csv; charset=utf-8",
          "Content-Disposition": `attachment; filename="${filenameBase}.csv"`,
          "Cache-Control": "no-store, max-age=0",
        },
      });
    }

    // Return Excel (.xlsx)
    if (format === "excel" || format === "xlsx") {
      const excelBuffer = await buildExcelReport(reportResult);
      return new NextResponse(excelBuffer as unknown as BodyInit, {
        status: 200,
        headers: {
          "Content-Type": "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
          "Content-Disposition": `attachment; filename="${filenameBase}.xlsx"`,
          "Content-Length": String(excelBuffer.length),
          "Cache-Control": "no-store, max-age=0",
        },
      });
    }

    // Return PDF (.pdf)
    if (format === "pdf") {
      const pdfBuffer = await buildPdfReport(reportResult);
      return new NextResponse(pdfBuffer as unknown as BodyInit, {
        status: 200,
        headers: {
          "Content-Type": "application/pdf",
          "Content-Disposition": `attachment; filename="${filenameBase}.pdf"`,
          "Content-Length": String(pdfBuffer.length),
          "Cache-Control": "no-store, max-age=0",
        },
      });
    }

    // Default JSON response
    return apiSuccess(reportResult);
  } catch (error) {
    return handleApiError(error);
  }
}
