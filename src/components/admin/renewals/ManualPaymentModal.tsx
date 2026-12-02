"use client";

import { useState } from "react";
import { AlertCircle, Loader2, Receipt, X } from "lucide-react";
import type { RenewalRecord } from "./RenewalReviewModal";

interface ManualPaymentModalProps {
  renewal: RenewalRecord | null;
  onClose: () => void;
  onSuccess: (updated: RenewalRecord) => void;
}

export function ManualPaymentModal({
  renewal,
  onClose,
  onSuccess,
}: ManualPaymentModalProps) {
  const [paymentMode, setPaymentMode] = useState<"CASH" | "CHEQUE" | "BANK_TRANSFER" | "DEMAND_DRAFT">("CASH");
  const [referenceNumber, setReferenceNumber] = useState("");
  const [remarks, setRemarks] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  if (!renewal) return null;

  const totalFee = Number(renewal.amount) + Number(renewal.lateFee);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!renewal) return;
    setError(null);

    if (paymentMode !== "CASH" && !referenceNumber.trim()) {
      setError(`Reference / instrument number is required for ${paymentMode.replace("_", " ")} payments.`);
      return;
    }

    try {
      setSubmitting(true);
      const res = await fetch(`/api/v1/admin/renewals/${renewal.id}/manual-payment`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          paymentMode,
          referenceNumber: referenceNumber.trim() || undefined,
          remarks: remarks.trim() || undefined,
        }),
      });

      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error?.message || "Failed to record manual payment.");
      }

      onSuccess(data.data.renewal);
      onClose();
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "An error occurred while recording payment.");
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
            <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-[#3979D5] text-white">
              <Receipt className="h-5 w-5" />
            </div>
            <div>
              <h3 className="tracking-tight text-lg font-bold text-[#202631]">
                Record Offline Renewal Payment
              </h3>
              <p className="text-xs text-[#697586]">
                Treasurer counter fee collection &amp; receipt issuance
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

        {/* Content */}
        <form onSubmit={handleSubmit} className="p-6 space-y-4">
          {error && (
            <div className="rounded-lg border border-rose-200 bg-rose-50 p-3 text-xs text-rose-800 flex items-center gap-2">
              <AlertCircle className="h-4 w-4 shrink-0 text-rose-700" />
              <span>{error}</span>
            </div>
          )}

          {/* Member & Fee Summary */}
          <div className="rounded-lg border border-[#E2E7EE] bg-[#F8FAFC] p-4 text-xs space-y-2">
            <div className="flex justify-between">
              <span className="text-slate-500 uppercase font-semibold text-[10px]">Advocate Name</span>
              <span className="font-bold text-[#202631]">{renewal.member.fullName}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-slate-500 uppercase font-semibold text-[10px]">Membership No</span>
              <span className="font-mono text-[#202631]">{renewal.member.membershipNumber}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-slate-500 uppercase font-semibold text-[10px]">Renewal Number</span>
              <span className="font-mono text-[#202631]">{renewal.renewalNumber}</span>
            </div>
            <div className="flex justify-between border-t border-slate-200 pt-2 font-bold text-sm">
              <span className="text-[#202631]">Total Fee Payable:</span>
              <span className="font-mono text-emerald-800">₹{totalFee.toFixed(2)}</span>
            </div>
          </div>

          {/* Payment Mode */}
          <div className="space-y-1">
            <label className="text-xs font-semibold uppercase text-slate-700">Payment Instrument / Mode</label>
            <select
              value={paymentMode}
              onChange={(e) => setPaymentMode(e.target.value as "CASH" | "CHEQUE" | "BANK_TRANSFER" | "DEMAND_DRAFT")}
              className="w-full rounded-md border border-[#cbd5e1] px-3 py-2 text-sm text-[#202631] focus:border-[#202631] focus:outline-none"
            >
              <option value="CASH">Cash (Association Counter)</option>
              <option value="CHEQUE">Cheque / Banker&apos;s Draft</option>
              <option value="BANK_TRANSFER">Direct Bank Transfer (NEFT / RTGS / IMPS)</option>
              <option value="DEMAND_DRAFT">Demand Draft (DD)</option>
            </select>
          </div>

          {/* Reference / Instrument Number */}
          {paymentMode !== "CASH" && (
            <div className="space-y-1">
              <label className="text-xs font-semibold uppercase text-slate-700">
                {paymentMode === "CHEQUE"
                  ? "Cheque Number & Issuing Bank *"
                  : paymentMode === "DEMAND_DRAFT"
                  ? "Demand Draft Number & Issuing Bank *"
                  : "UTR / Transaction Reference Number *"}
              </label>
              <input
                type="text"
                required
                value={referenceNumber}
                onChange={(e) => setReferenceNumber(e.target.value)}
                placeholder="e.g. CHQ-928102 or UTR-20260401..."
                className="w-full rounded-md border border-[#cbd5e1] px-3 py-2 text-sm text-[#202631] focus:border-[#202631] focus:outline-none font-mono"
              />
            </div>
          )}

          {/* Remarks */}
          <div className="space-y-1">
            <label className="text-xs font-semibold uppercase text-slate-700">Treasurer Remarks / Book Reference</label>
            <input
              type="text"
              value={remarks}
              onChange={(e) => setRemarks(e.target.value)}
              placeholder="e.g. Counter receipt folio 42, received by cashier"
              className="w-full rounded-md border border-[#cbd5e1] px-3 py-2 text-xs text-[#202631] focus:border-[#202631] focus:outline-none"
            />
          </div>

          <div className="rounded border border-amber-200 bg-amber-50 p-2.5 text-[11px] text-amber-900 leading-relaxed">
            Recording this manual payment creates an immutable official Bar Association receipt (e.g.{" "}
            <code>RCP/2026-27/XXXXX</code>) and advances the application to <strong>UNDER_REVIEW</strong>.
          </div>

          {/* Actions */}
          <div className="flex items-center justify-end gap-3 border-t border-[#E2E7EE] pt-4">
            <button
              type="button"
              onClick={onClose}
              disabled={submitting}
              className="rounded-lg border border-[#E2E7EE] bg-white px-4 py-2 text-xs font-semibold text-[#202631] hover:bg-[#EAF1FC]/50 transition"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-700 px-5 py-2 text-xs font-semibold text-white hover:bg-emerald-800 transition disabled:opacity-50"
            >
              {submitting && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
              <span>Issue Official Receipt</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
