"use client";

import { useState } from "react";
import { CheckCircle2, Loader2, ShieldCheck, X, XCircle } from "lucide-react";
import type { DocumentItem } from "@/lib/documents/constants";

interface DocumentVerificationModalProps {
  document: DocumentItem | null;
  onClose: () => void;
  onSuccess: (updatedDoc: DocumentItem) => void;
}

const PRESET_REJECTION_REASONS = [
  "Blurry or unreadable scan / low resolution copy",
  "Incorrect document type submitted",
  "Certificate has expired; valid current renewal required",
  "Advocate full name does not match State Bar Council enrollment roll",
  "Missing mandatory official stamp or council registrar signature",
  "Cropped or incomplete document; all pages required",
];

export function DocumentVerificationModal({
  document,
  onClose,
  onSuccess,
}: DocumentVerificationModalProps) {
  const [decision, setDecision] = useState<"VERIFIED" | "REJECTED">("VERIFIED");
  const [verificationNotes, setVerificationNotes] = useState("");
  const [rejectionReason, setRejectionReason] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  if (!document) return null;

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!document) return;
    setError(null);

    if (decision === "REJECTED" && (!rejectionReason.trim() || rejectionReason.trim().length < 5)) {
      setError("Please provide a meaningful rejection reason (at least 5 characters) explaining what needs correction.");
      return;
    }

    try {
      setSubmitting(true);
      const res = await fetch(`/api/v1/admin/documents/${document.id}/verify`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          verificationStatus: decision,
          verificationNotes: decision === "VERIFIED" ? verificationNotes.trim() || undefined : undefined,
          rejectionReason: decision === "REJECTED" ? rejectionReason.trim() : undefined,
        }),
      });

      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error?.message || "Failed to update verification status");
      }

      onSuccess(data.data);
      onClose();
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "An error occurred");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div
      role="dialog"
      aria-modal="true"
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4 backdrop-blur-sm"
    >
      <div className="w-full max-w-lg overflow-hidden rounded-xl border border-[#E2E7EE] bg-white shadow-2xl">
        {/* Header */}
        <div className="flex items-center justify-between border-b border-[#E2E7EE] bg-[#F3F5F8] px-6 py-4">
          <div className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-[#202631] text-[#3979D5]">
              <ShieldCheck className="h-5 w-5" />
            </div>
            <div>
              <h3 className="tracking-tight text-base font-bold text-[#202631]">
                Document Official Review
              </h3>
              <p className="text-xs text-[#697586]">
                {document.categoryLabel || document.documentType} (v{document.version})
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

        {/* Form Body */}
        <form onSubmit={handleSubmit} className="p-6">
          {error ? (
            <div className="mb-4 rounded-lg border border-red-200 bg-red-50 p-3 text-xs text-red-800">
              {error}
            </div>
          ) : null}

          {/* Document Summary Box */}
          <div className="rounded-lg border border-[#E2E7EE] bg-[#F3F5F8] p-3 text-xs">
            <p className="font-semibold text-[#202631]">{document.title || document.fileName}</p>
            <p className="mt-0.5 text-[#697586]">
              Advocate: <strong>{document.member?.fullName || document.application?.fullName || "N/A"}</strong>
              {document.member?.membershipNumber ? ` • ${document.member.membershipNumber}` : ""}
            </p>
            <p className="mt-0.5 text-[#697586]">
              File: <span className="font-mono text-[11px]">{document.fileName}</span> ({(document.sizeBytes / 1024).toFixed(1)} KB)
            </p>
          </div>

          {/* Decision Selector */}
          <div className="mt-5">
            <label className="text-xs font-bold tracking-wider text-[#697586] uppercase">
              Official Decision
            </label>
            <div className="mt-2 grid grid-cols-2 gap-3">
              <button
                type="button"
                onClick={() => setDecision("VERIFIED")}
                className={`flex items-center justify-center gap-2 rounded-lg border p-3 text-xs font-semibold transition ${
                  decision === "VERIFIED"
                    ? "border-emerald-600 bg-emerald-50 text-emerald-800 ring-2 ring-emerald-600"
                    : "border-[#E2E7EE] bg-white text-[#697586] hover:border-emerald-300"
                }`}
              >
                <CheckCircle2 className="h-4 w-4 text-emerald-600" />
                <span>Approve &amp; Verify</span>
              </button>

              <button
                type="button"
                onClick={() => setDecision("REJECTED")}
                className={`flex items-center justify-center gap-2 rounded-lg border p-3 text-xs font-semibold transition ${
                  decision === "REJECTED"
                    ? "border-rose-600 bg-rose-50 text-rose-800 ring-2 ring-rose-600"
                    : "border-[#E2E7EE] bg-white text-[#697586] hover:border-rose-300"
                }`}
              >
                <XCircle className="h-4 w-4 text-rose-600" />
                <span>Reject &amp; Request Resubmission</span>
              </button>
            </div>
          </div>

          {/* Conditional Input based on decision */}
          {decision === "VERIFIED" ? (
            <div className="mt-4">
              <label htmlFor="notes" className="text-xs font-semibold text-[#202631]">
                Verification Remarks (Optional)
              </label>
              <textarea
                id="notes"
                value={verificationNotes}
                onChange={(e) => setVerificationNotes(e.target.value)}
                placeholder="e.g., Matches State Bar Council enrollment register records."
                rows={3}
                className="mt-1 w-full rounded-md border border-[#E2E7EE] p-2.5 text-xs text-[#202631] focus:border-[#202631] focus:ring-1 focus:ring-[#202631]"
              />
            </div>
          ) : (
            <div className="mt-4">
              <div className="flex items-center justify-between">
                <label htmlFor="reason" className="text-xs font-semibold text-rose-900">
                  Rejection Reason (Mandatory) *
                </label>
                <span className="text-[11px] text-rose-600">Will be sent to the advocate</span>
              </div>
              <textarea
                id="reason"
                required
                value={rejectionReason}
                onChange={(e) => setRejectionReason(e.target.value)}
                placeholder="Explain clearly why this document was rejected and what the advocate must upload..."
                rows={3}
                className="mt-1 w-full rounded-md border border-rose-300 p-2.5 text-xs text-[#202631] focus:border-rose-600 focus:ring-1 focus:ring-rose-600"
              />

              {/* Quick Presets */}
              <p className="mt-2 text-[11px] font-semibold text-[#697586]">Common presets:</p>
              <div className="mt-1 flex flex-wrap gap-1.5">
                {PRESET_REJECTION_REASONS.map((preset) => (
                  <button
                    key={preset}
                    type="button"
                    onClick={() => setRejectionReason(preset)}
                    className="rounded border border-[#E2E7EE] bg-[#F3F5F8] px-2 py-0.5 text-[10px] text-[#202631] hover:bg-[#E2E7EE]"
                  >
                    {preset}
                  </button>
                ))}
              </div>
            </div>
          )}

          {/* Action Footer */}
          <div className="mt-6 flex justify-end gap-2 border-t border-[#E2E7EE] pt-4">
            <button
              type="button"
              onClick={onClose}
              disabled={submitting}
              className="rounded border border-[#E2E7EE] bg-white px-4 py-2 text-xs font-semibold text-[#697586] hover:bg-[#EAF1FC]/50"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={submitting}
              className={`inline-flex items-center gap-1.5 rounded px-4 py-2 text-xs font-semibold text-white shadow-sm transition ${
                decision === "VERIFIED"
                  ? "bg-emerald-700 hover:bg-emerald-800"
                  : "bg-rose-700 hover:bg-rose-800"
              }`}
            >
              {submitting ? (
                <>
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  <span>Submitting...</span>
                </>
              ) : decision === "VERIFIED" ? (
                <>
                  <CheckCircle2 className="h-3.5 w-3.5" />
                  <span>Confirm Approval</span>
                </>
              ) : (
                <>
                  <XCircle className="h-3.5 w-3.5" />
                  <span>Confirm Rejection</span>
                </>
              )}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
