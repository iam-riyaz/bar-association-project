"use client";

import { CheckCircle2, Printer, Receipt as ReceiptIcon, X } from "lucide-react";
import { InstitutionalEmblem } from "@/components/shared/InstitutionalEmblem";

export interface ReceiptData {
  receiptNumber: string;
  issuedAt: string;
  amount: number | string;
  currency?: string;
  paymentMode: string;
  referenceNumber?: string | null;
  memberName: string;
  membershipNumber: string;
  enrollmentNumber?: string | null;
  feeCategoryName: string;
  recordedBy?: string | null;
  remarks?: string | null;
  adjustments?: Array<{
    type: string;
    amount: number | string;
    reason: string;
  }>;
}

interface ReceiptViewModalProps {
  receipt: ReceiptData;
  onClose: () => void;
}

function numberToWords(num: number): string {
  const a = [
    "", "One", "Two", "Three", "Four", "Five", "Six", "Seven", "Eight", "Nine", "Ten",
    "Eleven", "Twelve", "Thirteen", "Fourteen", "Fifteen", "Sixteen", "Seventeen", "Eighteen", "Nineteen",
  ];
  const b = ["", "", "Twenty", "Thirty", "Forty", "Fifty", "Sixty", "Seventy", "Eighty", "Ninety"];

  function inWords(n: number): string {
    if (n === 0) return "Zero";
    if (n < 20) return a[n];
    if (n < 100) return `${b[Math.floor(n / 10)]} ${a[n % 10]}`.trim();
    if (n < 1000) return `${a[Math.floor(n / 100)]} Hundred ${inWords(n % 100)}`.trim();
    if (n < 100000) return `${inWords(Math.floor(n / 1000))} Thousand ${inWords(n % 1000)}`.trim();
    if (n < 10000000) return `${inWords(Math.floor(n / 100000))} Lakh ${inWords(n % 100000)}`.trim();
    return `${inWords(Math.floor(n / 10000000))} Crore ${inWords(n % 10000000)}`.trim();
  }

  const integerPart = Math.floor(num);
  const words = inWords(integerPart);
  return `${words} Rupees Only`;
}

export function ReceiptViewModal({ receipt, onClose }: ReceiptViewModalProps) {
  const numericAmount = Number(receipt.amount);
  const amountWords = numberToWords(numericAmount);

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4 backdrop-blur-xs">
      <div className="relative w-full max-w-2xl overflow-hidden rounded-xl bg-white shadow-2xl border border-[#E2E7EE]">
        {/* Modal Top Bar - Hidden when printing */}
        <div className="flex items-center justify-between border-b border-[#e2e8f0] bg-[#F3F5F8] px-5 py-3 print:hidden">
          <div className="flex items-center gap-2">
            <ReceiptIcon className="h-4 w-4 text-[#3979D5]" />
            <span className="text-xs font-bold text-[#202631] uppercase tracking-wider">
              Official Institutional Receipt Preview
            </span>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => window.print()}
              className="inline-flex items-center gap-1.5 rounded-md bg-[#3979D5] px-3 py-1.5 text-xs font-semibold text-white hover:bg-[#2D67BC] transition shadow-xs"
            >
              <Printer className="h-3.5 w-3.5" />
              <span>Print / Save PDF</span>
            </button>
            <button
              type="button"
              onClick={onClose}
              className="rounded-md p-1.5 text-slate-400 hover:bg-slate-200 hover:text-slate-700 transition"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>

        {/* Authentic Printable Receipt Document */}
        <div className="p-8 tracking-tight print:p-0 print:m-0" id="printable-receipt">
          {/* Header */}
          <div className="text-center border-b-2 border-[#202631] pb-5">
            <div className="flex justify-center mb-2">
              <InstitutionalEmblem variant="navy-on-light" className="h-14 w-14" />
            </div>
            <h1 className="text-xl font-bold tracking-wide uppercase text-[#202631]">
              High Court Bar Association
            </h1>
            <p className="text-xs font-sans text-slate-600 mt-0.5">
              Court Compound, High Court of Judicature &middot; Established Institutional Bar
            </p>
            <p className="text-[11px] font-sans font-semibold text-[#3979D5] uppercase tracking-wider mt-1">
              Treasury &amp; Accounts Division &middot; Official Receipt
            </p>
          </div>

          {/* Folio Info & Status */}
          <div className="grid grid-cols-2 gap-4 py-4 border-b border-dashed border-slate-300 font-sans text-xs">
            <div>
              <p className="text-slate-500 uppercase font-semibold text-[10px]">Receipt Folio No.</p>
              <p className="font-mono text-sm font-bold text-[#202631] mt-0.5">
                {receipt.receiptNumber}
              </p>
            </div>
            <div className="text-right">
              <p className="text-slate-500 uppercase font-semibold text-[10px]">Date of Issuance</p>
              <p className="font-mono text-xs font-medium text-slate-800 mt-0.5">
                {new Date(receipt.issuedAt).toLocaleDateString("en-IN", {
                  day: "2-digit",
                  month: "long",
                  year: "numeric",
                })}
              </p>
            </div>
          </div>

          {/* Member Details */}
          <div className="py-4 border-b border-dashed border-slate-300 font-sans text-xs space-y-2">
            <div className="flex justify-between">
              <span className="text-slate-500 uppercase font-semibold text-[10px]">Received with thanks from</span>
              <span className="font-bold text-sm text-[#202631]">{receipt.memberName}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-slate-500 uppercase font-semibold text-[10px]">Membership Folio No.</span>
              <span className="font-mono font-bold text-[#202631]">{receipt.membershipNumber}</span>
            </div>
            {receipt.enrollmentNumber && (
              <div className="flex justify-between">
                <span className="text-slate-500 uppercase font-semibold text-[10px]">State Bar Council Enrollment</span>
                <span className="font-mono text-slate-700">{receipt.enrollmentNumber}</span>
              </div>
            )}
            <div className="flex justify-between">
              <span className="text-slate-500 uppercase font-semibold text-[10px]">Payment Account / Category</span>
              <span className="font-medium text-[#202631]">{receipt.feeCategoryName}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-slate-500 uppercase font-semibold text-[10px]">Mode of Payment</span>
              <span className="font-medium text-slate-700">
                {receipt.paymentMode === "CASH"
                  ? "Cash at Counter"
                  : receipt.paymentMode === "CHEQUE"
                  ? "Banker's Cheque"
                  : receipt.paymentMode === "DD"
                  ? "Demand Draft"
                  : receipt.paymentMode === "RAZORPAY"
                  ? "Online Gateway / UPI"
                  : receipt.paymentMode}
              </span>
            </div>
            {receipt.referenceNumber && (
              <div className="flex justify-between">
                <span className="text-slate-500 uppercase font-semibold text-[10px]">Reference / Cheque / UTR No.</span>
                <span className="font-mono text-slate-700">{receipt.referenceNumber}</span>
              </div>
            )}
            {receipt.remarks && (
              <div className="flex justify-between">
                <span className="text-slate-500 uppercase font-semibold text-[10px]">Remarks / Ledger Folio</span>
                <span className="italic text-slate-600">{receipt.remarks}</span>
              </div>
            )}
          </div>

          {/* Amount Box */}
          <div className="py-4 my-2 rounded-lg bg-[#F8FAFC] border border-[#e2e8f0] px-4 font-sans">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-[10px] uppercase font-bold text-slate-500 tracking-wider">Amount Received</p>
                <p className="text-sm tracking-tight italic text-slate-700 mt-0.5">{amountWords}</p>
              </div>
              <div className="text-right">
                <p className="text-2xl font-mono font-bold text-[#202631]">
                  ₹{numericAmount.toLocaleString("en-IN", { minimumFractionDigits: 2 })}
                </p>
              </div>
            </div>
          </div>

          {/* Signatures & Seal */}
          <div className="mt-8 pt-6 flex items-end justify-between font-sans text-xs">
            <div className="text-center">
              <div className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2.5 py-1 text-[11px] font-semibold text-emerald-800 border border-emerald-200">
                <CheckCircle2 className="h-3.5 w-3.5 text-emerald-600" />
                <span>Verified &amp; Reconciled</span>
              </div>
              <p className="text-[10px] text-slate-500 mt-1">Computer Generated Digital Folio</p>
            </div>

            <div className="text-center">
              <div className="w-40 border-b border-slate-400 mb-1"></div>
              <p className="font-bold text-[#202631] text-xs">Honorary Treasurer</p>
              <p className="text-[10px] text-slate-500">High Court Bar Association</p>
            </div>
          </div>
        </div>

        {/* Modal Footer */}
        <div className="border-t border-[#e2e8f0] bg-[#F3F5F8] px-5 py-3 text-right print:hidden">
          <button
            type="button"
            onClick={onClose}
            className="rounded-md border border-[#E2E7EE] bg-white px-4 py-1.5 text-xs font-semibold text-[#202631] hover:bg-[#EAF1FC]/50 transition"
          >
            Close Receipt
          </button>
        </div>
      </div>
    </div>
  );
}
