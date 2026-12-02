"use client";

import { useState } from "react";
import {
  AlertCircle,
  CheckCircle2,
  FileCheck,
  Loader2,
  Receipt,
  ShieldCheck,
  User,
  X,
  XCircle,
} from "lucide-react";

export interface RenewalRecord {
  id: string;
  renewalNumber: string;
  renewalYear: number;
  currentValidUntil: string | null;
  requestedValidUntil: string | null;
  status: "PENDING" | "UNDER_REVIEW" | "PAYMENT_PENDING" | "APPROVED" | "REJECTED";
  amount: number | string;
  lateFee: number | string;
  declarationSigned: boolean;
  activePracticeProof: string | null;
  chamberOrOffice: string | null;
  contactMobile: string | null;
  contactEmail: string | null;
  rejectionReason: string | null;
  reviewRemarks: string | null;
  reviewedAt: string | null;
  createdAt: string;
  member: {
    id: string;
    fullName: string;
    membershipNumber: string;
    enrollmentNumber: string;
    status: string;
    validUntil: string | null;
    category: { name: string; code: string };
  };
  payment?: {
    id: string;
    amount: number | string;
    paymentMode: string;
    status: string;
    receipt?: {
      receiptNumber: string;
      issuedAt: string;
    } | null;
  } | null;
  documents?: Array<{
    id: string;
    fileName: string;
    verificationStatus: string;
  }>;
}

interface RenewalReviewModalProps {
  renewal: RenewalRecord | null;
  onClose: () => void;
  onSuccess: (updated: RenewalRecord) => void;
}

const PRESET_REJECTION_REASONS = [
  "Outstanding dues from previous financial years must be settled first",
  "Active Certificate of Practice (COP) verification failed with State Bar Council",
  "Chamber / professional address could not be verified in court premises",
  "Disciplinary proceeding or show cause notice pending before Bar Committee",
  "Declaration is incomplete or signed with an unverified signature",
];

export function RenewalReviewModal({
  renewal,
  onClose,
  onSuccess,
}: RenewalReviewModalProps) {
  const [action, setAction] = useState<"APPROVE" | "REJECT">("APPROVE");
  const [reviewRemarks, setReviewRemarks] = useState("");
  const [rejectionReason, setRejectionReason] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  if (!renewal) return null;

  const totalFee = Number(renewal.amount) + Number(renewal.lateFee);
  const isPaid = renewal.payment?.status === "CAPTURED";

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!renewal) return;
    setError(null);

    if (action === "REJECT" && (!rejectionReason.trim() || rejectionReason.trim().length < 5)) {
      setError("A meaningful rejection reason (at least 5 characters) is mandatory when rejecting a renewal.");
      return;
    }

    try {
      setSubmitting(true);
      const res = await fetch(`/api/v1/admin/renewals/${renewal.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action,
          reviewRemarks: reviewRemarks.trim() || undefined,
          rejectionReason: action === "REJECT" ? rejectionReason.trim() : undefined,
        }),
      });

      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error?.message || "Failed to update renewal status.");
      }

      onSuccess(data.data.renewal);
      onClose();
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "An error occurred during renewal review.");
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
      <div className="w-full max-w-2xl max-h-[90vh] flex flex-col overflow-hidden rounded-xl border border-[#E2E7EE] bg-white shadow-2xl">
        {/* Header */}
        <div className="flex items-center justify-between border-b border-[#E2E7EE] bg-[#F3F5F8] px-6 py-4">
          <div className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-[#202631] text-white">
              <ShieldCheck className="h-5 w-5" />
            </div>
            <div>
              <h3 className="tracking-tight text-lg font-bold text-[#202631]">
                Review Renewal Application
              </h3>
              <p className="text-xs font-mono text-[#697586]">
                Application No: <strong>{renewal.renewalNumber}</strong> • Year: {renewal.renewalYear}
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            type="button"
            className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-600 transition"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Scrollable Content */}
        <div className="overflow-y-auto p-6 space-y-5 flex-1">
          {error && (
            <div className="rounded-lg border border-rose-200 bg-rose-50 p-3.5 text-xs text-rose-800 flex items-center gap-2">
              <AlertCircle className="h-4 w-4 shrink-0 text-rose-700" />
              <span>{error}</span>
            </div>
          )}

          {/* Member Profile Summary */}
          <div className="rounded-lg border border-[#E2E7EE] bg-[#F8FAFC] p-4">
            <div className="flex items-center justify-between border-b border-[#e2e8f0] pb-3 mb-3">
              <div className="flex items-center gap-2">
                <User className="h-4 w-4 text-[#202631]" />
                <h4 className="text-sm font-bold text-[#202631]">{renewal.member.fullName}</h4>
              </div>
              <span className="rounded bg-[#202631] px-2 py-0.5 text-[11px] font-semibold text-white">
                {renewal.member.category.name}
              </span>
            </div>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs">
              <div>
                <span className="text-slate-500 uppercase font-semibold text-[10px]">Membership No</span>
                <p className="font-mono font-bold text-[#202631]">{renewal.member.membershipNumber}</p>
              </div>
              <div>
                <span className="text-slate-500 uppercase font-semibold text-[10px]">Enrollment No</span>
                <p className="font-mono text-[#202631]">{renewal.member.enrollmentNumber}</p>
              </div>
              <div>
                <span className="text-slate-500 uppercase font-semibold text-[10px]">Current Validity</span>
                <p className="font-mono text-[#202631]">
                  {renewal.member.validUntil ? new Date(renewal.member.validUntil).toISOString().slice(0, 10) : "N/A"}
                </p>
              </div>
              <div>
                <span className="text-slate-500 uppercase font-semibold text-[10px]">Target Expiry</span>
                <p className="font-mono font-bold text-emerald-800">
                  {renewal.requestedValidUntil ? new Date(renewal.requestedValidUntil).toISOString().slice(0, 10) : "1 Year Extension"}
                </p>
              </div>
            </div>
            {renewal.chamberOrOffice && (
              <div className="mt-3 pt-2.5 border-t border-[#e2e8f0] text-xs text-slate-600">
                <span className="font-semibold text-[#202631]">Chamber / Office: </span>
                {renewal.chamberOrOffice}
                {renewal.contactMobile && <span className="ml-3 font-mono">📱 {renewal.contactMobile}</span>}
              </div>
            )}
          </div>

          {/* Fees & Payment Status */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="rounded-lg border border-[#E2E7EE] p-4">
              <span className="text-xs font-semibold text-slate-700 uppercase">Fee Breakdown</span>
              <div className="mt-2 space-y-1 text-xs">
                <div className="flex justify-between text-slate-600">
                  <span>Base Annual Fee:</span>
                  <span className="font-mono">₹{Number(renewal.amount).toFixed(2)}</span>
                </div>
                <div className="flex justify-between text-slate-600">
                  <span>Late Surcharge:</span>
                  <span className="font-mono">₹{Number(renewal.lateFee).toFixed(2)}</span>
                </div>
                <div className="flex justify-between border-t border-slate-200 pt-1.5 font-bold text-[#202631] text-sm">
                  <span>Total Payable:</span>
                  <span className="font-mono">₹{totalFee.toFixed(2)}</span>
                </div>
              </div>
            </div>

            <div className="rounded-lg border border-[#E2E7EE] p-4">
              <span className="text-xs font-semibold text-slate-700 uppercase flex items-center gap-1.5">
                <Receipt className="h-4 w-4 text-[#3979D5]" />
                <span>Payment Verification</span>
              </span>
              <div className="mt-2">
                {isPaid ? (
                  <div className="rounded bg-emerald-50 border border-emerald-200 p-2 text-xs">
                    <p className="font-semibold text-emerald-800 flex items-center gap-1">
                      <CheckCircle2 className="h-3.5 w-3.5" />
                      <span>Fee Collected ({renewal.payment?.paymentMode})</span>
                    </p>
                    <p className="mt-1 font-mono text-[11px] text-emerald-700">
                      Receipt: <strong>{renewal.payment?.receipt?.receiptNumber ?? "Verified"}</strong>
                    </p>
                  </div>
                ) : (
                  <div className="rounded bg-amber-50 border border-amber-200 p-2 text-xs">
                    <p className="font-semibold text-amber-800 flex items-center gap-1">
                      <AlertCircle className="h-3.5 w-3.5" />
                      <span>Payment Pending / Uncaptured</span>
                    </p>
                    <p className="mt-1 text-[11px] text-amber-700">
                      Approval can proceed or Treasurer can record offline payment first.
                    </p>
                  </div>
                )}
              </div>
            </div>
          </div>

          {/* Practice Declaration & Documents */}
          <div className="rounded-lg border border-[#E2E7EE] p-4 text-xs space-y-2">
            <div className="flex items-center gap-2 text-slate-700">
              <FileCheck className="h-4 w-4 text-emerald-700" />
              <span>
                <strong>Advocate Declaration:</strong> {renewal.declarationSigned ? "Signed & Confirmed" : "Not Signed"}
              </span>
            </div>
            {renewal.activePracticeProof && (
              <p className="text-slate-600 pl-6 text-[11px]">
                Active Practice Proof: <em>{renewal.activePracticeProof}</em>
              </p>
            )}
            {renewal.documents && renewal.documents.length > 0 && (
              <div className="pt-2 pl-6">
                <span className="font-semibold text-[#202631]">Attached Documents:</span>
                <ul className="mt-1 list-disc list-inside text-[11px] text-slate-600">
                  {renewal.documents.map((doc) => (
                    <li key={doc.id}>
                      {doc.fileName} — <strong className="uppercase">{doc.verificationStatus}</strong>
                    </li>
                  ))}
                </ul>
              </div>
            )}
          </div>

          {/* Decision Selector */}
          <div className="space-y-3 pt-2">
            <span className="text-xs font-semibold uppercase text-slate-700">Adjudication Decision</span>
            <div className="grid grid-cols-2 gap-3">
              <button
                type="button"
                onClick={() => setAction("APPROVE")}
                className={`flex items-center justify-center gap-2 rounded-lg border p-3 text-xs font-semibold transition ${
                  action === "APPROVE"
                    ? "border-emerald-700 bg-emerald-50 text-emerald-900 ring-1 ring-emerald-700"
                    : "border-slate-200 bg-white text-slate-600 hover:bg-slate-50"
                }`}
              >
                <CheckCircle2 className="h-4 w-4 text-emerald-700" />
                <span>Approve Renewal</span>
              </button>
              <button
                type="button"
                onClick={() => setAction("REJECT")}
                className={`flex items-center justify-center gap-2 rounded-lg border p-3 text-xs font-semibold transition ${
                  action === "REJECT"
                    ? "border-rose-700 bg-rose-50 text-rose-900 ring-1 ring-rose-700"
                    : "border-slate-200 bg-white text-slate-600 hover:bg-slate-50"
                }`}
              >
                <XCircle className="h-4 w-4 text-rose-700" />
                <span>Reject Application</span>
              </button>
            </div>
          </div>

          {/* Conditional Input */}
          {action === "APPROVE" ? (
            <div className="rounded-lg bg-emerald-50/60 border border-emerald-200 p-3 space-y-2">
              <p className="text-xs text-emerald-900">
                Upon approval, the member&apos;s validity will be extended to{" "}
                <strong>
                  {renewal.requestedValidUntil
                    ? new Date(renewal.requestedValidUntil).toISOString().slice(0, 10)
                    : "next annual cycle"}
                </strong>
                . Active digital ID cards will synchronize automatically.
              </p>
              <div className="space-y-1 pt-1">
                <label className="text-[11px] font-semibold text-slate-700">Approval Remarks (Optional)</label>
                <input
                  type="text"
                  value={reviewRemarks}
                  onChange={(e) => setReviewRemarks(e.target.value)}
                  placeholder="e.g. Verified good standing with State Bar Council"
                  className="w-full rounded border border-[#cbd5e1] bg-white px-3 py-1.5 text-xs text-[#202631] focus:outline-none"
                />
              </div>
            </div>
          ) : (
            <div className="rounded-lg bg-rose-50/60 border border-rose-200 p-3 space-y-3">
              <div className="space-y-1">
                <label className="text-xs font-semibold text-rose-900">Select Preset Rejection Reason</label>
                <select
                  onChange={(e) => setRejectionReason(e.target.value)}
                  value={rejectionReason}
                  className="w-full rounded border border-rose-300 bg-white px-2.5 py-1.5 text-xs text-slate-700 focus:outline-none"
                >
                  <option value="">-- Select a preset reason or enter custom below --</option>
                  {PRESET_REJECTION_REASONS.map((r, i) => (
                    <option key={i} value={r}>
                      {r}
                    </option>
                  ))}
                </select>
              </div>

              <div className="space-y-1">
                <label className="text-xs font-semibold text-rose-900">
                  Mandatory Rejection Reason &amp; Instructions to Member *
                </label>
                <textarea
                  rows={3}
                  required
                  value={rejectionReason}
                  onChange={(e) => setRejectionReason(e.target.value)}
                  placeholder="Explain why this renewal is rejected and what steps the member must take..."
                  className="w-full rounded border border-rose-300 bg-white p-2.5 text-xs text-slate-800 focus:outline-none"
                />
              </div>
            </div>
          )}
        </div>

        {/* Footer Actions */}
        <div className="flex items-center justify-end gap-3 border-t border-[#E2E7EE] bg-[#F3F5F8] px-6 py-4">
          <button
            type="button"
            onClick={onClose}
            disabled={submitting}
            className="rounded-lg border border-[#E2E7EE] bg-white px-4 py-2 text-xs font-semibold text-[#202631] hover:bg-[#EAF1FC]/50 transition"
          >
            Cancel
          </button>
          <button
            type="button"
            onClick={handleSubmit}
            disabled={submitting}
            className={`inline-flex items-center gap-1.5 rounded-lg px-5 py-2 text-xs font-semibold text-white transition disabled:opacity-50 ${
              action === "APPROVE" ? "bg-emerald-700 hover:bg-emerald-800" : "bg-rose-700 hover:bg-rose-800"
            }`}
          >
            {submitting && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
            <span>{action === "APPROVE" ? "Confirm Approval" : "Confirm Rejection"}</span>
          </button>
        </div>
      </div>
    </div>
  );
}
