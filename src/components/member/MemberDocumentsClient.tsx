"use client";

import { useState } from "react";
import {
  AlertCircle,
  Calendar,
  CheckCircle2,
  Clock,
  Download,
  Eye,
  FileText,
  FileUp,
  Loader2,
  RefreshCw,
  Upload,
  X,
  XCircle,
} from "lucide-react";
import { DOCUMENT_CATEGORIES, type DocumentItem } from "@/lib/documents/constants";

interface MemberCategoryItem {
  categoryCode: string;
  categoryLabel: string;
  description: string;
  hasExpiry: boolean;
  document: DocumentItem | null;
  isUploaded: boolean;
  status: "NOT_UPLOADED" | "PENDING" | "VERIFIED" | "REJECTED";
}

interface MemberDocumentsPayload {
  totalDocuments: number;
  latestCount: number;
  verifiedCount: number;
  pendingCount: number;
  rejectedCount: number;
  expiringCount: number;
  categories: MemberCategoryItem[];
  allDocuments: DocumentItem[];
  archivedVersions: DocumentItem[];
}

interface MemberDocumentsClientProps {
  initialData: MemberDocumentsPayload;
}

export function MemberDocumentsClient({ initialData }: MemberDocumentsClientProps) {
  const [data, setData] = useState<MemberDocumentsPayload>(initialData);
  const [loading, setLoading] = useState(false);

  // Modals
  const [uploadCategory, setUploadCategory] = useState<string | null>(null);
  const [replaceTargetDoc, setReplaceTargetDoc] = useState<DocumentItem | null>(null);
  const [previewDocId, setPreviewDocId] = useState<string | null>(null);

  // Upload/Replace Form states
  const [file, setFile] = useState<File | null>(null);
  const [expiresAt, setExpiresAt] = useState<string>("");
  const [submitting, setSubmitting] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [successToast, setSuccessToast] = useState<string | null>(null);

  async function refreshData() {
    try {
      setLoading(true);
      const res = await fetch("/api/v1/member/documents");
      if (!res.ok) throw new Error("Failed to load documents");
      const json = await res.json();
      setData(json.data);
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  }

  async function handleUploadSubmit(e: React.FormEvent) {
    e.preventDefault();
    setFormError(null);

    if (!file) {
      setFormError("Please select a file to upload.");
      return;
    }

    if (file.size > 5 * 1024 * 1024) {
      setFormError("File size must be 5 MB or less.");
      return;
    }

    try {
      setSubmitting(true);
      const fd = new FormData();
      fd.append("file", file);
      if (uploadCategory) fd.append("documentType", uploadCategory);
      if (expiresAt) fd.append("expiresAt", expiresAt);

      const res = await fetch("/api/v1/documents/upload", {
        method: "POST",
        body: fd,
      });

      const resData = await res.json();
      if (!res.ok) {
        throw new Error(resData.error?.message || "Failed to upload document");
      }

      setSuccessToast(`Document uploaded successfully and queued for official verification.`);
      setTimeout(() => setSuccessToast(null), 5000);
      setUploadCategory(null);
      setFile(null);
      setExpiresAt("");
      refreshData();
    } catch (err: unknown) {
      setFormError(err instanceof Error ? err.message : "An error occurred");
    } finally {
      setSubmitting(false);
    }
  }

  async function handleReplaceSubmit(e: React.FormEvent) {
    e.preventDefault();
    setFormError(null);

    if (!file || !replaceTargetDoc) {
      setFormError("Please select a replacement file.");
      return;
    }

    if (file.size > 5 * 1024 * 1024) {
      setFormError("File size must be 5 MB or less.");
      return;
    }

    try {
      setSubmitting(true);
      const fd = new FormData();
      fd.append("file", file);
      if (expiresAt) fd.append("expiresAt", expiresAt);

      const res = await fetch(`/api/v1/documents/${replaceTargetDoc.id}/replace`, {
        method: "POST",
        body: fd,
      });

      const resData = await res.json();
      if (!res.ok) {
        throw new Error(resData.error?.message || "Failed to replace document");
      }

      setSuccessToast(`Replacement version uploaded successfully. Previous version archived.`);
      setTimeout(() => setSuccessToast(null), 5000);
      setReplaceTargetDoc(null);
      setFile(null);
      setExpiresAt("");
      refreshData();
    } catch (err: unknown) {
      setFormError(err instanceof Error ? err.message : "An error occurred");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="space-y-6">
      {/* Toast Notification */}
      {successToast ? (
        <div className="flex items-center justify-between rounded-lg border border-emerald-300 bg-emerald-50 p-4 text-xs font-semibold text-emerald-900 shadow-sm">
          <div className="flex items-center gap-2">
            <CheckCircle2 className="h-4 w-4 text-emerald-700 shrink-0" />
            <span>{successToast}</span>
          </div>
          <button
            type="button"
            onClick={() => setSuccessToast(null)}
            className="text-emerald-700 hover:text-emerald-950"
          >
            Dismiss
          </button>
        </div>
      ) : null}

      {/* Top Metrics Cards */}
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        <div className="rounded-lg border border-[#E2E7EE] bg-white p-4 shadow-sm">
          <p className="text-[11px] font-semibold tracking-wider text-[#697586] uppercase">
            Active Documents
          </p>
          <p className="mt-1 tracking-tight text-2xl font-bold text-[#202631]">
            {data?.latestCount ?? 0}
          </p>
          <p className="mt-0.5 text-[11px] text-[#697586]">Total certificates &amp; proofs</p>
        </div>

        <div className="rounded-lg border border-emerald-200 bg-emerald-50/50 p-4 shadow-sm">
          <p className="text-[11px] font-semibold tracking-wider text-emerald-900 uppercase">
            Verified
          </p>
          <p className="mt-1 tracking-tight text-2xl font-bold text-emerald-900">
            {data?.verifiedCount ?? 0}
          </p>
          <p className="mt-0.5 text-[11px] text-emerald-700">Official approval active</p>
        </div>

        <div className="rounded-lg border border-amber-200 bg-amber-50/50 p-4 shadow-sm">
          <p className="text-[11px] font-semibold tracking-wider text-amber-900 uppercase">
            Under Review
          </p>
          <p className="mt-1 tracking-tight text-2xl font-bold text-amber-900">
            {data?.pendingCount ?? 0}
          </p>
          <p className="mt-0.5 text-[11px] text-amber-700">Awaiting officer verification</p>
        </div>

        <div className="rounded-lg border border-rose-200 bg-rose-50/50 p-4 shadow-sm">
          <p className="text-[11px] font-semibold tracking-wider text-rose-900 uppercase">
            Action Required
          </p>
          <p className="mt-1 tracking-tight text-2xl font-bold text-rose-900">
            {(data?.rejectedCount ?? 0) + (data?.expiringCount ?? 0)}
          </p>
          <p className="mt-0.5 text-[11px] text-rose-700">Rejected or expiring records</p>
        </div>
      </div>

      {/* Main Categories Grid */}
      <div className="rounded-lg border border-[#E2E7EE] bg-white p-6 shadow-sm">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#E2E7EE] pb-4">
          <div>
            <h2 className="tracking-tight text-lg font-bold text-[#202631]">
              Document Verification Dossier
            </h2>
            <p className="text-xs text-[#697586]">
              Required and optional association credentials, state bar council certificates, and identity records.
            </p>
          </div>

          <button
            type="button"
            onClick={refreshData}
            className="inline-flex items-center gap-1.5 rounded border border-[#E2E7EE] bg-white px-3 py-1.5 text-xs font-semibold text-[#202631] hover:bg-[#EAF1FC]/50"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${loading ? "animate-spin" : ""}`} />
            <span>Refresh</span>
          </button>
        </div>

        <div className="mt-6 grid gap-4 sm:grid-cols-2">
          {data?.categories?.map((cat: MemberCategoryItem) => {
            const doc = cat.document;
            const isUploaded = cat.isUploaded;
            const status = cat.status;
            const isRejected = status === "REJECTED";
            const isVerified = status === "VERIFIED";
            const isPending = status === "PENDING";
            const isExpiring = doc?.expiryInfo?.status === "EXPIRING_SOON" || doc?.expiryInfo?.status === "EXPIRED";

            return (
              <div
                key={cat.categoryCode}
                className={`flex flex-col justify-between rounded-lg border p-4 transition ${
                  isRejected
                    ? "border-rose-300 bg-rose-50/30 ring-1 ring-rose-200"
                    : isExpiring
                    ? "border-amber-300 bg-amber-50/30"
                    : isVerified
                    ? "border-emerald-200 bg-emerald-50/20"
                    : "border-[#E2E7EE] bg-white hover:border-[#E2E7EE]"
                }`}
              >
                <div>
                  {/* Category Header */}
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <div className="flex h-8 w-8 items-center justify-center rounded bg-[#202631]/10 text-[#202631]">
                        <FileText className="h-4 w-4" />
                      </div>
                      <div>
                        <h3 className="font-semibold text-xs text-[#202631]">{cat.categoryLabel}</h3>
                        <p className="text-[11px] text-[#697586] line-clamp-1">{cat.description}</p>
                      </div>
                    </div>

                    {/* Status Badge */}
                    {isVerified ? (
                      <span className="inline-flex items-center gap-1 rounded-full bg-emerald-100 px-2.5 py-0.5 text-[10px] font-semibold text-emerald-800 shrink-0">
                        <CheckCircle2 className="h-3 w-3 text-emerald-600" />
                        <span>Verified</span>
                      </span>
                    ) : isRejected ? (
                      <span className="inline-flex items-center gap-1 rounded-full bg-rose-100 px-2.5 py-0.5 text-[10px] font-semibold text-rose-800 shrink-0">
                        <XCircle className="h-3 w-3 text-rose-600" />
                        <span>Rejected</span>
                      </span>
                    ) : isPending ? (
                      <span className="inline-flex items-center gap-1 rounded-full bg-amber-100 px-2.5 py-0.5 text-[10px] font-semibold text-amber-800 shrink-0">
                        <Clock className="h-3 w-3 text-amber-600" />
                        <span>Under Review</span>
                      </span>
                    ) : (
                      <span className="inline-flex items-center gap-1 rounded-full bg-gray-100 px-2.5 py-0.5 text-[10px] font-semibold text-[#697586] shrink-0">
                        <span>Not Uploaded</span>
                      </span>
                    )}
                  </div>

                  {/* Rejection Alert Callout */}
                  {isRejected && doc?.rejectionReason ? (
                    <div className="mt-3 rounded-md border border-rose-200 bg-rose-50 p-2.5 text-xs text-rose-900">
                      <p className="font-bold flex items-center gap-1 text-rose-800">
                        <AlertCircle className="h-3.5 w-3.5" />
                        <span>Official Rejection Feedback:</span>
                      </p>
                      <p className="mt-0.5 text-[11px] leading-relaxed text-rose-700">
                        {doc.rejectionReason}
                      </p>
                    </div>
                  ) : null}

                  {/* Expiry Warning Callout */}
                  {isExpiring && doc?.expiryInfo ? (
                    <div className="mt-3 rounded-md border border-amber-200 bg-amber-50 p-2 text-xs text-amber-900">
                      <p className="font-semibold text-amber-800 flex items-center gap-1">
                        <Clock className="h-3.5 w-3.5" />
                        <span>{doc.expiryInfo.label}</span>
                      </p>
                      <p className="text-[11px] text-amber-700">
                        Expiration date: {doc.expiresAt ? new Date(doc.expiresAt).toLocaleDateString() : "N/A"}
                      </p>
                    </div>
                  ) : null}

                  {/* Uploaded File Info */}
                  {isUploaded && doc ? (
                    <div className="mt-3 rounded bg-[#F3F5F8] p-2 text-xs text-[#697586]">
                      <div className="flex items-center justify-between">
                        <span className="font-mono text-[11px] font-semibold text-[#202631] truncate max-w-[200px]">
                          {doc.fileName}
                        </span>
                        <span className="rounded bg-blue-100 px-1.5 py-0.2 text-[10px] font-bold text-blue-800">
                          v{doc.version}
                        </span>
                      </div>
                      <div className="mt-1 flex items-center justify-between text-[10px]">
                        <span>{(doc.sizeBytes / 1024).toFixed(1)} KB</span>
                        <span>{new Date(doc.createdAt).toLocaleDateString()}</span>
                      </div>
                    </div>
                  ) : null}
                </div>

                {/* Card Actions */}
                <div className="mt-4 flex items-center justify-between gap-2 border-t border-[#E2E7EE] pt-3 text-xs">
                  {isUploaded && doc ? (
                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => setPreviewDocId(doc.id)}
                        className="inline-flex items-center gap-1 rounded border border-[#E2E7EE] bg-white px-2.5 py-1 text-xs font-semibold text-[#202631] hover:bg-[#EAF1FC]/50"
                      >
                        <Eye className="h-3 w-3" />
                        <span>Preview</span>
                      </button>
                      <a
                        href={`/api/v1/documents/${doc.id}/download`}
                        download={doc.fileName}
                        className="inline-flex items-center gap-1 rounded border border-[#E2E7EE] bg-white px-2.5 py-1 text-xs font-semibold text-[#202631] hover:bg-[#EAF1FC]/50"
                      >
                        <Download className="h-3 w-3" />
                        <span>Download</span>
                      </a>
                    </div>
                  ) : (
                    <span className="text-[11px] text-[#697586]">Pending submission</span>
                  )}

                  {/* Primary Action Button */}
                  {isRejected || isExpiring ? (
                    <button
                      type="button"
                      onClick={() => {
                        setReplaceTargetDoc(doc);
                        setFile(null);
                        setExpiresAt(doc?.expiresAt ? new Date(doc.expiresAt).toISOString().split("T")[0] : "");
                      }}
                      className="inline-flex items-center gap-1 rounded bg-rose-700 px-3 py-1.5 text-xs font-semibold text-white hover:bg-rose-800"
                    >
                      <FileUp className="h-3 w-3" />
                      <span>{isRejected ? "Replace & Resubmit" : "Upload Renewal"}</span>
                    </button>
                  ) : isUploaded ? (
                    <button
                      type="button"
                      onClick={() => {
                        setReplaceTargetDoc(doc);
                        setFile(null);
                        setExpiresAt(doc?.expiresAt ? new Date(doc.expiresAt).toISOString().split("T")[0] : "");
                      }}
                      className="inline-flex items-center gap-1 rounded border border-[#E2E7EE] bg-white px-2.5 py-1 text-xs font-semibold text-[#697586] hover:bg-[#EAF1FC]/50"
                    >
                      <FileUp className="h-3 w-3" />
                      <span>Update</span>
                    </button>
                  ) : (
                    <button
                      type="button"
                      onClick={() => {
                        setUploadCategory(cat.categoryCode);
                        setFile(null);
                        setExpiresAt("");
                      }}
                      className="inline-flex items-center gap-1 rounded bg-[#3979D5] px-3 py-1.5 text-xs font-semibold text-white hover:bg-[#2D67BC]"
                    >
                      <Upload className="h-3 w-3" />
                      <span>Upload Document</span>
                    </button>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* Upload New Document Modal */}
      {uploadCategory ? (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4 backdrop-blur-sm"
        >
          <div className="w-full max-w-lg overflow-hidden rounded-xl border border-[#E2E7EE] bg-white shadow-2xl">
            <div className="flex items-center justify-between border-b border-[#E2E7EE] bg-[#F3F5F8] px-6 py-4">
              <div className="flex items-center gap-2">
                <FileText className="h-5 w-5 text-[#202631]" />
                <h3 className="tracking-tight text-base font-bold text-[#202631]">
                  Upload Document: {DOCUMENT_CATEGORIES.find((c) => c.code === uploadCategory)?.label}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setUploadCategory(null)}
                className="rounded p-1 text-[#697586] hover:bg-[#E2E7EE]"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <form onSubmit={handleUploadSubmit} className="p-6">
              {formError ? (
                <div className="mb-4 rounded-lg border border-red-200 bg-red-50 p-3 text-xs text-red-800">
                  {formError}
                </div>
              ) : null}

              <div className="rounded-lg border-2 border-dashed border-[#E2E7EE] p-6 text-center hover:border-[#202631]">
                <Upload className="mx-auto h-8 w-8 text-[#697586]" />
                <p className="mt-2 text-xs font-semibold text-[#202631]">
                  {file ? file.name : "Select document file"}
                </p>
                <p className="mt-1 text-[11px] text-[#697586]">
                  Supported formats: PDF, JPEG, PNG, WebP (Max: 5 MB)
                </p>
                <input
                  type="file"
                  required
                  accept=".pdf,.jpg,.jpeg,.png,.webp,application/pdf,image/jpeg,image/png,image/webp"
                  onChange={(e) => setFile(e.target.files?.[0] || null)}
                  className="mt-3 block w-full text-xs text-[#697586] file:mr-3 file:rounded-md file:border-0 file:bg-[#202631] file:px-3 file:py-1.5 file:text-xs file:font-semibold file:text-white"
                />
              </div>

              {DOCUMENT_CATEGORIES.find((c) => c.code === uploadCategory)?.hasExpiry ? (
                <div className="mt-4">
                  <label htmlFor="expDate" className="flex items-center gap-1 text-xs font-semibold text-[#202631]">
                    <Calendar className="h-3.5 w-3.5 text-[#697586]" />
                    <span>Validity / Expiration Date (If applicable)</span>
                  </label>
                  <input
                    id="expDate"
                    type="date"
                    value={expiresAt}
                    onChange={(e) => setExpiresAt(e.target.value)}
                    className="mt-1 w-full rounded border border-[#E2E7EE] p-2 text-xs text-[#202631]"
                  />
                </div>
              ) : null}

              <div className="mt-6 flex justify-end gap-2 border-t border-[#E2E7EE] pt-4">
                <button
                  type="button"
                  onClick={() => setUploadCategory(null)}
                  disabled={submitting}
                  className="rounded border border-[#E2E7EE] bg-white px-4 py-2 text-xs font-semibold text-[#697586]"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={submitting}
                  className="inline-flex items-center gap-1.5 rounded bg-[#3979D5] px-4 py-2 text-xs font-semibold text-white hover:bg-[#2D67BC]"
                >
                  {submitting ? (
                    <>
                      <Loader2 className="h-3.5 w-3.5 animate-spin" />
                      <span>Uploading...</span>
                    </>
                  ) : (
                    <>
                      <Upload className="h-3.5 w-3.5" />
                      <span>Upload &amp; Submit</span>
                    </>
                  )}
                </button>
              </div>
            </form>
          </div>
        </div>
      ) : null}

      {/* Replace / Resubmit Modal */}
      {replaceTargetDoc ? (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4 backdrop-blur-sm"
        >
          <div className="w-full max-w-lg overflow-hidden rounded-xl border border-[#E2E7EE] bg-white shadow-2xl">
            <div className="flex items-center justify-between border-b border-[#E2E7EE] bg-[#F3F5F8] px-6 py-4">
              <div className="flex items-center gap-2">
                <FileUp className="h-5 w-5 text-[#202631]" />
                <h3 className="tracking-tight text-base font-bold text-[#202631]">
                  Replace / Resubmit Document (v{replaceTargetDoc.version + 1})
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setReplaceTargetDoc(null)}
                className="rounded p-1 text-[#697586] hover:bg-[#E2E7EE]"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <form onSubmit={handleReplaceSubmit} className="p-6">
              {formError ? (
                <div className="mb-4 rounded-lg border border-red-200 bg-red-50 p-3 text-xs text-red-800">
                  {formError}
                </div>
              ) : null}

              {replaceTargetDoc.rejectionReason ? (
                <div className="mb-4 rounded-lg border border-rose-200 bg-rose-50 p-3 text-xs text-rose-900">
                  <p className="font-semibold">Rejection Note to Address:</p>
                  <p className="mt-0.5 text-rose-700">{replaceTargetDoc.rejectionReason}</p>
                </div>
              ) : null}

              <div className="rounded-lg border-2 border-dashed border-[#E2E7EE] p-6 text-center hover:border-[#202631]">
                <Upload className="mx-auto h-8 w-8 text-[#697586]" />
                <p className="mt-2 text-xs font-semibold text-[#202631]">
                  {file ? file.name : "Select replacement file"}
                </p>
                <p className="mt-1 text-[11px] text-[#697586]">
                  Allowed formats: PDF, JPEG, PNG, WebP (Max: 5 MB)
                </p>
                <input
                  type="file"
                  required
                  accept=".pdf,.jpg,.jpeg,.png,.webp,application/pdf,image/jpeg,image/png,image/webp"
                  onChange={(e) => setFile(e.target.files?.[0] || null)}
                  className="mt-3 block w-full text-xs text-[#697586] file:mr-3 file:rounded-md file:border-0 file:bg-[#202631] file:px-3 file:py-1.5 file:text-xs file:font-semibold file:text-white"
                />
              </div>

              <div className="mt-4">
                <label htmlFor="repExpDate" className="flex items-center gap-1 text-xs font-semibold text-[#202631]">
                  <Calendar className="h-3.5 w-3.5 text-[#697586]" />
                  <span>New Validity / Expiration Date (If applicable)</span>
                </label>
                <input
                  id="repExpDate"
                  type="date"
                  value={expiresAt}
                  onChange={(e) => setExpiresAt(e.target.value)}
                  className="mt-1 w-full rounded border border-[#E2E7EE] p-2 text-xs text-[#202631]"
                />
              </div>

              <div className="mt-6 flex justify-end gap-2 border-t border-[#E2E7EE] pt-4">
                <button
                  type="button"
                  onClick={() => setReplaceTargetDoc(null)}
                  disabled={submitting}
                  className="rounded border border-[#E2E7EE] bg-white px-4 py-2 text-xs font-semibold text-[#697586]"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={submitting}
                  className="inline-flex items-center gap-1.5 rounded bg-[#3979D5] px-4 py-2 text-xs font-semibold text-white hover:bg-[#2D67BC]"
                >
                  {submitting ? (
                    <>
                      <Loader2 className="h-3.5 w-3.5 animate-spin" />
                      <span>Resubmitting...</span>
                    </>
                  ) : (
                    <>
                      <FileUp className="h-3.5 w-3.5" />
                      <span>Upload &amp; Resubmit</span>
                    </>
                  )}
                </button>
              </div>
            </form>
          </div>
        </div>
      ) : null}

      {/* Secure Preview Modal */}
      {previewDocId ? (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4 backdrop-blur-sm"
        >
          <div className="flex h-[85vh] w-full max-w-4xl flex-col overflow-hidden rounded-xl border border-[#E2E7EE] bg-white shadow-2xl">
            <div className="flex items-center justify-between border-b border-[#E2E7EE] bg-[#F3F5F8] px-6 py-4">
              <h3 className="tracking-tight text-base font-bold text-[#202631]">
                Document Preview
              </h3>
              <div className="flex items-center gap-2">
                <a
                  href={`/api/v1/documents/${previewDocId}/download`}
                  download
                  className="inline-flex items-center gap-1.5 rounded border border-[#E2E7EE] bg-white px-3 py-1.5 text-xs font-semibold text-[#202631]"
                >
                  <Download className="h-3.5 w-3.5" />
                  <span>Download</span>
                </a>
                <button
                  type="button"
                  onClick={() => setPreviewDocId(null)}
                  className="rounded p-1 text-[#697586] hover:bg-[#E2E7EE]"
                >
                  <X className="h-5 w-5" />
                </button>
              </div>
            </div>

            <div className="flex-1 overflow-auto bg-[#1b2533] p-4 flex items-center justify-center">
              <iframe
                src={`/api/v1/documents/${previewDocId}/preview`}
                title="Preview"
                className="h-full w-full rounded border-0 bg-white"
              />
            </div>
          </div>
        </div>
      ) : null}
    </div>
  );
}
