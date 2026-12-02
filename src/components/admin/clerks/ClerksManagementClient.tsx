"use client";

import { useCallback, useEffect, useState } from "react";
import {
  Briefcase,
  Calendar,
  CheckCircle2,
  Clock,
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

export interface ClerkItem {
  id: string;
  applicationNumber: string;
  registrationNumber: string | null;
  fullName: string;
  fatherName: string | null;
  mobile: string;
  email: string | null;
  status: "PENDING" | "APPROVED" | "REJECTED" | "EXPIRED" | "SUSPENDED";
  validUntil: string | null;
  createdAt: string;
  supervisingMember: {
    id: string;
    membershipNumber: string;
    fullName: string;
  };
}

interface ClerksManagementClientProps {
  initialItems: ClerkItem[];
  initialMeta: {
    total: number;
    page: number;
    pageSize: number;
    totalPages: number;
  };
}

export function ClerksManagementClient({
  initialItems,
  initialMeta,
}: ClerksManagementClientProps) {
  const [items, setItems] = useState<ClerkItem[]>(initialItems);
  const [meta, setMeta] = useState(initialMeta);
  const [loading, setLoading] = useState(false);

  // Filters
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("ALL");
  const [startDate, setStartDate] = useState("");
  const [endDate, setEndDate] = useState("");
  const [sortBy, setSortBy] = useState("createdAt");
  const [sortOrder, setSortOrder] = useState<"asc" | "desc">("desc");
  const [pageSize, setPageSize] = useState(initialMeta.pageSize || 20);
  const [page, setPage] = useState(initialMeta.page || 1);

  const fetchClerks = useCallback(
    async (targetPage = page) => {
      setLoading(true);
      try {
        const params = new URLSearchParams();
        params.set("page", String(targetPage));
        params.set("pageSize", String(pageSize));
        if (search.trim()) params.set("q", search.trim());
        if (statusFilter && statusFilter !== "ALL") params.set("status", statusFilter);
        if (startDate) params.set("startDate", startDate);
        if (endDate) params.set("endDate", endDate);
        params.set("sortBy", sortBy);
        params.set("sortOrder", sortOrder);

        const res = await fetch(`/api/v1/admin/clerks?${params.toString()}`);
        if (!res.ok) throw new Error("Failed to load clerk registrations");
        const json = await res.json();
        setItems(json.data.items || json.data || []);
        if (json.meta) setMeta(json.meta);
      } catch (err) {
        console.error(err);
      } finally {
        setLoading(false);
      }
    },
    [search, statusFilter, startDate, endDate, sortBy, sortOrder, pageSize, page]
  );

  useEffect(() => {
    fetchClerks(1);
    setPage(1);
  }, [search, statusFilter, startDate, endDate, sortBy, sortOrder, pageSize]);

  const handleClearFilters = () => {
    setSearch("");
    setStatusFilter("ALL");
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
        { value: "PENDING", label: "Pending" },
        { value: "APPROVED", label: "Approved" },
        { value: "REJECTED", label: "Rejected" },
        { value: "EXPIRED", label: "Expired" },
        { value: "SUSPENDED", label: "Suspended" },
      ],
    },
  ];

  const sortConfigs: SortFieldConfig[] = [
    { value: "createdAt", label: "Registered Date" },
    { value: "fullName", label: "Clerk Name" },
    { value: "registrationNumber", label: "Registration No." },
    { value: "validUntil", label: "Expiry Date" },
  ];

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-xl font-bold text-[#202631]">Advocate Clerks Registry</h1>
          <p className="text-xs text-slate-500">
            Maintain authorized advocate clerks, registration credentials, and supervisory advocate links.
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
        searchPlaceholder="Search by Clerk Name, Reg No, Mobile, Supervising Advocate..."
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
        onRefresh={() => fetchClerks(page)}
      />

      <div className="rounded-lg border border-slate-200 bg-white shadow-xs overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-[#202631] text-white">
              <tr>
                <th className="px-3.5 py-2.5 font-semibold">Reg / App No.</th>
                <th className="px-3.5 py-2.5 font-semibold">Clerk Name</th>
                <th className="px-3.5 py-2.5 font-semibold">Mobile</th>
                <th className="px-3.5 py-2.5 font-semibold">Supervising Advocate</th>
                <th className="px-3.5 py-2.5 font-semibold">Validity</th>
                <th className="px-3.5 py-2.5 font-semibold">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {loading && items.length === 0 ? (
                <tr>
                  <td colSpan={6} className="px-4 py-8 text-center text-slate-400">
                    <Loader2 className="mx-auto h-5 w-5 animate-spin" />
                    <span className="mt-2 block">Loading clerk records...</span>
                  </td>
                </tr>
              ) : items.length === 0 ? (
                <tr>
                  <td colSpan={6} className="px-4 py-8 text-center text-slate-500">
                    No clerk registrations match the active search and filter criteria.
                  </td>
                </tr>
              ) : (
                items.map((item) => (
                  <tr key={item.id} className="hover:bg-slate-50 transition">
                    <td className="px-3.5 py-2.5 font-mono font-medium text-[#202631]">
                      {item.registrationNumber || item.applicationNumber}
                    </td>
                    <td className="px-3.5 py-2.5 font-medium text-slate-900">{item.fullName}</td>
                    <td className="px-3.5 py-2.5 font-mono text-slate-600">{item.mobile}</td>
                    <td className="px-3.5 py-2.5 text-slate-700">
                      <div>{item.supervisingMember?.fullName}</div>
                      <div className="text-[11px] text-slate-400">
                        {item.supervisingMember?.membershipNumber}
                      </div>
                    </td>
                    <td className="px-3.5 py-2.5 text-slate-500 whitespace-nowrap">
                      {item.validUntil ? (
                        <span>Valid to {new Date(item.validUntil).toLocaleDateString()}</span>
                      ) : (
                        <span className="text-slate-400 italic">Not issued</span>
                      )}
                    </td>
                    <td className="px-3.5 py-2.5">
                      <span
                        className={`inline-flex items-center px-2 py-0.5 rounded text-[11px] font-semibold ${
                          item.status === "APPROVED"
                            ? "bg-emerald-100 text-emerald-800"
                            : item.status === "REJECTED"
                              ? "bg-rose-100 text-rose-800"
                              : item.status === "EXPIRED"
                                ? "bg-amber-100 text-amber-800"
                                : "bg-blue-100 text-blue-800"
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
                fetchClerks(next);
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
                fetchClerks(next);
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
