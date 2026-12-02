"use client";

import { useEffect, useState } from "react";
import { AlertCircle, CreditCard, DollarSign, Loader2, Receipt, Search, X } from "lucide-react";

export interface MemberOption {
  id: string;
  fullName: string;
  membershipNumber: string;
  enrollmentNumber?: string | null;
}

export interface FeeCategoryOption {
  id?: string;
  code: string;
  name: string;
  structures?: Array<{ amount: string | number }>;
}

export interface RecordPaymentModalProps {
  feeCategories?: FeeCategoryOption[];
  preselectedMember?: MemberOption | null;
  onClose: () => void;
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  onSuccess: (receipt: any) => void;
}

const DEFAULT_CATEGORIES: FeeCategoryOption[] = [
  { code: "RENEWAL", name: "Annual Membership Subscription & Renewal Fee" },
  { code: "NEW_MEMBERSHIP", name: "New Bar Association Membership Application Fee" },
  { code: "VEHICLE_PASS", name: "High Court / Bar Parking Pass & Sticker Fee" },
  { code: "CLERK_REG", name: "Advocate Registered Clerk Fee" },
  { code: "INTERN_REG", name: "Law Intern Registration & Library Pass Fee" },
  { code: "ID_CARD", name: "Smart Bar Membership Identity Card Fee" },
  { code: "LIBRARY_FEE", name: "Law Library Maintenance Fund" },
  { code: "WELFARE_FUND", name: "Advocates Benevolent Welfare Fund" },
  { code: "CHAMBER_RENT", name: "Chamber Maintenance & Utility Levy" },
];

export function RecordPaymentModal({
  feeCategories = [],
  preselectedMember,
  onClose,
  onSuccess,
}: RecordPaymentModalProps) {
  const availableCategories = feeCategories.length > 0 ? feeCategories : DEFAULT_CATEGORIES;

  // Member selection
  const [memberSearch, setMemberSearch] = useState(preselectedMember?.fullName ?? "");
  const [selectedMember, setSelectedMember] = useState<MemberOption | null>(preselectedMember ?? null);
  const [memberOptions, setMemberOptions] = useState<MemberOption[]>([]);
  const [searchingMembers, setSearchingMembers] = useState(false);

  // Fee category & payment
  const [categoryCode, setCategoryCode] = useState(availableCategories[0]?.code ?? "RENEWAL");
  const [amount, setAmount] = useState("1200");
  const [paymentMode, setPaymentMode] = useState<"CASH" | "CHEQUE" | "DD" | "BANK_TRANSFER" | "UPI_MANUAL">("CASH");
  const [referenceNumber, setReferenceNumber] = useState("");
  const [remarks, setRemarks] = useState("");

  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Update default amount when category changes
  useEffect(() => {
    const cat = availableCategories.find((c) => c.code === categoryCode);
    if (cat?.structures?.[0]?.amount) {
      setAmount(String(cat.structures[0].amount));
    }
  }, [categoryCode, availableCategories]);

  // Search members debounced
  useEffect(() => {
    if (!memberSearch.trim() || selectedMember) return;
    const t = setTimeout(async () => {
      try {
        setSearchingMembers(true);
        const res = await fetch(`/api/v1/admin/members?q=${encodeURIComponent(memberSearch.trim())}&pageSize=8`);
        const json = await res.json();
        if (res.ok && json.data) {
          setMemberOptions(
            json.data.map((m: MemberOption) => ({
              id: m.id,
              fullName: m.fullName,
              membershipNumber: m.membershipNumber,
              enrollmentNumber: m.enrollmentNumber,
            }))
          );
        }
      } catch {
        // Ignore network glitch
      } finally {
        setSearchingMembers(false);
      }
    }, 300);
    return () => clearTimeout(t);
  }, [memberSearch, selectedMember]);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!selectedMember) {
      setError("Please search and select a member.");
      return;
    }
    const num = parseFloat(amount);
    if (isNaN(num) || num <= 0) {
      setError("Please enter a valid positive amount.");
      return;
    }
    if (paymentMode !== "CASH" && !referenceNumber.trim()) {
      setError(`Reference number / transaction folio is mandatory for ${paymentMode}.`);
      return;
    }

    try {
      setSubmitting(true);
      setError(null);

      const res = await fetch("/api/v1/admin/payments", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          memberId: selectedMember.id,
          feeCategoryCode: categoryCode,
          amount: num,
          paymentMode,
          referenceNumber: referenceNumber.trim() || undefined,
          remarks: remarks.trim() || undefined,
        }),
      });

      const json = await res.json();
      if (!res.ok) {
        throw new Error(json.error?.message || "Failed to record payment transaction");
      }

      const receiptData = json.data.receipt
        ? {
            receiptNumber: json.data.receipt.receiptNumber,
            issuedAt: json.data.receipt.issuedAt,
            amount: json.data.payment.amount,
            currency: json.data.payment.currency,
            paymentMode: json.data.payment.paymentMode,
            referenceNumber: json.data.payment.referenceNumber,
            memberName: selectedMember?.fullName || "Member",
            membershipNumber: selectedMember?.membershipNumber || "",
            enrollmentNumber: selectedMember?.enrollmentNumber,
            feeCategoryName: json.data.payment.feeCategory?.name || categoryCode,
          }
        : null;

      onSuccess(receiptData);
      onClose();
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "Failed to record payment");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4 backdrop-blur-xs">
      <div className="relative w-full max-w-lg overflow-hidden rounded-xl bg-white shadow-2xl border border-[#E2E7EE]">
        {/* Header */}
        <div className="flex items-center justify-between border-b border-[#e2e8f0] bg-[#F3F5F8] px-5 py-4">
          <div className="flex items-center gap-2">
            <Receipt className="h-5 w-5 text-[#3979D5]" />
            <div>
              <h3 className="tracking-tight text-base font-bold text-[#202631]">Record Counter Payment</h3>
              <p className="text-[11px] text-slate-500">Official Cash / Cheque / Bank Transfer receipting</p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-md p-1.5 text-slate-400 hover:bg-slate-200 hover:text-slate-700 transition"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Form */}
        <form onSubmit={handleSubmit} className="p-6 space-y-4 text-xs">
          {error && (
            <div className="rounded-md border border-rose-200 bg-rose-50 p-3 text-rose-800 flex items-start gap-2">
              <AlertCircle className="h-4 w-4 shrink-0 mt-0.5 text-rose-600" />
              <span>{error}</span>
            </div>
          )}

          {/* Member Selection */}
          <div className="space-y-1">
            <label className="text-xs font-semibold uppercase text-slate-700">Member Selection *</label>
            {selectedMember ? (
              <div className="flex items-center justify-between rounded-md border border-[#E2E7EE] bg-[#F8FAFC] p-2.5">
                <div>
                  <p className="font-bold text-[#202631] text-xs">{selectedMember.fullName}</p>
                  <p className="font-mono text-[11px] text-slate-500">
                    {selectedMember.membershipNumber} &middot; {selectedMember.enrollmentNumber}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    setSelectedMember(null);
                    setMemberSearch("");
                  }}
                  className="text-xs font-semibold text-rose-600 hover:underline"
                >
                  Change
                </button>
              </div>
            ) : (
              <div className="relative">
                <div className="relative">
                  <Search className="absolute left-2.5 top-2.5 h-3.5 w-3.5 text-slate-400" />
                  <input
                    type="text"
                    value={memberSearch}
                    onChange={(e) => setMemberSearch(e.target.value)}
                    placeholder="Search member by name, membership no, or enrollment..."
                    className="w-full rounded-md border border-[#cbd5e1] pl-8 pr-3 py-2 text-xs text-[#202631] focus:border-[#202631] focus:outline-none"
                  />
                  {searchingMembers && (
                    <Loader2 className="absolute right-2.5 top-2.5 h-3.5 w-3.5 animate-spin text-slate-400" />
                  )}
                </div>

                {memberOptions.length > 0 && !selectedMember && (
                  <div className="absolute left-0 right-0 top-full mt-1 z-20 max-h-48 overflow-y-auto rounded-md border border-[#cbd5e1] bg-white shadow-lg">
                    {memberOptions.map((m) => (
                      <button
                        key={m.id}
                        type="button"
                        onClick={() => {
                          setSelectedMember(m);
                          setMemberOptions([]);
                        }}
                        className="w-full px-3 py-2 text-left hover:bg-[#EAF1FC]/50 transition border-b border-slate-100 last:border-0"
                      >
                        <p className="font-semibold text-[#202631] text-xs">{m.fullName}</p>
                        <p className="font-mono text-[10px] text-slate-500">
                          {m.membershipNumber} &middot; {m.enrollmentNumber}
                        </p>
                      </button>
                    ))}
                  </div>
                )}
              </div>
            )}
          </div>

          {/* Fee Category */}
          <div className="space-y-1">
            <label className="text-xs font-semibold uppercase text-slate-700">Fee Category / Purpose *</label>
            <select
              value={categoryCode}
              onChange={(e) => setCategoryCode(e.target.value)}
              className="w-full rounded-md border border-[#cbd5e1] px-3 py-2 text-xs text-[#202631] focus:border-[#202631] focus:outline-none"
            >
              {availableCategories.map((c) => (
                <option key={c.code} value={c.code}>
                  {c.name} ({c.code})
                </option>
              ))}
            </select>
          </div>

          {/* Amount & Mode */}
          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1">
              <label className="text-xs font-semibold uppercase text-slate-700 flex items-center gap-1">
                <DollarSign className="h-3.5 w-3.5 text-[#3979D5]" />
                <span>Amount (INR) *</span>
              </label>
              <input
                type="number"
                step="0.01"
                min="1"
                value={amount}
                onChange={(e) => setAmount(e.target.value)}
                required
                className="w-full rounded-md border border-[#cbd5e1] px-3 py-2 text-xs font-mono font-bold text-[#202631] focus:border-[#202631] focus:outline-none"
              />
            </div>

            <div className="space-y-1">
              <label className="text-xs font-semibold uppercase text-slate-700 flex items-center gap-1">
                <CreditCard className="h-3.5 w-3.5 text-[#3979D5]" />
                <span>Payment Mode *</span>
              </label>
              <select
                value={paymentMode}
                onChange={(e) =>
                  setPaymentMode(
                    e.target.value as "CASH" | "CHEQUE" | "DD" | "BANK_TRANSFER" | "UPI_MANUAL"
                  )
                }
                className="w-full rounded-md border border-[#cbd5e1] px-3 py-2 text-xs text-[#202631] focus:border-[#202631] focus:outline-none"
              >
                <option value="CASH">Cash (Association Counter)</option>
                <option value="CHEQUE">Cheque / Banker&apos;s Draft</option>
                <option value="DD">Demand Draft (DD)</option>
                <option value="BANK_TRANSFER">Bank Transfer (NEFT/RTGS/IMPS)</option>
                <option value="UPI_MANUAL">UPI / Direct Counter QR</option>
              </select>
            </div>
          </div>

          {/* Reference Number */}
          {paymentMode !== "CASH" && (
            <div className="space-y-1">
              <label className="text-xs font-semibold uppercase text-slate-700">
                {paymentMode === "CHEQUE"
                  ? "Cheque Number & Drawee Bank *"
                  : paymentMode === "DD"
                  ? "Demand Draft Number & Bank *"
                  : "Transaction Reference / UTR Number *"}
              </label>
              <input
                type="text"
                value={referenceNumber}
                onChange={(e) => setReferenceNumber(e.target.value)}
                placeholder="e.g. CHQ-998811 or UTR-202611090123"
                required
                className="w-full rounded-md border border-[#cbd5e1] px-3 py-2 text-xs font-mono text-[#202631] focus:border-[#202631] focus:outline-none"
              />
            </div>
          )}

          {/* Remarks */}
          <div className="space-y-1">
            <label className="text-xs font-semibold uppercase text-slate-700">Remarks / Ledger Notes</label>
            <input
              type="text"
              value={remarks}
              onChange={(e) => setRemarks(e.target.value)}
              placeholder="e.g. Annual practice fee counter deposit, approved by Treasurer"
              className="w-full rounded-md border border-[#cbd5e1] px-3 py-2 text-xs text-[#202631] focus:border-[#202631] focus:outline-none"
            />
          </div>

          {/* Institutional Guarantee */}
          <div className="rounded-md bg-slate-50 border border-slate-200 p-3 text-[11px] text-slate-600 space-y-1">
            <p className="font-semibold text-[#202631]">Official Financial Record Notice</p>
            <p>
              Submitting this payment issues an official institutional receipt (format:{" "}
              <code>RCP/2026-27/XXXXX</code>) and records an audited entry in the General Financial Ledger.
            </p>
          </div>

          {/* Footer Actions */}
          <div className="flex items-center justify-end gap-2 pt-2 border-t border-[#e2e8f0]">
            <button
              type="button"
              onClick={onClose}
              disabled={submitting}
              className="rounded-md border border-[#E2E7EE] bg-white px-4 py-2 text-xs font-semibold text-[#202631] hover:bg-[#EAF1FC]/50 transition"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="inline-flex items-center gap-1.5 rounded-md bg-[#3979D5] px-4 py-2 text-xs font-semibold text-white hover:bg-[#2D67BC] transition disabled:opacity-50"
            >
              {submitting && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
              <span>Issue Receipt &amp; Record Payment</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
