"use client";

import { useState } from "react";
import { AlertCircle, CheckCircle2, DollarSign, X, XCircle } from "lucide-react";

export interface ReconcilePaymentItem {
  id: string;
  amount: number | string;
  currency: string;
  paymentMode: string;
  status: string;
  createdAt: string;
  referenceNumber?: string | null;
  member: {
    fullName: string;
    membershipNumber: string;
    enrollmentNumber?: string | null;
  };
  feeCategory: {
    code: string;
    name: string;
  };
}

interface ReconcilePaymentModalProps {
  payment: ReconcilePaymentItem;
  onClose: () => void;
  onSuccess: (updatedPayment: unknown) => void;
}

export function ReconcilePaymentModal({
  payment,
  onClose,
  onSuccess,
}: ReconcilePaymentModalProps) {
  const [targetStatus, setTargetStatus] = useState<"CAPTURED" | "FAILED">("CAPTURED");
  const [referenceNumber, setReferenceNumber] = useState(payment.referenceNumber || "");
  const [remarks, setRemarks] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError(null);

    try {
      const res = await fetch(`/api/v1/admin/payments/${payment.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "RECONCILE",
          status: targetStatus,
          referenceNumber: referenceNumber.trim() || undefined,
          remarks: remarks.trim() || undefined,
          paidAt: new Date().toISOString(),
        }),
      });

      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error?.message || "Failed to reconcile payment transaction");
      }

      onSuccess(data.data);
      onClose();
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "An error occurred while reconciling payment");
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
            <DollarSign className="h-5 w-5 text-[#3979D5]" />
            <h3 className="font-semibold text-lg text-white">Reconcile & Verify Payment</h3>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-md p-1.5 text-white/70 hover:bg-white/10 hover:text-white transition"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Content */}
        <form onSubmit={handleSubmit} className="p-6 space-y-5">
          {error && (
            <div className="rounded-lg bg-red-50 p-3 text-sm text-red-700 flex items-start gap-2 border border-red-200">
              <AlertCircle className="h-5 w-5 shrink-0 mt-0.5 text-red-600" />
              <span>{error}</span>
            </div>
          )}

          {/* Transaction Summary Card */}
          <div className="rounded-lg bg-slate-50 p-4 border border-slate-200 text-sm space-y-2">
            <div className="flex justify-between">
              <span className="text-slate-500 font-medium">Member:</span>
              <span className="font-semibold text-slate-800">
                {payment.member.fullName} ({payment.member.membershipNumber})
              </span>
            </div>
            <div className="flex justify-between">
              <span className="text-slate-500 font-medium">Category:</span>
              <span className="font-medium text-slate-700">{payment.feeCategory.name}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-slate-500 font-medium">Payment Mode:</span>
              <span className="font-medium text-slate-700">{payment.paymentMode}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-slate-500 font-medium">Current Status:</span>
              <span className="inline-flex items-center px-2 py-0.5 rounded text-xs font-semibold bg-amber-100 text-amber-800">
                {payment.status}
              </span>
            </div>
            <div className="pt-2 border-t border-slate-200 flex justify-between items-center text-base">
              <span className="font-semibold text-slate-700">Amount:</span>
              <span className="font-bold text-[#202631] text-lg">
                ₹{Number(payment.amount).toLocaleString("en-IN", { minimumFractionDigits: 2 })}
              </span>
            </div>
          </div>

          {/* Reconciliation Decision */}
          <div>
            <label className="block text-xs font-semibold text-slate-700 uppercase tracking-wider mb-2">
              Reconciliation Action *
            </label>
            <div className="grid grid-cols-2 gap-3">
              <button
                type="button"
                onClick={() => setTargetStatus("CAPTURED")}
                className={`flex items-center justify-center gap-2 p-3 rounded-lg border text-sm font-semibold transition ${
                  targetStatus === "CAPTURED"
                    ? "bg-emerald-50 border-emerald-500 text-emerald-800 shadow-xs ring-1 ring-emerald-400"
                    : "border-slate-200 text-slate-600 hover:bg-slate-50"
                }`}
              >
                <CheckCircle2 className="h-4 w-4 text-emerald-600" />
                <span>Mark Captured / Cleared</span>
              </button>
              <button
                type="button"
                onClick={() => setTargetStatus("FAILED")}
                className={`flex items-center justify-center gap-2 p-3 rounded-lg border text-sm font-semibold transition ${
                  targetStatus === "FAILED"
                    ? "bg-rose-50 border-rose-500 text-rose-800 shadow-xs ring-1 ring-rose-400"
                    : "border-slate-200 text-slate-600 hover:bg-slate-50"
                }`}
              >
                <XCircle className="h-4 w-4 text-rose-600" />
                <span>Mark Failed / Bounced</span>
              </button>
            </div>
          </div>

          {/* Reference / UTR Number */}
          <div>
            <label className="block text-xs font-semibold text-slate-700 uppercase tracking-wider mb-1">
              Bank / Gateway Reference Number (UTR / Cheque No.)
            </label>
            <input
              type="text"
              value={referenceNumber}
              onChange={(e) => setReferenceNumber(e.target.value)}
              placeholder="e.g. UTR123456789, CHQ-9901"
              className="w-full rounded-md border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:border-[#202631] focus:outline-hidden focus:ring-1 focus:ring-[#202631]"
            />
          </div>

          {/* Remarks */}
          <div>
            <label className="block text-xs font-semibold text-slate-700 uppercase tracking-wider mb-1">
              Reconciliation Remarks / Audit Note
            </label>
            <textarea
              value={remarks}
              onChange={(e) => setRemarks(e.target.value)}
              placeholder="e.g. Cleared via State Bank of India clearing on statement page 14."
              rows={3}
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
              disabled={loading}
              className={`px-5 py-2 text-sm font-semibold text-white rounded-md transition shadow-xs disabled:opacity-50 ${
                targetStatus === "CAPTURED"
                  ? "bg-emerald-600 hover:bg-emerald-700"
                  : "bg-rose-600 hover:bg-rose-700"
              }`}
            >
              {loading ? "Reconciling..." : targetStatus === "CAPTURED" ? "Capture & Issue Receipt" : "Confirm Payment Failed"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
