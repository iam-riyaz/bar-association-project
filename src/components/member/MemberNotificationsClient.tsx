"use client";

import { useState, useTransition } from "react";
import Link from "next/link";
import {
  ArrowLeft,
  Bell,
  Check,
  CheckCheck,
  Mail,
  MessageCircle,
  MessageSquare,
  RefreshCw,
  Search,
  Sliders,
  Trash2,
} from "lucide-react";
import { ROUTES } from "@/config/routes";
import { NotificationPreferencesModal } from "./NotificationPreferencesModal";

export interface MemberNotificationItem {
  id: string;
  userId: string;
  channel: string;
  templateCode: string;
  title: string;
  message: string;
  deliveryStatus: string;
  readAt?: string | null;
  createdAt: string;
}

interface MemberNotificationsClientProps {
  initialItems: MemberNotificationItem[];
  initialUnreadCount: number;
  initialTotal: number;
  memberFullName: string;
}

export function MemberNotificationsClient({
  initialItems,
  initialUnreadCount,
  initialTotal,
  memberFullName,
}: MemberNotificationsClientProps) {
  const [items, setItems] = useState<MemberNotificationItem[]>(initialItems);
  const [unreadCount, setUnreadCount] = useState<number>(initialUnreadCount);
  const [total, setTotal] = useState<number>(initialTotal);
  const [unreadOnly, setUnreadOnly] = useState<boolean>(false);
  const [selectedChannel, setSelectedChannel] = useState<string>("ALL");
  const [searchQuery, setSearchQuery] = useState<string>("");
  const [showPreferencesModal, setShowPreferencesModal] = useState<boolean>(false);
  const [isPending, startTransition] = useTransition();
  const [page, setPage] = useState<number>(1);
  const pageSize = 15;

  const fetchFeed = async (targetPage = page, unread = unreadOnly, channel = selectedChannel, q = searchQuery) => {
    try {
      const params = new URLSearchParams();
      params.set("page", targetPage.toString());
      params.set("pageSize", pageSize.toString());
      if (unread) params.set("unreadOnly", "true");
      if (channel !== "ALL") params.set("channel", channel);
      if (q.trim()) params.set("q", q.trim());

      const res = await fetch(`/api/v1/notifications?${params.toString()}`);
      if (!res.ok) return;
      const resJson = await res.json();

      setItems(resJson.data.items);
      setUnreadCount(resJson.data.unreadCount);
      setTotal(resJson.meta.total);
      setPage(targetPage);
    } catch (err) {
      console.error("Failed to fetch notification feed:", err);
    }
  };

  const handleMarkAllRead = async () => {
    try {
      const res = await fetch("/api/v1/notifications", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ markAllRead: true }),
      });
      if (res.ok) {
        setItems((prev) =>
          prev.map((i) => ({ ...i, readAt: new Date().toISOString(), deliveryStatus: "READ" }))
        );
        setUnreadCount(0);
      }
    } catch (err) {
      console.error("Failed to mark all as read:", err);
    }
  };

  const handleMarkSingleRead = async (id: string) => {
    try {
      const res = await fetch(`/api/v1/notifications/${id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ read: true }),
      });
      if (res.ok) {
        setItems((prev) =>
          prev.map((i) =>
            i.id === id ? { ...i, readAt: new Date().toISOString(), deliveryStatus: "READ" } : i
          )
        );
        setUnreadCount((prev) => Math.max(0, prev - 1));
      }
    } catch (err) {
      console.error("Failed to mark read:", err);
    }
  };

  const handleDismiss = async (id: string) => {
    try {
      const res = await fetch(`/api/v1/notifications/${id}`, {
        method: "DELETE",
      });
      if (res.ok) {
        const deleted = items.find((i) => i.id === id);
        if (deleted && !deleted.readAt) {
          setUnreadCount((prev) => Math.max(0, prev - 1));
        }
        setItems((prev) => prev.filter((i) => i.id !== id));
        setTotal((prev) => Math.max(0, prev - 1));
      }
    } catch (err) {
      console.error("Failed to dismiss notification:", err);
    }
  };

  const handleFilterChange = (newUnread: boolean, newChannel: string) => {
    setUnreadOnly(newUnread);
    setSelectedChannel(newChannel);
    startTransition(() => {
      fetchFeed(1, newUnread, newChannel, searchQuery);
    });
  };

  const handleSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    startTransition(() => {
      fetchFeed(1, unreadOnly, selectedChannel, searchQuery);
    });
  };

  const totalPages = Math.ceil(total / pageSize) || 1;

  const renderChannelIcon = (channel: string) => {
    switch (channel) {
      case "IN_APP":
        return <Bell className="h-4 w-4 text-blue-600" />;
      case "EMAIL":
        return <Mail className="h-4 w-4 text-emerald-600" />;
      case "SMS":
        return <MessageSquare className="h-4 w-4 text-amber-600" />;
      case "WHATSAPP":
        return <MessageCircle className="h-4 w-4 text-green-600" />;
      default:
        return <Bell className="h-4 w-4 text-slate-500" />;
    }
  };

  return (
    <div className="space-y-6">
      {/* Top Header */}
      <div className="flex flex-wrap items-center justify-between gap-4 border-b border-[#E2E7EE] pb-5">
        <div>
          <div className="flex items-center gap-2 text-xs text-[#697586]">
            <Link
              href={ROUTES.MEMBER.DASHBOARD}
              className="inline-flex items-center gap-1 hover:text-[#202631] transition"
            >
              <ArrowLeft className="h-3.5 w-3.5" />
              <span>Advocate Portal</span>
            </Link>
            <span>/</span>
            <span className="font-semibold text-[#202631]">Notification &amp; Circular Center</span>
          </div>
          <h1 className="mt-1 tracking-tight text-2xl font-bold text-[#202631]">
            My Notifications &amp; Circulars
          </h1>
          <p className="mt-1 text-xs text-[#697586]">
            Advocate {memberFullName} &bull; Stay informed with institutional circulars, renewal reminders, payment receipts, and association notices.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {unreadCount > 0 && (
            <button
              type="button"
              onClick={handleMarkAllRead}
              className="inline-flex items-center gap-1.5 rounded-md border border-[#E2E7EE] bg-white px-3 py-2 text-xs font-semibold text-[#202631] hover:bg-[#EAF1FC]/50 transition"
            >
              <CheckCheck className="h-3.5 w-3.5 text-blue-600" />
              <span>Mark All as Read ({unreadCount})</span>
            </button>
          )}

          <button
            type="button"
            onClick={() => setShowPreferencesModal(true)}
            className="inline-flex items-center gap-1.5 rounded-md bg-[#3979D5] px-3.5 py-2 text-xs font-semibold text-white hover:bg-[#2D67BC] transition"
          >
            <Sliders className="h-3.5 w-3.5 text-[#3979D5]" />
            <span>Preferences</span>
          </button>

          <button
            type="button"
            onClick={() => fetchFeed()}
            disabled={isPending}
            className="inline-flex items-center gap-1.5 rounded-md border border-slate-200 bg-white p-2 text-slate-600 hover:bg-slate-50 transition"
            title="Refresh Feed"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${isPending ? "animate-spin" : ""}`} />
          </button>
        </div>
      </div>

      {/* Filter and Search Bar */}
      <div className="rounded-lg border border-[#E2E7EE] bg-white p-4 shadow-xs space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-3">
          {/* Read / Unread Tabs */}
          <div className="flex items-center gap-1 text-xs">
            <button
              type="button"
              onClick={() => handleFilterChange(false, selectedChannel)}
              className={`rounded px-3 py-1 text-xs font-medium transition ${
                !unreadOnly
                  ? "bg-[#202631] text-white"
                  : "bg-[#F3F5F8] text-[#697586] hover:bg-slate-200"
              }`}
            >
              All Messages
            </button>
            <button
              type="button"
              onClick={() => handleFilterChange(true, selectedChannel)}
              className={`rounded px-3 py-1 text-xs font-medium transition flex items-center gap-1 ${
                unreadOnly
                  ? "bg-[#202631] text-white"
                  : "bg-[#F3F5F8] text-[#697586] hover:bg-slate-200"
              }`}
            >
              <span>Unread</span>
              {unreadCount > 0 && (
                <span className="rounded-full bg-rose-500 text-white px-1.5 py-0.2 text-[10px]">
                  {unreadCount}
                </span>
              )}
            </button>
          </div>

          {/* Channel Filter Pills */}
          <div className="flex flex-wrap items-center gap-1 text-xs">
            <span className="text-xs font-semibold text-[#697586] mr-1">Channel:</span>
            {[
              { id: "ALL", label: "All" },
              { id: "IN_APP", label: "In-App" },
              { id: "EMAIL", label: "Email" },
              { id: "SMS", label: "SMS" },
              { id: "WHATSAPP", label: "WhatsApp" },
            ].map((ch) => (
              <button
                key={ch.id}
                type="button"
                onClick={() => handleFilterChange(unreadOnly, ch.id)}
                className={`rounded px-2.5 py-1 text-xs font-medium transition ${
                  selectedChannel === ch.id
                    ? "bg-[#202631] text-white"
                    : "bg-[#F3F5F8] text-[#697586] hover:bg-slate-200"
                }`}
              >
                {ch.label}
              </button>
            ))}
          </div>
        </div>

        {/* Search input */}
        <form onSubmit={handleSearchSubmit} className="flex items-center gap-2 pt-2 border-t border-slate-100">
          <div className="relative flex-1">
            <Search className="absolute left-3 top-2.5 h-3.5 w-3.5 text-slate-400" />
            <input
              type="text"
              placeholder="Search notifications by title, circular content, or reference..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="w-full rounded border border-slate-300 bg-white pl-9 pr-3 py-1.5 text-xs text-slate-800 placeholder-slate-400 focus:border-[#202631] focus:outline-hidden"
            />
          </div>
          <button
            type="submit"
            className="rounded bg-[#3979D5] px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-[#2D67BC] transition"
          >
            Search
          </button>
          {(searchQuery || selectedChannel !== "ALL" || unreadOnly) && (
            <button
              type="button"
              onClick={() => {
                setSearchQuery("");
                setSelectedChannel("ALL");
                setUnreadOnly(false);
                startTransition(() => {
                  fetchFeed(1, false, "ALL", "");
                });
              }}
              className="rounded border border-slate-300 bg-white px-2.5 py-1.5 text-xs text-slate-600 hover:bg-slate-50 transition"
            >
              Reset
            </button>
          )}
        </form>
      </div>

      {/* Notifications List */}
      <div className="space-y-3">
        {items.length === 0 ? (
          <div className="rounded-lg border border-[#E2E7EE] bg-white p-12 text-center shadow-xs">
            <Bell className="mx-auto h-8 w-8 text-slate-300" />
            <h3 className="mt-2 tracking-tight text-base font-semibold text-[#202631]">
              No notifications found
            </h3>
            <p className="mt-1 text-xs text-[#697586]">
              {unreadOnly
                ? "You have caught up with all your notifications!"
                : "There are no notifications matching your current filters."}
            </p>
          </div>
        ) : (
          items.map((item) => {
            const isUnread = !item.readAt;
            return (
              <div
                key={item.id}
                className={`rounded-lg border transition p-4 ${
                  isUnread
                    ? "border-blue-200 bg-blue-50/20 shadow-xs"
                    : "border-[#E2E7EE] bg-white"
                }`}
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="flex items-start gap-3">
                    <div className="rounded-md bg-slate-100 p-2 shrink-0 mt-0.5">
                      {renderChannelIcon(item.channel)}
                    </div>
                    <div>
                      <div className="flex items-center gap-2 flex-wrap">
                        {isUnread && (
                          <span className="h-2 w-2 rounded-full bg-blue-600 shrink-0" title="Unread" />
                        )}
                        <h4 className="font-semibold text-sm text-[#202631]">{item.title}</h4>
                        <span className="rounded bg-slate-100 px-1.5 py-0.2 text-[10px] font-mono text-slate-600">
                          {item.templateCode}
                        </span>
                        <span className="text-[10px] text-slate-400">&bull;</span>
                        <span className="text-[11px] text-slate-500">
                          {new Date(item.createdAt).toLocaleString("en-IN", {
                            day: "2-digit",
                            month: "short",
                            year: "numeric",
                            hour: "2-digit",
                            minute: "2-digit",
                          })}
                        </span>
                      </div>
                      <p className="mt-1.5 text-xs text-slate-700 whitespace-pre-wrap leading-relaxed">
                        {item.message}
                      </p>
                    </div>
                  </div>

                  {/* Actions */}
                  <div className="flex items-center gap-1 shrink-0">
                    {isUnread && (
                      <button
                        type="button"
                        onClick={() => handleMarkSingleRead(item.id)}
                        className="rounded p-1.5 text-slate-400 hover:text-blue-600 hover:bg-blue-50 transition"
                        title="Mark as Read"
                      >
                        <Check className="h-4 w-4" />
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => handleDismiss(item.id)}
                      className="rounded p-1.5 text-slate-400 hover:text-rose-600 hover:bg-rose-50 transition"
                      title="Dismiss Notification"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>
              </div>
            );
          })
        )}

        {/* Pagination */}
        {totalPages > 1 && (
          <div className="flex items-center justify-between border-t border-[#E2E7EE] pt-4 text-xs text-slate-600">
            <div>
              Page {page} of {totalPages} ({total} notifications)
            </div>
            <div className="flex items-center gap-2">
              <button
                type="button"
                disabled={page <= 1 || isPending}
                onClick={() => fetchFeed(page - 1)}
                className="rounded border border-slate-300 bg-white px-3 py-1 font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-40"
              >
                Previous
              </button>
              <button
                type="button"
                disabled={page >= totalPages || isPending}
                onClick={() => fetchFeed(page + 1)}
                className="rounded border border-slate-300 bg-white px-3 py-1 font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-40"
              >
                Next
              </button>
            </div>
          </div>
        )}
      </div>

      {/* Preferences Modal */}
      {showPreferencesModal && (
        <NotificationPreferencesModal
          onClose={() => setShowPreferencesModal(false)}
        />
      )}
    </div>
  );
}
