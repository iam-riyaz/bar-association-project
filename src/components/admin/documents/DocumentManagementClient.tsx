"use client";

import { useCallback, useEffect, useState } from "react";
import {
  AlertCircle,
  Bell,
  CheckCircle2,
  Clock,
  Download,
  Eye,
  FileText,
  FileUp,
  History,
  Loader2,
  RefreshCw,
  Search,
  ShieldAlert,
  ShieldCheck,
  XCircle,
} from "lucide-react";
import { DOCUMENT_CATEGORIES, type DocumentItem } from "@/lib/documents/constants";
import { DocumentPreviewModal } from "./DocumentPreviewModal";
import { DocumentVerificationModal } from "./DocumentVerificationModal";
import { DocumentVersionHistoryModal } from "./DocumentVersionHistoryModal";
import { DocumentReplaceModal } from "./DocumentReplaceModal";

interface DocumentManagementClientProps {
  initialData: {
    documents: DocumentItem[];
    metrics: {
      totalLatest: number;
      pending: number;
      verified: number;
      rejected: number;
      expiringSoon: number;
      expired: number;
    };
  };
  initialMeta: {
    page: number;
    pageSize: number;
    total: number;
    totalPages: number;
  };
  canVerify: boolean;
}

export function DocumentManagementClient({
  initialData,
  initialMeta,
  canVerify,
}: DocumentManagementClientProps) {
  const [documents, setDocuments] = useState<DocumentItem[]>(initialData.documents);
  const [metrics, setMetrics] = useState(initialData.metrics);
  const [meta, setMeta] = useState(initialMeta);

  // Filter & Search states
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("");
  const [categoryFilter, setCategoryFilter] = useState("");
  const [expiryFilter, setExpiryFilter] = useState("");
  const [isLatestOnly, setIsLatestOnly] = useState(true);
  const [page, setPage] = useState(initialMeta.page);
  const [loading, setLoading] = useState(false);

  // Modal triggers
  const [previewDocId, setPreviewDocId] = useState<string | null>(null);
  const [verifyDoc, setVerifyDoc] = useState<DocumentItem | null>(null);
  const [historyDocId, setHistoryDocId] = useState<string | null>(null);
  const [replaceDoc, setReplaceDoc] = useState<DocumentItem | null>(null);

  // Reminders trigger state
  const [sendingReminders, setSendingReminders] = useState(false);
  const [reminderToast, setReminderToast] = useState<string | null>(null);

  const fetchDocuments = useCallback(
    async (targetPage = page) => {
      setLoading(true);
      try {
        const params = new URLSearchParams();
        params.set("page", String(targetPage));
        params.set("pageSize", "20");
        if (search.trim()) params.set("q", search.trim());
        if (statusFilter) params.set("verificationStatus", statusFilter);
        if (categoryFilter) params.set("documentType", categoryFilter);
        if (expiryFilter) params.set("expiryStatus", expiryFilter);
        params.set("isLatest", isLatestOnly ? "true" : "all");

        const res = await fetch(`/api/v1/admin/documents?${params.toString()}`);
        if (!res.ok) throw new Error("Failed to load documents");
        const json = await res.json();
        setDocuments(json.data.documents);
        setMetrics(json.data.metrics);
        setMeta(json.meta);
      } catch (err) {
        console.error(err);
      } finally {
        setLoading(false);
      }
    },
    [search, statusFilter, categoryFilter, expiryFilter, isLatestOnly, page]
  );

  useEffect(() => {
    const handler = setTimeout(() => {
      fetchDocuments(1);
      setPage(1);
    }, 250);
    return () => clearTimeout(handler);
  }, [search, statusFilter, categoryFilter, expiryFilter, isLatestOnly, fetchDocuments]);

  async function handleSendExpiryReminders() {
    try {
      setSendingReminders(true);
      const res = await fetch("/api/v1/admin/documents/expiry-reminders", {
        method: "POST",
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error?.message || "Failed to trigger reminders");

      setReminderToast(
        `Dispatched ${data.data.notificationsSent} in-app notification reminders for ${data.data.totalScanned} expiring/expired documents.`
      );
      setTimeout(() => setReminderToast(null), 6000);
      fetchDocuments(page);
    } catch (err: unknown) {
      alert(`Error sending reminders: ${err instanceof Error ? err.message : "An error occurred"}`);
    } finally {
      setSendingReminders(false);
    }
  }

  function handleVerificationSuccess(updated: DocumentItem) {
    setDocuments((prev) => prev.map((d) => (d.id === updated.id ? { ...d, ...updated } : d)));
    fetchDocuments(page);
  }

  function handleReplacementSuccess() {
    fetchDocuments(page);
  }

  return (
    <div className="space-y-6">
      {/* Expiry Reminders Banner / Toast */}
      {reminderToast ? (
        <div className="flex items-center justify-between rounded-lg border border-emerald-300 bg-emerald-50 p-4 text-xs font-semibold text-emerald-900 shadow-sm">
          <div className="flex items-center gap-2">
            <CheckCircle2 className="h-4 w-4 text-emerald-700" />
            <span>{reminderToast}</span>
          </div>
          <button
            type="button"
            onClick={() => setReminderToast(null)}
            className="text-emerald-700 hover:text-emerald-950"
          >
            Dismiss
          </button>
        </div>
      ) : null}

      {/* Top Metrics Cards */}
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
        <div className="rounded-lg border border-[#E2E7EE] bg-white p-4 shadow-sm">
          <p className="text-[11px] font-semibold tracking-wider text-[#697586] uppercase">
            Total Registry
          </p>
          <p className="mt-1 tracking-tight text-2xl font-bold text-[#202631]">
            {metrics.totalLatest}
          </p>
          <p className="mt-0.5 text-[11px] text-[#697586]">Active document sets</p>
        </div>

        <div className="rounded-lg border border-amber-200 bg-amber-50/50 p-4 shadow-sm">
          <div className="flex items-center justify-between">
            <p className="text-[11px] font-semibold tracking-wider text-amber-900 uppercase">
              Pending Review
            </p>
            <Clock className="h-4 w-4 text-amber-600" />
          </div>
          <p className="mt-1 tracking-tight text-2xl font-bold text-amber-900">
            {metrics.pending}
          </p>
          <p className="mt-0.5 text-[11px] text-amber-700">Awaiting official action</p>
        </div>

        <div className="rounded-lg border border-emerald-200 bg-emerald-50/50 p-4 shadow-sm">
          <div className="flex items-center justify-between">
            <p className="text-[11px] font-semibold tracking-wider text-emerald-900 uppercase">
              Verified
            </p>
            <ShieldCheck className="h-4 w-4 text-emerald-600" />
          </div>
          <p className="mt-1 tracking-tight text-2xl font-bold text-emerald-900">
            {metrics.verified}
          </p>
          <p className="mt-0.5 text-[11px] text-emerald-700">Authenticated &amp; approved</p>
        </div>

        <div className="rounded-lg border border-rose-200 bg-rose-50/50 p-4 shadow-sm">
          <div className="flex items-center justify-between">
            <p className="text-[11px] font-semibold tracking-wider text-rose-900 uppercase">
              Rejected
            </p>
            <XCircle className="h-4 w-4 text-rose-600" />
          </div>
          <p className="mt-1 tracking-tight text-2xl font-bold text-rose-900">
            {metrics.rejected}
          </p>
          <p className="mt-0.5 text-[11px] text-rose-700">Needs resubmission</p>
        </div>

        <div className="rounded-lg border border-amber-300 bg-amber-100/50 p-4 shadow-sm">
          <div className="flex items-center justify-between">
            <p className="text-[11px] font-semibold tracking-wider text-amber-900 uppercase">
              Expiring Soon
            </p>
            <AlertCircle className="h-4 w-4 text-amber-700" />
          </div>
          <p className="mt-1 tracking-tight text-2xl font-bold text-amber-900">
            {metrics.expiringSoon}
          </p>
          <p className="mt-0.5 text-[11px] text-amber-800">&le; 30 days remaining</p>
        </div>

        <div className="rounded-lg border border-red-300 bg-red-100/50 p-4 shadow-sm">
          <div className="flex items-center justify-between">
            <p className="text-[11px] font-semibold tracking-wider text-red-900 uppercase">
              Expired
            </p>
            <ShieldAlert className="h-4 w-4 text-red-700" />
          </div>
          <p className="mt-1 tracking-tight text-2xl font-bold text-red-900">
            {metrics.expired}
          </p>
          <p className="mt-0.5 text-[11px] text-red-800">Requires renewal upload</p>
        </div>
      </div>

      {/* Action Bar & Search/Filters */}
      <div className="rounded-lg border border-[#E2E7EE] bg-white p-5 shadow-sm">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#E2E7EE] pb-4">
          <div className="relative flex-1 min-w-[260px] max-w-md">
            <Search className="absolute left-3 top-2.5 h-4 w-4 text-[#697586]" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search by advocate name, membership #, or file..."
              className="w-full rounded-md border border-[#E2E7EE] pl-9 pr-3 py-2 text-xs text-[#202631] focus:border-[#202631] focus:ring-1 focus:ring-[#202631]"
            />
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {canVerify ? (
              <button
                type="button"
                onClick={handleSendExpiryReminders}
                disabled={sendingReminders}
                className="inline-flex items-center gap-1.5 rounded bg-[#3979D5] px-3.5 py-2 text-xs font-semibold text-white hover:bg-[#2D67BC] disabled:opacity-50"
              >
                {sendingReminders ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                ) : (
                  <Bell className="h-3.5 w-3.5 text-[#3979D5]" />
                )}
                <span>Send Expiry Reminders</span>
              </button>
            ) : null}

            <button
              type="button"
              onClick={() => fetchDocuments(page)}
              className="inline-flex items-center gap-1 rounded border border-[#E2E7EE] bg-white px-3 py-2 text-xs font-semibold text-[#202631] hover:bg-[#EAF1FC]/50"
            >
              <RefreshCw className={`h-3.5 w-3.5 ${loading ? "animate-spin" : ""}`} />
              <span>Refresh</span>
            </button>
          </div>
        </div>

        {/* Filter Controls Row */}
        <div className="mt-4 flex flex-wrap items-center gap-3 text-xs">
          <div>
            <label className="text-[11px] font-semibold text-[#697586]">Status:</label>
            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
              className="ml-1 rounded border border-[#E2E7EE] bg-white px-2.5 py-1 text-xs text-[#202631]"
            >
              <option value="">All Statuses</option>
              <option value="PENDING">Pending Review</option>
              <option value="VERIFIED">Verified &amp; Approved</option>
              <option value="REJECTED">Rejected</option>
            </select>
          </div>

          <div>
            <label className="text-[11px] font-semibold text-[#697586]">Category:</label>
            <select
              value={categoryFilter}
              onChange={(e) => setCategoryFilter(e.target.value)}
              className="ml-1 max-w-[220px] rounded border border-[#E2E7EE] bg-white px-2.5 py-1 text-xs text-[#202631]"
            >
              <option value="">All Categories (10)</option>
              {DOCUMENT_CATEGORIES.map((cat) => (
                <option key={cat.code} value={cat.code}>
                  {cat.label}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="text-[11px] font-semibold text-[#697586]">Expiry Status:</label>
            <select
              value={expiryFilter}
              onChange={(e) => setExpiryFilter(e.target.value)}
              className="ml-1 rounded border border-[#E2E7EE] bg-white px-2.5 py-1 text-xs text-[#202631]"
            >
              <option value="">All Records</option>
              <option value="VALID">Valid</option>
              <option value="EXPIRING_SOON">Expiring Soon (&le; 30d)</option>
              <option value="EXPIRED">Expired</option>
            </select>
          </div>

          <label className="flex items-center gap-1.5 cursor-pointer ml-auto font-medium text-[#202631]">
            <input
              type="checkbox"
              checked={isLatestOnly}
              onChange={(e) => setIsLatestOnly(e.target.checked)}
              className="rounded border-[#E2E7EE] text-[#202631] focus:ring-[#202631]"
            />
            <span>Show Only Latest Versions</span>
          </label>
        </div>
      </div>

      {/* Main Documents Table */}
      <div className="overflow-hidden rounded-lg border border-[#E2E7EE] bg-white shadow-sm">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="border-b border-[#E2E7EE] bg-[#F3F5F8] text-[11px] font-bold tracking-wider text-[#697586] uppercase">
              <tr>
                <th className="px-4 py-3">Document Title &amp; File</th>
                <th className="px-4 py-3">Advocate / Applicant</th>
                <th className="px-4 py-3">Category</th>
                <th className="px-4 py-3">Version</th>
                <th className="px-4 py-3">Status</th>
                <th className="px-4 py-3">Validity &amp; Expiry</th>
                <th className="px-4 py-3 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E2E7EE]">
              {loading && !documents.length ? (
                <tr>
                  <td colSpan={7} className="py-12 text-center text-[#697586]">
                    <Loader2 className="mx-auto h-6 w-6 animate-spin text-[#3979D5]" />
                    <p className="mt-2 text-xs">Loading document repository...</p>
                  </td>
                </tr>
              ) : !documents.length ? (
                <tr>
                  <td colSpan={7} className="py-12 text-center text-[#697586]">
                    <FileText className="mx-auto h-8 w-8 text-[#E2E7EE]" />
                    <p className="mt-2 font-semibold">No documents found matching the filters</p>
                    <p className="text-[11px] text-[#697586]">Try resetting search or filters</p>
                  </td>
                </tr>
              ) : (
                documents.map((doc) => {
                  const isPdf = doc.mimeType === "application/pdf";
                  const isImage = doc.mimeType?.startsWith("image/");

                  return (
                    <tr key={doc.id} className="hover:bg-[#EAF1FC]/50 transition">
                      {/* Document Title & File */}
                      <td className="px-4 py-3">
                        <div className="flex items-center gap-2.5">
                          <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded bg-[#202631]/10 text-[#202631]">
                            <FileText className="h-4 w-4" />
                          </div>
                          <div>
                            <button
                              type="button"
                              onClick={() => setPreviewDocId(doc.id)}
                              className="font-semibold text-[#202631] hover:underline text-left"
                            >
                              {doc.title || doc.fileName}
                            </button>
                            <div className="flex items-center gap-1.5 text-[11px] text-[#697586]">
                              <span className="font-mono">{doc.fileName}</span>
                              <span>•</span>
                              <span>{(doc.sizeBytes / 1024).toFixed(1)} KB</span>
                              <span className="rounded bg-gray-100 px-1 font-mono text-[9px] uppercase">
                                {isPdf ? "PDF" : isImage ? "IMG" : "DOC"}
                              </span>
                            </div>
                          </div>
                        </div>
                      </td>

                      {/* Advocate */}
                      <td className="px-4 py-3">
                        <p className="font-semibold text-[#202631]">
                          {doc.member?.fullName || doc.application?.fullName || "Unattached"}
                        </p>
                        <p className="text-[11px] text-[#697586]">
                          {doc.member?.membershipNumber
                            ? `Member: ${doc.member.membershipNumber}`
                            : doc.application?.applicationNumber
                            ? `App: ${doc.application.applicationNumber}`
                            : doc.member?.enrollmentNumber || ""}
                        </p>
                      </td>

                      {/* Category */}
                      <td className="px-4 py-3">
                        <span className="inline-block rounded-full bg-[#202631]/5 px-2.5 py-1 text-[11px] font-semibold text-[#202631]">
                          {doc.categoryLabel || doc.documentType}
                        </span>
                      </td>

                      {/* Version */}
                      <td className="px-4 py-3">
                        <button
                          type="button"
                          onClick={() => setHistoryDocId(doc.id)}
                          className="inline-flex items-center gap-1 rounded bg-blue-50 px-2 py-0.5 text-xs font-semibold text-blue-800 hover:bg-blue-100"
                        >
                          <History className="h-3 w-3" />
                          <span>v{doc.version}</span>
                        </button>
                      </td>

                      {/* Status */}
                      <td className="px-4 py-3">
                        {doc.verificationStatus === "VERIFIED" ? (
                          <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2.5 py-1 text-[11px] font-semibold text-emerald-800">
                            <CheckCircle2 className="h-3 w-3 text-emerald-600" />
                            <span>Verified</span>
                          </span>
                        ) : doc.verificationStatus === "REJECTED" ? (
                          <span
                            className="inline-flex items-center gap-1 rounded-full bg-rose-50 px-2.5 py-1 text-[11px] font-semibold text-rose-800"
                            title={doc.rejectionReason || "Rejected"}
                          >
                            <XCircle className="h-3 w-3 text-rose-600" />
                            <span>Rejected</span>
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1 rounded-full bg-amber-50 px-2.5 py-1 text-[11px] font-semibold text-amber-800">
                            <Clock className="h-3 w-3 text-amber-600" />
                            <span>Pending</span>
                          </span>
                        )}
                      </td>

                      {/* Expiry */}
                      <td className="px-4 py-3">
                        {doc.expiresAt ? (
                          <div>
                            <p className="font-medium text-[#202631]">
                              {new Date(doc.expiresAt).toLocaleDateString()}
                            </p>
                            <span
                              className={`text-[10px] font-semibold ${
                                doc.expiryInfo?.status === "EXPIRED"
                                  ? "text-red-700"
                                  : doc.expiryInfo?.status === "EXPIRING_SOON"
                                  ? "text-amber-700"
                                  : "text-emerald-700"
                              }`}
                            >
                              {doc.expiryInfo?.label}
                            </span>
                          </div>
                        ) : (
                          <span className="text-[#697586] text-[11px]">Permanent / No Expiry</span>
                        )}
                      </td>

                      {/* Actions */}
                      <td className="px-4 py-3 text-right">
                        <div className="flex items-center justify-end gap-1.5">
                          {/* Preview Button */}
                          <button
                            type="button"
                            onClick={() => setPreviewDocId(doc.id)}
                            title="Preview Document Securely"
                            className="rounded p-1 text-[#202631] hover:bg-[#EAF1FC]/50"
                          >
                            <Eye className="h-4 w-4" />
                          </button>

                          {/* Review/Verify Button */}
                          {canVerify ? (
                            <button
                              type="button"
                              onClick={() => setVerifyDoc(doc)}
                              title="Review / Approve / Reject"
                              className="rounded p-1 text-emerald-700 hover:bg-emerald-50"
                            >
                              <ShieldCheck className="h-4 w-4" />
                            </button>
                          ) : null}

                          {/* Replace Button */}
                          <button
                            type="button"
                            onClick={() => setReplaceDoc(doc)}
                            title="Replace / Resubmit Document"
                            className="rounded p-1 text-[#3979D5] hover:bg-[#EAF1FC]/50"
                          >
                            <FileUp className="h-4 w-4" />
                          </button>

                          {/* History Button */}
                          <button
                            type="button"
                            onClick={() => setHistoryDocId(doc.id)}
                            title="View Revision History"
                            className="rounded p-1 text-blue-700 hover:bg-blue-50"
                          >
                            <History className="h-4 w-4" />
                          </button>

                          {/* Direct Download Button */}
                          <a
                            href={`/api/v1/documents/${doc.id}/download`}
                            download={doc.fileName}
                            title="Download Document File"
                            className="rounded p-1 text-[#697586] hover:bg-[#EAF1FC]/50 hover:text-[#202631]"
                          >
                            <Download className="h-4 w-4" />
                          </a>
                        </div>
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
          <div>
            Showing {documents.length ? (meta.page - 1) * meta.pageSize + 1 : 0} to{" "}
            {Math.min(meta.page * meta.pageSize, meta.total)} of {meta.total} records
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              disabled={meta.page <= 1 || loading}
              onClick={() => {
                setPage((p) => Math.max(1, p - 1));
                fetchDocuments(meta.page - 1);
              }}
              className="rounded border border-[#E2E7EE] bg-white px-2.5 py-1 text-xs font-semibold text-[#202631] hover:bg-[#EAF1FC]/50 disabled:opacity-40"
            >
              Previous
            </button>
            <span>
              Page {meta.page} of {Math.max(1, meta.totalPages)}
            </span>
            <button
              type="button"
              disabled={meta.page >= meta.totalPages || loading}
              onClick={() => {
                setPage((p) => p + 1);
                fetchDocuments(meta.page + 1);
              }}
              className="rounded border border-[#E2E7EE] bg-white px-2.5 py-1 text-xs font-semibold text-[#202631] hover:bg-[#EAF1FC]/50 disabled:opacity-40"
            >
              Next
            </button>
          </div>
        </div>
      </div>

      {/* Modals */}
      {previewDocId ? (
        <DocumentPreviewModal
          documentId={previewDocId}
          onClose={() => setPreviewDocId(null)}
          onOpenVerify={(docToVerify) => setVerifyDoc(docToVerify)}
          canVerify={canVerify}
        />
      ) : null}

      {verifyDoc ? (
        <DocumentVerificationModal
          document={verifyDoc}
          onClose={() => setVerifyDoc(null)}
          onSuccess={handleVerificationSuccess}
        />
      ) : null}

      {historyDocId ? (
        <DocumentVersionHistoryModal
          documentId={historyDocId}
          onClose={() => setHistoryDocId(null)}
          onPreviewVersion={(verId) => setPreviewDocId(verId)}
        />
      ) : null}

      {replaceDoc ? (
        <DocumentReplaceModal
          document={replaceDoc}
          onClose={() => setReplaceDoc(null)}
          onSuccess={handleReplacementSuccess}
        />
      ) : null}
    </div>
  );
}
