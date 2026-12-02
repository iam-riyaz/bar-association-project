"use client";

import { useState } from "react";
import { AlertCircle, CheckCircle2, DollarSign, X } from "lucide-react";

export interface FeeStructureItem {
  id?: string;
  feeCategoryId?: string;
  categoryCode?: string;
  categoryName?: string;
  membershipCategoryCode?: string | null;
  amount: number | string;
  effectiveFrom: string;
  effectiveUntil?: string | null;
  isActive?: boolean;
}

interface FeeStructureModalProps {
  initialStructure?: FeeStructureItem | null;
  onClose: () => void;
  onSuccess: () => void;
}

const PRESET_CATEGORIES = [
  { code: "RENEWAL", name: "Annual Membership Subscription & Renewal Fee" },
  { code: "NEW_MEMBERSHIP", name: "New Bar Association Membership Application Fee" },
  { code: "VEHICLE_PASS", name: "High Court / Bar Parking Pass & Sticker Fee" },
  { code: "CLERK_REG", name: "Advocate Registered Clerk Fee" },
  { code: "INTERN_REG", name: "Law Intern Registration & Library Pass Fee" },
  { code: "ID_CARD", name: "Smart Bar Membership Identity Card Fee" },
  { code: "LIBRARY_FEE", name: "Law Library Maintenance Fund" },
  { code: "WELFARE_FUND", name: "Advocates Benevolent Welfare Fund" },
  { code: "CHAMBER_RENT", name: "Chamber Maintenance & Utility Levy" },
  { code: "OTHER", name: "Other Configurable Association Charge" },
];

export function FeeStructureModal({
  initialStructure,
  onClose,
  onSuccess,
}: FeeStructureModalProps) {
  const isEditing = Boolean(initialStructure?.id);

  const [categoryCode, setCategoryCode] = useState(
    initialStructure?.categoryCode || "RENEWAL"
  );
  const [customCategoryCode, setCustomCategoryCode] = useState("");
  const [categoryName, setCategoryName] = useState(
    initialStructure?.categoryName || "Annual Membership Subscription & Renewal Fee"
  );
  const [amount, setAmount] = useState<number | string>(
    initialStructure?.amount ? Number(initialStructure.amount) : ""
  );
  const [membershipCategoryCode, setMembershipCategoryCode] = useState(
    initialStructure?.membershipCategoryCode || ""
  );
  const [effectiveFrom, setEffectiveFrom] = useState(
    initialStructure?.effectiveFrom
      ? new Date(initialStructure.effectiveFrom).toISOString().slice(0, 10)
      : new Date().toISOString().slice(0, 10)
  );
  const [effectiveUntil, setEffectiveUntil] = useState(
    initialStructure?.effectiveUntil
      ? new Date(initialStructure.effectiveUntil).toISOString().slice(0, 10)
      : ""
  );
  const [isActive, setIsActive] = useState(
    initialStructure?.isActive !== undefined ? initialStructure.isActive : true
  );
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleCategorySelect = (code: string) => {
    setCategoryCode(code);
    const found = PRESET_CATEGORIES.find((c) => c.code === code);
    if (found && code !== "OTHER") {
      setCategoryName(found.name);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    const numAmount = Number(amount);
    if (!numAmount || numAmount <= 0) {
      setError("Please enter a valid positive fee amount.");
      return;
    }

    const finalCode =
      categoryCode === "OTHER"
        ? customCategoryCode.trim().toUpperCase()
        : categoryCode;

    if (!finalCode) {
      setError("Please enter a category code.");
      return;
    }

    setLoading(true);

    try {
      if (isEditing && initialStructure?.id) {
        // Edit structure
        const res = await fetch(`/api/v1/admin/fees/${initialStructure.id}`, {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            amount: numAmount,
            effectiveUntil: effectiveUntil || null,
            isActive,
          }),
        });
        const data = await res.json();
        if (!res.ok) throw new Error(data.error?.message || "Failed to update fee schedule");
      } else {
        // Create new fee structure
        const res = await fetch("/api/v1/admin/fees", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            categoryCode: finalCode,
            categoryName: categoryName.trim() || finalCode,
            membershipCategoryCode: membershipCategoryCode.trim() || undefined,
            amount: numAmount,
            effectiveFrom: new Date(effectiveFrom).toISOString(),
            effectiveUntil: effectiveUntil ? new Date(effectiveUntil).toISOString() : null,
          }),
        });
        const data = await res.json();
        if (!res.ok) throw new Error(data.error?.message || "Failed to create fee schedule");
      }

      onSuccess();
      onClose();
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "An error occurred while saving fee schedule");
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
            <h3 className="font-semibold text-lg text-white">
              {isEditing ? "Update Fee Schedule" : "Configure Fee Schedule & Charges"}
            </h3>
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

          {!isEditing ? (
            <>
              {/* Fee Category Preset */}
              <div>
                <label className="block text-xs font-semibold text-slate-700 uppercase tracking-wider mb-1">
                  Fee Charge Category *
                </label>
                <select
                  value={categoryCode}
                  onChange={(e) => handleCategorySelect(e.target.value)}
                  className="w-full rounded-md border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:border-[#202631] focus:outline-hidden focus:ring-1 focus:ring-[#202631]"
                >
                  {PRESET_CATEGORIES.map((cat) => (
                    <option key={cat.code} value={cat.code}>
                      {cat.code} — {cat.name}
                    </option>
                  ))}
                </select>
              </div>

              {categoryCode === "OTHER" && (
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 uppercase tracking-wider mb-1">
                      Custom Code *
                    </label>
                    <input
                      type="text"
                      value={customCategoryCode}
                      onChange={(e) => setCustomCategoryCode(e.target.value.toUpperCase())}
                      placeholder="e.g. LOCKER_FEE"
                      required
                      className="w-full rounded-md border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:border-[#202631] focus:outline-hidden focus:ring-1 focus:ring-[#202631]"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 uppercase tracking-wider mb-1">
                      Display Title
                    </label>
                    <input
                      type="text"
                      value={categoryName}
                      onChange={(e) => setCategoryName(e.target.value)}
                      placeholder="e.g. Locker Annual Rental"
                      className="w-full rounded-md border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:border-[#202631] focus:outline-hidden focus:ring-1 focus:ring-[#202631]"
                    />
                  </div>
                </div>
              )}

              {/* Membership Category Restriction (Optional) */}
              <div>
                <label className="block text-xs font-semibold text-slate-700 uppercase tracking-wider mb-1">
                  Applicable Membership Category (Optional)
                </label>
                <select
                  value={membershipCategoryCode}
                  onChange={(e) => setMembershipCategoryCode(e.target.value)}
                  className="w-full rounded-md border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:border-[#202631] focus:outline-hidden focus:ring-1 focus:ring-[#202631]"
                >
                  <option value="">All Member Categories (Default)</option>
                  <option value="REGULAR">Regular Member</option>
                  <option value="SENIOR">Senior Advocate</option>
                  <option value="LIFE">Life Member</option>
                  <option value="ASSOCIATE">Associate Member</option>
                </select>
                <p className="mt-1 text-[11px] text-slate-500">
                  Leave as &apos;All&apos; unless this charge is strictly restricted to a specific category.
                </p>
              </div>
            </>
          ) : (
            <div className="rounded-lg bg-slate-50 p-3 border border-slate-200 text-sm">
              <span className="text-slate-500 text-xs uppercase font-semibold">Editing Schedule for:</span>
              <p className="font-bold text-slate-800">{initialStructure?.categoryName || initialStructure?.categoryCode}</p>
            </div>
          )}

          {/* Amount */}
          <div>
            <label className="block text-xs font-semibold text-slate-700 uppercase tracking-wider mb-1">
              Fee Amount (INR) *
            </label>
            <div className="relative">
              <span className="absolute left-3 top-2.5 text-slate-400 font-semibold">₹</span>
              <input
                type="number"
                step="0.01"
                min="1"
                value={amount}
                onChange={(e) => setAmount(e.target.value)}
                placeholder="2500.00"
                required
                className="w-full pl-8 rounded-md border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:border-[#202631] focus:outline-hidden focus:ring-1 focus:ring-[#202631]"
              />
            </div>
          </div>

          {/* Dates */}
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-slate-700 uppercase tracking-wider mb-1">
                Effective From *
              </label>
              <input
                type="date"
                value={effectiveFrom}
                disabled={isEditing}
                onChange={(e) => setEffectiveFrom(e.target.value)}
                required
                className="w-full rounded-md border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:border-[#202631] focus:outline-hidden focus:ring-1 focus:ring-[#202631] disabled:bg-slate-100"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 uppercase tracking-wider mb-1">
                Effective Until (Optional)
              </label>
              <input
                type="date"
                value={effectiveUntil}
                onChange={(e) => setEffectiveUntil(e.target.value)}
                className="w-full rounded-md border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:border-[#202631] focus:outline-hidden focus:ring-1 focus:ring-[#202631]"
              />
            </div>
          </div>

          {isEditing && (
            <div className="flex items-center gap-2 pt-2">
              <input
                type="checkbox"
                id="isActive"
                checked={isActive}
                onChange={(e) => setIsActive(e.target.checked)}
                className="h-4 w-4 rounded border-slate-300 text-[#202631] focus:ring-[#202631]"
              />
              <label htmlFor="isActive" className="text-sm font-medium text-slate-700 cursor-pointer">
                Active Fee Schedule
              </label>
            </div>
          )}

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
              className="px-5 py-2 text-sm font-semibold text-white bg-[#3979D5] hover:bg-[#2D67BC] rounded-md transition shadow-xs disabled:opacity-50 flex items-center gap-1.5"
            >
              <CheckCircle2 className="h-4 w-4" />
              <span>{loading ? "Saving..." : isEditing ? "Update Schedule" : "Create Fee Schedule"}</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
