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
  Users,
} from "lucide-react";
import {
  AdvancedFilterToolbar,
  FilterDropdownConfig,
  SortFieldConfig,
} from "@/components/shared/AdvancedFilterToolbar";

export interface CommitteeSessionItem {
  id: string;
  title: string;
  sessionType: "GOVERNING" | "ELDERS" | "SPECIAL";
  startDate: string;
  endDate: string | null;
  isCurrent: boolean;
  description: string | null;
  createdAt: string;
  members?: Array<{
    id: string;
    fullName: string;
    designation: string;
    displayOrder: number;
  }>;
}

interface CommitteesManagementClientProps {
  initialItems: CommitteeSessionItem[];
  initialMeta: {
    total: number;
    page: number;
    pageSize: number;
    totalPages: number;
  };
}

export function CommitteesManagementClient({
  initialItems,
  initialMeta,
}: CommitteesManagementClientProps) {
  const [items, setItems] = useState<CommitteeSessionItem[]>(initialItems);
  const [meta, setMeta] = useState(initialMeta);
  const [loading, setLoading] = useState(false);

  // Filters
  const [search, setSearch] = useState("");
  const [typeFilter, setTypeFilter] = useState("ALL");
  const [currentFilter, setCurrentFilter] = useState("ALL");
  const [startDate, setStartDate] = useState("");
  const [endDate, setEndDate] = useState("");
  const [sortBy, setSortBy] = useState("startDate");
  const [sortOrder, setSortOrder] = useState<"asc" | "desc">("desc");
  const [pageSize, setPageSize] = useState(initialMeta.pageSize || 20);
  const [page, setPage] = useState(initialMeta.page || 1);

  const fetchCommittees = useCallback(
    async (targetPage = page) => {
      setLoading(true);
      try {
        const params = new URLSearchParams();
        params.set("page", String(targetPage));
        params.set("pageSize", String(pageSize));
        if (search.trim()) params.set("q", search.trim());
        if (typeFilter && typeFilter !== "ALL") params.set("sessionType", typeFilter);
        if (currentFilter && currentFilter !== "ALL") params.set("isCurrent", currentFilter);
        if (startDate) params.set("startDate", startDate);
        if (endDate) params.set("endDate", endDate);
        params.set("sortBy", sortBy);
        params.set("sortOrder", sortOrder);

        const res = await fetch(`/api/v1/admin/committees?${params.toString()}`);
        if (!res.ok) throw new Error("Failed to load committee sessions");
        const json = await res.json();
        setItems(json.data.items || json.data || []);
        if (json.meta) setMeta(json.meta);
      } catch (err) {
        console.error(err);
      } finally {
        setLoading(false);
      }
    },
    [search, typeFilter, currentFilter, startDate, endDate, sortBy, sortOrder, pageSize, page]
  );

  useEffect(() => {
    fetchCommittees(1);
    setPage(1);
  }, [search, typeFilter, currentFilter, startDate, endDate, sortBy, sortOrder, pageSize]);

  const handleClearFilters = () => {
    setSearch("");
    setTypeFilter("ALL");
    setCurrentFilter("ALL");
    setStartDate("");
    setEndDate("");
    setSortBy("startDate");
    setSortOrder("desc");
    setPage(1);
  };

  const filterConfigs: FilterDropdownConfig[] = [
    {
      id: "sessionType",
      label: "Committee Type",
      value: typeFilter,
      onChange: setTypeFilter,
      options: [
        { value: "ALL", label: "All Committee Types" },
        { value: "GOVERNING", label: "Governing Council" },
        { value: "ELDERS", label: "Elders Committee" },
        { value: "SPECIAL", label: "Special Committee" },
      ],
    },
    {
      id: "isCurrent",
      label: "Term Status",
      value: currentFilter,
      onChange: setCurrentFilter,
      options: [
        { value: "ALL", label: "All Sessions" },
        { value: "true", label: "Currently Active Term" },
        { value: "false", label: "Past Sessions" },
      ],
    },
  ];

  const sortConfigs: SortFieldConfig[] = [
    { value: "startDate", label: "Term Start Date" },
    { value: "title", label: "Committee Title" },
    { value: "createdAt", label: "Record Created" },
  ];

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-xl font-bold text-[#202631]">Bar Association Committees</h1>
          <p className="text-xs text-slate-500">
            Manage governing councils, elders committees, officer tenures, and designated leadership.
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
        searchPlaceholder="Search by Committee Title, Officer Name, Designation..."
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
        onRefresh={() => fetchCommittees(page)}
      />

      <div className="rounded-lg border border-slate-200 bg-white shadow-xs overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-[#202631] text-white">
              <tr>
                <th className="px-3.5 py-2.5 font-semibold">Committee / Session</th>
                <th className="px-3.5 py-2.5 font-semibold">Type</th>
                <th className="px-3.5 py-2.5 font-semibold">Term Duration</th>
                <th className="px-3.5 py-2.5 font-semibold">Designated Officers</th>
                <th className="px-3.5 py-2.5 font-semibold">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {loading && items.length === 0 ? (
                <tr>
                  <td colSpan={5} className="px-4 py-8 text-center text-slate-400">
                    <Loader2 className="mx-auto h-5 w-5 animate-spin" />
                    <span className="mt-2 block">Loading committees...</span>
                  </td>
                </tr>
              ) : items.length === 0 ? (
                <tr>
                  <td colSpan={5} className="px-4 py-8 text-center text-slate-500">
                    No committee sessions match the active search and filter criteria.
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
                    <td className="px-3.5 py-2.5 text-slate-700 font-medium">
                      {item.sessionType === "GOVERNING"
                        ? "Governing Council"
                        : item.sessionType === "ELDERS"
                          ? "Elders Committee"
                          : "Special Committee"}
                    </td>
                    <td className="px-3.5 py-2.5 text-slate-500 whitespace-nowrap">
                      {new Date(item.startDate).toLocaleDateString()} &rarr;{" "}
                      {item.endDate ? new Date(item.endDate).toLocaleDateString() : "Ongoing"}
                    </td>
                    <td className="px-3.5 py-2.5 text-slate-600">
                      {item.members && item.members.length > 0 ? (
                        <div className="flex flex-wrap gap-1">
                          {item.members.slice(0, 3).map((m) => (
                            <span
                              key={m.id}
                              className="inline-flex items-center px-1.5 py-0.5 rounded bg-slate-100 text-[10px] text-slate-700"
                            >
                              <strong>{m.designation}:</strong>&nbsp;{m.fullName}
                            </span>
                          ))}
                          {item.members.length > 3 && (
                            <span className="text-[10px] text-slate-400 self-center">
                              +{item.members.length - 3} more
                            </span>
                          )}
                        </div>
                      ) : (
                        <span className="text-slate-400 italic">No officers assigned</span>
                      )}
                    </td>
                    <td className="px-3.5 py-2.5">
                      {item.isCurrent ? (
                        <span className="inline-flex items-center px-2 py-0.5 rounded text-[11px] font-semibold bg-emerald-100 text-emerald-800">
                          Active Term
                        </span>
                      ) : (
                        <span className="inline-flex items-center px-2 py-0.5 rounded text-[11px] font-medium bg-slate-100 text-slate-600">
                          Completed
                        </span>
                      )}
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
                fetchCommittees(next);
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
                fetchCommittees(next);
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
