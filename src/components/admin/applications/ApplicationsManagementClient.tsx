"use client";

import { useCallback, useEffect, useState } from "react";
import {
  AlertCircle,
  Calendar,
  CheckCircle2,
  Clock,
  Eye,
  FileCheck2,
  FileText,
  Filter,
  Loader2,
  RefreshCw,
  Search,
  UserCheck,
  XCircle,
} from "lucide-react";
import {
  AdvancedFilterToolbar,
  FilterDropdownConfig,
  SortFieldConfig,
} from "@/components/shared/AdvancedFilterToolbar";
import { ApplicationReviewModal } from "./ApplicationReviewModal";

export interface ApplicationItem {
  id: string;
  applicationNumber: string;
  fullName: string;
  email: string;
  mobile: string;
  enrollmentNumber: string;
  stateBarCouncil: string;
  copNumber: string | null;
  status: "PENDING" | "UNDER_REVIEW" | "APPROVED" | "REJECTED";
  createdAt: string;
  category: {
    id: string;
    code: string;
    name: string;
  };
  documents?: Array<{
    id: string;
    documentType: string;
    fileName: string;
    verificationStatus: string;
  }>;
}

interface ApplicationsManagementClientProps {
  initialItems: ApplicationItem[];
  initialMeta: {
    total: number;
    page: number;
    pageSize: number;
    totalPages: number;
  };
  canApprove?: boolean;
  canReject?: boolean;
}

export function ApplicationsManagementClient({
  initialItems,
  initialMeta,
  canApprove = true,
  canReject = true,
}: ApplicationsManagementClientProps) {
  const [items, setItems] = useState<ApplicationItem[]>(initialItems);
  const [meta, setMeta] = useState(initialMeta);
  const [loading, setLoading] = useState(false);
  const [selectedApplication, setSelectedApplication] = useState<ApplicationItem | null>(null);
  const [feedback, setFeedback] = useState<{ type: "success" | "error"; message: string } | null>(null);

  // Filter states
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("ALL");
  const [categoryFilter, setCategoryFilter] = useState("ALL");
  const [startDate, setStartDate] = useState("");
  const [endDate, setEndDate] = useState("");
  const [sortBy, setSortBy] = useState("createdAt");
  const [sortOrder, setSortOrder] = useState<"asc" | "desc">("desc");
  const [pageSize, setPageSize] = useState(initialMeta.pageSize || 20);
  const [page, setPage] = useState(initialMeta.page || 1);

  const fetchApplications = useCallback(
    async (targetPage = page) => {
      setLoading(true);
      try {
        const params = new URLSearchParams();
        params.set("page", String(targetPage));
        params.set("pageSize", String(pageSize));
        if (search.trim()) params.set("q", search.trim());
        if (statusFilter && statusFilter !== "ALL") params.set("status", statusFilter);
        if (categoryFilter && categoryFilter !== "ALL") params.set("category", categoryFilter);
        if (startDate) params.set("startDate", startDate);
        if (endDate) params.set("endDate", endDate);
        params.set("sortBy", sortBy);
        params.set("sortOrder", sortOrder);

        const res = await fetch(`/api/v1/admin/applications?${params.toString()}`);
        if (!res.ok) throw new Error("Failed to load applications");
        const json = await res.json();
        setItems(json.data.items || json.data || []);
        if (json.meta) setMeta(json.meta);
      } catch (err) {
        console.error(err);
      } finally {
        setLoading(false);
      }
    },
    [page, pageSize, search, statusFilter, categoryFilter, startDate, endDate, sortBy, sortOrder]
  );

  useEffect(() => {
    fetchApplications(page);
  }, [fetchApplications, page]);

  const handleClearFilters = () => {
    setSearch("");
    setStatusFilter("ALL");
    setCategoryFilter("ALL");
    setStartDate("");
    setEndDate("");
    setSortBy("createdAt");
    setSortOrder("desc");
    setPage(1);
  };

  const handleApplicationUpdated = (updated: ApplicationItem) => {
    setItems((prev) =>
      prev.map((it) => (it.id === updated.id ? { ...it, status: updated.status } : it))
    );
    setFeedback({
      type: "success",
      message: `Application ${updated.applicationNumber} has been updated to ${updated.status}.`,
    });
    setTimeout(() => setFeedback(null), 7000);
  };

  const filterConfigs: FilterDropdownConfig[] = [
    {
      id: "status",
      label: "Status",
      value: statusFilter,
      onChange: setStatusFilter,
      options: [
        { value: "ALL", label: "All Statuses" },
        { value: "PENDING", label: "Pending" },
        { value: "UNDER_REVIEW", label: "Under Review" },
        { value: "APPROVED", label: "Approved" },
        { value: "REJECTED", label: "Rejected" },
      ],
    },
  ];

  const sortConfigs: SortFieldConfig[] = [
    { value: "createdAt", label: "Submission Date" },
    { value: "fullName", label: "Applicant Name" },
    { value: "applicationNumber", label: "Application No." },
    { value: "status", label: "Status" },
  ];

  return (
    <div className="space-y-4">
      {/* Page Title & Return Bar */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-xl font-bold text-[#202631] flex items-center gap-2">
            <FileCheck2 className="h-5 w-5 text-[#3979D5]" />
            <span>Membership Applications</span>
          </h1>
          <p className="text-xs text-slate-500">
            Review applicant credentials, scrutinize uploaded documents, and approve or reject bar enrollment dossiers.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <a
            href="/admin"
            className="inline-flex items-center gap-1.5 rounded border border-[#E2E7EE] bg-white px-3 py-1.5 text-xs font-semibold text-[#202631] shadow-xs hover:bg-[#EAF1FC]/50 transition"
          >
            &larr; Back to Dashboard
          </a>
        </div>
      </div>

      {feedback && (
        <div
          role="status"
          className="flex items-center justify-between rounded-lg border border-emerald-200 bg-emerald-50 px-4 py-3 text-xs text-emerald-800"
        >
          <div className="flex items-center gap-2">
            <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-600" />
            <span className="font-medium">{feedback.message}</span>
          </div>
          <button
            type="button"
            onClick={() => setFeedback(null)}
            className="text-emerald-700 hover:text-emerald-900 font-bold ml-2"
          >
            &times;
          </button>
        </div>
      )}

      {/* Advanced Filter Toolbar */}
      <AdvancedFilterToolbar
        searchPlaceholder="Search by Application No, Full Name, Enrollment No, Email..."
        searchValue={search}
        onSearchChange={setSearch}
        filters={filterConfigs}
        startDate={startDate}
        endDate={endDate}
        onDateRangeChange={(s, e) => {
          setStartDate(s);
          setEndDate(e);
        }}
        sortFields={sortConfigs}
        currentSortBy={sortBy}
        currentSortOrder={sortOrder}
        onSortChange={(field, order) => {
          setSortBy(field);
          setSortOrder(order);
        }}
        pageSize={pageSize}
        onPageSizeChange={setPageSize}
        onClearFilters={handleClearFilters}
        totalRecords={meta.total}
        startIndex={meta.total > 0 ? (page - 1) * pageSize + 1 : 0}
        endIndex={Math.min(page * pageSize, meta.total)}
        isLoading={loading}
        onRefresh={() => fetchApplications(page)}
      />

      {/* Applications Data Table */}
      <div className="rounded-lg border border-slate-200 bg-white shadow-xs overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-[#202631] text-white">
              <tr>
                <th className="px-3.5 py-2.5 font-semibold">Application No.</th>
                <th className="px-3.5 py-2.5 font-semibold">Applicant Name</th>
                <th className="px-3.5 py-2.5 font-semibold">Enrollment No.</th>
                <th className="px-3.5 py-2.5 font-semibold">Category</th>
                <th className="px-3.5 py-2.5 font-semibold">Contact</th>
                <th className="px-3.5 py-2.5 font-semibold">Submitted</th>
                <th className="px-3.5 py-2.5 font-semibold">Status</th>
                <th className="px-3.5 py-2.5 font-semibold text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {loading && items.length === 0 ? (
                <tr>
                  <td colSpan={8} className="px-4 py-8 text-center text-slate-400">
                    <Loader2 className="mx-auto h-5 w-5 animate-spin" />
                    <span className="mt-2 block">Loading applications...</span>
                  </td>
                </tr>
              ) : items.length === 0 ? (
                <tr>
                  <td colSpan={8} className="px-4 py-8 text-center text-slate-500">
                    No applications match the active search and filter criteria.
                  </td>
                </tr>
              ) : (
                items.map((item) => (
                  <tr
                    key={item.id}
                    onClick={() => setSelectedApplication(item)}
                    className="hover:bg-slate-100/80 cursor-pointer transition group"
                    title="Click row to inspect documents and adjudicate application"
                  >
                    <td className="px-3.5 py-2.5 font-mono font-medium text-[#202631] group-hover:underline">
                      {item.applicationNumber}
                    </td>
                    <td className="px-3.5 py-2.5 font-semibold text-slate-900">{item.fullName}</td>
                    <td className="px-3.5 py-2.5 font-mono text-slate-600">{item.enrollmentNumber}</td>
                    <td className="px-3.5 py-2.5 text-slate-600">{item.category?.name || "General"}</td>
                    <td className="px-3.5 py-2.5 text-slate-500">
                      <div>{item.email}</div>
                      <div className="text-[11px] text-slate-400">{item.mobile}</div>
                    </td>
                    <td className="px-3.5 py-2.5 text-slate-500 whitespace-nowrap">
                      {new Date(item.createdAt).toLocaleDateString()}
                    </td>
                    <td className="px-3.5 py-2.5">
                      <span
                        className={`inline-flex items-center px-2 py-0.5 rounded text-[11px] font-semibold ${
                          item.status === "APPROVED"
                            ? "bg-emerald-100 text-emerald-800"
                            : item.status === "REJECTED"
                              ? "bg-rose-100 text-rose-800"
                              : item.status === "UNDER_REVIEW"
                                ? "bg-amber-100 text-amber-800"
                                : "bg-blue-100 text-blue-800"
                        }`}
                      >
                        {item.status.replace(/_/g, " ")}
                      </span>
                    </td>
                    <td className="px-3.5 py-2.5 text-right whitespace-nowrap" onClick={(e) => e.stopPropagation()}>
                      <button
                        type="button"
                        onClick={() => setSelectedApplication(item)}
                        className={`inline-flex items-center gap-1.5 rounded px-2.5 py-1 text-xs font-semibold transition ${
                          item.status === "PENDING" || item.status === "UNDER_REVIEW"
                            ? "bg-[#3979D5] text-white hover:bg-[#2D67BC] shadow-xs"
                            : "border border-slate-300 bg-white text-slate-700 hover:bg-slate-100"
                        }`}
                      >
                        {item.status === "PENDING" || item.status === "UNDER_REVIEW" ? (
                          <>
                            <UserCheck className="h-3.5 w-3.5 text-[#3979D5]" />
                            <span>Review / Approve</span>
                          </>
                        ) : (
                          <>
                            <Eye className="h-3.5 w-3.5" />
                            <span>View Dossier</span>
                          </>
                        )}
                      </button>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>

        {/* Pagination Controls */}
        <div className="flex items-center justify-between border-t border-slate-200 bg-slate-50 px-4 py-2 text-xs text-slate-600">
          <div>
            Page <strong className="text-slate-900">{meta.page}</strong> of{" "}
            <strong className="text-slate-900">{meta.totalPages}</strong> &middot; Total Records:{" "}
            <strong className="text-slate-900">{meta.total}</strong>
          </div>
          <div className="flex items-center gap-1">
            <button
              type="button"
              disabled={page <= 1 || loading}
              onClick={() => {
                const next = Math.max(1, page - 1);
                setPage(next);
                fetchApplications(next);
              }}
              className="rounded border border-slate-300 bg-white px-2 py-1 text-xs font-medium text-slate-700 hover:bg-slate-100 disabled:opacity-40"
            >
              Previous
            </button>
            <button
              type="button"
              disabled={page >= meta.totalPages || loading}
              onClick={() => {
                const next = page + 1;
                setPage(next);
                fetchApplications(next);
              }}
              className="rounded border border-slate-300 bg-white px-2 py-1 text-xs font-medium text-slate-700 hover:bg-slate-100 disabled:opacity-40"
            >
              Next
            </button>
          </div>
        </div>
      </div>

      {/* Review & Adjudication Modal */}
      {selectedApplication && (
        <ApplicationReviewModal
          application={selectedApplication}
          onClose={() => setSelectedApplication(null)}
          onSuccess={handleApplicationUpdated}
          canApprove={canApprove}
          canReject={canReject}
        />
      )}
    </div>
  );
}
