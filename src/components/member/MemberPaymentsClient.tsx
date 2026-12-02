"use client";

import { useState } from "react";
import Link from "next/link";
import {
  AlertTriangle,
  ArrowRight,
  CheckCircle2,
  Clock,
  CreditCard,
  DollarSign,
  Printer,
  Receipt as ReceiptIcon,
  RotateCcw,
  ShieldCheck,
  XCircle,
} from "lucide-react";
import { ReceiptViewModal, ReceiptData } from "@/components/admin/payments/ReceiptViewModal";
import { ROUTES } from "@/config/routes";

export interface MemberPaymentItem {
  id: string;
  amount: number | string;
  currency: string;
  status: string;
  paymentMode: string;
  referenceNumber?: string | null;
  paidAt?: string | null;
  createdAt: string;
  feeCategory: {
    code: string;
    name: string;
  };
  receipt?: {
    id: string;
    receiptNumber: string;
    issuedAt: string;
  } | null;
  adjustments?: Array<{
    type: string;
    amount: number | string;
    reason: string;
  }>;
}

export interface MemberPaymentsClientProps {
  member: {
    id: string;
    fullName: string;
    membershipNumber: string;
    enrollmentNumber?: string | null;
    status: string;
    validUntil: string | null;
    category: {
      code: string;
      name: string;
    };
  };
  payments: MemberPaymentItem[];
  activeFeeSchedules: Array<{
    id: string;
    amount: number | string;
    effectiveFrom: string;
    feeCategory: {
      code: string;
      name: string;
    };
    membershipCategory?: {
      code: string;
      name: string;
    } | null;
  }>;
  dueAmount: number;
  isOverdue: boolean;
}

export function MemberPaymentsClient({
  member,
  payments,
  activeFeeSchedules,
  dueAmount,
  isOverdue,
}: MemberPaymentsClientProps) {
  const [selectedReceipt, setSelectedReceipt] = useState<ReceiptData | null>(null);

  const totalCaptured = payments
    .filter((p) => p.status === "CAPTURED")
    .reduce((sum, p) => sum + Number(p.amount), 0);

  const receiptCount = payments.filter((p) => p.receipt !== null && p.receipt !== undefined).length;

  const handleOpenReceipt = (payment: MemberPaymentItem) => {
    if (!payment.receipt) return;
    const rData: ReceiptData = {
      receiptNumber: payment.receipt.receiptNumber,
      issuedAt: payment.receipt.issuedAt,
      amount: payment.amount,
      currency: payment.currency,
      paymentMode: payment.paymentMode,
      referenceNumber: payment.referenceNumber,
      memberName: member.fullName,
      membershipNumber: member.membershipNumber,
      enrollmentNumber: member.enrollmentNumber,
      feeCategoryName: payment.feeCategory.name,
      adjustments: payment.adjustments,
    };
    setSelectedReceipt(rData);
  };

  return (
    <div className="space-y-6">
      {/* Due Alert Banner if Overdue */}
      {isOverdue && dueAmount > 0 && (
        <div className="rounded-xl border border-red-200 bg-red-50 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex items-start gap-3">
            <AlertTriangle className="h-5 w-5 text-red-600 shrink-0 mt-0.5" />
            <div>
              <h3 className="font-bold text-red-900 text-sm">Outstanding Subscription Dues Notice</h3>
              <p className="text-xs text-red-700 mt-0.5">
                Your annual Bar Association membership subscription is overdue. Outstanding dues:{" "}
                <strong>₹{dueAmount.toFixed(2)}</strong>. Please renew immediately to maintain active voting
                and library privileges.
              </p>
            </div>
          </div>
          <Link
            href={ROUTES.MEMBER.RENEWALS}
            className="inline-flex items-center gap-1.5 rounded-lg bg-red-700 hover:bg-red-800 text-white px-4 py-2 text-xs font-semibold shrink-0 shadow-xs transition"
          >
            <span>Pay &amp; Renew Now</span>
            <ArrowRight className="h-3.5 w-3.5" />
          </Link>
        </div>
      )}

      {/* Member Profile & Treasury Metrics Cards */}
      <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
        {/* Total Paid */}
        <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-xs">
          <div className="flex items-center justify-between text-slate-500 mb-1">
            <span className="text-xs font-semibold uppercase tracking-wider">Total Fees Paid</span>
            <DollarSign className="h-4 w-4 text-emerald-600" />
          </div>
          <div className="text-xl font-bold text-slate-900">
            ₹{totalCaptured.toLocaleString("en-IN", { minimumFractionDigits: 2 })}
          </div>
          <p className="text-[11px] text-slate-500 mt-1">Verified institutional payments</p>
        </div>

        {/* Official Receipts */}
        <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-xs">
          <div className="flex items-center justify-between text-slate-500 mb-1">
            <span className="text-xs font-semibold uppercase tracking-wider">Official Receipts</span>
            <ReceiptIcon className="h-4 w-4 text-[#3979D5]" />
          </div>
          <div className="text-xl font-bold text-[#202631]">{receiptCount}</div>
          <p className="text-[11px] text-slate-500 mt-1">Issued with institutional folio</p>
        </div>

        {/* Current Validity */}
        <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-xs">
          <div className="flex items-center justify-between text-slate-500 mb-1">
            <span className="text-xs font-semibold uppercase tracking-wider">Membership Status</span>
            <ShieldCheck className="h-4 w-4 text-[#202631]" />
          </div>
          <div className="text-base font-bold text-slate-800">
            {member.category.code === "LIFE" ? (
              <span className="text-emerald-700">Life Member (No Expiry)</span>
            ) : member.validUntil ? (
              <span className={isOverdue ? "text-rose-700" : "text-emerald-700"}>
                Valid till {new Date(member.validUntil).toLocaleDateString("en-IN")}
              </span>
            ) : (
              <span className="text-amber-700">Pending Activation</span>
            )}
          </div>
          <p className="text-[11px] text-slate-500 mt-1">{member.category.name}</p>
        </div>

        {/* Outstanding Dues */}
        <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-xs">
          <div className="flex items-center justify-between text-slate-500 mb-1">
            <span className="text-xs font-semibold uppercase tracking-wider">Outstanding Dues</span>
            <CreditCard className="h-4 w-4 text-slate-400" />
          </div>
          <div className={`text-xl font-bold ${dueAmount > 0 ? "text-red-700" : "text-emerald-700"}`}>
            ₹{dueAmount.toFixed(2)}
          </div>
          <p className="text-[11px] text-slate-500 mt-1">
            {dueAmount > 0 ? "Subscription renewal pending" : "All accounts cleared"}
          </p>
        </div>
      </div>

      {/* Payment & Receipt Ledger */}
      <div className="rounded-xl border border-slate-200 bg-white shadow-xs overflow-hidden">
        <div className="border-b border-slate-200 bg-slate-50/70 px-5 py-4 flex items-center justify-between">
          <div>
            <h3 className="font-bold text-[#202631] text-base">Payment &amp; Receipt Ledger</h3>
            <p className="text-xs text-slate-500">
              Complete history of payments made towards subscriptions, vehicle passes, and certificates.
            </p>
          </div>
          <span className="text-xs font-mono text-slate-500 font-semibold">
            {payments.length} Records
          </span>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm text-slate-700">
            <thead className="border-b border-slate-200 bg-slate-50 text-[11px] font-bold uppercase tracking-wider text-slate-500">
              <tr>
                <th className="px-5 py-3">Receipt Folio</th>
                <th className="px-5 py-3">Fee Category</th>
                <th className="px-5 py-3 text-right">Amount (INR)</th>
                <th className="px-5 py-3">Mode</th>
                <th className="px-5 py-3">Payment Date</th>
                <th className="px-5 py-3">Status</th>
                <th className="px-5 py-3 text-right">Official Receipt</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {payments.length === 0 ? (
                <tr>
                  <td colSpan={7} className="p-8 text-center text-slate-400">
                    No payment records found on your member ledger.
                  </td>
                </tr>
              ) : (
                payments.map((p) => (
                  <tr key={p.id} className="hover:bg-slate-50/70 transition">
                    <td className="px-5 py-3 font-mono text-xs font-semibold text-[#202631]">
                      {p.receipt ? p.receipt.receiptNumber : p.referenceNumber || "PENDING"}
                    </td>
                    <td className="px-5 py-3">
                      <span className="font-medium text-slate-800">{p.feeCategory.name}</span>
                    </td>
                    <td className="px-5 py-3 text-right font-mono font-bold text-slate-900">
                      ₹{Number(p.amount).toLocaleString("en-IN", { minimumFractionDigits: 2 })}
                    </td>
                    <td className="px-5 py-3 text-xs text-slate-600">
                      {p.paymentMode}
                    </td>
                    <td className="px-5 py-3 text-xs text-slate-500 whitespace-nowrap">
                      {new Date(p.createdAt).toLocaleDateString("en-IN", {
                        day: "2-digit",
                        month: "short",
                        year: "numeric",
                      })}
                    </td>
                    <td className="px-5 py-3">
                      {p.status === "CAPTURED" && (
                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded text-xs font-semibold bg-emerald-100 text-emerald-800">
                          <CheckCircle2 className="h-3 w-3" />
                          <span>Paid</span>
                        </span>
                      )}
                      {p.status === "PENDING" && (
                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded text-xs font-semibold bg-amber-100 text-amber-800">
                          <Clock className="h-3 w-3" />
                          <span>Processing</span>
                        </span>
                      )}
                      {p.status === "REFUNDED" && (
                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded text-xs font-semibold bg-rose-100 text-rose-800">
                          <RotateCcw className="h-3 w-3" />
                          <span>Refunded</span>
                        </span>
                      )}
                      {p.status === "FAILED" && (
                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded text-xs font-semibold bg-slate-200 text-slate-700">
                          <XCircle className="h-3 w-3" />
                          <span>Failed</span>
                        </span>
                      )}
                    </td>
                    <td className="px-5 py-3 text-right">
                      {p.receipt ? (
                        <button
                          type="button"
                          onClick={() => handleOpenReceipt(p)}
                          className="inline-flex items-center gap-1.5 rounded-md bg-[#3979D5] hover:bg-[#2D67BC] text-white px-3 py-1 text-xs font-semibold shadow-xs transition"
                        >
                          <Printer className="h-3.5 w-3.5" />
                          <span>View Receipt</span>
                        </button>
                      ) : (
                        <span className="text-xs text-slate-400 italic">No receipt issued</span>
                      )}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Official Association Fee Schedules Reference */}
      <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-xs space-y-3">
        <div>
          <h3 className="font-bold text-[#202631] text-sm uppercase tracking-wider">
            Official Bar Association Fee Tariffs &amp; Schedules
          </h3>
          <p className="text-xs text-slate-500">
            Current tariff rates ratified by the Executive Committee for institutional dues and services.
          </p>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-3">
          {activeFeeSchedules.map((st) => (
            <div
              key={st.id}
              className="rounded-lg bg-slate-50 p-3.5 border border-slate-200 flex justify-between items-center"
            >
              <div>
                <p className="text-xs font-bold text-slate-800">{st.feeCategory.name}</p>
                <p className="text-[11px] text-slate-500 mt-0.5">
                  {st.membershipCategory ? st.membershipCategory.name : "All Categories"}
                </p>
              </div>
              <div className="text-right">
                <span className="font-mono text-sm font-bold text-[#202631]">
                  ₹{Number(st.amount).toLocaleString("en-IN", { minimumFractionDigits: 2 })}
                </span>
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Receipt Modal */}
      {selectedReceipt && (
        <ReceiptViewModal
          receipt={selectedReceipt}
          onClose={() => setSelectedReceipt(null)}
        />
      )}
    </div>
  );
}
