"use client";

import { useEffect, useState } from "react";
import {
  ArrowDown,
  ArrowUp,
  Calendar,
  RefreshCw,
  Search,
  SlidersHorizontal,
  X,
} from "lucide-react";

export interface FilterOption {
  value: string;
  label: string;
}

export interface FilterDropdownConfig {
  id: string;
  label: string;
  value: string;
  options: FilterOption[];
  onChange: (val: string) => void;
}

export interface SortFieldConfig {
  value: string;
  label: string;
}

export interface AdvancedFilterToolbarProps {
  searchPlaceholder?: string;
  searchValue: string;
  onSearchChange: (q: string) => void;
  onSearchSubmit?: () => void;
  filters?: FilterDropdownConfig[];
  startDate?: string;
  endDate?: string;
  onDateRangeChange?: (start: string, end: string) => void;
  sortFields?: SortFieldConfig[];
  currentSortBy?: string;
  currentSortOrder?: "asc" | "desc";
  onSortChange?: (sortBy: string, sortOrder: "asc" | "desc") => void;
  pageSize?: number;
  onPageSizeChange?: (size: number) => void;
  onClearFilters: () => void;
  totalRecords?: number;
  startIndex?: number;
  endIndex?: number;
  isLoading?: boolean;
  onRefresh?: () => void;
  syncWithUrl?: boolean;
}

export function AdvancedFilterToolbar({
  searchPlaceholder = "Search by name, ID, registration number, or keyword...",
  searchValue,
  onSearchChange,
  onSearchSubmit,
  filters = [],
  startDate = "",
  endDate = "",
  onDateRangeChange,
  sortFields = [],
  currentSortBy = "createdAt",
  currentSortOrder = "desc",
  onSortChange,
  pageSize = 20,
  onPageSizeChange,
  onClearFilters,
  totalRecords,
  startIndex,
  endIndex,
  isLoading = false,
  onRefresh,
  syncWithUrl = true,
}: AdvancedFilterToolbarProps) {
  const [showExtendedFilters, setShowExtendedFilters] = useState(false);
  const [localSearch, setLocalSearch] = useState(searchValue);

  useEffect(() => {
    setLocalSearch(searchValue);
  }, [searchValue]);

  // Sync state to URL if requested
  useEffect(() => {
    if (!syncWithUrl || typeof window === "undefined") return;
    const url = new URL(window.location.href);

    if (searchValue.trim()) url.searchParams.set("q", searchValue.trim());
    else url.searchParams.delete("q");

    filters.forEach((f) => {
      if (f.value && f.value !== "ALL") url.searchParams.set(f.id, f.value);
      else url.searchParams.delete(f.id);
    });

    if (startDate) url.searchParams.set("startDate", startDate);
    else url.searchParams.delete("startDate");

    if (endDate) url.searchParams.set("endDate", endDate);
    else url.searchParams.delete("endDate");

    if (currentSortBy) url.searchParams.set("sortBy", currentSortBy);
    if (currentSortOrder) url.searchParams.set("sortOrder", currentSortOrder);

    window.history.replaceState({}, "", url.toString());
  }, [searchValue, filters, startDate, endDate, currentSortBy, currentSortOrder, syncWithUrl]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    onSearchChange(localSearch);
    if (onSearchSubmit) onSearchSubmit();
  };

  const handleClearSearch = () => {
    setLocalSearch("");
    onSearchChange("");
  };

  const hasActiveFilters = Boolean(
    searchValue.trim() ||
      filters.some((f) => f.value && f.value !== "ALL") ||
      startDate ||
      endDate
  );

  return (
    <div className="rounded-xl border border-[#E2E7EE] bg-white p-4 shadow-[0_1px_2px_rgba(32,38,49,0.04)] space-y-3">
      {/* Primary Row: Search Input + Primary Actions */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <form onSubmit={handleSubmit} className="flex-1 min-w-[260px] max-w-2xl flex items-center gap-2">
          <div className="relative flex-1">
            <Search className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-[#697586]" />
            <input
              type="text"
              placeholder={searchPlaceholder}
              value={localSearch}
              onChange={(e) => setLocalSearch(e.target.value)}
              className="h-9 w-full rounded-lg border border-[#E2E7EE] bg-white pl-9 pr-8 text-xs text-[#202631] placeholder:text-[#697586]/75 focus:border-[#3979D5] focus:outline-none focus:ring-3 focus:ring-[#3979D5]/15"
            />
            {localSearch && (
              <button
                type="button"
                onClick={handleClearSearch}
                className="absolute right-2.5 top-1/2 -translate-y-1/2 text-[#697586] hover:text-[#202631]"
                title="Clear Search"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            )}
          </div>
          <button
            type="submit"
            className="h-9 rounded-lg bg-[#3979D5] px-4 text-xs font-semibold text-white hover:bg-[#2D67BC] transition cursor-pointer"
          >
            Search
          </button>
        </form>

        <div className="flex items-center gap-2">
          {/* Toggle Extended Filters */}
          {(filters.length > 0 || onDateRangeChange) && (
            <button
              type="button"
              onClick={() => setShowExtendedFilters(!showExtendedFilters)}
              className={`inline-flex h-9 items-center gap-1.5 rounded-lg border px-3 text-xs font-medium transition cursor-pointer ${
                showExtendedFilters || hasActiveFilters
                  ? "border-[#3979D5]/50 bg-[#EAF1FC] text-[#3979D5]"
                  : "border-[#E2E7EE] bg-white text-[#202631] hover:bg-[#EAF1FC]"
              }`}
            >
              <SlidersHorizontal className="h-3.5 w-3.5" />
              <span>Filters</span>
              {hasActiveFilters && (
                <span className="h-2 w-2 rounded-full bg-[#3979D5]" />
              )}
            </button>
          )}

          {/* Reset All Filters Button */}
          {hasActiveFilters && (
            <button
              type="button"
              onClick={() => {
                setLocalSearch("");
                onClearFilters();
              }}
              className="inline-flex h-9 items-center gap-1 rounded-lg border border-[#E2E7EE] bg-white px-3 text-xs font-medium text-[#697586] hover:bg-[#EAF1FC] hover:text-[#202631] transition cursor-pointer"
              title="Reset all filters and search"
            >
              <X className="h-3.5 w-3.5" />
              <span>Reset</span>
            </button>
          )}

          {/* Refresh Button */}
          {onRefresh && (
            <button
              type="button"
              onClick={onRefresh}
              disabled={isLoading}
              className="inline-flex h-9 w-9 items-center justify-center rounded-lg border border-[#E2E7EE] bg-white text-[#697586] hover:bg-[#EAF1FC] hover:text-[#202631] transition cursor-pointer"
              title="Refresh Records"
            >
              <RefreshCw className={`h-3.5 w-3.5 ${isLoading ? "animate-spin" : ""}`} />
            </button>
          )}
        </div>
      </div>

      {/* Filter Controls Bar */}
      {(showExtendedFilters || filters.length > 0 || onDateRangeChange || sortFields.length > 0) && (
        <div className="pt-2.5 border-t border-[#E2E7EE] flex flex-wrap items-center justify-between gap-3 text-xs">
          {/* Left: Combined Filters and Date Pickers */}
          <div className="flex flex-wrap items-center gap-2.5">
            {filters.map((filter) => (
              <div key={filter.id} className="flex items-center gap-1.5">
                <span className="text-[11px] font-medium text-[#697586] whitespace-nowrap">
                  {filter.label}:
                </span>
                <select
                  value={filter.value}
                  onChange={(e) => filter.onChange(e.target.value)}
                  className="h-8 rounded-lg border border-[#E2E7EE] bg-white px-2.5 text-xs text-[#202631] focus:border-[#3979D5] focus:outline-none"
                >
                  {filter.options.map((opt) => (
                    <option key={opt.value} value={opt.value}>
                      {opt.label}
                    </option>
                  ))}
                </select>
              </div>
            ))}

            {/* Date Range Filters */}
            {onDateRangeChange && (
              <div className="flex items-center gap-1.5">
                <Calendar className="h-3.5 w-3.5 text-[#697586]" />
                <input
                  type="date"
                  value={startDate}
                  onChange={(e) => onDateRangeChange(e.target.value, endDate)}
                  className="h-8 rounded-lg border border-[#E2E7EE] bg-white px-2 text-xs text-[#202631] focus:border-[#3979D5] focus:outline-none"
                  title="Start Date"
                />
                <span className="text-[#697586]">to</span>
                <input
                  type="date"
                  value={endDate}
                  onChange={(e) => onDateRangeChange(startDate, e.target.value)}
                  className="h-8 rounded-lg border border-[#E2E7EE] bg-white px-2 text-xs text-[#202631] focus:border-[#3979D5] focus:outline-none"
                  title="End Date"
                />
              </div>
            )}
          </div>

          {/* Right: Sorting and Page Size */}
          <div className="flex flex-wrap items-center gap-2">
            {sortFields.length > 0 && onSortChange && (
              <div className="flex items-center gap-1.5">
                <span className="text-[11px] font-medium text-[#697586]">Sort:</span>
                <select
                  value={currentSortBy}
                  onChange={(e) => onSortChange(e.target.value, currentSortOrder)}
                  className="h-8 rounded-lg border border-[#E2E7EE] bg-white px-2 text-xs text-[#202631] focus:border-[#3979D5] focus:outline-none"
                >
                  {sortFields.map((field) => (
                    <option key={field.value} value={field.value}>
                      {field.label}
                    </option>
                  ))}
                </select>
                <button
                  type="button"
                  onClick={() =>
                    onSortChange(currentSortBy, currentSortOrder === "asc" ? "desc" : "asc")
                  }
                  className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-[#E2E7EE] bg-white text-[#697586] hover:bg-[#EAF1FC] transition cursor-pointer"
                  title={`Order: ${currentSortOrder.toUpperCase()}`}
                >
                  {currentSortOrder === "asc" ? (
                    <ArrowUp className="h-3.5 w-3.5 text-[#3979D5]" />
                  ) : (
                    <ArrowDown className="h-3.5 w-3.5 text-[#697586]" />
                  )}
                </button>
              </div>
            )}

            {onPageSizeChange && (
              <div className="flex items-center gap-1.5">
                <span className="text-[11px] font-medium text-[#697586]">Rows:</span>
                <select
                  value={pageSize}
                  onChange={(e) => onPageSizeChange(Number(e.target.value))}
                  className="h-8 rounded-lg border border-[#E2E7EE] bg-white px-2 text-xs text-[#202631] focus:border-[#3979D5] focus:outline-none"
                >
                  <option value={10}>10</option>
                  <option value={20}>20</option>
                  <option value={50}>50</option>
                  <option value={100}>100</option>
                </select>
              </div>
            )}
          </div>
        </div>
      )}

      {/* Results Count and Active Filter Pills Bar */}
      <div className="flex flex-wrap items-center justify-between gap-2 pt-2 text-[11px] text-[#697586] border-t border-[#E2E7EE]">
        <div>
          {totalRecords !== undefined ? (
            <span>
              Found <strong className="font-semibold text-[#202631] bams-tabular">{totalRecords.toLocaleString()}</strong> matching records
              {startIndex !== undefined && endIndex !== undefined && totalRecords > 0 ? (
                <> (showing {startIndex}–{endIndex})</>
              ) : null}
            </span>
          ) : (
            <span>Filtering records</span>
          )}
        </div>

        {/* Active Filter Pills */}
        {hasActiveFilters && (
          <div className="flex flex-wrap items-center gap-1.5">
            {searchValue && (
              <span className="inline-flex items-center gap-1 rounded-full bg-[#EAF1FC] px-2.5 py-0.5 text-[10px] font-mono text-[#3979D5]">
                q: &ldquo;{searchValue}&rdquo;
                <button
                  type="button"
                  onClick={handleClearSearch}
                  className="hover:text-[#C44747]"
                >
                  &times;
                </button>
              </span>
            )}
            {filters
              .filter((f) => f.value && f.value !== "ALL")
              .map((f) => {
                const opt = f.options.find((o) => o.value === f.value);
                return (
                  <span
                    key={f.id}
                    className="inline-flex items-center gap-1 rounded-full bg-[#EAF1FC] px-2.5 py-0.5 text-[10px] text-[#3979D5]"
                  >
                    {f.label}: {opt ? opt.label : f.value}
                    <button
                      type="button"
                      onClick={() => f.onChange("ALL")}
                      className="hover:text-[#C44747]"
                    >
                      &times;
                    </button>
                  </span>
                );
              })}
            {(startDate || endDate) && (
              <span className="inline-flex items-center gap-1 rounded-full bg-[#EAF1FC] px-2.5 py-0.5 text-[10px] text-[#3979D5]">
                Date: {startDate || "Earliest"} &rarr; {endDate || "Latest"}
                <button
                  type="button"
                  onClick={() => onDateRangeChange && onDateRangeChange("", "")}
                  className="hover:text-[#C44747]"
                >
                  &times;
                </button>
              </span>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
