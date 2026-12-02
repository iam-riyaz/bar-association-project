"use client";

import { useCallback, useEffect, useState } from "react";
import {
  AlertTriangle,
  Briefcase,
  Car,
  Download,
  FileCheck2,
  FileSpreadsheet,
  FileText,
  Filter,
  Loader2,
  MessageSquare,
  Receipt,
  RefreshCw,
  Search,
  UserCheck,
  Users,
  Vote,
  X,
} from "lucide-react";
import type { ReportResult, ReportType } from "@/lib/reports/types";

interface ReportItemDef {
  type: ReportType;
  title: string;
  category: string;
  icon: React.ComponentType<{ className?: string }>;
  description: string;
}

const REPORT_CATALOG: ReportItemDef[] = [
  {
    type: "members_total",
    title: "Registered Advocates Census",
    category: "Membership",
    icon: Users,
    description: "Complete roster of all enrolled advocate members, categories, and state bar credentials.",
  },
  {
    type: "members_status",
    title: "Membership Status Breakdown",
    category: "Membership",
    icon: UserCheck,
    description: "Audit distribution of active, suspended, expired, and overdue bar memberships.",
  },
  {
    type: "applications",
    title: "New Membership Applications",
    category: "Scrutiny",
    icon: FileCheck2,
    description: "Admissions pipeline, applicant background, scrutiny findings, and committee decisions.",
  },
  {
    type: "documents_pending",
    title: "Pending Document Verification",
    category: "Compliance",
    icon: FileText,
    description: "Advocate certificates of practice, enrollment proof queue, and compliance expiry audits.",
  },
  {
    type: "renewals",
    title: "Annual Membership Renewals",
    category: "Membership",
    icon: RefreshCw,
    description: "Annual validity timelines, renewal grace periods, subscription compliance, and revenues.",
  },
  {
    type: "payments",
    title: "Payment Collections Ledger",
    category: "Finance",
    icon: Receipt,
    description: "Cashier receipts, payment methods, transaction references, refunds, and daily totals.",
  },
  {
    type: "outstanding_dues",
    title: "Outstanding Dues & Defaulters",
    category: "Finance",
    icon: AlertTriangle,
    description: "Members with overdue validity, calculated renewal arrears, and late penalty charges.",
  },
  {
    type: "vehicle_passes",
    title: "Campus Vehicle Passes",
    category: "Campus Services",
    icon: Car,
    description: "Court campus parking decals, RFID stickers, vehicle registration numbers, and fleet types.",
  },
  {
    type: "clerks_interns",
    title: "Clerk & Intern Registrations",
    category: "Campus Services",
    icon: Briefcase,
    description: "Authorized advocate clerks (Munshis) and attached law student internship periods.",
  },
  {
    type: "complaints",
    title: "Grievances & Redressal Status",
    category: "Governance",
    icon: MessageSquare,
    description: "Disciplinary disputes, ethics complaints, assigned investigation officers, and resolutions.",
  },
  {
    type: "elections",
    title: "Bar Elections & Ballot Results",
    category: "Governance",
    icon: Vote,
    description: "Voter roll participation, polling percentages, candidate tallies, and certified results.",
  },
];

interface ReportsCenterClientProps {
  initialReportType?: ReportType;
  actorRole: string;
  canExport: boolean;
}

export function ReportsCenterClient({
  initialReportType = "members_total",
  actorRole,
  canExport,
}: ReportsCenterClientProps) {
  const [selectedType, setSelectedType] = useState<ReportType>(initialReportType);
  const [reportData, setReportData] = useState<ReportResult | null>(null);
  const [loading, setLoading] = useState(false);
  const [exportingFormat, setExportingFormat] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  // Filters
  const [startDate, setStartDate] = useState("");
  const [endDate, setEndDate] = useState("");
  const [statusFilter, setStatusFilter] = useState("ALL");
  const [categoryFilter, setCategoryFilter] = useState("ALL");
  const [searchQuery, setSearchQuery] = useState("");
  const [debouncedSearch, setDebouncedSearch] = useState("");

  useEffect(() => {
    const timer = setTimeout(() => {
      setDebouncedSearch(searchQuery);
    }, 300);
    return () => clearTimeout(timer);
  }, [searchQuery]);

  const loadReport = useCallback(
    async (targetType = selectedType) => {
      setLoading(true);
      setErrorMsg(null);
      try {
        const params = new URLSearchParams();
        params.set("type", targetType);
        params.set("format", "json");
        if (startDate) params.set("startDate", startDate);
        if (endDate) params.set("endDate", endDate);
        if (statusFilter && statusFilter !== "ALL") params.set("status", statusFilter);
        if (categoryFilter && categoryFilter !== "ALL") params.set("category", categoryFilter);
        if (debouncedSearch.trim()) params.set("q", debouncedSearch.trim());

        const res = await fetch(`/api/v1/admin/reports?${params.toString()}`);
        const json = await res.json();
        if (!res.ok || !json.success) {
          throw new Error(json.error?.message || "Failed to load report data.");
        }
        setReportData(json.data);
      } catch (err: unknown) {
        const message = err instanceof Error ? err.message : "Error generating report";
        setErrorMsg(message);
        setReportData(null);
      } finally {
        setLoading(false);
      }
    },
    [selectedType, startDate, endDate, statusFilter, categoryFilter, debouncedSearch]
  );

  useEffect(() => {
    loadReport(selectedType);
  }, [selectedType, loadReport]);

  const handleExport = async (format: "pdf" | "excel" | "csv") => {
    setExportingFormat(format);
    setErrorMsg(null);
    try {
      const params = new URLSearchParams();
      params.set("type", selectedType);
      params.set("format", format === "excel" ? "xlsx" : format);
      if (startDate) params.set("startDate", startDate);
      if (endDate) params.set("endDate", endDate);
      if (statusFilter && statusFilter !== "ALL") params.set("status", statusFilter);
      if (categoryFilter && categoryFilter !== "ALL") params.set("category", categoryFilter);
      if (searchQuery.trim()) params.set("q", searchQuery.trim());

      const url = `/api/v1/admin/reports?${params.toString()}`;
      const res = await fetch(url);

      if (!res.ok) {
        const errJson = await res.json().catch(() => ({}));
        throw new Error(errJson.error?.message || `Export failed with HTTP ${res.status}`);
      }

      const blob = await res.blob();
      const contentDisposition = res.headers.get("content-disposition") || "";
      const filenameMatch = contentDisposition.match(/filename="?([^"]+)"?/);
      const filename =
        filenameMatch && filenameMatch[1]
          ? filenameMatch[1]
          : `bams-${selectedType}-report.${format === "excel" ? "xlsx" : format}`;

      const downloadUrl = window.URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = downloadUrl;
      a.download = filename;
      document.body.appendChild(a);
      a.click();
      a.remove();
      window.URL.revokeObjectURL(downloadUrl);
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : "Export failed";
      setErrorMsg(message);
    } finally {
      setExportingFormat(null);
    }
  };

  const handleResetFilters = () => {
    setStartDate("");
    setEndDate("");
    setStatusFilter("ALL");
    setCategoryFilter("ALL");
    setSearchQuery("");
  };

  const currentDef = REPORT_CATALOG.find((r) => r.type === selectedType) ?? REPORT_CATALOG[0]!;

  return (
    <div className="space-y-6">
      {/* Title & Header */}
      <div className="flex flex-wrap items-center justify-between gap-4 border-b border-slate-200 pb-4">
        <div>
          <div className="flex items-center gap-2">
            <span className="rounded bg-[#202631] px-2 py-0.5 text-[10px] font-bold tracking-wider text-[#3979D5] uppercase">
              Official Archive
            </span>
            <span className="text-xs text-slate-500">Actor Role: {actorRole}</span>
          </div>
          <h1 className="mt-1 tracking-tight text-2xl font-bold text-[#202631]">
            Centralized Reports &amp; Export Center
          </h1>
          <p className="text-xs text-slate-500">
            Generate, filter, preview, and export high-fidelity PDF, Excel, and CSV reports powered by live database figures.
          </p>
        </div>

        {/* Global Export Buttons & Back Link */}
        <div className="flex flex-wrap items-center gap-2">
          <a
            href="/admin"
            className="inline-flex items-center gap-1.5 rounded border border-[#E2E7EE] bg-white px-3 py-1.5 text-xs font-semibold text-[#202631] shadow-xs hover:bg-[#EAF1FC]/50 transition"
          >
            &larr; Back to Dashboard
          </a>
          <button
            type="button"
            disabled={!canExport || loading || Boolean(exportingFormat)}
            onClick={() => handleExport("pdf")}
            className="inline-flex items-center gap-1.5 rounded bg-[#3979D5] px-3 py-1.5 text-xs font-semibold text-white shadow-xs hover:bg-[#2D67BC] disabled:opacity-40 transition"
            title="Download formatted institutional PDF"
          >
            {exportingFormat === "pdf" ? (
              <Loader2 className="h-3.5 w-3.5 animate-spin text-[#3979D5]" />
            ) : (
              <Download className="h-3.5 w-3.5 text-[#3979D5]" />
            )}
            <span>Export PDF</span>
          </button>

          <button
            type="button"
            disabled={!canExport || loading || Boolean(exportingFormat)}
            onClick={() => handleExport("excel")}
            className="inline-flex items-center gap-1.5 rounded border border-emerald-600 bg-emerald-50 px-3 py-1.5 text-xs font-semibold text-emerald-800 shadow-xs hover:bg-emerald-100 disabled:opacity-40 transition"
            title="Download styled Excel (.xlsx) workbook"
          >
            {exportingFormat === "excel" ? (
              <Loader2 className="h-3.5 w-3.5 animate-spin text-emerald-700" />
            ) : (
              <FileSpreadsheet className="h-3.5 w-3.5 text-emerald-700" />
            )}
            <span>Export Excel</span>
          </button>

          <button
            type="button"
            disabled={!canExport || loading || Boolean(exportingFormat)}
            onClick={() => handleExport("csv")}
            className="inline-flex items-center gap-1.5 rounded border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 shadow-xs hover:bg-slate-50 disabled:opacity-40 transition"
            title="Download CSV spreadsheet"
          >
            {exportingFormat === "csv" ? (
              <Loader2 className="h-3.5 w-3.5 animate-spin text-slate-600" />
            ) : (
              <FileText className="h-3.5 w-3.5 text-slate-600" />
            )}
            <span>Export CSV</span>
          </button>
        </div>
      </div>

      {/* Error notification banner */}
      {errorMsg && (
        <div className="rounded border border-rose-200 bg-rose-50 p-3 text-xs text-rose-800 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <AlertTriangle className="h-4 w-4 text-rose-600 shrink-0" />
            <span>{errorMsg}</span>
          </div>
          <button type="button" onClick={() => setErrorMsg(null)} className="text-rose-500 hover:text-rose-700">
            <X className="h-4 w-4" />
          </button>
        </div>
      )}

      {/* 11 Report Categories Grid */}
      <div>
        <h2 className="text-xs font-bold uppercase tracking-wider text-slate-400 mb-2">
          Select Institutional Report ({REPORT_CATALOG.length} Available)
        </h2>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-2.5">
          {REPORT_CATALOG.map((item) => {
            const Icon = item.icon;
            const isSelected = selectedType === item.type;
            return (
              <button
                key={item.type}
                type="button"
                onClick={() => setSelectedType(item.type)}
                className={`p-3 rounded-lg border text-left transition flex flex-col justify-between ${
                  isSelected
                    ? "border-[#202631] bg-[#F3F5F8] shadow-xs ring-1 ring-[#202631]"
                    : "border-slate-200 bg-white hover:border-slate-300 hover:bg-slate-50/60"
                }`}
              >
                <div>
                  <div className="flex items-center justify-between gap-1 mb-1.5">
                    <span
                      className={`inline-flex items-center gap-1 rounded px-1.5 py-0.5 text-[10px] font-semibold ${
                        isSelected ? "bg-[#202631] text-white" : "bg-slate-100 text-slate-600"
                      }`}
                    >
                      <Icon className="h-3 w-3" />
                      <span>{item.category}</span>
                    </span>
                    {isSelected && (
                      <span className="h-1.5 w-1.5 rounded-full bg-[#3979D5]" />
                    )}
                  </div>
                  <h3 className="text-xs font-bold text-[#202631] leading-tight">{item.title}</h3>
                  <p className="mt-1 text-[11px] text-slate-500 line-clamp-2 leading-relaxed">
                    {item.description}
                  </p>
                </div>
              </button>
            );
          })}
        </div>
      </div>

      {/* Report Controls: Filters & Parameters */}
      <div className="rounded-lg border border-slate-200 bg-white p-4 shadow-xs space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 pb-3">
          <div className="flex items-center gap-2">
            <Filter className="h-4 w-4 text-[#202631]" />
            <span className="text-xs font-bold text-[#202631]">
              Report Parameters: {currentDef.title}
            </span>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={handleResetFilters}
              className="text-xs text-slate-500 hover:text-slate-800 underline"
            >
              Reset Filters
            </button>
            <button
              type="button"
              disabled={loading}
              onClick={() => loadReport(selectedType)}
              className="inline-flex items-center gap-1 rounded bg-slate-100 px-2.5 py-1 text-xs font-medium text-slate-700 hover:bg-slate-200 transition"
            >
              <RefreshCw className={`h-3 w-3 ${loading ? "animate-spin" : ""}`} />
              <span>Refresh</span>
            </button>
          </div>
        </div>

        {/* Filter Inputs */}
        <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-4 gap-3 text-xs">
          {/* Search Term */}
          <div>
            <label className="block text-[11px] font-medium text-slate-600 mb-1">Keyword Search</label>
            <div className="relative">
              <Search className="absolute left-2.5 top-2 h-3.5 w-3.5 text-slate-400" />
              <input
                type="text"
                placeholder="Search identifier, name..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="w-full rounded border border-slate-300 pl-8 pr-2 py-1 text-xs text-slate-800 focus:border-[#202631] focus:outline-hidden"
              />
            </div>
          </div>

          {/* Date Range Start */}
          <div>
            <label className="block text-[11px] font-medium text-slate-600 mb-1">From Date</label>
            <input
              type="date"
              value={startDate}
              onChange={(e) => setStartDate(e.target.value)}
              className="w-full rounded border border-slate-300 px-2 py-1 text-xs text-slate-800 focus:border-[#202631] focus:outline-hidden"
            />
          </div>

          {/* Date Range End */}
          <div>
            <label className="block text-[11px] font-medium text-slate-600 mb-1">To Date</label>
            <input
              type="date"
              value={endDate}
              onChange={(e) => setEndDate(e.target.value)}
              className="w-full rounded border border-slate-300 px-2 py-1 text-xs text-slate-800 focus:border-[#202631] focus:outline-hidden"
            />
          </div>

          {/* Status Dropdown */}
          <div>
            <label className="block text-[11px] font-medium text-slate-600 mb-1">Status Filter</label>
            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
              className="w-full rounded border border-slate-300 bg-white px-2 py-1 text-xs text-slate-800 focus:border-[#202631] focus:outline-hidden"
            >
              <option value="ALL">All Statuses</option>
              <option value="ACTIVE">Active / Approved</option>
              <option value="PENDING">Pending / Scrutiny</option>
              <option value="EXPIRED">Expired / Overdue</option>
              <option value="SUSPENDED">Suspended</option>
              <option value="REJECTED">Rejected</option>
            </select>
          </div>
        </div>
      </div>

      {/* Report Preview & Summary Banner */}
      {reportData && (
        <div className="space-y-4">
          {/* Metadata & KPI Strip */}
          <div className="rounded-lg border border-[#E2E7EE] bg-white p-4 shadow-xs">
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 pb-3">
              <div>
                <h3 className="tracking-tight text-base font-bold text-[#202631]">
                  {reportData.metadata.title}
                </h3>
                <p className="text-xs text-slate-500">{reportData.metadata.description}</p>
              </div>

              <div className="text-right text-[11px] text-slate-400">
                <div>Generated: {new Date(reportData.metadata.generatedAt).toLocaleString()}</div>
                <div>
                  By: <strong className="text-slate-700">{reportData.metadata.generatedBy}</strong> ({reportData.metadata.role})
                </div>
              </div>
            </div>

            {/* KPI Cards */}
            {Object.keys(reportData.metadata.summaryMetrics).length > 0 && (
              <div className="mt-3 grid grid-cols-2 sm:grid-cols-4 gap-2 pt-1">
                {Object.entries(reportData.metadata.summaryMetrics).map(([kpiLabel, kpiVal]) => (
                  <div key={kpiLabel} className="rounded border border-slate-100 bg-slate-50 p-2.5">
                    <span className="text-[10px] font-semibold text-slate-500 uppercase tracking-wider block">
                      {kpiLabel}
                    </span>
                    <span className="mt-0.5 text-base font-bold text-[#202631] block">
                      {kpiVal}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Live Data Table Preview */}
          <div className="rounded-lg border border-slate-200 bg-white shadow-xs overflow-hidden">
            <div className="flex items-center justify-between bg-slate-50 px-4 py-2 text-xs border-b border-slate-200">
              <span className="font-semibold text-slate-700">
                Data Preview (Total: {reportData.metadata.totalRecords.toLocaleString()} rows)
              </span>
              <span className="text-[11px] text-slate-500">
                Displaying live PostgreSQL records
              </span>
            </div>

            <div className="overflow-x-auto max-h-[500px]">
              <table className="w-full text-left text-xs border-collapse">
                <thead className="bg-[#202631] text-white sticky top-0 z-10">
                  <tr>
                    {reportData.columns.map((col) => (
                      <th
                        key={col.key}
                        className={`px-3 py-2 font-semibold whitespace-nowrap ${
                          col.align === "right" ? "text-right" : "text-left"
                        }`}
                      >
                        {col.header}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {loading ? (
                    <tr>
                      <td colSpan={reportData.columns.length} className="px-4 py-8 text-center text-slate-400">
                        <Loader2 className="mx-auto h-5 w-5 animate-spin" />
                        <span className="mt-2 block">Loading report data...</span>
                      </td>
                    </tr>
                  ) : reportData.rows.length === 0 ? (
                    <tr>
                      <td
                        colSpan={reportData.columns.length}
                        className="px-4 py-8 text-center text-slate-500"
                      >
                        No records match the selected date ranges and parameters.
                      </td>
                    </tr>
                  ) : (
                    reportData.rows.map((row, idx) => (
                      <tr key={idx} className="hover:bg-slate-50 transition">
                        {reportData.columns.map((col) => (
                          <td
                            key={col.key}
                            className={`px-3 py-2 text-slate-700 whitespace-nowrap ${
                              col.align === "right" ? "text-right font-mono" : ""
                            }`}
                          >
                            {String(row[col.key] ?? "")}
                          </td>
                        ))}
                      </tr>
                    ))
                  )}
                </tbody>

                {/* Totals Row */}
                {reportData.totalsRow && reportData.rows.length > 0 && (
                  <tfoot className="bg-slate-100 font-bold border-t-2 border-slate-300">
                    <tr>
                      {reportData.columns.map((col) => (
                        <td
                          key={col.key}
                          className={`px-3 py-2 text-slate-900 whitespace-nowrap ${
                            col.align === "right" ? "text-right font-mono" : ""
                          }`}
                        >
                          {String(reportData.totalsRow?.[col.key] ?? "")}
                        </td>
                      ))}
                    </tr>
                  </tfoot>
                )}
              </table>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
