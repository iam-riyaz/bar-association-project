"use client";

import { useState, useTransition } from "react";
import Link from "next/link";
import {
  ArrowLeft,
  Bell,
  BookOpen,
  CheckCircle2,
  Clock,
  Mail,
  MessageCircle,
  MessageSquare,
  RefreshCw,
  Search,
  Send,
  ShieldAlert,
  ShieldCheck,
  XCircle,
} from "lucide-react";
import { ROUTES } from "@/config/routes";
import { NotificationTemplateDef } from "@/lib/notifications/templates";
import { BroadcastAnnouncementModal } from "./BroadcastAnnouncementModal";
import { TemplateCatalogModal } from "./TemplateCatalogModal";

export interface AdminNotificationRecord {
  id: string;
  userId: string;
  channel: "IN_APP" | "EMAIL" | "SMS" | "WHATSAPP";
  templateCode: string;
  title: string;
  message: string;
  dedupeKey?: string | null;
  deliveryStatus: "QUEUED" | "SENT" | "DELIVERED" | "FAILED" | "READ";
  readAt?: string | null;
  metadata?: Record<string, unknown> | null;
  createdAt: string;
  updatedAt: string;
  recipient: {
    id: string;
    fullName: string;
    maskedEmail: string;
    maskedMobile: string;
    membershipNumber?: string | null;
    memberStatus?: string | null;
  };
}

export interface AdminNotificationStats {
  totalDispatched: number;
  todayDispatched: number;
  deliveredCount: number;
  failedCount: number;
  deliveryRatePercent: number;
  channelStats: {
    IN_APP: number;
    EMAIL: number;
    SMS: number;
    WHATSAPP: number;
  };
  smsConfigured: boolean;
  whatsAppAuthorized: boolean;
}

interface NotificationCenterClientProps {
  initialTemplates: NotificationTemplateDef[];
  initialStats: AdminNotificationStats;
  initialItems: AdminNotificationRecord[];
  initialTotal: number;
  actorRole: string;
}

export function NotificationCenterClient({
  initialTemplates,
  initialStats,
  initialItems,
  initialTotal,
  actorRole,
}: NotificationCenterClientProps) {
  const [items, setItems] = useState<AdminNotificationRecord[]>(initialItems);
  const [stats, setStats] = useState<AdminNotificationStats>(initialStats);
  const [total, setTotal] = useState(initialTotal);
  const [page, setPage] = useState(1);
  const [pageSize] = useState(20);
  const [channelFilter, setChannelFilter] = useState<string>("ALL");
  const [statusFilter, setStatusFilter] = useState<string>("ALL");
  const [templateFilter, setTemplateFilter] = useState<string>("ALL");
  const [searchQuery, setSearchQuery] = useState("");
  const [isPending, startTransition] = useTransition();

  const [showBroadcastModal, setShowBroadcastModal] = useState(false);
  const [showCatalogModal, setShowCatalogModal] = useState(false);
  const [expandedLogId, setExpandedLogId] = useState<string | null>(null);
  const [actionSuccessMsg, setActionSuccessMsg] = useState<string | null>(null);

  const fetchLogs = async (targetPage = page) => {
    try {
      const params = new URLSearchParams();
      params.set("page", targetPage.toString());
      params.set("pageSize", pageSize.toString());
      if (channelFilter !== "ALL") params.set("channel", channelFilter);
      if (statusFilter !== "ALL") params.set("deliveryStatus", statusFilter);
      if (templateFilter !== "ALL") params.set("templateCode", templateFilter);
      if (searchQuery.trim()) params.set("q", searchQuery.trim());

      const res = await fetch(`/api/v1/admin/notifications?${params.toString()}`);
      if (!res.ok) throw new Error("Failed to load notifications");
      const resJson = await res.json();

      setItems(resJson.data.items);
      setStats(resJson.data.stats);
      setTotal(resJson.meta.total);
      setPage(targetPage);
    } catch (err) {
      console.error("Error loading notification logs:", err);
    }
  };

  const handleSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    startTransition(() => {
      fetchLogs(1);
    });
  };

  const handleFilterChange = (type: "channel" | "status" | "template", val: string) => {
    if (type === "channel") setChannelFilter(val);
    if (type === "status") setStatusFilter(val);
    if (type === "template") setTemplateFilter(val);

    startTransition(async () => {
      const params = new URLSearchParams();
      params.set("page", "1");
      params.set("pageSize", pageSize.toString());
      const nextChannel = type === "channel" ? val : channelFilter;
      const nextStatus = type === "status" ? val : statusFilter;
      const nextTemplate = type === "template" ? val : templateFilter;

      if (nextChannel !== "ALL") params.set("channel", nextChannel);
      if (nextStatus !== "ALL") params.set("deliveryStatus", nextStatus);
      if (nextTemplate !== "ALL") params.set("templateCode", nextTemplate);
      if (searchQuery.trim()) params.set("q", searchQuery.trim());

      const res = await fetch(`/api/v1/admin/notifications?${params.toString()}`);
      if (res.ok) {
        const resJson = await res.json();
        setItems(resJson.data.items);
        setStats(resJson.data.stats);
        setTotal(resJson.meta.total);
        setPage(1);
      }
    });
  };

  const totalPages = Math.ceil(total / pageSize) || 1;

  const renderChannelIcon = (channel: string) => {
    switch (channel) {
      case "IN_APP":
        return <Bell className="h-4 w-4 text-blue-600" aria-label="In-App" />;
      case "EMAIL":
        return <Mail className="h-4 w-4 text-emerald-600" aria-label="Email" />;
      case "SMS":
        return <MessageSquare className="h-4 w-4 text-amber-600" aria-label="SMS" />;
      case "WHATSAPP":
        return <MessageCircle className="h-4 w-4 text-green-600" aria-label="WhatsApp" />;
      default:
        return <Bell className="h-4 w-4 text-slate-500" />;
    }
  };

  const renderStatusBadge = (status: string) => {
    switch (status) {
      case "DELIVERED":
      case "READ":
        return (
          <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2 py-0.5 text-xs font-medium text-emerald-700 border border-emerald-200">
            <CheckCircle2 className="h-3 w-3" />
            {status}
          </span>
        );
      case "SENT":
        return (
          <span className="inline-flex items-center gap-1 rounded-full bg-blue-50 px-2 py-0.5 text-xs font-medium text-blue-700 border border-blue-200">
            <Send className="h-3 w-3" />
            SENT
          </span>
        );
      case "QUEUED":
        return (
          <span className="inline-flex items-center gap-1 rounded-full bg-slate-50 px-2 py-0.5 text-xs font-medium text-slate-700 border border-slate-200">
            <Clock className="h-3 w-3" />
            QUEUED
          </span>
        );
      case "FAILED":
        return (
          <span className="inline-flex items-center gap-1 rounded-full bg-rose-50 px-2 py-0.5 text-xs font-medium text-rose-700 border border-rose-200">
            <XCircle className="h-3 w-3" />
            FAILED
          </span>
        );
      default:
        return (
          <span className="rounded-full bg-slate-100 px-2 py-0.5 text-xs font-medium text-slate-600">
            {status}
          </span>
        );
    }
  };

  return (
    <div className="space-y-6">
      {/* Top Header & Breadcrumbs */}
      <div className="flex flex-wrap items-center justify-between gap-4 border-b border-[#E2E7EE] pb-5">
        <div>
          <div className="flex items-center gap-2 text-xs text-[#697586]">
            <Link
              href={ROUTES.ADMIN.DASHBOARD}
              className="inline-flex items-center gap-1 hover:text-[#202631] transition"
            >
              <ArrowLeft className="h-3.5 w-3.5" />
              <span>Admin Console</span>
            </Link>
            <span>/</span>
            <span className="font-semibold text-[#202631]">Notification &amp; Communication Center</span>
            <span className="rounded bg-slate-100 px-1.5 py-0.5 text-[10px] font-mono font-medium text-slate-600">
              {actorRole}
            </span>
          </div>
          <h1 className="mt-1 tracking-tight text-2xl font-bold text-[#202631]">
            Centralized Communications &amp; Dispatch Hub
          </h1>
          <p className="mt-1 text-xs text-[#697586]">
            Multi-channel institutional messaging (In-App, Email, SMS &amp; WhatsApp), template governance, and delivery tracking.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setShowCatalogModal(true)}
            className="inline-flex items-center gap-1.5 rounded-md border border-[#E2E7EE] bg-white px-3 py-2 text-xs font-semibold text-[#202631] shadow-xs hover:bg-[#EAF1FC]/50 transition"
          >
            <BookOpen className="h-3.5 w-3.5 text-[#3979D5]" />
            <span>Templates Catalog</span>
          </button>
          <button
            type="button"
            onClick={() => setShowBroadcastModal(true)}
            className="inline-flex items-center gap-1.5 rounded-md bg-[#3979D5] px-3.5 py-2 text-xs font-semibold text-white shadow-xs hover:bg-[#2D67BC] transition"
          >
            <Send className="h-3.5 w-3.5 text-[#3979D5]" />
            <span>Broadcast Announcement</span>
          </button>
          <button
            type="button"
            onClick={() => fetchLogs()}
            disabled={isPending}
            className="inline-flex items-center gap-1.5 rounded-md border border-slate-200 bg-white p-2 text-slate-600 hover:bg-slate-50 transition"
            title="Refresh Feed"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${isPending ? "animate-spin" : ""}`} />
          </button>
        </div>
      </div>

      {/* Action Success Toast */}
      {actionSuccessMsg && (
        <div className="flex items-center justify-between rounded-lg border border-emerald-200 bg-emerald-50 px-4 py-3 text-xs text-emerald-800">
          <div className="flex items-center gap-2">
            <CheckCircle2 className="h-4 w-4 text-emerald-600 shrink-0" />
            <span>{actionSuccessMsg}</span>
          </div>
          <button
            type="button"
            onClick={() => setActionSuccessMsg(null)}
            className="text-emerald-700 hover:text-emerald-900"
          >
            Dismiss
          </button>
        </div>
      )}

      {/* Stats Summary Cards */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {/* Card 1: Total Dispatched */}
        <div className="rounded-lg border border-[#E2E7EE] bg-white p-4 shadow-xs">
          <p className="text-xs font-semibold uppercase tracking-wider text-[#697586]">
            Total Communications
          </p>
          <p className="mt-1 tracking-tight text-2xl font-bold text-[#202631]">
            {stats.totalDispatched.toLocaleString()}
          </p>
          <p className="mt-1 text-xs text-emerald-700 font-medium">
            {stats.todayDispatched} Dispatched Today
          </p>
        </div>

        {/* Card 2: Delivery Success Rate */}
        <div className="rounded-lg border border-[#E2E7EE] bg-white p-4 shadow-xs">
          <p className="text-xs font-semibold uppercase tracking-wider text-[#697586]">
            Delivery Success Rate
          </p>
          <div className="mt-1 flex items-baseline gap-2">
            <span className="tracking-tight text-2xl font-bold text-[#202631]">
              {stats.deliveryRatePercent}%
            </span>
            <span className="text-xs text-[#697586]">
              ({stats.deliveredCount} delivered / sent)
            </span>
          </div>
          <p className="mt-1 text-xs text-slate-500">
            Across In-App, Email, SMS &amp; WhatsApp
          </p>
        </div>

        {/* Card 3: Failed Deliveries */}
        <div className="rounded-lg border border-[#E2E7EE] bg-white p-4 shadow-xs">
          <p className="text-xs font-semibold uppercase tracking-wider text-[#697586]">
            Delivery Failures
          </p>
          <p className={`mt-1 tracking-tight text-2xl font-bold ${stats.failedCount > 0 ? "text-rose-600" : "text-emerald-700"}`}>
            {stats.failedCount.toLocaleString()}
          </p>
          <p className="mt-1 text-xs text-[#697586]">
            Audited in failure diagnostics log
          </p>
        </div>

        {/* Card 4: Channel Gateways Status */}
        <div className="rounded-lg border border-[#E2E7EE] bg-white p-4 shadow-xs">
          <p className="text-xs font-semibold uppercase tracking-wider text-[#697586]">
            Gateway Integrations
          </p>
          <div className="mt-2 space-y-1.5 text-xs">
            <div className="flex items-center justify-between">
              <span className="flex items-center gap-1.5 text-slate-600">
                <MessageSquare className="h-3 w-3 text-amber-600" />
                <span>SMS Gateway:</span>
              </span>
              {stats.smsConfigured ? (
                <span className="font-semibold text-emerald-700 inline-flex items-center gap-0.5">
                  <ShieldCheck className="h-3 w-3" /> Configured
                </span>
              ) : (
                <span className="font-medium text-amber-700 inline-flex items-center gap-0.5" title="Requires DLT credentials">
                  <ShieldAlert className="h-3 w-3" /> Unconfigured
                </span>
              )}
            </div>
            <div className="flex items-center justify-between">
              <span className="flex items-center gap-1.5 text-slate-600">
                <MessageCircle className="h-3 w-3 text-green-600" />
                <span>WhatsApp Business:</span>
              </span>
              {stats.whatsAppAuthorized ? (
                <span className="font-semibold text-emerald-700 inline-flex items-center gap-0.5">
                  <ShieldCheck className="h-3 w-3" /> Authorized
                </span>
              ) : (
                <span className="font-medium text-amber-700 inline-flex items-center gap-0.5" title="Requires Meta Business API authorization">
                  <ShieldAlert className="h-3 w-3" /> Unauthorized
                </span>
              )}
            </div>
          </div>
        </div>
      </div>

      {/* Filter Toolbar & Search */}
      <div className="rounded-lg border border-[#E2E7EE] bg-white p-4 shadow-xs space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-3">
          {/* Channel Tabs */}
          <div className="flex flex-wrap items-center gap-1 text-xs">
            <span className="text-xs font-semibold text-[#697586] mr-1">Channel:</span>
            {[
              { id: "ALL", label: "All Channels" },
              { id: "IN_APP", label: `In-App (${stats.channelStats.IN_APP})` },
              { id: "EMAIL", label: `Email (${stats.channelStats.EMAIL})` },
              { id: "SMS", label: `SMS (${stats.channelStats.SMS})` },
              { id: "WHATSAPP", label: `WhatsApp (${stats.channelStats.WHATSAPP})` },
            ].map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => handleFilterChange("channel", tab.id)}
                className={`rounded px-2.5 py-1 text-xs font-medium transition ${
                  channelFilter === tab.id
                    ? "bg-[#202631] text-white"
                    : "bg-[#F3F5F8] text-[#697586] hover:bg-slate-200"
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>

          {/* Delivery Status Filter */}
          <div className="flex items-center gap-1.5 text-xs">
            <span className="text-xs font-semibold text-[#697586]">Status:</span>
            <select
              value={statusFilter}
              onChange={(e) => handleFilterChange("status", e.target.value)}
              className="rounded border border-slate-300 bg-white px-2.5 py-1 text-xs text-slate-700 focus:border-[#202631] focus:outline-hidden"
            >
              <option value="ALL">All Statuses</option>
              <option value="DELIVERED">DELIVERED</option>
              <option value="READ">READ</option>
              <option value="SENT">SENT</option>
              <option value="QUEUED">QUEUED</option>
              <option value="FAILED">FAILED</option>
            </select>
          </div>
        </div>

        {/* Search Bar & Template Filter */}
        <form onSubmit={handleSearchSubmit} className="flex flex-wrap items-center gap-2 pt-2 border-t border-slate-100">
          <div className="relative flex-1 min-w-[200px]">
            <Search className="absolute left-3 top-2.5 h-3.5 w-3.5 text-slate-400" />
            <input
              type="text"
              placeholder="Search recipient name, subject, or message text..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="w-full rounded border border-slate-300 bg-white pl-9 pr-3 py-1.5 text-xs text-slate-800 placeholder-slate-400 focus:border-[#202631] focus:outline-hidden"
            />
          </div>

          <div className="flex items-center gap-2">
            <select
              value={templateFilter}
              onChange={(e) => handleFilterChange("template", e.target.value)}
              className="rounded border border-slate-300 bg-white px-2.5 py-1.5 text-xs text-slate-700 focus:border-[#202631] focus:outline-hidden"
            >
              <option value="ALL">All Templates</option>
              {initialTemplates.map((t) => (
                <option key={t.code} value={t.code}>
                  {t.name} ({t.code})
                </option>
              ))}
            </select>

            <button
              type="submit"
              className="rounded bg-[#3979D5] px-3 py-1.5 text-xs font-semibold text-white hover:bg-[#2D67BC] transition"
            >
              Filter
            </button>
            {(searchQuery || channelFilter !== "ALL" || statusFilter !== "ALL" || templateFilter !== "ALL") && (
              <button
                type="button"
                onClick={() => {
                  setSearchQuery("");
                  setChannelFilter("ALL");
                  setStatusFilter("ALL");
                  setTemplateFilter("ALL");
                  startTransition(() => {
                    fetch("/api/v1/admin/notifications?page=1&pageSize=20")
                      .then((r) => r.json())
                      .then((data) => {
                        setItems(data.data.items);
                        setStats(data.data.stats);
                        setTotal(data.meta.total);
                        setPage(1);
                      });
                  });
                }}
                className="rounded border border-slate-300 bg-white px-2.5 py-1.5 text-xs text-slate-600 hover:bg-slate-50 transition"
              >
                Reset
              </button>
            )}
          </div>
        </form>
      </div>

      {/* Communications Data Table */}
      <div className="overflow-hidden rounded-lg border border-[#E2E7EE] bg-white shadow-xs">
        <div className="border-b border-slate-200 bg-slate-50 px-4 py-2.5 flex items-center justify-between text-xs text-slate-600 font-medium">
          <span>Communication Records &amp; Dispatch Trail ({total.toLocaleString()} total)</span>
          <span className="text-[11px] text-slate-500">Contact information masked for privacy compliance</span>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="border-b border-slate-200 bg-slate-100/60 font-semibold text-[#202631]">
              <tr>
                <th className="px-4 py-2.5">Channel</th>
                <th className="px-4 py-2.5">Recipient</th>
                <th className="px-4 py-2.5">Template &amp; Subject</th>
                <th className="px-4 py-2.5">Dispatched At</th>
                <th className="px-4 py-2.5">Delivery Status</th>
                <th className="px-4 py-2.5 text-right">Details</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-slate-700">
              {items.length === 0 ? (
                <tr>
                  <td colSpan={6} className="px-4 py-10 text-center text-slate-500">
                    No notifications or communication records match your filter criteria.
                  </td>
                </tr>
              ) : (
                items.map((item) => (
                  <tr key={item.id} className="hover:bg-slate-50/70 transition">
                    <td className="px-4 py-3 whitespace-nowrap">
                      <div className="flex items-center gap-2">
                        {renderChannelIcon(item.channel)}
                        <span className="font-medium text-slate-800">{item.channel}</span>
                      </div>
                    </td>
                    <td className="px-4 py-3">
                      <div>
                        <div className="font-medium text-[#202631] flex items-center gap-1.5">
                          <span>{item.recipient.fullName}</span>
                          {item.recipient.membershipNumber && (
                            <span className="rounded bg-slate-100 px-1.5 py-0.2 text-[10px] font-mono text-slate-600">
                              {item.recipient.membershipNumber}
                            </span>
                          )}
                        </div>
                        <div className="mt-0.5 text-[11px] text-slate-500">
                          {item.channel === "EMAIL" ? (
                            <span>{item.recipient.maskedEmail}</span>
                          ) : item.channel === "SMS" || item.channel === "WHATSAPP" ? (
                            <span>{item.recipient.maskedMobile}</span>
                          ) : (
                            <span className="italic">In-App Account #{item.userId.slice(-6)}</span>
                          )}
                        </div>
                      </div>
                    </td>
                    <td className="px-4 py-3 max-w-xs">
                      <div>
                        <div className="flex items-center gap-1.5 flex-wrap">
                          <span className="rounded bg-indigo-50 px-1.5 py-0.5 text-[10px] font-mono font-medium text-indigo-700 border border-indigo-200">
                            {item.templateCode}
                          </span>
                          <span className="font-semibold text-slate-900 truncate">
                            {item.title}
                          </span>
                        </div>
                        <p className="mt-0.5 text-[11px] text-slate-500 line-clamp-1">
                          {item.message}
                        </p>
                      </div>
                    </td>
                    <td className="px-4 py-3 whitespace-nowrap text-[11px] text-slate-500">
                      {new Date(item.createdAt).toLocaleString("en-IN", {
                        day: "2-digit",
                        month: "short",
                        year: "numeric",
                        hour: "2-digit",
                        minute: "2-digit",
                      })}
                    </td>
                    <td className="px-4 py-3 whitespace-nowrap">
                      {renderStatusBadge(item.deliveryStatus)}
                      {item.deliveryStatus === "FAILED" && Boolean(item.metadata?.failureReason) && (
                        <div
                          className="mt-1 max-w-[160px] truncate text-[10px] text-rose-600 font-mono"
                          title={String(item.metadata?.failureReason)}
                        >
                          {String(item.metadata?.failureReason)}
                        </div>
                      )}
                    </td>
                    <td className="px-4 py-3 text-right whitespace-nowrap">
                      <button
                        type="button"
                        onClick={() => setExpandedLogId(expandedLogId === item.id ? null : item.id)}
                        className="rounded border border-slate-200 px-2 py-1 text-[11px] font-medium text-slate-600 hover:bg-slate-100 transition"
                      >
                        {expandedLogId === item.id ? "Close" : "Inspect"}
                      </button>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>

        {/* Detailed Inspection Drawer / Panel */}
        {expandedLogId && (
          <div className="border-t border-slate-200 bg-slate-50 p-4">
            {(() => {
              const selected = items.find((i) => i.id === expandedLogId);
              if (!selected) return null;
              return (
                <div className="rounded-lg border border-slate-200 bg-white p-4 space-y-3">
                  <div className="flex items-center justify-between border-b border-slate-100 pb-2">
                    <h4 className="font-semibold text-xs text-[#202631] uppercase tracking-wider">
                      Communication Audit Record #{selected.id}
                    </h4>
                    <button
                      type="button"
                      onClick={() => setExpandedLogId(null)}
                      className="text-xs text-slate-500 hover:text-slate-800"
                    >
                      Close &times;
                    </button>
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-2 gap-3 text-xs">
                    <div>
                      <p className="text-[11px] font-semibold text-slate-500">Recipient Identity</p>
                      <p className="font-medium text-slate-900 mt-0.5">{selected.recipient.fullName}</p>
                      <p className="text-[11px] text-slate-600">
                        Masked Email: {selected.recipient.maskedEmail} | Masked Mobile: {selected.recipient.maskedMobile}
                      </p>
                    </div>

                    <div>
                      <p className="text-[11px] font-semibold text-slate-500">Delivery State</p>
                      <div className="mt-0.5 flex items-center gap-2">
                        {renderStatusBadge(selected.deliveryStatus)}
                        {selected.readAt && (
                          <span className="text-[11px] text-emerald-700">
                            Read at {new Date(selected.readAt).toLocaleString()}
                          </span>
                        )}
                      </div>
                    </div>
                  </div>

                  <div className="text-xs border-t border-slate-100 pt-2">
                    <p className="text-[11px] font-semibold text-slate-500">Message Content</p>
                    <div className="mt-1 rounded bg-slate-50 p-3 font-sans text-slate-800 leading-relaxed border border-slate-200 text-xs">
                      <p className="font-semibold text-slate-900 mb-1">{selected.title}</p>
                      <p className="whitespace-pre-wrap">{selected.message}</p>
                    </div>
                  </div>

                  {selected.metadata && (
                    <div className="text-xs border-t border-slate-100 pt-2">
                      <p className="text-[11px] font-semibold text-slate-500">Audit &amp; Dispatch Metadata</p>
                      <pre className="mt-1 overflow-x-auto rounded bg-slate-900 p-2 font-mono text-[11px] text-slate-200">
                        {JSON.stringify(selected.metadata, null, 2)}
                      </pre>
                    </div>
                  )}
                </div>
              );
            })()}
          </div>
        )}

        {/* Pagination Bar */}
        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-200 px-4 py-3 text-xs text-slate-600">
          <div>
            Showing {(page - 1) * pageSize + (items.length > 0 ? 1 : 0)} to{" "}
            {Math.min(page * pageSize, total)} of {total.toLocaleString()} records
          </div>
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              disabled={page <= 1 || isPending}
              onClick={() => fetchLogs(page - 1)}
              className="rounded border border-slate-300 bg-white px-2.5 py-1 text-xs font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-40"
            >
              Previous
            </button>
            <span className="px-2 font-medium text-slate-800">
              Page {page} of {totalPages}
            </span>
            <button
              type="button"
              disabled={page >= totalPages || isPending}
              onClick={() => fetchLogs(page + 1)}
              className="rounded border border-slate-300 bg-white px-2.5 py-1 text-xs font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-40"
            >
              Next
            </button>
          </div>
        </div>
      </div>

      {/* Broadcast Announcement Modal */}
      {showBroadcastModal && (
        <BroadcastAnnouncementModal
          templates={initialTemplates}
          smsConfigured={stats.smsConfigured}
          whatsAppAuthorized={stats.whatsAppAuthorized}
          onClose={() => setShowBroadcastModal(false)}
          onSuccess={(result) => {
            setActionSuccessMsg(
              `Announcement broadcast completed: ${result.totalRecipients} recipients processed across ${result.channels.join(", ")}.`
            );
            fetchLogs(1);
          }}
        />
      )}

      {/* Templates Catalog Modal */}
      {showCatalogModal && (
        <TemplateCatalogModal
          templates={initialTemplates}
          onClose={() => setShowCatalogModal(false)}
        />
      )}
    </div>
  );
}
