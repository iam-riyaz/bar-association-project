"use client";

import { useEffect, useState } from "react";
import { CheckCircle2, Clock, History, Loader2, X, XCircle, Eye, Download } from "lucide-react";
import type { DocumentItem } from "@/lib/documents/constants";

interface VersionHistoryPayload {
  documentId: string;
  documentType: string;
  categoryLabel: string;
  totalVersions: number;
  versions: DocumentItem[];
}

interface DocumentVersionHistoryModalProps {
  documentId: string | null;
  onClose: () => void;
  onPreviewVersion: (versionId: string) => void;
}

export function DocumentVersionHistoryModal({
  documentId,
  onClose,
  onPreviewVersion,
}: DocumentVersionHistoryModalProps) {
  const [data, setData] = useState<VersionHistoryPayload | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!documentId) return;

    let mounted = true;
    setLoading(true);
    setError(null);

    fetch(`/api/v1/documents/${documentId}/versions`)
      .then(async (res) => {
        if (!res.ok) throw new Error("Failed to load version history");
        return res.json();
      })
      .then((resData) => {
        if (mounted) {
          setData(resData.data);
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

  return (
    <div
      role="dialog"
      aria-modal="true"
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4 backdrop-blur-sm"
    >
      <div className="flex max-h-[85vh] w-full max-w-2xl flex-col overflow-hidden rounded-xl border border-[#E2E7EE] bg-white shadow-2xl">
        {/* Header */}
        <div className="flex items-center justify-between border-b border-[#E2E7EE] bg-[#F3F5F8] px-6 py-4">
          <div className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-[#202631] text-white">
              <History className="h-5 w-5" />
            </div>
            <div>
              <h3 className="tracking-tight text-base font-bold text-[#202631]">
                Document Version History
              </h3>
              <p className="text-xs text-[#697586]">
                {data?.categoryLabel || "Document Chain"} • {data?.totalVersions ?? 0} Total Revisions
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded p-1 text-[#697586] hover:bg-[#E2E7EE] hover:text-[#202631]"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Content */}
        <div className="flex-1 overflow-y-auto p-6">
          {loading ? (
            <div className="flex flex-col items-center justify-center py-12 text-[#697586]">
              <Loader2 className="h-7 w-7 animate-spin text-[#3979D5]" />
              <p className="mt-2 text-xs">Loading complete version trail...</p>
            </div>
          ) : error ? (
            <div className="rounded-lg border border-red-200 bg-red-50 p-4 text-xs text-red-800">
              {error}
            </div>
          ) : data?.versions?.length ? (
            <div className="space-y-4">
              {data.versions.map((ver: DocumentItem) => {
                const isLatest = ver.isLatest;
                const isTarget = ver.isCurrentTarget;

                return (
                  <div
                    key={ver.id}
                    className={`rounded-lg border p-4 transition ${
                      isTarget
                        ? "border-[#202631] bg-[#F3F5F8] ring-1 ring-[#202631]"
                        : "border-[#E2E7EE] bg-white hover:border-[#E2E7EE]"
                    }`}
                  >
                    <div className="flex flex-wrap items-start justify-between gap-2">
                      <div className="flex items-center gap-2">
                        <span className="rounded bg-[#202631] px-2 py-0.5 text-xs font-bold text-white">
                          Version {ver.version}
                        </span>
                        {isLatest ? (
                          <span className="rounded bg-emerald-100 px-2 py-0.5 text-[10px] font-semibold text-emerald-800">
                            Current Active
                          </span>
                        ) : (
                          <span className="rounded bg-gray-100 px-2 py-0.5 text-[10px] font-semibold text-[#697586]">
                            Archived / Replaced
                          </span>
                        )}
                        {isTarget ? (
                          <span className="text-[10px] font-semibold text-[#202631]">
                            (Selected)
                          </span>
                        ) : null}
                      </div>

                      <div className="flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => {
                            onClose();
                            onPreviewVersion(ver.id);
                          }}
                          className="inline-flex items-center gap-1 rounded border border-[#E2E7EE] bg-white px-2.5 py-1 text-[11px] font-semibold text-[#202631] hover:bg-[#E2E7EE]"
                        >
                          <Eye className="h-3 w-3" />
                          <span>Preview</span>
                        </button>
                        <a
                          href={`/api/v1/documents/${ver.id}/download`}
                          download={ver.fileName}
                          className="inline-flex items-center gap-1 rounded border border-[#E2E7EE] bg-white px-2.5 py-1 text-[11px] font-semibold text-[#202631] hover:bg-[#E2E7EE]"
                        >
                          <Download className="h-3 w-3" />
                          <span>Download</span>
                        </a>
                      </div>
                    </div>

                    <div className="mt-3 grid gap-2 text-xs sm:grid-cols-2">
                      <div>
                        <span className="text-[#697586]">File:</span>{" "}
                        <span className="font-mono font-medium text-[#202631]">{ver.fileName}</span>{" "}
                        <span className="text-[#697586]">({(ver.sizeBytes / 1024).toFixed(1)} KB)</span>
                      </div>
                      <div>
                        <span className="text-[#697586]">Uploaded:</span>{" "}
                        <span className="font-medium text-[#202631]">
                          {new Date(ver.createdAt).toLocaleString()}
                        </span>
                      </div>
                    </div>

                    {/* Verification Status Banner */}
                    <div className="mt-3 flex items-center gap-2 rounded bg-white p-2 text-xs border border-[#E2E7EE]">
                      {ver.verificationStatus === "VERIFIED" ? (
                        <>
                          <CheckCircle2 className="h-4 w-4 text-emerald-600 shrink-0" />
                          <span className="font-semibold text-emerald-800">
                            Verified by {ver.verifiedBy?.fullName || "Officer"}
                          </span>
                          {ver.verifiedAt ? (
                            <span className="text-[11px] text-[#697586]">
                              on {new Date(ver.verifiedAt).toLocaleDateString()}
                            </span>
                          ) : null}
                        </>
                      ) : ver.verificationStatus === "REJECTED" ? (
                        <div className="flex flex-col gap-0.5">
                          <div className="flex items-center gap-1.5 font-semibold text-rose-800">
                            <XCircle className="h-4 w-4 text-rose-600 shrink-0" />
                            <span>Rejected by {ver.verifiedBy?.fullName || "Officer"}</span>
                          </div>
                          {ver.rejectionReason ? (
                            <p className="text-[11px] text-rose-700">
                              Reason: {ver.rejectionReason}
                            </p>
                          ) : null}
                        </div>
                      ) : (
                        <>
                          <Clock className="h-4 w-4 text-amber-600 shrink-0" />
                          <span className="font-semibold text-amber-800">
                            Pending Verification
                          </span>
                        </>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          ) : (
            <p className="py-8 text-center text-xs text-[#697586]">
              No version history found for this document.
            </p>
          )}
        </div>

        {/* Footer */}
        <div className="border-t border-[#E2E7EE] bg-[#F3F5F8] px-6 py-3 text-right">
          <button
            type="button"
            onClick={onClose}
            className="rounded border border-[#E2E7EE] bg-white px-4 py-1.5 text-xs font-semibold text-[#202631] hover:bg-[#E2E7EE]"
          >
            Close
          </button>
        </div>
      </div>
    </div>
  );
}
