"use client";

import { useCallback, useEffect, useState } from "react";
import {
  Bell,
  Calendar,
  CheckCircle2,
  Clock,
  Eye,
  FileText,
  Filter,
  Loader2,
  Newspaper,
  Pin,
  RefreshCw,
  Search,
  XCircle,
} from "lucide-react";
import {
  AdvancedFilterToolbar,
  FilterDropdownConfig,
  SortFieldConfig,
} from "@/components/shared/AdvancedFilterToolbar";

export interface NewsItem {
  id: string;
  slug: string;
  title: string;
  summary: string | null;
  content: string;
  coverImageUrl: string | null;
  status: "DRAFT" | "PUBLISHED" | "UNPUBLISHED" | "ARCHIVED";
  publishedAt: string | null;
  createdAt: string;
}

export interface NoticeItem {
  id: string;
  slug: string;
  title: string;
  noticeType: "NOTICE" | "CIRCULAR" | "ANNOUNCEMENT" | "ELECTION_NOTICE";
  summary: string | null;
  content: string;
  attachmentUrl: string | null;
  isPinned: boolean;
  status: "DRAFT" | "PUBLISHED" | "UNPUBLISHED" | "ARCHIVED";
  publishedAt: string | null;
  createdAt: string;
}

interface CmsManagementClientProps {
  initialNews: NewsItem[];
  initialNotices: NoticeItem[];
  initialNewsMeta: { total: number; page: number; pageSize: number; totalPages: number };
  initialNoticesMeta: { total: number; page: number; pageSize: number; totalPages: number };
}

export function CmsManagementClient({
  initialNews,
  initialNotices,
  initialNewsMeta,
  initialNoticesMeta,
}: CmsManagementClientProps) {
  const [activeTab, setActiveTab] = useState<"notices" | "news">("notices");

  // Notices state
  const [notices, setNotices] = useState<NoticeItem[]>(initialNotices);
  const [noticesMeta, setNoticesMeta] = useState(initialNoticesMeta);

  // News state
  const [news, setNews] = useState<NewsItem[]>(initialNews);
  const [newsMeta, setNewsMeta] = useState(initialNewsMeta);

  const [loading, setLoading] = useState(false);

  // Common Filter states
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("ALL");
  const [noticeTypeFilter, setNoticeTypeFilter] = useState("ALL");
  const [pinnedFilter, setPinnedFilter] = useState("ALL");
  const [startDate, setStartDate] = useState("");
  const [endDate, setEndDate] = useState("");
  const [sortBy, setSortBy] = useState("createdAt");
  const [sortOrder, setSortOrder] = useState<"asc" | "desc">("desc");
  const [pageSize, setPageSize] = useState(20);
  const [page, setPage] = useState(1);

  const fetchCmsData = useCallback(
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

        if (activeTab === "notices") {
          if (noticeTypeFilter && noticeTypeFilter !== "ALL") {
            params.set("noticeType", noticeTypeFilter);
          }
          if (pinnedFilter && pinnedFilter !== "ALL") {
            params.set("isPinned", pinnedFilter);
          }
          const res = await fetch(`/api/v1/admin/cms/notices?${params.toString()}`);
          if (!res.ok) throw new Error("Failed to load notices");
          const json = await res.json();
          setNotices(json.data.items || json.data || []);
          if (json.meta) setNoticesMeta(json.meta);
        } else {
          const res = await fetch(`/api/v1/admin/cms/news?${params.toString()}`);
          if (!res.ok) throw new Error("Failed to load news");
          const json = await res.json();
          setNews(json.data.items || json.data || []);
          if (json.meta) setNewsMeta(json.meta);
        }
      } catch (err) {
        console.error(err);
      } finally {
        setLoading(false);
      }
    },
    [activeTab, search, statusFilter, noticeTypeFilter, pinnedFilter, startDate, endDate, sortBy, sortOrder, pageSize, page]
  );

  useEffect(() => {
    fetchCmsData(1);
    setPage(1);
  }, [activeTab, search, statusFilter, noticeTypeFilter, pinnedFilter, startDate, endDate, sortBy, sortOrder, pageSize]);

  const handleClearFilters = () => {
    setSearch("");
    setStatusFilter("ALL");
    setNoticeTypeFilter("ALL");
    setPinnedFilter("ALL");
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
        { value: "PUBLISHED", label: "Published" },
        { value: "DRAFT", label: "Draft" },
        { value: "UNPUBLISHED", label: "Unpublished" },
        { value: "ARCHIVED", label: "Archived" },
      ],
    },
    ...(activeTab === "notices"
      ? [
          {
            id: "noticeType",
            label: "Circular Type",
            value: noticeTypeFilter,
            onChange: setNoticeTypeFilter,
            options: [
              { value: "ALL", label: "All Types" },
              { value: "NOTICE", label: "General Notice" },
              { value: "CIRCULAR", label: "Official Circular" },
              { value: "ANNOUNCEMENT", label: "Announcement" },
              { value: "ELECTION_NOTICE", label: "Election Notice" },
            ],
          },
          {
            id: "isPinned",
            label: "Pin State",
            value: pinnedFilter,
            onChange: setPinnedFilter,
            options: [
              { value: "ALL", label: "All Pins" },
              { value: "true", label: "Pinned on Top" },
              { value: "false", label: "Unpinned" },
            ],
          },
        ]
      : []),
  ];

  const sortConfigs: SortFieldConfig[] = [
    { value: "createdAt", label: "Creation Date" },
    { value: "publishedAt", label: "Publication Date" },
    { value: "title", label: "Title" },
    ...(activeTab === "notices" ? [{ value: "isPinned", label: "Pinned Priority" }] : []),
  ];

  const activeMeta = activeTab === "notices" ? noticesMeta : newsMeta;

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-xl font-bold text-[#202631]">News, Notices & Circulars</h1>
          <p className="text-xs text-slate-500">
            Publish association notifications, press releases, circulars, and official updates.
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

      {/* Tab Switcher */}
      <div className="flex items-center gap-2 border-b border-slate-200">
        <button
          type="button"
          onClick={() => {
            setActiveTab("notices");
            handleClearFilters();
          }}
          className={`flex items-center gap-2 px-4 py-2 text-xs font-semibold border-b-2 transition ${
            activeTab === "notices"
              ? "border-[#202631] text-[#202631]"
              : "border-transparent text-slate-500 hover:text-slate-800"
          }`}
        >
          <Bell className="h-4 w-4" />
          <span>Official Notices & Circulars ({noticesMeta.total})</span>
        </button>

        <button
          type="button"
          onClick={() => {
            setActiveTab("news");
            handleClearFilters();
          }}
          className={`flex items-center gap-2 px-4 py-2 text-xs font-semibold border-b-2 transition ${
            activeTab === "news"
              ? "border-[#202631] text-[#202631]"
              : "border-transparent text-slate-500 hover:text-slate-800"
          }`}
        >
          <Newspaper className="h-4 w-4" />
          <span>News & Press Releases ({newsMeta.total})</span>
        </button>
      </div>

      <AdvancedFilterToolbar
        searchPlaceholder={
          activeTab === "notices"
            ? "Search notices by Title, Summary, or Body..."
            : "Search news articles by Title, Summary, or Body..."
        }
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
        totalRecords={activeMeta.total}
        startIndex={activeMeta.total > 0 ? (page - 1) * pageSize + 1 : 0}
        endIndex={Math.min(page * pageSize, activeMeta.total)}
        isLoading={loading}
        onRefresh={() => fetchCmsData(page)}
      />

      <div className="rounded-lg border border-slate-200 bg-white shadow-xs overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-[#202631] text-white">
              <tr>
                <th className="px-3.5 py-2.5 font-semibold">Title / Headline</th>
                {activeTab === "notices" && (
                  <th className="px-3.5 py-2.5 font-semibold">Type</th>
                )}
                <th className="px-3.5 py-2.5 font-semibold">Publication Date</th>
                <th className="px-3.5 py-2.5 font-semibold">Status</th>
                {activeTab === "notices" && (
                  <th className="px-3.5 py-2.5 font-semibold">Pinned</th>
                )}
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {loading &&
              ((activeTab === "notices" && notices.length === 0) ||
                (activeTab === "news" && news.length === 0)) ? (
                <tr>
                  <td colSpan={5} className="px-4 py-8 text-center text-slate-400">
                    <Loader2 className="mx-auto h-5 w-5 animate-spin" />
                    <span className="mt-2 block">Loading {activeTab}...</span>
                  </td>
                </tr>
              ) : (activeTab === "notices" ? notices.length === 0 : news.length === 0) ? (
                <tr>
                  <td colSpan={5} className="px-4 py-8 text-center text-slate-500">
                    No {activeTab} match the active search and filter criteria.
                  </td>
                </tr>
              ) : activeTab === "notices" ? (
                notices.map((item) => (
                  <tr key={item.id} className="hover:bg-slate-50 transition">
                    <td className="px-3.5 py-2.5">
                      <div className="font-semibold text-slate-900 flex items-center gap-1.5">
                        {item.isPinned && <Pin className="h-3 w-3 text-amber-600 fill-amber-600" />}
                        <span>{item.title}</span>
                      </div>
                      {item.summary && (
                        <div className="text-[11px] text-slate-400 line-clamp-1">{item.summary}</div>
                      )}
                    </td>
                    <td className="px-3.5 py-2.5 text-slate-600">
                      <span className="inline-flex items-center px-2 py-0.5 rounded bg-slate-100 text-[10px] font-medium text-slate-700">
                        {item.noticeType}
                      </span>
                    </td>
                    <td className="px-3.5 py-2.5 text-slate-500 whitespace-nowrap">
                      {item.publishedAt ? new Date(item.publishedAt).toLocaleDateString() : "Unpublished"}
                    </td>
                    <td className="px-3.5 py-2.5">
                      <span
                        className={`inline-flex items-center px-2 py-0.5 rounded text-[11px] font-semibold ${
                          item.status === "PUBLISHED"
                            ? "bg-emerald-100 text-emerald-800"
                            : item.status === "DRAFT"
                              ? "bg-amber-100 text-amber-800"
                              : "bg-slate-100 text-slate-700"
                        }`}
                      >
                        {item.status}
                      </span>
                    </td>
                    <td className="px-3.5 py-2.5">
                      {item.isPinned ? (
                        <span className="text-amber-600 font-semibold text-[11px]">Pinned</span>
                      ) : (
                        <span className="text-slate-400 text-[11px]">Standard</span>
                      )}
                    </td>
                  </tr>
                ))
              ) : (
                news.map((item) => (
                  <tr key={item.id} className="hover:bg-slate-50 transition">
                    <td className="px-3.5 py-2.5">
                      <div className="font-semibold text-slate-900">{item.title}</div>
                      {item.summary && (
                        <div className="text-[11px] text-slate-400 line-clamp-1">{item.summary}</div>
                      )}
                    </td>
                    <td className="px-3.5 py-2.5 text-slate-500 whitespace-nowrap">
                      {item.publishedAt ? new Date(item.publishedAt).toLocaleDateString() : "Unpublished"}
                    </td>
                    <td className="px-3.5 py-2.5">
                      <span
                        className={`inline-flex items-center px-2 py-0.5 rounded text-[11px] font-semibold ${
                          item.status === "PUBLISHED"
                            ? "bg-emerald-100 text-emerald-800"
                            : item.status === "DRAFT"
                              ? "bg-amber-100 text-amber-800"
                              : "bg-slate-100 text-slate-700"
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
            Page <strong className="text-slate-900">{activeMeta.page}</strong> of{" "}
            <strong className="text-slate-900">{activeMeta.totalPages}</strong>
          </div>
          <div className="flex items-center gap-1">
            <button
              type="button"
              disabled={page <= 1 || loading}
              onClick={() => {
                const next = Math.max(1, page - 1);
                setPage(next);
                fetchCmsData(next);
              }}
              className="rounded border border-slate-300 bg-white px-2 py-1 text-xs font-medium text-slate-700 hover:bg-slate-100 disabled:opacity-40"
            >
              Previous
            </button>
            <button
              type="button"
              disabled={page >= activeMeta.totalPages || loading}
              onClick={() => {
                const next = page + 1;
                setPage(next);
                fetchCmsData(next);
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
