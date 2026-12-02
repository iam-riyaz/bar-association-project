"use client";

import { useState } from "react";
import { AlertCircle, AlertTriangle, CheckCircle2, RotateCcw, X } from "lucide-react";

export interface RefundablePaymentItem {
  id: string;
  amount: number | string;
  currency: string;
  status: string;
  paymentMode: string;
  createdAt: string;
  receipt?: {
    receiptNumber: string;
  } | null;
  member: {
    fullName: string;
    membershipNumber: string;
  };
  feeCategory: {
    name: string;
  };
  adjustments?: Array<{
    id: string;
    type: string;
    amount: number | string;
    reason: string;
    createdAt: string;
  }>;
}

interface RefundAuthorizationModalProps {
  payment: RefundablePaymentItem;
  onClose: () => void;
  onSuccess: (adjustment: unknown) => void;
}

export function RefundAuthorizationModal({
  payment,
  onClose,
  onSuccess,
}: RefundAuthorizationModalProps) {
  const originalAmount = Number(payment.amount);
  const priorRefunds = (payment.adjustments || [])
    .filter((a) => a.type === "REFUND")
    .reduce((sum, a) => sum + Number(a.amount), 0);
  const remainingBalance = Math.max(0, originalAmount - priorRefunds);

  const [type, setType] = useState<"REFUND" | "WAIVER" | "CORRECTION">("REFUND");
  const [amount, setAmount] = useState<number | string>(remainingBalance > 0 ? remainingBalance : "");
  const [reason, setReason] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    const numericAmount = Number(amount);
    if (!numericAmount || numericAmount <= 0) {
      setError("Please provide a valid adjustment amount greater than zero.");
      return;
    }

    if (type === "REFUND" && numericAmount > remainingBalance) {
      setError(`Refund amount cannot exceed remaining balance of ₹${remainingBalance.toFixed(2)}.`);
      return;
    }

    if (reason.trim().length < 5) {
      setError("Please provide a justification reason of at least 5 characters.");
      return;
    }

    setLoading(true);

    try {
      const res = await fetch(`/api/v1/admin/payments/${payment.id}/adjustments`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          type,
          amount: numericAmount,
          reason: reason.trim(),
        }),
      });

      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error?.message || "Failed to authorize financial adjustment");
      }

      onSuccess(data.data);
      onClose();
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "An error occurred while authorizing refund");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4 backdrop-blur-xs">
      <div className="w-full max-w-lg rounded-xl bg-white shadow-2xl border border-slate-200 overflow-hidden">
        {/* Header */}
        <div className="flex items-center justify-between border-b border-slate-100 bg-[#202631] px-6 py-4 text-white">
          <div className="flex items-center gap-2">
            <RotateCcw className="h-5 w-5 text-[#3979D5]" />
            <h3 className="font-semibold text-lg text-white">Authorize Financial Refund / Adjustment</h3>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-md p-1.5 text-white/70 hover:bg-white/10 hover:text-white transition"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Form Body */}
        <form onSubmit={handleSubmit} className="p-6 space-y-4">
          {error && (
            <div className="rounded-lg bg-red-50 p-3 text-sm text-red-700 flex items-start gap-2 border border-red-200">
              <AlertCircle className="h-5 w-5 shrink-0 mt-0.5 text-red-600" />
              <span>{error}</span>
            </div>
          )}

          {/* Warning / Audit Notice */}
          <div className="rounded-lg bg-amber-50 p-3 text-xs text-amber-800 flex items-start gap-2 border border-amber-200">
            <AlertTriangle className="h-4 w-4 shrink-0 mt-0.5 text-amber-600" />
            <div>
              <p className="font-semibold">Institutional Financial Audit Control</p>
              <p className="mt-0.5 text-amber-700">
                Adjustments are permanent and ledger-tracked. A full refund will mark the original transaction as
                REFUNDED and log an institutional audit entry with your user ID.
              </p>
            </div>
          </div>

          {/* Payment & Balance Info Card */}
          <div className="rounded-lg bg-slate-50 p-4 border border-slate-200 text-sm space-y-2">
            <div className="flex justify-between">
              <span className="text-slate-500 font-medium">Member:</span>
              <span className="font-semibold text-slate-800">
                {payment.member.fullName} ({payment.member.membershipNumber})
              </span>
            </div>
            <div className="flex justify-between">
              <span className="text-slate-500 font-medium">Fee Category:</span>
              <span className="font-medium text-slate-700">{payment.feeCategory.name}</span>
            </div>
            {payment.receipt && (
              <div className="flex justify-between">
                <span className="text-slate-500 font-medium">Receipt Folio:</span>
                <span className="font-mono text-xs font-semibold text-slate-700">{payment.receipt.receiptNumber}</span>
              </div>
            )}
            <div className="pt-2 border-t border-slate-200 flex justify-between items-center text-xs">
              <span className="text-slate-500">Original Transaction Amount:</span>
              <span className="font-medium text-slate-700">₹{originalAmount.toFixed(2)}</span>
            </div>
            {priorRefunds > 0 && (
              <div className="flex justify-between items-center text-xs text-rose-600">
                <span>Prior Refunds Authorized:</span>
                <span>- ₹{priorRefunds.toFixed(2)}</span>
              </div>
            )}
            <div className="pt-1 flex justify-between items-center text-sm font-semibold">
              <span className="text-slate-700">Remaining Balance:</span>
              <span className="text-emerald-700 text-base">₹{remainingBalance.toFixed(2)}</span>
            </div>
          </div>

          {/* Adjustment Type */}
          <div>
            <label className="block text-xs font-semibold text-slate-700 uppercase tracking-wider mb-1">
              Adjustment Type *
            </label>
            <select
              value={type}
              onChange={(e) => setType(e.target.value as "REFUND" | "WAIVER" | "CORRECTION")}
              className="w-full rounded-md border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:border-[#202631] focus:outline-hidden focus:ring-1 focus:ring-[#202631]"
            >
              <option value="REFUND">Refund to Member (Bank/Cash)</option>
              <option value="WAIVER">Administrative Waiver / Discount</option>
              <option value="CORRECTION">Bookkeeping Correction</option>
            </select>
          </div>

          {/* Amount */}
          <div>
            <div className="flex items-center justify-between mb-1">
              <label className="block text-xs font-semibold text-slate-700 uppercase tracking-wider">
                Authorized Amount (INR) *
              </label>
              {type === "REFUND" && (
                <button
                  type="button"
                  onClick={() => setAmount(remainingBalance)}
                  className="text-xs text-[#202631] hover:underline font-semibold"
                >
                  Full Balance (₹{remainingBalance.toFixed(2)})
                </button>
              )}
            </div>
            <div className="relative">
              <span className="absolute left-3 top-2.5 text-slate-400 font-semibold">₹</span>
              <input
                type="number"
                step="0.01"
                min="0.01"
                max={type === "REFUND" ? remainingBalance : undefined}
                value={amount}
                onChange={(e) => setAmount(e.target.value)}
                placeholder="0.00"
                required
                className="w-full pl-8 rounded-md border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:border-[#202631] focus:outline-hidden focus:ring-1 focus:ring-[#202631]"
              />
            </div>
          </div>

          {/* Reason */}
          <div>
            <label className="block text-xs font-semibold text-slate-700 uppercase tracking-wider mb-1">
              Justification / Reason (Required min 5 characters) *
            </label>
            <textarea
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              placeholder="e.g. Member made duplicate payment via NEFT; approved by Treasurer as per committee resolution."
              rows={3}
              required
              minLength={5}
              className="w-full rounded-md border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:border-[#202631] focus:outline-hidden focus:ring-1 focus:ring-[#202631]"
            />
          </div>

          {/* Actions */}
          <div className="flex items-center justify-end gap-3 pt-3 border-t border-slate-100">
            <button
              type="button"
              onClick={onClose}
              disabled={loading}
              className="px-4 py-2 text-sm font-medium text-slate-600 hover:text-slate-800 disabled:opacity-50"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={loading || remainingBalance <= 0}
              className="px-5 py-2 text-sm font-semibold text-white bg-rose-600 hover:bg-rose-700 rounded-md transition shadow-xs disabled:opacity-50 flex items-center gap-1.5"
            >
              <CheckCircle2 className="h-4 w-4" />
              <span>{loading ? "Processing..." : "Authorize Refund"}</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
