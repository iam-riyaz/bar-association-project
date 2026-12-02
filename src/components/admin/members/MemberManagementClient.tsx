"use client";

import { useEffect, useState } from "react";
import {
  AlertTriangle,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Eye,
  FileSpreadsheet,
  Filter,
  Loader2,
  Search,
  UserCheck,
} from "lucide-react";
import { BulkImportModal } from "./BulkImportModal";
import { ConfirmationModal, type ModalConfirmConfig } from "./ConfirmationModal";
import { DuplicateScannerModal } from "./DuplicateScannerModal";
import { FullMemberDetail, MemberDetailDrawer } from "./MemberDetailDrawer";

export interface MemberListItem {
  id: string;
  membershipNumber: string;
  enrollmentNumber: string;
  enrollmentDate: string;
  stateBarCouncil: string;
  copNumber: string | null;
  fullName: string;
  email: string;
  mobile: string;
  chamberAddress: string | null;
  status: "ACTIVE" | "EXPIRED" | "SUSPENDED" | "RESIGNED" | "DECEASED";
  joinedAt: string;
  validUntil: string | null;
  deletedAt: string | null;
  showInPublicDirectory: boolean;
  category: { id: string; code: string; name: string; durationMonths: number | null };
  activeIdCard: { id: string; cardNumber: string; status: string } | null;
  renewalStatus: "LIFETIME" | "UP_TO_DATE" | "DUE_SOON" | "OVERDUE" | "INACTIVE";
  daysUntilExpiry: number | null;
  documentSummary: { totalDocs: number; verifiedDocs: number; pendingDocs: number; rejectedDocs: number };
  lastPayment: { amount: string; paidAt: string | null } | null;
}

interface MemberManagementClientProps {
  initialMembers: MemberListItem[];
  initialMeta: {
    total: number;
    page: number;
    pageSize: number;
    totalPages: number;
    categories: { code: string; name: string }[];
    summary: {
      totalActiveRecords: number;
      active: number;
      suspended: number;
      overdue: number;
      dueSoon: number;
      deactivated: number;
    };
  };
  canCreate: boolean;
  canEdit: boolean;
  canDelete: boolean;
  canExport: boolean;
}

export function MemberManagementClient({
  initialMembers,
  initialMeta,
  canCreate,
  canEdit,
  canDelete,
  canExport,
}: MemberManagementClientProps) {
  const [members, setMembers] = useState<MemberListItem[]>(initialMembers);
  const [meta, setMeta] = useState(initialMeta);
  const [loading, setLoading] = useState(false);

  // Filters
  const [searchQuery, setSearchQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState("ALL");
  const [categoryFilter, setCategoryFilter] = useState("ALL");
  const [renewalFilter, setRenewalFilter] = useState("ALL");
  const [joiningYear, setJoiningYear] = useState("");
  const [includeDeactivated, setIncludeDeactivated] = useState(false);
  const [page, setPage] = useState(initialMeta.page);

  // Modals & Drawers
  const [selectedMember, setSelectedMember] = useState<FullMemberDetail | null>(null);
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [importOpen, setImportOpen] = useState(false);
  const [duplicateOpen, setDuplicateOpen] = useState(false);

  // Confirmation Modal state
  const [confirmConfig, setConfirmConfig] = useState<ModalConfirmConfig | null>(null);
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [confirmLoading, setConfirmLoading] = useState(false);
  const [confirmReason, setConfirmReason] = useState("");

  // Feedback banner
  const [feedback, setFeedback] = useState<{ type: "success" | "error"; text: string } | null>(null);

  useEffect(() => {
    fetchMembers();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [page, statusFilter, categoryFilter, renewalFilter, includeDeactivated]);

  async function fetchMembers(forcedQuery?: string) {
    setLoading(true);
    setFeedback(null);
    try {
      const q = forcedQuery !== undefined ? forcedQuery : searchQuery;
      const params = new URLSearchParams({
        page: String(page),
        pageSize: "15",
        status: statusFilter,
        category: categoryFilter,
        renewalStatus: renewalFilter,
        includeDeleted: String(includeDeactivated),
      });
      if (q) params.set("q", q);
      if (joiningYear) params.set("joiningYear", joiningYear);

      const res = await fetch(`/api/v1/admin/members?${params.toString()}`);
      const json = await res.json();
      if (res.ok && json.success) {
        setMembers(json.data);
        setMeta(json.meta);
      }
    } catch {
      setFeedback({ type: "error", text: "Network error loading members." });
    } finally {
      setLoading(false);
    }
  }

  async function handleSearchSubmit(e: React.FormEvent) {
    e.preventDefault();
    setPage(1);
    fetchMembers();
  }

  async function openMemberDetails(id: string) {
    setLoading(true);
    try {
      const res = await fetch(`/api/v1/admin/members/${id}`);
      const json = await res.json();
      if (res.ok && json.success) {
        setSelectedMember(json.data);
        setDrawerOpen(true);
      } else {
        setFeedback({ type: "error", text: json.error?.message ?? "Failed to fetch member details." });
      }
    } catch {
      setFeedback({ type: "error", text: "Network error fetching member details." });
    } finally {
      setLoading(false);
    }
  }

  function handleTriggerAction(config: ModalConfirmConfig) {
    setConfirmConfig({
      ...config,
      onConfirm: async (reason) => {
        setConfirmLoading(true);
        try {
          await config.onConfirm(reason);
          setConfirmOpen(false);
          setConfirmReason("");
          setFeedback({ type: "success", text: `${config.title} completed successfully.` });
          fetchMembers();
        } catch {
          setFeedback({ type: "error", text: "Action failed to execute." });
        } finally {
          setConfirmLoading(false);
        }
      },
    });
    setConfirmReason("");
    setConfirmOpen(true);
  }

  function handleExport(format: "csv" | "xlsx") {
    if (!canExport) return;
    const params = new URLSearchParams({
      format,
      status: statusFilter,
      category: categoryFilter,
      renewalStatus: renewalFilter,
      includeDeleted: String(includeDeactivated),
    });
    if (searchQuery) params.set("q", searchQuery);
    if (joiningYear) params.set("joiningYear", joiningYear);

    window.open(`/api/v1/admin/members/export?${params.toString()}`, "_blank");
  }

  return (
    <div className="space-y-6">
      {/* Top Metric Cards */}
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3 text-center text-xs">
        <div className="rounded border border-[#E2E7EE] bg-white p-3 shadow-2xs">
          <p className="text-[10px] uppercase font-semibold text-[#697586]">Active Records</p>
          <p className="mt-1 tracking-tight text-xl font-bold text-[#202631]">{meta.summary.totalActiveRecords}</p>
        </div>
        <div className="rounded border border-emerald-200 bg-emerald-50/50 p-3 shadow-2xs text-emerald-900">
          <p className="text-[10px] uppercase font-semibold text-emerald-700">Active Status</p>
          <p className="mt-1 tracking-tight text-xl font-bold">{meta.summary.active}</p>
        </div>
        <div className="rounded border border-amber-200 bg-amber-50/50 p-3 shadow-2xs text-amber-900">
          <p className="text-[10px] uppercase font-semibold text-amber-700">Due Soon (30d)</p>
          <p className="mt-1 tracking-tight text-xl font-bold">{meta.summary.dueSoon}</p>
        </div>
        <div className="rounded border border-red-200 bg-red-50/50 p-3 shadow-2xs text-red-900">
          <p className="text-[10px] uppercase font-semibold text-red-700">Overdue / Expired</p>
          <p className="mt-1 tracking-tight text-xl font-bold">{meta.summary.overdue}</p>
        </div>
        <div className="rounded border border-[#E2E7EE] bg-white p-3 shadow-2xs">
          <p className="text-[10px] uppercase font-semibold text-[#697586]">Suspended</p>
          <p className="mt-1 tracking-tight text-xl font-bold text-amber-800">{meta.summary.suspended}</p>
        </div>
        <div className="rounded border border-[#E2E7EE] bg-white p-3 shadow-2xs">
          <p className="text-[10px] uppercase font-semibold text-[#697586]">Deactivated</p>
          <p className="mt-1 tracking-tight text-xl font-bold text-[#697586]">{meta.summary.deactivated}</p>
        </div>
      </div>

      {feedback ? (
        <div
          role="status"
          className={`flex items-center gap-2 rounded border px-4 py-3 text-xs font-medium ${
            feedback.type === "success"
              ? "border-emerald-200 bg-emerald-50 text-emerald-900"
              : "border-red-200 bg-red-50 text-red-800"
          }`}
        >
          {feedback.type === "success" ? (
            <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-700" aria-hidden="true" />
          ) : (
            <AlertTriangle className="h-4 w-4 shrink-0 text-red-700" aria-hidden="true" />
          )}
          <span>{feedback.text}</span>
        </div>
      ) : null}

      {/* Action & Filter Toolbar */}
      <div className="rounded-lg border border-[#E2E7EE] bg-white p-4 shadow-2xs space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <form onSubmit={handleSearchSubmit} className="flex-1 min-w-[260px] max-w-lg relative">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-[#697586]" aria-hidden="true" />
            <input
              type="search"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search by Name, Membership No., Enrollment No., or Mobile..."
              className="h-9 w-full rounded border border-[#E2E7EE] bg-[#F3F5F8] pl-9 pr-3 text-xs text-[#202631] focus:border-[#3979D5] focus:bg-white focus:outline-none"
            />
          </form>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => setDuplicateOpen(true)}
              className="inline-flex items-center gap-1.5 rounded border border-[#E2E7EE] bg-white px-3 py-1.5 text-xs font-semibold text-[#202631] hover:bg-[#EAF1FC]/50"
            >
              <UserCheck className="h-3.5 w-3.5 text-[#3979D5]" aria-hidden="true" />
              <span>Duplicate Scanner</span>
            </button>

            {canCreate ? (
              <button
                type="button"
                onClick={() => setImportOpen(true)}
                className="inline-flex items-center gap-1.5 rounded border border-[#E2E7EE] bg-white px-3 py-1.5 text-xs font-semibold text-[#202631] hover:bg-[#EAF1FC]/50"
              >
                <FileSpreadsheet className="h-3.5 w-3.5 text-[#3979D5]" aria-hidden="true" />
                <span>Bulk Import</span>
              </button>
            ) : null}

            {canExport ? (
              <div className="inline-flex rounded border border-[#E2E7EE] bg-white text-xs font-semibold">
                <button
                  type="button"
                  onClick={() => handleExport("csv")}
                  className="px-2.5 py-1.5 text-[#202631] hover:bg-[#EAF1FC]/50 border-r border-[#E2E7EE]"
                >
                  Export CSV
                </button>
                <button
                  type="button"
                  onClick={() => handleExport("xlsx")}
                  className="px-2.5 py-1.5 text-[#202631] hover:bg-[#EAF1FC]/50"
                >
                  Excel
                </button>
              </div>
            ) : null}
          </div>
        </div>

        {/* Filter Controls Row */}
        <div className="flex flex-wrap items-center gap-2.5 pt-2 border-t border-[#E2E7EE] text-xs">
          <span className="font-semibold text-[#697586] flex items-center gap-1">
            <Filter className="h-3 w-3" aria-hidden="true" />
            <span>Filters:</span>
          </span>

          <select
            value={statusFilter}
            onChange={(e) => {
              setStatusFilter(e.target.value);
              setPage(1);
            }}
            className="h-8 rounded border border-[#E2E7EE] bg-[#F3F5F8] px-2 text-xs"
          >
            <option value="ALL">All Statuses</option>
            <option value="ACTIVE">Active</option>
            <option value="EXPIRED">Expired</option>
            <option value="SUSPENDED">Suspended</option>
            <option value="RESIGNED">Resigned</option>
            <option value="DECEASED">Deceased</option>
          </select>

          <select
            value={categoryFilter}
            onChange={(e) => {
              setCategoryFilter(e.target.value);
              setPage(1);
            }}
            className="h-8 rounded border border-[#E2E7EE] bg-[#F3F5F8] px-2 text-xs"
          >
            <option value="ALL">All Categories</option>
            {meta.categories.map((c) => (
              <option key={c.code} value={c.code}>
                {c.name}
              </option>
            ))}
          </select>

          <select
            value={renewalFilter}
            onChange={(e) => {
              setRenewalFilter(e.target.value);
              setPage(1);
            }}
            className="h-8 rounded border border-[#E2E7EE] bg-[#F3F5F8] px-2 text-xs"
          >
            <option value="ALL">All Renewal States</option>
            <option value="UP_TO_DATE">Up to Date</option>
            <option value="DUE_SOON">Due in 30 Days</option>
            <option value="OVERDUE">Overdue / Expired</option>
            <option value="LIFETIME">Lifetime</option>
          </select>

          <input
            type="number"
            value={joiningYear}
            onChange={(e) => setJoiningYear(e.target.value)}
            onBlur={() => {
              setPage(1);
              fetchMembers();
            }}
            placeholder="Joining Year (e.g. 2026)"
            className="h-8 w-36 rounded border border-[#E2E7EE] bg-[#F3F5F8] px-2 text-xs"
          />

          <label className="flex items-center gap-1.5 cursor-pointer ml-auto text-[11px] text-[#697586]">
            <input
              type="checkbox"
              checked={includeDeactivated}
              onChange={(e) => {
                setIncludeDeactivated(e.target.checked);
                setPage(1);
              }}
              className="rounded border-[#E2E7EE]"
            />
            <span>Include Deactivated</span>
          </label>
        </div>
      </div>

      {/* Main Members Data Table */}
      <div className="overflow-hidden rounded-lg border border-[#E2E7EE] bg-white shadow-2xs">
        <div className="w-full overflow-x-auto">
          <table className="w-full min-w-[900px] border-collapse text-left text-xs">
            <thead>
              <tr className="border-b border-[#E2E7EE] bg-[#F3F5F8] font-semibold text-[#697586] uppercase tracking-wide">
                <th className="px-3 py-2.5">Membership No.</th>
                <th className="px-3 py-2.5">Advocate Name &amp; Contact</th>
                <th className="px-3 py-2.5">Enrollment &amp; Council</th>
                <th className="px-3 py-2.5">Category</th>
                <th className="px-3 py-2.5">Status</th>
                <th className="px-3 py-2.5">Renewal</th>
                <th className="px-3 py-2.5">Docs</th>
                <th className="px-3 py-2.5 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E2E7EE] text-[#202631]">
              {loading && members.length === 0 ? (
                <tr>
                  <td colSpan={8} className="py-8 text-center text-[#697586]">
                    <Loader2 className="h-5 w-5 animate-spin mx-auto text-[#202631]" aria-hidden="true" />
                    <span className="mt-1 block">Loading member records...</span>
                  </td>
                </tr>
              ) : members.length === 0 ? (
                <tr>
                  <td colSpan={8} className="py-8 text-center text-[#697586]">
                    No members match your search and filter criteria.
                  </td>
                </tr>
              ) : (
                members.map((m) => {
                  const isDeactivated = Boolean(m.deletedAt);
                  return (
                    <tr key={m.id} className="hover:bg-[#EAF1FC]/50 transition">
                      <td className="px-3 py-2.5 font-mono font-bold text-[#202631] whitespace-nowrap">
                        {m.membershipNumber}
                      </td>
                      <td className="px-3 py-2.5">
                        <p className="font-semibold text-[#202631]">{m.fullName}</p>
                        <p className="text-[11px] text-[#697586] font-mono">
                          {m.mobile} &middot; {m.email}
                        </p>
                      </td>
                      <td className="px-3 py-2.5">
                        <p className="font-mono font-medium text-[#202631]">{m.enrollmentNumber}</p>
                        <p className="text-[11px] text-[#697586] truncate max-w-[160px]">{m.stateBarCouncil}</p>
                      </td>
                      <td className="px-3 py-2.5 font-medium">{m.category.name}</td>
                      <td className="px-3 py-2.5">
                        <span
                          className={`inline-flex rounded px-2 py-0.5 text-[10px] font-bold uppercase tracking-wide ${
                            isDeactivated
                              ? "bg-gray-100 text-gray-700 ring-1 ring-gray-300"
                              : m.status === "ACTIVE"
                                ? "bg-emerald-50 text-emerald-800 ring-1 ring-emerald-200"
                                : m.status === "SUSPENDED"
                                  ? "bg-red-50 text-red-800 ring-1 ring-red-200"
                                  : "bg-amber-50 text-amber-800 ring-1 ring-amber-200"
                          }`}
                        >
                          {isDeactivated ? "DEACTIVATED" : m.status}
                        </span>
                      </td>
                      <td className="px-3 py-2.5">
                        <span
                          className={`rounded px-1.5 py-0.5 text-[10px] font-semibold ${
                            m.renewalStatus === "UP_TO_DATE"
                              ? "text-emerald-700 bg-emerald-50"
                              : m.renewalStatus === "DUE_SOON"
                                ? "text-amber-800 bg-amber-50"
                                : m.renewalStatus === "OVERDUE"
                                  ? "text-red-700 bg-red-50"
                                  : "text-slate-700 bg-slate-100"
                          }`}
                        >
                          {m.renewalStatus}
                        </span>
                        <p className="text-[10px] text-[#697586] mt-0.5">
                          {m.validUntil ? m.validUntil.slice(0, 10) : "Lifetime"}
                        </p>
                      </td>
                      <td className="px-3 py-2.5">
                        <span className="font-mono text-[11px] text-[#202631]">
                          {m.documentSummary.verifiedDocs}/{m.documentSummary.totalDocs}
                        </span>
                        <p className="text-[10px] text-[#697586]">
                          {m.documentSummary.pendingDocs > 0 ? `${m.documentSummary.pendingDocs} pending` : "Verified"}
                        </p>
                      </td>
                      <td className="px-3 py-2.5 text-right whitespace-nowrap">
                        <button
                          type="button"
                          onClick={() => openMemberDetails(m.id)}
                          className="inline-flex items-center gap-1 rounded bg-[#3979D5] px-2.5 py-1 text-[11px] font-semibold text-white hover:bg-[#2D67BC]"
                        >
                          <Eye className="h-3 w-3" aria-hidden="true" />
                          <span>Profile &amp; History</span>
                        </button>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>

        {/* Pagination Footer */}
        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-[#E2E7EE] bg-[#F3F5F8] px-4 py-3 text-xs text-[#697586]">
          <p>
            Showing <strong>{members.length}</strong> of <strong>{meta.total}</strong> matching members
          </p>
          <div className="flex items-center gap-1">
            <button
              type="button"
              disabled={page <= 1 || loading}
              onClick={() => setPage((p) => Math.max(1, p - 1))}
              className="inline-flex items-center gap-1 rounded border border-[#E2E7EE] bg-white px-2.5 py-1 font-semibold text-[#202631] hover:bg-[#E2E7EE] disabled:opacity-40"
            >
              <ChevronLeft className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Prev</span>
            </button>
            <span className="px-2 font-mono text-xs font-semibold text-[#202631]">
              Page {page} of {meta.totalPages}
            </span>
            <button
              type="button"
              disabled={page >= meta.totalPages || loading}
              onClick={() => setPage((p) => Math.min(meta.totalPages, p + 1))}
              className="inline-flex items-center gap-1 rounded border border-[#E2E7EE] bg-white px-2.5 py-1 font-semibold text-[#202631] hover:bg-[#E2E7EE] disabled:opacity-40"
            >
              <span>Next</span>
              <ChevronRight className="h-3.5 w-3.5" aria-hidden="true" />
            </button>
          </div>
        </div>
      </div>

      {/* Slide-over Profile, Edit, History, Document, Payment & Audit Drawer */}
      <MemberDetailDrawer
        member={selectedMember}
        isOpen={drawerOpen}
        onClose={() => setDrawerOpen(false)}
        canEdit={canEdit}
        canDelete={canDelete}
        canExport={canExport}
        onTriggerAction={handleTriggerAction}
        onRefresh={() => {
          if (selectedMember) openMemberDetails(selectedMember.id);
          fetchMembers();
        }}
        categories={meta.categories}
      />

      {/* Bulk Import Modal */}
      <BulkImportModal
        isOpen={importOpen}
        onClose={() => setImportOpen(false)}
        onImportSuccess={() => fetchMembers()}
      />

      {/* Duplicate Member Detection Scanner Modal */}
      <DuplicateScannerModal
        isOpen={duplicateOpen}
        onClose={() => setDuplicateOpen(false)}
        onSelectMember={(id) => openMemberDetails(id)}
      />

      {/* Sensitive Action Confirmation Modal with mandatory reason requirement */}
      <ConfirmationModal
        isOpen={confirmOpen}
        onClose={() => {
          if (!confirmLoading) setConfirmOpen(false);
        }}
        config={confirmConfig}
        loading={confirmLoading}
        reason={confirmReason}
        onReasonChange={setConfirmReason}
      />
    </div>
  );
}
