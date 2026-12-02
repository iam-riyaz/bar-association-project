"use client";

import { useCallback, useEffect, useState } from "react";
import {
  Calendar,
  CheckCircle2,
  Clock,
  Filter,
  Loader2,
  RefreshCw,
  Search,
  Vote,
} from "lucide-react";
import {
  AdvancedFilterToolbar,
  FilterDropdownConfig,
  SortFieldConfig,
} from "@/components/shared/AdvancedFilterToolbar";

export interface ElectionItem {
  id: string;
  title: string;
  sessionYear: string;
  description: string | null;
  positions: string[];
  nominationStart: string;
  nominationEnd: string;
  scrutinyDate: string | null;
  pollingDate: string | null;
  status: "SCHEDULED" | "NOMINATION_OPEN" | "SCRUTINY" | "VOTING_OPEN" | "COMPLETED" | "CANCELLED";
  createdAt: string;
  _count?: {
    candidates: number;
    nominations: number;
    voterList: number;
    results: number;
  };
}

interface ElectionsManagementClientProps {
  initialItems: ElectionItem[];
  initialMeta: {
    total: number;
    page: number;
    pageSize: number;
    totalPages: number;
  };
}

export function ElectionsManagementClient({
  initialItems,
  initialMeta,
}: ElectionsManagementClientProps) {
  const [items, setItems] = useState<ElectionItem[]>(initialItems);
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

  const fetchElections = useCallback(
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

        const res = await fetch(`/api/v1/admin/elections?${params.toString()}`);
        if (!res.ok) throw new Error("Failed to load elections");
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
    fetchElections(1);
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
      label: "Election Status",
      value: statusFilter,
      onChange: setStatusFilter,
      options: [
        { value: "ALL", label: "All Statuses" },
        { value: "SCHEDULED", label: "Scheduled" },
        { value: "NOMINATION_OPEN", label: "Nomination Open" },
        { value: "SCRUTINY", label: "Under Scrutiny" },
        { value: "VOTING_OPEN", label: "Voting Open" },
        { value: "COMPLETED", label: "Completed" },
        { value: "CANCELLED", label: "Cancelled" },
      ],
    },
  ];

  const sortConfigs: SortFieldConfig[] = [
    { value: "createdAt", label: "Announcement Date" },
    { value: "pollingDate", label: "Polling Date" },
    { value: "title", label: "Election Title" },
    { value: "sessionYear", label: "Session Year" },
  ];

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-xl font-bold text-[#202631]">Bar Association Elections</h1>
          <p className="text-xs text-slate-500">
            Oversee election schedules, nominations, voter lists, and voting processes.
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
        searchPlaceholder="Search by Election Title, Year, Description..."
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
        onRefresh={() => fetchElections(page)}
      />

      <div className="rounded-lg border border-slate-200 bg-white shadow-xs overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-[#202631] text-white">
              <tr>
                <th className="px-3.5 py-2.5 font-semibold">Election Title</th>
                <th className="px-3.5 py-2.5 font-semibold">Session Year</th>
                <th className="px-3.5 py-2.5 font-semibold">Positions</th>
                <th className="px-3.5 py-2.5 font-semibold">Key Dates</th>
                <th className="px-3.5 py-2.5 font-semibold">Participants</th>
                <th className="px-3.5 py-2.5 font-semibold">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {loading && items.length === 0 ? (
                <tr>
                  <td colSpan={6} className="px-4 py-8 text-center text-slate-400">
                    <Loader2 className="mx-auto h-5 w-5 animate-spin" />
                    <span className="mt-2 block">Loading elections...</span>
                  </td>
                </tr>
              ) : items.length === 0 ? (
                <tr>
                  <td colSpan={6} className="px-4 py-8 text-center text-slate-500">
                    No elections match the active search and filter criteria.
                  </td>
                </tr>
              ) : (
                items.map((item) => (
                  <tr key={item.id} className="hover:bg-slate-50 transition">
                    <td className="px-3.5 py-2.5">
                      <div className="font-semibold text-slate-900">{item.title}</div>
                      {item.description && (
                        <div className="text-[11px] text-slate-400 line-clamp-1">
                          {item.description}
                        </div>
                      )}
                    </td>
                    <td className="px-3.5 py-2.5 font-mono text-slate-700">{item.sessionYear}</td>
                    <td className="px-3.5 py-2.5 text-slate-600">
                      <div className="flex flex-wrap gap-1">
                        {item.positions?.slice(0, 3).map((pos, idx) => (
                          <span
                            key={idx}
                            className="inline-flex items-center px-1.5 py-0.5 rounded bg-slate-100 text-[10px] text-slate-700"
                          >
                            {pos}
                          </span>
                        ))}
                        {item.positions?.length > 3 && (
                          <span className="text-[10px] text-slate-400 self-center">
                            +{item.positions.length - 3} more
                          </span>
                        )}
                      </div>
                    </td>
                    <td className="px-3.5 py-2.5 text-slate-500 whitespace-nowrap">
                      <div>
                        Polling:{" "}
                        <strong className="text-slate-700">
                          {item.pollingDate ? new Date(item.pollingDate).toLocaleDateString() : "TBD"}
                        </strong>
                      </div>
                      <div className="text-[11px] text-slate-400">
                        Nominations: {new Date(item.nominationStart).toLocaleDateString()} &rarr;{" "}
                        {new Date(item.nominationEnd).toLocaleDateString()}
                      </div>
                    </td>
                    <td className="px-3.5 py-2.5 text-slate-600">
                      <div>{item._count?.candidates || 0} Candidates</div>
                      <div className="text-[11px] text-slate-400">
                        {item._count?.voterList || 0} Eligible Voters
                      </div>
                    </td>
                    <td className="px-3.5 py-2.5">
                      <span
                        className={`inline-flex items-center px-2 py-0.5 rounded text-[11px] font-semibold ${
                          item.status === "COMPLETED"
                            ? "bg-emerald-100 text-emerald-800"
                            : item.status === "VOTING_OPEN"
                              ? "bg-purple-100 text-purple-800"
                              : item.status === "CANCELLED"
                                ? "bg-rose-100 text-rose-800"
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
                fetchElections(next);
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
                fetchElections(next);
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
