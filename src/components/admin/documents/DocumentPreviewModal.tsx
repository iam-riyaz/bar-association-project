"use client";

import { useEffect, useState } from "react";
import { Download, FileText, Loader2, X, AlertCircle, CheckCircle2, Clock, XCircle } from "lucide-react";
import type { DocumentItem } from "@/lib/documents/constants";

interface DocumentPreviewModalProps {
  documentId: string | null;
  onClose: () => void;
  onOpenVerify?: (doc: DocumentItem) => void;
  canVerify?: boolean;
}

export function DocumentPreviewModal({
  documentId,
  onClose,
  onOpenVerify,
  canVerify,
}: DocumentPreviewModalProps) {
  const [doc, setDoc] = useState<DocumentItem | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!documentId) return;

    let mounted = true;
    setLoading(true);
    setError(null);

    fetch(`/api/v1/admin/documents/${documentId}`)
      .then(async (res) => {
        if (!res.ok) throw new Error("Failed to load document details");
        return res.json();
      })
      .then((data) => {
        if (mounted) {
          setDoc(data.data);
          setLoading(false);
        }
      })
      .catch((err) => {
        if (mounted) {
          setError(err.message);
          setLoading(false);
        }
      });

    return () => {
      mounted = false;
    };
  }, [documentId]);

  if (!documentId) return null;

  const isPdf = doc?.mimeType === "application/pdf";
  const isImage = doc?.mimeType?.startsWith("image/");
  const previewUrl = `/api/v1/documents/${documentId}/preview`;
  const downloadUrl = `/api/v1/documents/${documentId}/download`;

  return (
    <div
      role="dialog"
      aria-modal="true"
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4 backdrop-blur-sm sm:p-6"
    >
      <div className="flex h-[90vh] w-full max-w-5xl flex-col overflow-hidden rounded-xl border border-[#E2E7EE] bg-white shadow-2xl">
        {/* Header */}
        <div className="flex items-center justify-between border-b border-[#E2E7EE] bg-[#F3F5F8] px-6 py-4">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-[#202631] text-white">
              <FileText className="h-5 w-5" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h3 className="tracking-tight text-lg font-bold text-[#202631]">
                  {doc?.title || doc?.fileName || "Document Preview"}
                </h3>
                {doc?.version ? (
                  <span className="rounded bg-blue-100 px-2 py-0.5 text-xs font-semibold text-blue-800">
                    v{doc.version}
                  </span>
                ) : null}
              </div>
              <p className="text-xs text-[#697586]">
                {doc?.categoryLabel || doc?.documentType} • {doc?.member?.fullName || doc?.application?.fullName || "Association Document"}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <a
              href={downloadUrl}
              download={doc?.fileName}
              className="inline-flex items-center gap-1.5 rounded border border-[#E2E7EE] bg-white px-3 py-1.5 text-xs font-semibold text-[#202631] hover:bg-[#EAF1FC]/50"
            >
              <Download className="h-3.5 w-3.5" />
              <span>Download</span>
            </a>
            {canVerify && doc?.verificationStatus === "PENDING" && onOpenVerify ? (
              <button
                type="button"
                onClick={() => {
                  onClose();
                  onOpenVerify(doc);
                }}
                className="inline-flex items-center gap-1.5 rounded bg-emerald-700 px-3 py-1.5 text-xs font-semibold text-white hover:bg-emerald-800"
              >
                <CheckCircle2 className="h-3.5 w-3.5" />
                <span>Review / Verify</span>
              </button>
            ) : null}
            <button
              type="button"
              onClick={onClose}
              className="rounded-lg p-1.5 text-[#697586] hover:bg-[#E2E7EE] hover:text-[#202631]"
            >
              <X className="h-5 w-5" />
            </button>
          </div>
        </div>

        {/* Content Body */}
        <div className="grid flex-1 grid-cols-1 overflow-hidden lg:grid-cols-4">
          {/* Main Viewer (3 Cols) */}
          <div className="relative flex items-center justify-center overflow-auto bg-[#1b2533] p-4 lg:col-span-3">
            {loading ? (
              <div className="flex flex-col items-center gap-2 text-white">
                <Loader2 className="h-8 w-8 animate-spin text-[#3979D5]" />
                <p className="text-sm">Loading secure document preview...</p>
              </div>
            ) : error ? (
              <div className="rounded-lg border border-red-500/30 bg-red-950/60 p-6 text-center text-red-200">
                <AlertCircle className="mx-auto mb-2 h-8 w-8 text-red-400" />
                <p className="text-sm font-semibold">{error}</p>
                <p className="mt-1 text-xs text-red-300">You may try downloading the file directly.</p>
              </div>
            ) : isPdf ? (
              <iframe
                src={`${previewUrl}#toolbar=1&navpanes=0`}
                title={doc?.fileName || "PDF Preview"}
                className="h-full w-full rounded border-0 bg-white"
              />
            ) : isImage ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img
                src={previewUrl}
                alt={doc?.fileName || "Document Image"}
                className="max-h-full max-w-full rounded object-contain shadow-lg"
              />
            ) : (
              <div className="flex flex-col items-center gap-3 text-center text-white">
                <FileText className="h-16 w-16 text-[#3979D5]" />
                <p className="text-sm font-medium">Binary / Structured document format</p>
                <a
                  href={downloadUrl}
                  className="rounded bg-[#3979D5] px-4 py-2 text-xs font-semibold text-white hover:bg-[#b59149]"
                >
                  Download File ({doc?.mimeType})
                </a>
              </div>
            )}
          </div>

          {/* Metadata Sidebar (1 Col) */}
          <div className="overflow-y-auto border-t border-[#E2E7EE] bg-white p-5 lg:border-t-0 lg:border-l">
            <h4 className="text-xs font-bold tracking-wider text-[#697586] uppercase">
              Verification Status
            </h4>

            <div className="mt-2">
              {doc?.verificationStatus === "VERIFIED" ? (
                <div className="flex items-center gap-2 rounded-lg bg-emerald-50 p-2.5 text-xs font-semibold text-emerald-800">
                  <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-600" />
                  <span>Verified &amp; Approved</span>
                </div>
              ) : doc?.verificationStatus === "REJECTED" ? (
                <div className="flex flex-col gap-1 rounded-lg bg-rose-50 p-2.5 text-xs text-rose-800">
                  <div className="flex items-center gap-1.5 font-semibold">
                    <XCircle className="h-4 w-4 shrink-0 text-rose-600" />
                    <span>Rejected</span>
                  </div>
                  {doc.rejectionReason ? (
                    <p className="mt-1 text-[11px] text-rose-700">
                      <strong>Reason:</strong> {doc.rejectionReason}
                    </p>
                  ) : null}
                </div>
              ) : (
                <div className="flex items-center gap-2 rounded-lg bg-amber-50 p-2.5 text-xs font-semibold text-amber-800">
                  <Clock className="h-4 w-4 shrink-0 text-amber-600" />
                  <span>Pending Official Review</span>
                </div>
              )}
            </div>

            {/* Document Details */}
            <div className="mt-5 space-y-3 text-xs">
              <div>
                <span className="text-[#697586]">Owner / Advocate:</span>
                <p className="font-semibold text-[#202631]">
                  {doc?.member?.fullName || doc?.application?.fullName || "N/A"}
                </p>
                {doc?.member?.membershipNumber ? (
                  <p className="text-[11px] text-[#697586]">
                    Membership No: {doc.member.membershipNumber}
                  </p>
                ) : null}
              </div>

              <div>
                <span className="text-[#697586]">Document Type:</span>
                <p className="font-semibold text-[#202631]">{doc?.categoryLabel || doc?.documentType}</p>
              </div>

              <div>
                <span className="text-[#697586]">Original File:</span>
                <p className="break-all font-mono text-[11px] text-[#202631]">{doc?.fileName}</p>
              </div>

              <div>
                <span className="text-[#697586]">File Size &amp; Format:</span>
                <p className="text-[#202631]">
                  {doc?.sizeBytes ? `${(doc.sizeBytes / 1024).toFixed(1)} KB` : "N/A"} • {doc?.mimeType}
                </p>
              </div>

              <div>
                <span className="text-[#697586]">Uploaded On:</span>
                <p className="text-[#202631]">
                  {doc?.createdAt ? new Date(doc.createdAt).toLocaleString() : "N/A"}
                </p>
                {doc?.uploader?.fullName ? (
                  <p className="text-[11px] text-[#697586]">By: {doc.uploader.fullName}</p>
                ) : null}
              </div>

              {doc?.expiresAt ? (
                <div>
                  <span className="text-[#697586]">Document Expiry:</span>
                  <p className="font-semibold text-[#202631]">
                    {new Date(doc.expiresAt).toLocaleDateString()}
                  </p>
                  <span
                    className={`mt-0.5 inline-block rounded px-1.5 py-0.5 text-[10px] font-semibold ${
                      doc.expiryInfo?.status === "EXPIRED"
                        ? "bg-rose-100 text-rose-800"
                        : doc.expiryInfo?.status === "EXPIRING_SOON"
                        ? "bg-amber-100 text-amber-800"
                        : "bg-emerald-100 text-emerald-800"
                    }`}
                  >
                    {doc.expiryInfo?.label}
                  </span>
                </div>
              ) : null}

              {doc?.verifiedBy ? (
                <div>
                  <span className="text-[#697586]">Reviewed By:</span>
                  <p className="font-semibold text-[#202631]">{doc.verifiedBy.fullName}</p>
                  <p className="text-[11px] text-[#697586]">
                    {doc.verifiedAt ? new Date(doc.verifiedAt).toLocaleString() : ""}
                  </p>
                  {doc.verificationNotes && doc.verificationStatus === "VERIFIED" ? (
                    <p className="mt-1 text-[11px] text-[#697586]">
                      <strong>Notes:</strong> {doc.verificationNotes}
                    </p>
                  ) : null}
                </div>
              ) : null}
            </div>

            {/* Version Notice */}
            {doc?.previousVersion ? (
              <div className="mt-5 rounded-lg border border-blue-200 bg-blue-50 p-2.5 text-xs text-blue-900">
                <p className="font-semibold">Replaced Previous v{doc.previousVersion.version}</p>
                <p className="mt-0.5 text-[11px] text-blue-700">
                  {doc.previousVersion.fileName} ({doc.previousVersion.verificationStatus})
                </p>
              </div>
            ) : null}
          </div>
        </div>
      </div>
    </div>
  );
}
