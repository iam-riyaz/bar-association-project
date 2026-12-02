"use client";

import { useState } from "react";
import {
  AlertCircle,
  Bell,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Clock,
  CreditCard,
  Download,
  Loader2,
  Receipt,
  Search,
  Settings2,
  XCircle,
} from "lucide-react";
import { RenewalPeriodModal } from "./RenewalPeriodModal";
import { RenewalReviewModal, type RenewalRecord } from "./RenewalReviewModal";
import { ManualPaymentModal } from "./ManualPaymentModal";

interface RenewalMetrics {
  totalRenewals: number;
  pendingReview: number;
  approved: number;
  rejected: number;
  expiredMembersCount: number;
  dueSoonMembersCount: number;
}

interface RenewalManagementClientProps {
  initialRenewals: RenewalRecord[];
  initialMetrics: RenewalMetrics;
  initialPagination: {
    page: number;
    pageSize: number;
    total: number;
    totalPages: number;
  };
  canManageFees: boolean;
  canEditMembers: boolean;
  canRecordPayments: boolean;
}

export function RenewalManagementClient({
  initialRenewals,
  initialMetrics,
  initialPagination,
  canManageFees,
  canEditMembers,
  canRecordPayments,
}: RenewalManagementClientProps) {
  const [renewals, setRenewals] = useState<RenewalRecord[]>(initialRenewals);
  const [metrics, setMetrics] = useState<RenewalMetrics>(initialMetrics);
  const [pagination, setPagination] = useState(initialPagination);
  const [loading, setLoading] = useState(false);

  // Filters
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("ALL");
  const [yearFilter, setYearFilter] = useState("");

  // Modals
  const [showPeriodModal, setShowPeriodModal] = useState(false);
  const [reviewingRenewal, setReviewingRenewal] = useState<RenewalRecord | null>(null);
  const [payingRenewal, setPayingRenewal] = useState<RenewalRecord | null>(null);

  // Reminders & Export state
  const [dispatchingReminders, setDispatchingReminders] = useState(false);
  const [toastMessage, setToastMessage] = useState<{ type: "success" | "error"; text: string } | null>(null);

  function showToast(text: string, type: "success" | "error" = "success") {
    setToastMessage({ type, text });
    setTimeout(() => setToastMessage(null), 5000);
  }

  async function fetchRenewals(page = pagination.page) {
    try {
      setLoading(true);
      const params = new URLSearchParams();
      params.set("page", page.toString());
      params.set("pageSize", pagination.pageSize.toString());
      if (search.trim()) params.set("q", search.trim());
      if (statusFilter !== "ALL") params.set("status", statusFilter);
      if (yearFilter) params.set("year", yearFilter);

      const res = await fetch(`/api/v1/admin/renewals?${params.toString()}`);
      const data = await res.json();
      if (!res.ok) throw new Error(data.error?.message || "Failed to load renewals");

      setRenewals(data.data.renewals);
      setMetrics(data.data.metrics);
      if (data.meta) {
        setPagination({
          page: data.meta.page,
          pageSize: data.meta.pageSize,
          total: data.meta.total,
          totalPages: data.meta.totalPages,
        });
      }
    } catch (err: unknown) {
      showToast(err instanceof Error ? err.message : "Failed to load renewals", "error");
    } finally {
      setLoading(false);
    }
  }

  // Trigger search on submit or filter change
  function handleFilterSubmit(e?: React.FormEvent) {
    if (e) e.preventDefault();
    fetchRenewals(1);
  }

  async function handleSendReminders() {
    if (!confirm("Dispatch automated renewal notifications to all advocates with upcoming due dates (< 30 days) or expired memberships?")) {
      return;
    }
    try {
      setDispatchingReminders(true);
      const res = await fetch("/api/v1/admin/renewals/reminders", {
        method: "POST",
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error?.message || "Failed to send reminders");

      showToast(
        `Sent ${data.data.remindersSent} reminders (${data.data.remindersSkipped} already notified within 24h).`,
        "success"
      );
    } catch (err: unknown) {
      showToast(err instanceof Error ? err.message : "Failed to dispatch reminders", "error");
    } finally {
      setDispatchingReminders(false);
    }
  }

  function handleExportCsv() {
    const params = new URLSearchParams();
    params.set("format", "csv");
    if (statusFilter !== "ALL") params.set("status", statusFilter);
    if (yearFilter) params.set("year", yearFilter);
    window.open(`/api/v1/admin/renewals/report?${params.toString()}`, "_blank");
  }

  function handleReviewSuccess(updated: RenewalRecord) {
    setRenewals((prev) => prev.map((r) => (r.id === updated.id ? { ...r, ...updated } : r)));
    showToast(`Renewal application ${updated.renewalNumber} updated to ${updated.status}.`);
    fetchRenewals(pagination.page);
  }

  function handlePaymentSuccess(updated: RenewalRecord) {
    setRenewals((prev) => prev.map((r) => (r.id === updated.id ? { ...r, ...updated } : r)));
    showToast(`Payment successfully recorded for application ${updated.renewalNumber}.`);
    fetchRenewals(pagination.page);
  }

  function getStatusBadge(status: string) {
    switch (status) {
      case "APPROVED":
        return (
          <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2.5 py-0.5 text-xs font-semibold text-emerald-800 border border-emerald-200">
            <CheckCircle2 className="h-3 w-3" />
            <span>Approved</span>
          </span>
        );
      case "REJECTED":
        return (
          <span className="inline-flex items-center gap-1 rounded-full bg-rose-50 px-2.5 py-0.5 text-xs font-semibold text-rose-800 border border-rose-200">
            <XCircle className="h-3 w-3" />
            <span>Rejected</span>
          </span>
        );
      case "UNDER_REVIEW":
        return (
          <span className="inline-flex items-center gap-1 rounded-full bg-blue-50 px-2.5 py-0.5 text-xs font-semibold text-blue-800 border border-blue-200">
            <Clock className="h-3 w-3" />
            <span>Under Review</span>
          </span>
        );
      case "PAYMENT_PENDING":
        return (
          <span className="inline-flex items-center gap-1 rounded-full bg-amber-50 px-2.5 py-0.5 text-xs font-semibold text-amber-800 border border-amber-200">
            <CreditCard className="h-3 w-3" />
            <span>Fee Pending</span>
          </span>
        );
      default:
        return (
          <span className="inline-flex items-center gap-1 rounded-full bg-slate-100 px-2.5 py-0.5 text-xs font-semibold text-slate-800 border border-slate-200">
            <Clock className="h-3 w-3" />
            <span>Pending</span>
          </span>
        );
    }
  }

  return (
    <div className="space-y-6">
      {/* Toast Alert */}
      {toastMessage && (
        <div
          className={`fixed bottom-5 right-5 z-50 flex items-center gap-2 rounded-lg px-4 py-3 text-xs font-semibold shadow-xl transition-all ${
            toastMessage.type === "success"
              ? "bg-[#202631] text-white border border-[#3979D5]"
              : "bg-rose-700 text-white"
          }`}
        >
          {toastMessage.type === "success" ? (
            <CheckCircle2 className="h-4 w-4 text-[#3979D5]" />
          ) : (
            <AlertCircle className="h-4 w-4 text-white" />
          )}
          <span>{toastMessage.text}</span>
        </div>
      )}

      {/* KPI Cards */}
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
        <div className="rounded-lg border border-[#E2E7EE] bg-white p-3.5 shadow-sm">
          <p className="text-[11px] font-semibold uppercase text-slate-500">Total Applications</p>
          <p className="mt-1 tracking-tight text-2xl font-bold text-[#202631]">{metrics.totalRenewals}</p>
          <span className="text-[10px] text-slate-400">All recorded periods</span>
        </div>
        <div className="rounded-lg border border-[#E2E7EE] bg-white p-3.5 shadow-sm">
          <p className="text-[11px] font-semibold uppercase text-amber-700">Pending Review</p>
          <p className="mt-1 tracking-tight text-2xl font-bold text-amber-700">{metrics.pendingReview}</p>
          <span className="text-[10px] text-amber-600">Awaiting committee action</span>
        </div>
        <div className="rounded-lg border border-[#E2E7EE] bg-white p-3.5 shadow-sm">
          <p className="text-[11px] font-semibold uppercase text-emerald-700">Approved</p>
          <p className="mt-1 tracking-tight text-2xl font-bold text-emerald-700">{metrics.approved}</p>
          <span className="text-[10px] text-emerald-600">Validity extended</span>
        </div>
        <div className="rounded-lg border border-[#E2E7EE] bg-white p-3.5 shadow-sm">
          <p className="text-[11px] font-semibold uppercase text-rose-700">Rejected</p>
          <p className="mt-1 tracking-tight text-2xl font-bold text-rose-700">{metrics.rejected}</p>
          <span className="text-[10px] text-rose-600">Corrections requested</span>
        </div>
        <div className="rounded-lg border border-[#E2E7EE] bg-white p-3.5 shadow-sm">
          <p className="text-[11px] font-semibold uppercase text-rose-600">Expired Members</p>
          <p className="mt-1 tracking-tight text-2xl font-bold text-rose-800">{metrics.expiredMembersCount}</p>
          <span className="text-[10px] text-rose-600">Past renewal deadline</span>
        </div>
        <div className="rounded-lg border border-[#E2E7EE] bg-white p-3.5 shadow-sm">
          <p className="text-[11px] font-semibold uppercase text-amber-600">Due Soon (&lt; 30d)</p>
          <p className="mt-1 tracking-tight text-2xl font-bold text-amber-800">{metrics.dueSoonMembersCount}</p>
          <span className="text-[10px] text-amber-600">Expiring in 30 days</span>
        </div>
      </div>

      {/* Action Toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-[#E2E7EE] bg-white p-4 shadow-sm">
        {/* Search & Filters */}
        <form onSubmit={handleFilterSubmit} className="flex flex-wrap items-center gap-2.5 flex-1 min-w-[280px]">
          <div className="relative flex-1 min-w-[200px]">
            <Search className="absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search by advocate name, membership #, renewal #, mobile..."
              className="w-full rounded-md border border-[#cbd5e1] pl-9 pr-3 py-1.5 text-xs text-[#202631] focus:border-[#202631] focus:outline-none"
            />
          </div>

          <select
            value={statusFilter}
            onChange={(e) => {
              setStatusFilter(e.target.value);
              setTimeout(() => fetchRenewals(1), 0);
            }}
            className="rounded-md border border-[#cbd5e1] px-2.5 py-1.5 text-xs text-[#202631] focus:outline-none"
          >
            <option value="ALL">All Application Statuses</option>
            <option value="PENDING">Pending</option>
            <option value="UNDER_REVIEW">Under Review</option>
            <option value="PAYMENT_PENDING">Payment Pending</option>
            <option value="APPROVED">Approved</option>
            <option value="REJECTED">Rejected</option>
          </select>

          <input
            type="number"
            min={2020}
            max={2100}
            placeholder="Year (e.g. 2026)"
            value={yearFilter}
            onChange={(e) => setYearFilter(e.target.value)}
            className="w-24 rounded-md border border-[#cbd5e1] px-2 py-1.5 text-xs text-[#202631] focus:outline-none font-mono"
          />

          <button
            type="submit"
            className="rounded-md bg-[#3979D5] px-3 py-1.5 text-xs font-semibold text-white hover:bg-[#2D67BC] transition"
          >
            Search
          </button>
        </form>

        {/* Global Operations */}
        <div className="flex flex-wrap items-center gap-2">
          {canManageFees && (
            <button
              onClick={() => setShowPeriodModal(true)}
              className="inline-flex items-center gap-1.5 rounded-md border border-[#E2E7EE] bg-white px-3 py-1.5 text-xs font-semibold text-[#202631] hover:bg-[#EAF1FC]/50 transition"
            >
              <Settings2 className="h-3.5 w-3.5 text-[#3979D5]" />
              <span>Configure Period &amp; Fees</span>
            </button>
          )}

          <button
            onClick={handleSendReminders}
            disabled={dispatchingReminders}
            className="inline-flex items-center gap-1.5 rounded-md border border-[#E2E7EE] bg-white px-3 py-1.5 text-xs font-semibold text-[#202631] hover:bg-[#EAF1FC]/50 transition disabled:opacity-50"
          >
            {dispatchingReminders ? (
              <Loader2 className="h-3.5 w-3.5 animate-spin" />
            ) : (
              <Bell className="h-3.5 w-3.5 text-[#3979D5]" />
            )}
            <span>Send Renewal Reminders</span>
          </button>

          <button
            onClick={handleExportCsv}
            className="inline-flex items-center gap-1.5 rounded-md bg-[#3979D5] px-3 py-1.5 text-xs font-semibold text-white hover:bg-[#2D67BC] transition"
          >
            <Download className="h-3.5 w-3.5" />
            <span>Export CSV</span>
          </button>
        </div>
      </div>

      {/* Renewals Table */}
      <div className="overflow-hidden rounded-lg border border-[#E2E7EE] bg-white shadow-sm">
        <div className="overflow-x-auto">
          <table className="min-w-full divide-y divide-[#E2E7EE] text-left text-xs">
            <thead className="bg-[#F8FAFC] text-[11px] font-semibold uppercase tracking-wider text-slate-500">
              <tr>
                <th className="px-4 py-3">Renewal No / Year</th>
                <th className="px-4 py-3">Advocate Member</th>
                <th className="px-4 py-3">Category &amp; Validity</th>
                <th className="px-4 py-3">Fee &amp; Payment</th>
                <th className="px-4 py-3">Status</th>
                <th className="px-4 py-3 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E2E7EE]">
              {loading ? (
                <tr>
                  <td colSpan={6} className="py-12 text-center text-slate-500">
                    <Loader2 className="mx-auto h-6 w-6 animate-spin text-[#202631]" />
                    <p className="mt-2 text-xs">Loading renewal records...</p>
                  </td>
                </tr>
              ) : renewals.length === 0 ? (
                <tr>
                  <td colSpan={6} className="py-12 text-center text-slate-500">
                    <p className="font-semibold text-slate-700">No renewal applications found.</p>
                    <p className="mt-1 text-xs text-slate-400">
                      Try adjusting your search criteria or configure an active renewal period.
                    </p>
                  </td>
                </tr>
              ) : (
                renewals.map((r) => {
                  const totalAmount = Number(r.amount) + Number(r.lateFee);
                  const isPaid = r.payment?.status === "CAPTURED";

                  return (
                    <tr key={r.id} className="hover:bg-[#F8FAFC] transition">
                      {/* Renewal No */}
                      <td className="px-4 py-3.5">
                        <span className="font-mono font-bold text-[#202631]">{r.renewalNumber}</span>
                        <div className="text-[11px] text-slate-500">Period {r.renewalYear}</div>
                      </td>

                      {/* Advocate Info */}
                      <td className="px-4 py-3.5">
                        <div className="font-bold text-[#202631]">{r.member.fullName}</div>
                        <div className="text-[11px] font-mono text-slate-500">
                          {r.member.membershipNumber} • {r.member.enrollmentNumber}
                        </div>
                      </td>

                      {/* Validity */}
                      <td className="px-4 py-3.5">
                        <span className="inline-block rounded bg-slate-100 px-1.5 py-0.5 text-[10px] font-semibold text-slate-700">
                          {r.member.category.name}
                        </span>
                        <div className="mt-1 text-[11px] text-slate-500">
                          Current: {r.currentValidUntil ? new Date(r.currentValidUntil).toISOString().slice(0, 10) : "N/A"}
                        </div>
                        <div className="text-[11px] text-emerald-800 font-semibold">
                          Target: {r.requestedValidUntil ? new Date(r.requestedValidUntil).toISOString().slice(0, 10) : "1 Year"}
                        </div>
                      </td>

                      {/* Fee & Payment */}
                      <td className="px-4 py-3.5">
                        <div className="font-mono font-bold text-[#202631]">
                          ₹{totalAmount.toFixed(2)}
                          {Number(r.lateFee) > 0 && (
                            <span className="ml-1 text-[10px] font-normal text-rose-700">(incl. ₹{Number(r.lateFee)} late)</span>
                          )}
                        </div>
                        <div className="mt-1">
                          {isPaid ? (
                            <span className="inline-flex items-center gap-1 text-[11px] font-medium text-emerald-700">
                              <Receipt className="h-3 w-3" />
                              <span className="font-mono">{r.payment?.receipt?.receiptNumber ?? "Paid"}</span>
                            </span>
                          ) : (
                            <span className="inline-flex items-center gap-1 text-[11px] font-medium text-amber-700">
                              <AlertCircle className="h-3 w-3" />
                              <span>Unpaid</span>
                            </span>
                          )}
                        </div>
                      </td>

                      {/* Status */}
                      <td className="px-4 py-3.5">{getStatusBadge(r.status)}</td>

                      {/* Actions */}
                      <td className="px-4 py-3.5 text-right">
                        <div className="inline-flex items-center gap-1.5">
                          {/* Manual payment if unpaid */}
                          {!isPaid && canRecordPayments && r.status !== "APPROVED" && (
                            <button
                              onClick={() => setPayingRenewal(r)}
                              className="rounded border border-[#E2E7EE] bg-white px-2 py-1 text-[11px] font-semibold text-[#202631] hover:bg-slate-50 transition"
                            >
                              Record Payment
                            </button>
                          )}

                          {/* Review Action */}
                          {canEditMembers && (
                            <button
                              onClick={() => setReviewingRenewal(r)}
                              className="rounded bg-[#3979D5] px-2.5 py-1 text-[11px] font-semibold text-white hover:bg-[#2D67BC] transition"
                            >
                              Review
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>

        {/* Pagination Bar */}
        <div className="flex items-center justify-between border-t border-[#E2E7EE] bg-[#F8FAFC] px-4 py-3 text-xs text-slate-500">
          <div>
            Showing <strong className="text-slate-700">{renewals.length}</strong> of{" "}
            <strong className="text-slate-700">{pagination.total}</strong> records
          </div>
          <div className="flex items-center gap-2">
            <button
              onClick={() => fetchRenewals(pagination.page - 1)}
              disabled={pagination.page <= 1 || loading}
              className="inline-flex items-center gap-1 rounded border border-[#cbd5e1] bg-white px-2.5 py-1 font-semibold text-slate-700 hover:bg-slate-50 transition disabled:opacity-40"
            >
              <ChevronLeft className="h-3.5 w-3.5" />
              <span>Previous</span>
            </button>
            <span className="text-slate-700 font-medium">
              Page {pagination.page} of {Math.max(1, pagination.totalPages)}
            </span>
            <button
              onClick={() => fetchRenewals(pagination.page + 1)}
              disabled={pagination.page >= pagination.totalPages || loading}
              className="inline-flex items-center gap-1 rounded border border-[#cbd5e1] bg-white px-2.5 py-1 font-semibold text-slate-700 hover:bg-slate-50 transition disabled:opacity-40"
            >
              <span>Next</span>
              <ChevronRight className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>
      </div>

      {/* Period Configuration Modal */}
      {showPeriodModal && (
        <RenewalPeriodModal
          onClose={() => setShowPeriodModal(false)}
          onSuccess={() => {
            showToast("Renewal period successfully configured.");
            fetchRenewals(1);
          }}
        />
      )}

      {/* Review Modal */}
      {reviewingRenewal && (
        <RenewalReviewModal
          renewal={reviewingRenewal}
          onClose={() => setReviewingRenewal(null)}
          onSuccess={handleReviewSuccess}
        />
      )}

      {/* Manual Payment Modal */}
      {payingRenewal && (
        <ManualPaymentModal
          renewal={payingRenewal}
          onClose={() => setPayingRenewal(null)}
          onSuccess={handlePaymentSuccess}
        />
      )}
    </div>
  );
}
