"use client";

import { useCallback, useEffect, useState } from "react";
import {
  Car,
  CheckCircle2,
  Clock,
  Filter,
  Loader2,
  RefreshCw,
  Search,
  ShieldCheck,
  XCircle,
} from "lucide-react";
import {
  AdvancedFilterToolbar,
  FilterDropdownConfig,
  SortFieldConfig,
} from "@/components/shared/AdvancedFilterToolbar";

export interface VehiclePassItem {
  id: string;
  passNumber: string | null;
  vehicleRegNumber: string;
  vehicleType: "TWO_WHEELER" | "FOUR_WHEELER";
  ownerName: string;
  passCategory: string;
  status: "PENDING" | "APPROVED" | "REJECTED" | "EXPIRED" | "REVOKED";
  validFrom: string | null;
  validUntil: string | null;
  createdAt: string;
  member: {
    id: string;
    membershipNumber: string;
    fullName: string;
  };
}

interface VehiclePassesManagementClientProps {
  initialItems: VehiclePassItem[];
  initialMeta: {
    total: number;
    page: number;
    pageSize: number;
    totalPages: number;
  };
}

export function VehiclePassesManagementClient({
  initialItems,
  initialMeta,
}: VehiclePassesManagementClientProps) {
  const [items, setItems] = useState<VehiclePassItem[]>(initialItems);
  const [meta, setMeta] = useState(initialMeta);
  const [loading, setLoading] = useState(false);

  // Filters
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("ALL");
  const [typeFilter, setTypeFilter] = useState("ALL");
  const [startDate, setStartDate] = useState("");
  const [endDate, setEndDate] = useState("");
  const [sortBy, setSortBy] = useState("createdAt");
  const [sortOrder, setSortOrder] = useState<"asc" | "desc">("desc");
  const [pageSize, setPageSize] = useState(initialMeta.pageSize || 20);
  const [page, setPage] = useState(initialMeta.page || 1);

  const fetchPasses = useCallback(
    async (targetPage = page) => {
      setLoading(true);
      try {
        const params = new URLSearchParams();
        params.set("page", String(targetPage));
        params.set("pageSize", String(pageSize));
        if (search.trim()) params.set("q", search.trim());
        if (statusFilter && statusFilter !== "ALL") params.set("status", statusFilter);
        if (typeFilter && typeFilter !== "ALL") params.set("vehicleType", typeFilter);
        if (startDate) params.set("startDate", startDate);
        if (endDate) params.set("endDate", endDate);
        params.set("sortBy", sortBy);
        params.set("sortOrder", sortOrder);

        const res = await fetch(`/api/v1/admin/vehicle-passes?${params.toString()}`);
        if (!res.ok) throw new Error("Failed to load vehicle passes");
        const json = await res.json();
        setItems(json.data.items || json.data || []);
        if (json.meta) setMeta(json.meta);
      } catch (err) {
        console.error(err);
      } finally {
        setLoading(false);
      }
    },
    [search, statusFilter, typeFilter, startDate, endDate, sortBy, sortOrder, pageSize, page]
  );

  useEffect(() => {
    fetchPasses(1);
    setPage(1);
  }, [search, statusFilter, typeFilter, startDate, endDate, sortBy, sortOrder, pageSize]);

  const handleClearFilters = () => {
    setSearch("");
    setStatusFilter("ALL");
    setTypeFilter("ALL");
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
        { value: "REVOKED", label: "Revoked" },
      ],
    },
    {
      id: "vehicleType",
      label: "Vehicle Type",
      value: typeFilter,
      onChange: setTypeFilter,
      options: [
        { value: "ALL", label: "All Types" },
        { value: "TWO_WHEELER", label: "Two Wheeler" },
        { value: "FOUR_WHEELER", label: "Four Wheeler" },
      ],
    },
  ];

  const sortConfigs: SortFieldConfig[] = [
    { value: "createdAt", label: "Applied Date" },
    { value: "validUntil", label: "Expiry Date" },
    { value: "passNumber", label: "Pass No." },
    { value: "vehicleRegNumber", label: "Vehicle Reg No." },
  ];

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-xl font-bold text-[#202631]">Bar Vehicle Passes</h1>
          <p className="text-xs text-slate-500">
            Monitor, approve, and track advocate parking authorizations and vehicle stickers.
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
        searchPlaceholder="Search by Pass No, Vehicle Reg No, Owner Name, Member..."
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
        onRefresh={() => fetchPasses(page)}
      />

      <div className="rounded-lg border border-slate-200 bg-white shadow-xs overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-[#202631] text-white">
              <tr>
                <th className="px-3.5 py-2.5 font-semibold">Pass Number</th>
                <th className="px-3.5 py-2.5 font-semibold">Vehicle Reg No.</th>
                <th className="px-3.5 py-2.5 font-semibold">Type</th>
                <th className="px-3.5 py-2.5 font-semibold">Owner / Member</th>
                <th className="px-3.5 py-2.5 font-semibold">Valid Period</th>
                <th className="px-3.5 py-2.5 font-semibold">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {loading && items.length === 0 ? (
                <tr>
                  <td colSpan={6} className="px-4 py-8 text-center text-slate-400">
                    <Loader2 className="mx-auto h-5 w-5 animate-spin" />
                    <span className="mt-2 block">Loading vehicle passes...</span>
                  </td>
                </tr>
              ) : items.length === 0 ? (
                <tr>
                  <td colSpan={6} className="px-4 py-8 text-center text-slate-500">
                    No vehicle passes match the active search and filter criteria.
                  </td>
                </tr>
              ) : (
                items.map((item) => (
                  <tr key={item.id} className="hover:bg-slate-50 transition">
                    <td className="px-3.5 py-2.5 font-mono font-medium text-[#202631]">
                      {item.passNumber || "PENDING"}
                    </td>
                    <td className="px-3.5 py-2.5 font-mono font-semibold text-slate-800">
                      {item.vehicleRegNumber}
                    </td>
                    <td className="px-3.5 py-2.5 text-slate-600">
                      {item.vehicleType === "TWO_WHEELER" ? "2-Wheeler" : "4-Wheeler"}
                    </td>
                    <td className="px-3.5 py-2.5 text-slate-700">
                      <div className="font-medium">{item.ownerName}</div>
                      <div className="text-[11px] text-slate-400">
                        {item.member?.fullName} ({item.member?.membershipNumber})
                      </div>
                    </td>
                    <td className="px-3.5 py-2.5 text-slate-500 whitespace-nowrap">
                      {item.validFrom && item.validUntil ? (
                        <span>
                          {new Date(item.validFrom).toLocaleDateString()} &rarr;{" "}
                          {new Date(item.validUntil).toLocaleDateString()}
                        </span>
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
                fetchPasses(next);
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
                fetchPasses(next);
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
