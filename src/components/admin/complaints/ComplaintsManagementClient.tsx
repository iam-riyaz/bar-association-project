"use client";

import { useCallback, useEffect, useState } from "react";
import {
  AlertTriangle,
  Calendar,
  CheckCircle2,
  Clock,
  Filter,
  Loader2,
  MessageSquare,
  RefreshCw,
  Search,
  ShieldAlert,
  XCircle,
} from "lucide-react";
import {
  AdvancedFilterToolbar,
  FilterDropdownConfig,
  SortFieldConfig,
} from "@/components/shared/AdvancedFilterToolbar";

export interface ComplaintItem {
  id: string;
  complaintNumber: string;
  category: string;
  subject: string;
  priority: "LOW" | "MEDIUM" | "HIGH" | "URGENT";
  status: "SUBMITTED" | "ASSIGNED" | "INVESTIGATING" | "RESOLVED" | "DISMISSED";
  createdAt: string;
  resolvedAt: string | null;
  member: {
    id: string;
    membershipNumber: string;
    fullName: string;
  };
  assignments?: Array<{
    id: string;
    assignedTo: {
      id: string;
      fullName: string;
      email: string;
    };
  }>;
}

interface ComplaintsManagementClientProps {
  initialItems: ComplaintItem[];
  initialMeta: {
    total: number;
    page: number;
    pageSize: number;
    totalPages: number;
  };
}

export function ComplaintsManagementClient({
  initialItems,
  initialMeta,
}: ComplaintsManagementClientProps) {
  const [items, setItems] = useState<ComplaintItem[]>(initialItems);
  const [meta, setMeta] = useState(initialMeta);
  const [loading, setLoading] = useState(false);

  // Filters
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("ALL");
  const [priorityFilter, setPriorityFilter] = useState("ALL");
  const [startDate, setStartDate] = useState("");
  const [endDate, setEndDate] = useState("");
  const [sortBy, setSortBy] = useState("createdAt");
  const [sortOrder, setSortOrder] = useState<"asc" | "desc">("desc");
  const [pageSize, setPageSize] = useState(initialMeta.pageSize || 20);
  const [page, setPage] = useState(initialMeta.page || 1);

  const fetchComplaints = useCallback(
    async (targetPage = page) => {
      setLoading(true);
      try {
        const params = new URLSearchParams();
        params.set("page", String(targetPage));
        params.set("pageSize", String(pageSize));
        if (search.trim()) params.set("q", search.trim());
        if (statusFilter && statusFilter !== "ALL") params.set("status", statusFilter);
        if (priorityFilter && priorityFilter !== "ALL") params.set("priority", priorityFilter);
        if (startDate) params.set("startDate", startDate);
        if (endDate) params.set("endDate", endDate);
        params.set("sortBy", sortBy);
        params.set("sortOrder", sortOrder);

        const res = await fetch(`/api/v1/admin/complaints?${params.toString()}`);
        if (!res.ok) throw new Error("Failed to load complaints");
        const json = await res.json();
        setItems(json.data.items || json.data || []);
        if (json.meta) setMeta(json.meta);
      } catch (err) {
        console.error(err);
      } finally {
        setLoading(false);
      }
    },
    [search, statusFilter, priorityFilter, startDate, endDate, sortBy, sortOrder, pageSize, page]
  );

  useEffect(() => {
    fetchComplaints(1);
    setPage(1);
  }, [search, statusFilter, priorityFilter, startDate, endDate, sortBy, sortOrder, pageSize]);

  const handleClearFilters = () => {
    setSearch("");
    setStatusFilter("ALL");
    setPriorityFilter("ALL");
    setStartDate("");
    setEndDate("");
    setSortBy("createdAt");
    setSortOrder("desc");
    setPage(1);
  };

  const filterConfigs: FilterDropdownConfig[] = [
    {
      id: "status",
      label: "Status",
      value: statusFilter,
      onChange: setStatusFilter,
      options: [
        { value: "ALL", label: "All Statuses" },
        { value: "SUBMITTED", label: "Submitted" },
        { value: "ASSIGNED", label: "Assigned" },
        { value: "INVESTIGATING", label: "Investigating" },
        { value: "RESOLVED", label: "Resolved" },
        { value: "DISMISSED", label: "Dismissed" },
      ],
    },
    {
      id: "priority",
      label: "Priority",
      value: priorityFilter,
      onChange: setPriorityFilter,
      options: [
        { value: "ALL", label: "All Priorities" },
        { value: "LOW", label: "Low" },
        { value: "MEDIUM", label: "Medium" },
        { value: "HIGH", label: "High" },
        { value: "URGENT", label: "Urgent" },
      ],
    },
  ];

  const sortConfigs: SortFieldConfig[] = [
    { value: "createdAt", label: "Submitted Date" },
    { value: "priority", label: "Priority Level" },
    { value: "status", label: "Status" },
    { value: "complaintNumber", label: "Complaint No." },
    { value: "resolvedAt", label: "Resolved Date" },
  ];

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-xl font-bold text-[#202631]">Grievances & Complaints Redressal</h1>
          <p className="text-xs text-slate-500">
            Monitor, investigate, and resolve member grievances with full audit trail.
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

      <AdvancedFilterToolbar
        searchPlaceholder="Search by Complaint No, Subject, Category, Member..."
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
        onRefresh={() => fetchComplaints(page)}
      />

      <div className="rounded-lg border border-slate-200 bg-white shadow-xs overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-[#202631] text-white">
              <tr>
                <th className="px-3.5 py-2.5 font-semibold">Complaint No.</th>
                <th className="px-3.5 py-2.5 font-semibold">Subject / Category</th>
                <th className="px-3.5 py-2.5 font-semibold">Member</th>
                <th className="px-3.5 py-2.5 font-semibold">Priority</th>
                <th className="px-3.5 py-2.5 font-semibold">Assigned Officer</th>
                <th className="px-3.5 py-2.5 font-semibold">Submitted</th>
                <th className="px-3.5 py-2.5 font-semibold">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {loading && items.length === 0 ? (
                <tr>
                  <td colSpan={7} className="px-4 py-8 text-center text-slate-400">
                    <Loader2 className="mx-auto h-5 w-5 animate-spin" />
                    <span className="mt-2 block">Loading complaints...</span>
                  </td>
                </tr>
              ) : items.length === 0 ? (
                <tr>
                  <td colSpan={7} className="px-4 py-8 text-center text-slate-500">
                    No complaints match the active search and filter criteria.
                  </td>
                </tr>
              ) : (
                items.map((item) => (
                  <tr key={item.id} className="hover:bg-slate-50 transition">
                    <td className="px-3.5 py-2.5 font-mono font-medium text-[#202631]">
                      {item.complaintNumber}
                    </td>
                    <td className="px-3.5 py-2.5">
                      <div className="font-medium text-slate-900">{item.subject}</div>
                      <div className="text-[11px] text-slate-400">{item.category}</div>
                    </td>
                    <td className="px-3.5 py-2.5 text-slate-700">
                      <div>{item.member?.fullName}</div>
                      <div className="text-[11px] text-slate-400">
                        {item.member?.membershipNumber}
                      </div>
                    </td>
                    <td className="px-3.5 py-2.5">
                      <span
                        className={`inline-flex items-center px-1.5 py-0.5 rounded text-[10px] font-semibold ${
                          item.priority === "URGENT"
                            ? "bg-rose-100 text-rose-800"
                            : item.priority === "HIGH"
                              ? "bg-amber-100 text-amber-800"
                              : item.priority === "MEDIUM"
                                ? "bg-blue-100 text-blue-800"
                                : "bg-slate-100 text-slate-700"
                        }`}
                      >
                        {item.priority}
                      </span>
                    </td>
                    <td className="px-3.5 py-2.5 text-slate-600">
                      {item.assignments && item.assignments.length > 0
                        ? item.assignments[0]?.assignedTo?.fullName
                        : "Unassigned"}
                    </td>
                    <td className="px-3.5 py-2.5 text-slate-500 whitespace-nowrap">
                      {new Date(item.createdAt).toLocaleDateString()}
                    </td>
                    <td className="px-3.5 py-2.5">
                      <span
                        className={`inline-flex items-center px-2 py-0.5 rounded text-[11px] font-semibold ${
                          item.status === "RESOLVED"
                            ? "bg-emerald-100 text-emerald-800"
                            : item.status === "DISMISSED"
                              ? "bg-slate-200 text-slate-700"
                              : item.status === "INVESTIGATING"
                                ? "bg-purple-100 text-purple-800"
                                : "bg-amber-100 text-amber-800"
                        }`}
                      >
                        {item.status}
                      </span>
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
            <strong className="text-slate-900">{meta.totalPages}</strong>
          </div>
          <div className="flex items-center gap-1">
            <button
              type="button"
              disabled={page <= 1 || loading}
              onClick={() => {
                const next = Math.max(1, page - 1);
                setPage(next);
                fetchComplaints(next);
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
                fetchComplaints(next);
              }}
              className="rounded border border-slate-300 bg-white px-2 py-1 text-xs font-medium text-slate-700 hover:bg-slate-100 disabled:opacity-40"
            >
              Next
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
