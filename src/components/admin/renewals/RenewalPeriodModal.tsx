"use client";

import { useState } from "react";
import { Calendar, DollarSign, Loader2, Settings2, X } from "lucide-react";

export interface RenewalPeriod {
  id: string;
  title: string;
  year: number;
  startDate: string;
  dueDate: string;
  gracePeriodEnd: string | null;
  feeAmount: number;
  lateFeeAmount: number;
  isActive: boolean;
  description: string | null;
}

interface RenewalPeriodModalProps {
  initialPeriod?: RenewalPeriod | null;
  onClose: () => void;
  onSuccess: (period: RenewalPeriod) => void;
}

export function RenewalPeriodModal({
  initialPeriod,
  onClose,
  onSuccess,
}: RenewalPeriodModalProps) {
  const currentYear = new Date().getFullYear();
  const [title, setTitle] = useState(
    initialPeriod?.title ?? `Annual Membership Renewal ${currentYear}-${(currentYear + 1).toString().slice(2)}`
  );
  const [year, setYear] = useState(initialPeriod?.year?.toString() ?? currentYear.toString());
  const [startDate, setStartDate] = useState(
    initialPeriod?.startDate
      ? new Date(initialPeriod.startDate).toISOString().slice(0, 10)
      : `${currentYear}-01-01`
  );
  const [dueDate, setDueDate] = useState(
    initialPeriod?.dueDate
      ? new Date(initialPeriod.dueDate).toISOString().slice(0, 10)
      : `${currentYear}-03-31`
  );
  const [gracePeriodEnd, setGracePeriodEnd] = useState(
    initialPeriod?.gracePeriodEnd
      ? new Date(initialPeriod.gracePeriodEnd).toISOString().slice(0, 10)
      : `${currentYear}-04-30`
  );
  const [feeAmount, setFeeAmount] = useState(
    initialPeriod?.feeAmount?.toString() ?? "1200"
  );
  const [lateFeeAmount, setLateFeeAmount] = useState(
    initialPeriod?.lateFeeAmount?.toString() ?? "200"
  );
  const [isActive, setIsActive] = useState(initialPeriod?.isActive ?? true);
  const [description, setDescription] = useState(
    initialPeriod?.description ?? "Standard Bar Association annual practice renewal fee schedule."
  );

  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);

    const parsedYear = parseInt(year, 10);
    const parsedFee = parseFloat(feeAmount);
    const parsedLateFee = parseFloat(lateFeeAmount);

    if (!title.trim()) {
      setError("Period title is required.");
      return;
    }
    if (isNaN(parsedYear) || parsedYear < 2020 || parsedYear > 2100) {
      setError("Please provide a valid year between 2020 and 2100.");
      return;
    }
    if (isNaN(parsedFee) || parsedFee <= 0) {
      setError("Base fee amount must be a positive number.");
      return;
    }
    if (isNaN(parsedLateFee) || parsedLateFee < 0) {
      setError("Late fee amount must be non-negative.");
      return;
    }
    if (!startDate || !dueDate) {
      setError("Start date and due date are required.");
      return;
    }

    try {
      setSubmitting(true);
      const res = await fetch("/api/v1/admin/renewals/periods", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          title: title.trim(),
          year: parsedYear,
          startDate: `${startDate}T00:00:00.000Z`,
          dueDate: `${dueDate}T23:59:59.000Z`,
          gracePeriodEnd: gracePeriodEnd ? `${gracePeriodEnd}T23:59:59.000Z` : undefined,
          feeAmount: parsedFee,
          lateFeeAmount: parsedLateFee,
          isActive,
          description: description.trim() || undefined,
        }),
      });

      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error?.message || "Failed to configure renewal period.");
      }

      onSuccess(data.data);
      onClose();
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "An error occurred while saving renewal period.");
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
      <div className="w-full max-w-xl overflow-hidden rounded-xl border border-[#E2E7EE] bg-white shadow-2xl">
        {/* Header */}
        <div className="flex items-center justify-between border-b border-[#E2E7EE] bg-[#F3F5F8] px-6 py-4">
          <div className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-[#202631] text-white">
              <Settings2 className="h-5 w-5" />
            </div>
            <div>
              <h3 className="tracking-tight text-lg font-bold text-[#202631]">
                {initialPeriod ? "Edit Renewal Period & Fees" : "Configure Renewal Period & Fees"}
              </h3>
              <p className="text-xs text-[#697586]">
                Set annual subscription rules, submission deadlines, and penalty amounts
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

        {/* Form */}
        <form onSubmit={handleSubmit} className="p-6 space-y-4">
          {error && (
            <div className="rounded-lg border border-rose-200 bg-rose-50 p-3.5 text-xs text-rose-800">
              {error}
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div className="sm:col-span-2 space-y-1">
              <label className="text-xs font-semibold uppercase text-slate-700">Period Title</label>
              <input
                type="text"
                required
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="e.g. Annual Renewal 2026-27"
                className="w-full rounded-md border border-[#cbd5e1] px-3 py-2 text-sm text-[#202631] focus:border-[#202631] focus:outline-none"
              />
            </div>
            <div className="space-y-1">
              <label className="text-xs font-semibold uppercase text-slate-700">Renewal Year</label>
              <input
                type="number"
                required
                min={2020}
                max={2100}
                value={year}
                onChange={(e) => setYear(e.target.value)}
                className="w-full rounded-md border border-[#cbd5e1] px-3 py-2 text-sm text-[#202631] focus:border-[#202631] focus:outline-none font-mono"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div className="space-y-1">
              <label className="text-xs font-semibold uppercase text-slate-700 flex items-center gap-1">
                <Calendar className="h-3.5 w-3.5 text-[#3979D5]" />
                <span>Start Date</span>
              </label>
              <input
                type="date"
                required
                value={startDate}
                onChange={(e) => setStartDate(e.target.value)}
                className="w-full rounded-md border border-[#cbd5e1] px-3 py-2 text-sm text-[#202631] focus:border-[#202631] focus:outline-none font-mono"
              />
            </div>
            <div className="space-y-1">
              <label className="text-xs font-semibold uppercase text-slate-700 flex items-center gap-1">
                <Calendar className="h-3.5 w-3.5 text-[#3979D5]" />
                <span>Due Date (Regular)</span>
              </label>
              <input
                type="date"
                required
                value={dueDate}
                onChange={(e) => setDueDate(e.target.value)}
                className="w-full rounded-md border border-[#cbd5e1] px-3 py-2 text-sm text-[#202631] focus:border-[#202631] focus:outline-none font-mono"
              />
            </div>
            <div className="space-y-1">
              <label className="text-xs font-semibold uppercase text-slate-700 flex items-center gap-1">
                <Calendar className="h-3.5 w-3.5 text-slate-400" />
                <span>Grace Period End</span>
              </label>
              <input
                type="date"
                value={gracePeriodEnd}
                onChange={(e) => setGracePeriodEnd(e.target.value)}
                className="w-full rounded-md border border-[#cbd5e1] px-3 py-2 text-sm text-[#202631] focus:border-[#202631] focus:outline-none font-mono"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="space-y-1">
              <label className="text-xs font-semibold uppercase text-slate-700 flex items-center gap-1">
                <DollarSign className="h-3.5 w-3.5 text-emerald-700" />
                <span>Base Annual Fee (₹)</span>
              </label>
              <input
                type="number"
                required
                min={0}
                step="50"
                value={feeAmount}
                onChange={(e) => setFeeAmount(e.target.value)}
                className="w-full rounded-md border border-[#cbd5e1] px-3 py-2 text-sm text-[#202631] focus:border-[#202631] focus:outline-none font-mono font-bold"
              />
            </div>
            <div className="space-y-1">
              <label className="text-xs font-semibold uppercase text-slate-700 flex items-center gap-1">
                <DollarSign className="h-3.5 w-3.5 text-rose-700" />
                <span>Late Surcharge (₹)</span>
              </label>
              <input
                type="number"
                required
                min={0}
                step="50"
                value={lateFeeAmount}
                onChange={(e) => setLateFeeAmount(e.target.value)}
                className="w-full rounded-md border border-[#cbd5e1] px-3 py-2 text-sm text-[#202631] focus:border-[#202631] focus:outline-none font-mono font-bold"
              />
            </div>
          </div>

          <div className="space-y-1">
            <label className="text-xs font-semibold uppercase text-slate-700">Official Notice / Description</label>
            <textarea
              rows={2}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Resolution reference or instructions for advocates..."
              className="w-full rounded-md border border-[#cbd5e1] px-3 py-2 text-xs text-[#202631] focus:border-[#202631] focus:outline-none"
            />
          </div>

          <div className="flex items-center gap-2 pt-1">
            <input
              type="checkbox"
              id="isActivePeriod"
              checked={isActive}
              onChange={(e) => setIsActive(e.target.checked)}
              className="h-4 w-4 rounded border-[#cbd5e1] text-[#202631] focus:ring-[#202631]"
            />
            <label htmlFor="isActivePeriod" className="text-xs font-medium text-[#202631] cursor-pointer">
              Set as the currently active renewal period for the association
            </label>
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
              className="inline-flex items-center gap-1.5 rounded-lg bg-[#3979D5] px-5 py-2 text-xs font-semibold text-white hover:bg-[#2D67BC] transition disabled:opacity-50"
            >
              {submitting && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
              <span>Save Renewal Period</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
