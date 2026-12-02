"use client";

import { useState } from "react";
import Link from "next/link";
import {
  AlertCircle,
  BadgeAlert,
  CheckCircle2,
  Clock,
  CreditCard,
  FileCheck,
  Loader2,
  Printer,
  Receipt,
  ShieldAlert,
  Sparkles,
  XCircle,
} from "lucide-react";
import { InstitutionalEmblem } from "@/components/shared/InstitutionalEmblem";
import { ROUTES } from "@/config/routes";

export interface MemberRenewalData {
  member: {
    id: string;
    fullName: string;
    membershipNumber: string;
    category: string;
    categoryCode: string;
    status: string;
    validUntil: string | null;
    renewalStatus: "CURRENT" | "DUE_SOON" | "OVERDUE" | "EXPIRED" | "LIFETIME";
    daysUntilExpiry: number | null;
    isLifetime: boolean;
  };
  activePeriod: {
    id: string;
    title: string;
    year: number;
    dueDate: string;
    gracePeriodEnd: string | null;
    feeAmount: number;
    lateFeeAmount: number;
  } | null;
  feeBreakdown: {
    baseFee: number;
    lateFee: number;
    totalFee: number;
    isLate: boolean;
    dueDate: string;
    gracePeriodEnd: string | null;
  };
  pendingRenewal: {
    id: string;
    renewalNumber: string;
    renewalYear: number;
    currentValidUntil: string | null;
    requestedValidUntil: string | null;
    status: "PENDING" | "UNDER_REVIEW" | "PAYMENT_PENDING" | "APPROVED" | "REJECTED";
    amount: number;
    lateFee: number;
    declarationSigned: boolean;
    activePracticeProof: string | null;
    chamberOrOffice: string | null;
    contactMobile: string | null;
    contactEmail: string | null;
    rejectionReason: string | null;
    reviewRemarks: string | null;
    createdAt: string;
    payment?: {
      id: string;
      amount: number;
      paymentMode: string;
      status: string;
      receipt?: {
        id: string;
        receiptNumber: string;
        issuedAt: string;
      } | null;
    } | null;
    documents?: Array<{
      id: string;
      fileName: string;
      verificationStatus: string;
    }>;
  } | null;
  pastRenewals: Array<{
    id: string;
    renewalNumber: string;
    renewalYear: number;
    status: string;
    amount: number;
    lateFee: number;
    currentValidUntil: string | null;
    requestedValidUntil: string | null;
    createdAt: string;
    payment?: {
      id: string;
      amount: number;
      paymentMode: string;
      receipt?: {
        receiptNumber: string;
        issuedAt: string;
      } | null;
    } | null;
    reviewedBy?: {
      fullName: string;
    } | null;
  }>;
}

interface MemberRenewalClientProps {
  initialData: MemberRenewalData;
}

interface ReceiptInfo {
  receiptNumber: string;
  issuedAt?: string;
}

export function MemberRenewalClient({ initialData }: MemberRenewalClientProps) {
  const [data, setData] = useState<MemberRenewalData>(initialData);

  // Application submission form state
  const [chamberOrOffice, setChamberOrOffice] = useState(
    initialData.pendingRenewal?.chamberOrOffice ?? ""
  );
  const [contactMobile, setContactMobile] = useState(
    initialData.pendingRenewal?.contactMobile ?? ""
  );
  const [contactEmail, setContactEmail] = useState(
    initialData.pendingRenewal?.contactEmail ?? ""
  );
  const [activePracticeProof, setActivePracticeProof] = useState("");
  const [declarationSigned, setDeclarationSigned] = useState(true);
  const [selectedFile, setSelectedFile] = useState<File | null>(null);

  // Operation states
  const [submittingApp, setSubmittingApp] = useState(false);
  const [payingRenewal, setPayingRenewal] = useState(false);
  const [toastMessage, setToastMessage] = useState<{ type: "success" | "error"; text: string } | null>(null);
  const [showReceiptModal, setShowReceiptModal] = useState<ReceiptInfo | null>(null);

  function showToast(text: string, type: "success" | "error" = "success") {
    setToastMessage({ type, text });
    setTimeout(() => setToastMessage(null), 5000);
  }

  async function refreshData() {
    try {
      const res = await fetch("/api/v1/member/renewals");
      const resJson = await res.json();
      if (!res.ok) throw new Error(resJson.error?.message || "Failed to refresh renewals data");
      setData(resJson.data);
    } catch (err: unknown) {
      showToast(err instanceof Error ? err.message : "Failed to load data", "error");
    }
  }

  async function handleSubmitApplication(e: React.FormEvent) {
    e.preventDefault();
    if (!declarationSigned) {
      showToast("You must confirm the active practice declaration before submitting.", "error");
      return;
    }

    try {
      setSubmittingApp(true);
      let documentId: string | undefined;

      // If user selected a file, upload it first to document management
      if (selectedFile) {
        const formData = new FormData();
        formData.append("file", selectedFile);
        formData.append("category", "RENEWAL_DOCUMENT");
        formData.append("notes", "Submitted during annual membership renewal application.");

        const uploadRes = await fetch("/api/v1/member/documents", {
          method: "POST",
          body: formData,
        });
        const uploadData = await uploadRes.json();
        if (!uploadRes.ok) {
          throw new Error(uploadData.error?.message || "Failed to upload renewal document.");
        }
        documentId = uploadData.data.id;
      }

      // Submit renewal application
      const res = await fetch("/api/v1/member/renewals", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          declarationSigned: true,
          chamberOrOffice: chamberOrOffice.trim() || undefined,
          contactMobile: contactMobile.trim() || undefined,
          contactEmail: contactEmail.trim() || undefined,
          activePracticeProof: activePracticeProof.trim() || undefined,
          documentId,
        }),
      });

      const resData = await res.json();
      if (!res.ok) {
        throw new Error(resData.error?.message || "Failed to submit renewal application.");
      }

      showToast(`Renewal application ${resData.data.renewalNumber} submitted successfully!`);
      setSelectedFile(null);
      await refreshData();
    } catch (err: unknown) {
      showToast(err instanceof Error ? err.message : "Error submitting renewal", "error");
    } finally {
      setSubmittingApp(false);
    }
  }

  async function handleOnlinePayment(renewalId: string) {
    try {
      setPayingRenewal(true);
      // Simulate Razorpay payment gateway capture
      const res = await fetch(`/api/v1/member/renewals/${renewalId}/payment`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          paymentMode: "RAZORPAY",
          gatewayPaymentId: `pay_rzp_${Date.now()}`,
          gatewayOrderId: `order_rzp_${Date.now()}`,
        }),
      });

      const resData = await res.json();
      if (!res.ok) {
        throw new Error(resData.error?.message || "Failed to capture online payment.");
      }

      showToast(
        `Payment successful! Official receipt ${resData.data.receipt?.receiptNumber} issued. Application is now under scrutiny.`
      );
      await refreshData();
    } catch (err: unknown) {
      showToast(err instanceof Error ? err.message : "Payment processing failed", "error");
    } finally {
      setPayingRenewal(false);
    }
  }

  const { member, activePeriod, feeBreakdown, pendingRenewal, pastRenewals } = data;

  // Validity badge helper
  function getValidityBadge() {
    if (member.isLifetime) {
      return (
        <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-100 px-3 py-1 text-xs font-bold text-emerald-900 border border-emerald-300">
          <Sparkles className="h-3.5 w-3.5 text-amber-600" />
          <span>Lifetime Validity (Permanent)</span>
        </span>
      );
    }
    if (member.renewalStatus === "EXPIRED") {
      return (
        <span className="inline-flex items-center gap-1.5 rounded-full bg-rose-100 px-3 py-1 text-xs font-bold text-rose-900 border border-rose-300">
          <ShieldAlert className="h-3.5 w-3.5 text-rose-700" />
          <span>Membership Expired</span>
        </span>
      );
    }
    if (member.renewalStatus === "OVERDUE") {
      return (
        <span className="inline-flex items-center gap-1.5 rounded-full bg-amber-100 px-3 py-1 text-xs font-bold text-amber-900 border border-amber-300">
          <BadgeAlert className="h-3.5 w-3.5 text-amber-700" />
          <span>Renewal Overdue</span>
        </span>
      );
    }
    if (member.renewalStatus === "DUE_SOON") {
      return (
        <span className="inline-flex items-center gap-1.5 rounded-full bg-amber-50 px-3 py-1 text-xs font-bold text-amber-800 border border-amber-200">
          <Clock className="h-3.5 w-3.5 text-amber-600" />
          <span>Expiring Soon ({member.daysUntilExpiry} days left)</span>
        </span>
      );
    }
    return (
      <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-50 px-3 py-1 text-xs font-bold text-emerald-800 border border-emerald-200">
        <CheckCircle2 className="h-3.5 w-3.5 text-emerald-700" />
        <span>Active &amp; In Good Standing ({member.daysUntilExpiry} days left)</span>
      </span>
    );
  }

  return (
    <div className="space-y-6">
      {/* Toast Alert */}
      {toastMessage && (
        <div
          className={`fixed bottom-5 right-5 z-50 flex items-center gap-2 rounded-lg px-4 py-3 text-xs font-semibold shadow-xl transition-all ${
            toastMessage.type === "success"
              ? "bg-[#202631] text-white border border-[#3979D5]"
              : "bg-rose-700 text-white"
          }`}
        >
          {toastMessage.type === "success" ? (
            <CheckCircle2 className="h-4 w-4 text-[#3979D5]" />
          ) : (
            <AlertCircle className="h-4 w-4 text-white" />
          )}
          <span>{toastMessage.text}</span>
        </div>
      )}

      {/* Top Validity & Status Card */}
      <div className="rounded-xl border border-[#E2E7EE] bg-white p-6 shadow-sm">
        <div className="flex flex-wrap items-center justify-between gap-4 border-b border-[#E2E7EE] pb-5">
          <div className="space-y-1">
            <span className="text-[11px] font-semibold uppercase tracking-wider text-[#3979D5]">
              Bar Association Annual Subscription
            </span>
            <h2 className="tracking-tight text-xl font-bold text-[#202631]">{member.fullName}</h2>
            <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500 font-mono">
              <span>Membership: <strong>{member.membershipNumber}</strong></span>
              <span>•</span>
              <span className="text-[#202631] font-semibold">{member.category}</span>
            </div>
          </div>
          <div>{getValidityBadge()}</div>
        </div>

        <div className="mt-5 grid grid-cols-1 sm:grid-cols-3 gap-4 text-xs">
          <div className="rounded-lg bg-[#F8FAFC] border border-[#e2e8f0] p-4">
            <span className="text-[10px] uppercase font-bold text-slate-500">Current Validity</span>
            <p className="mt-1 font-mono text-base font-bold text-[#202631]">
              {member.validUntil ? new Date(member.validUntil).toISOString().slice(0, 10) : "Permanent"}
            </p>
            <p className="mt-1 text-[11px] text-slate-500">
              {member.isLifetime ? "No renewal required" : "Governed by Bar Constitution"}
            </p>
          </div>

          <div className="rounded-lg bg-[#F8FAFC] border border-[#e2e8f0] p-4">
            <span className="text-[10px] uppercase font-bold text-slate-500">Annual Subscription Period</span>
            <p className="mt-1 text-sm font-bold text-[#202631]">
              {activePeriod ? activePeriod.title : `Financial Year ${new Date().getFullYear()}`}
            </p>
            <p className="mt-1 text-[11px] text-slate-500">
              Due Date:{" "}
              <strong className="font-mono">
                {activePeriod ? new Date(activePeriod.dueDate).toISOString().slice(0, 10) : "31-March"}
              </strong>
            </p>
          </div>

          <div className="rounded-lg bg-[#F8FAFC] border border-[#e2e8f0] p-4">
            <span className="text-[10px] uppercase font-bold text-slate-500">Applicable Fee</span>
            <p className="mt-1 font-mono text-base font-bold text-emerald-800">
              {member.isLifetime ? "₹0.00" : `₹${feeBreakdown.totalFee.toFixed(2)}`}
            </p>
            <p className="mt-1 text-[11px] text-slate-500">
              {feeBreakdown.isLate ? (
                <span className="text-rose-700 font-semibold">Includes ₹{feeBreakdown.lateFee} late surcharge</span>
              ) : (
                "Standard annual rate"
              )}
            </p>
          </div>
        </div>
      </div>

      {/* Lifetime Member Notification */}
      {member.isLifetime && (
        <div className="rounded-xl border border-emerald-200 bg-emerald-50/70 p-5 text-xs text-emerald-900 flex items-start gap-3">
          <Sparkles className="h-5 w-5 text-emerald-700 shrink-0 mt-0.5" />
          <div className="space-y-1">
            <h3 className="tracking-tight text-sm font-bold text-emerald-900">
              Honorary / Lifetime Membership Exemption
            </h3>
            <p className="leading-relaxed">
              As an enrolled Life Member of the Bar Association, your membership and digital advocate identity card have
              permanent validity. You are exempt from annual subscription renewal procedures and recurring fees.
            </p>
          </div>
        </div>
      )}

      {/* Active / Pending Renewal Application Status Banner */}
      {!member.isLifetime && pendingRenewal && (
        <div className="rounded-xl border border-[#E2E7EE] bg-white p-6 shadow-sm space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#E2E7EE] pb-4">
            <div className="flex items-center gap-2.5">
              <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-[#202631] text-white">
                <FileCheck className="h-5 w-5" />
              </div>
              <div>
                <h3 className="tracking-tight text-lg font-bold text-[#202631]">
                  Active Renewal Application
                </h3>
                <p className="text-xs font-mono text-slate-500">
                  Application No: <strong>{pendingRenewal.renewalNumber}</strong> • Year: {pendingRenewal.renewalYear}
                </p>
              </div>
            </div>
            <div>
              {pendingRenewal.status === "APPROVED" ? (
                <span className="rounded-full bg-emerald-100 px-3 py-1 text-xs font-bold text-emerald-800">
                  Approved &amp; Activated
                </span>
              ) : pendingRenewal.status === "REJECTED" ? (
                <span className="rounded-full bg-rose-100 px-3 py-1 text-xs font-bold text-rose-800">
                  Application Rejected
                </span>
              ) : pendingRenewal.status === "UNDER_REVIEW" ? (
                <span className="rounded-full bg-blue-100 px-3 py-1 text-xs font-bold text-blue-800">
                  Under Committee Review
                </span>
              ) : (
                <span className="rounded-full bg-amber-100 px-3 py-1 text-xs font-bold text-amber-800">
                  Payment Pending
                </span>
              )}
            </div>
          </div>

          {/* Rejection Details & Resubmit CTA */}
          {pendingRenewal.status === "REJECTED" && (
            <div className="rounded-lg border border-rose-300 bg-rose-50 p-4 text-xs text-rose-900 space-y-2">
              <div className="flex items-center gap-2 font-bold text-rose-800">
                <XCircle className="h-4 w-4 shrink-0 text-rose-700" />
                <span>Committee Adjudication Remarks:</span>
              </div>
              <p className="pl-6 text-xs leading-relaxed text-rose-950 font-medium">
                {pendingRenewal.rejectionReason}
              </p>
              {pendingRenewal.reviewRemarks && (
                <p className="pl-6 text-[11px] text-rose-800">
                  Notes: <em>{pendingRenewal.reviewRemarks}</em>
                </p>
              )}
            </div>
          )}

          {/* Payment & Receipt Summary */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="rounded-lg border border-[#e2e8f0] bg-[#F8FAFC] p-4 text-xs space-y-2">
              <span className="text-[10px] uppercase font-bold text-slate-500">Renewal Fee Payable</span>
              <div className="flex justify-between text-slate-600">
                <span>Base Annual Fee:</span>
                <span className="font-mono">₹{Number(pendingRenewal.amount).toFixed(2)}</span>
              </div>
              {Number(pendingRenewal.lateFee) > 0 && (
                <div className="flex justify-between text-rose-700">
                  <span>Late Fee Surcharge:</span>
                  <span className="font-mono">+₹{Number(pendingRenewal.lateFee).toFixed(2)}</span>
                </div>
              )}
              <div className="flex justify-between border-t border-slate-200 pt-1 font-bold text-[#202631]">
                <span>Total Fee:</span>
                <span className="font-mono">
                  ₹{(Number(pendingRenewal.amount) + Number(pendingRenewal.lateFee)).toFixed(2)}
                </span>
              </div>
            </div>

            <div className="rounded-lg border border-[#e2e8f0] bg-[#F8FAFC] p-4 text-xs space-y-2">
              <span className="text-[10px] uppercase font-bold text-slate-500">Payment Status</span>
              {pendingRenewal.payment?.status === "CAPTURED" ? (
                <div className="space-y-1.5">
                  <div className="flex items-center gap-1.5 text-emerald-800 font-bold">
                    <CheckCircle2 className="h-4 w-4" />
                    <span>Payment Verified ({pendingRenewal.payment.paymentMode})</span>
                  </div>
                  <p className="font-mono text-[11px] text-slate-600">
                    Official Receipt:{" "}
                    <strong>{pendingRenewal.payment.receipt?.receiptNumber ?? "Pending Folio"}</strong>
                  </p>
                  <button
                    onClick={() => setShowReceiptModal(pendingRenewal.payment?.receipt ?? null)}
                    className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#202631] hover:underline"
                  >
                    <Receipt className="h-3 w-3 text-[#3979D5]" />
                    <span>View Official Payment Receipt</span>
                  </button>
                </div>
              ) : (
                <div className="space-y-2">
                  <div className="flex items-center gap-1.5 text-amber-800 font-bold">
                    <CreditCard className="h-4 w-4" />
                    <span>Payment Outstanding</span>
                  </div>
                  <p className="text-[11px] text-slate-600">
                    Pay online via Razorpay or deposit cash/cheque at the Association counter.
                  </p>
                  <button
                    onClick={() => handleOnlinePayment(pendingRenewal.id)}
                    disabled={payingRenewal}
                    className="inline-flex items-center gap-1.5 rounded-lg bg-[#3979D5] px-4 py-2 text-xs font-semibold text-white hover:bg-[#2D67BC] transition disabled:opacity-50"
                  >
                    {payingRenewal ? (
                      <Loader2 className="h-3.5 w-3.5 animate-spin" />
                    ) : (
                      <CreditCard className="h-3.5 w-3.5 text-[#3979D5]" />
                    )}
                    <span>Pay Online (Razorpay)</span>
                  </button>
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Renewal Submission Form (When eligible and no pending application) */}
      {!member.isLifetime && (!pendingRenewal || pendingRenewal.status === "REJECTED") && (
        <div className="rounded-xl border border-[#E2E7EE] bg-white p-6 shadow-sm space-y-5">
          <div className="border-b border-[#E2E7EE] pb-4">
            <span className="text-[11px] font-semibold uppercase tracking-wider text-[#3979D5]">
              Application Desk
            </span>
            <h3 className="tracking-tight text-lg font-bold text-[#202631]">
              Submit Membership Renewal Application
            </h3>
            <p className="text-xs text-[#697586]">
              Confirm your practice status, contact details, and declaration to initiate renewal for the upcoming term.
            </p>
          </div>

          <form onSubmit={handleSubmitApplication} className="space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="space-y-1">
                <label className="text-xs font-semibold uppercase text-slate-700">Chamber / Court Office Address</label>
                <input
                  type="text"
                  value={chamberOrOffice}
                  onChange={(e) => setChamberOrOffice(e.target.value)}
                  placeholder="e.g. Chamber No. 42, High Court Block B"
                  className="w-full rounded-md border border-[#cbd5e1] px-3 py-2 text-xs text-[#202631] focus:border-[#202631] focus:outline-none"
                />
              </div>

              <div className="space-y-1">
                <label className="text-xs font-semibold uppercase text-slate-700">Active Mobile Number</label>
                <input
                  type="text"
                  value={contactMobile}
                  onChange={(e) => setContactMobile(e.target.value)}
                  placeholder="e.g. +91 9876543210"
                  className="w-full rounded-md border border-[#cbd5e1] px-3 py-2 text-xs text-[#202631] focus:border-[#202631] focus:outline-none font-mono"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="space-y-1">
                <label className="text-xs font-semibold uppercase text-slate-700">Email Address</label>
                <input
                  type="email"
                  value={contactEmail}
                  onChange={(e) => setContactEmail(e.target.value)}
                  placeholder="e.g. advocate@example.org"
                  className="w-full rounded-md border border-[#cbd5e1] px-3 py-2 text-xs text-[#202631] focus:border-[#202631] focus:outline-none"
                />
              </div>

              <div className="space-y-1">
                <label className="text-xs font-semibold uppercase text-slate-700">
                  Active Practice Reference / COP No
                </label>
                <input
                  type="text"
                  value={activePracticeProof}
                  onChange={(e) => setActivePracticeProof(e.target.value)}
                  placeholder="e.g. COP/UP/2026/XXXXX or Case filing folio"
                  className="w-full rounded-md border border-[#cbd5e1] px-3 py-2 text-xs text-[#202631] focus:border-[#202631] focus:outline-none font-mono"
                />
              </div>
            </div>

            {/* Document Upload */}
            <div className="space-y-1">
              <label className="text-xs font-semibold uppercase text-slate-700 flex items-center justify-between">
                <span>Attach Renewal Document / COP Certificate (Optional PDF/JPG)</span>
                <Link
                  href={ROUTES.MEMBER.DOCUMENTS}
                  className="text-[11px] font-normal text-[#202631] hover:underline"
                >
                  Manage documents &rarr;
                </Link>
              </label>
              <div className="flex items-center gap-3">
                <input
                  type="file"
                  accept=".pdf,.jpg,.jpeg,.png"
                  onChange={(e) => setSelectedFile(e.target.files?.[0] ?? null)}
                  className="w-full text-xs text-slate-500 file:mr-4 file:py-2 file:px-4 file:rounded-md file:border-0 file:text-xs file:font-semibold file:bg-[#202631] file:text-white hover:file:bg-[#3979D5] cursor-pointer"
                />
              </div>
            </div>

            {/* Statutory Declaration */}
            <div className="rounded-lg border border-[#e2e8f0] bg-[#F8FAFC] p-4 text-xs space-y-2">
              <div className="flex items-start gap-2.5">
                <input
                  type="checkbox"
                  id="declarationCheck"
                  checked={declarationSigned}
                  onChange={(e) => setDeclarationSigned(e.target.checked)}
                  className="mt-0.5 h-4 w-4 rounded border-[#cbd5e1] text-[#202631] focus:ring-[#202631] cursor-pointer"
                />
                <label htmlFor="declarationCheck" className="text-slate-700 leading-relaxed cursor-pointer">
                  <strong>Statutory Declaration:</strong> I solemnly affirm that I am an actively practicing advocate
                  on the rolls of the State Bar Council and not engaged in any full-time commercial employment or
                  activity incompatible with the legal profession. I agree to abide by all Bar Association rules and
                  resolutions.
                </label>
              </div>
            </div>

            {/* Submission CTA */}
            <div className="flex items-center justify-between border-t border-[#E2E7EE] pt-4">
              <div className="text-xs text-slate-600">
                Total Subscription Payable:{" "}
                <strong className="font-mono text-[#202631] text-sm">₹{feeBreakdown.totalFee.toFixed(2)}</strong>
              </div>
              <button
                type="submit"
                disabled={submittingApp}
                className="inline-flex items-center gap-2 rounded-lg bg-[#3979D5] px-6 py-2.5 text-xs font-semibold text-white hover:bg-[#2D67BC] transition disabled:opacity-50"
              >
                {submittingApp && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
                <span>Submit Renewal Application</span>
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Past Renewal History Table */}
      <div className="rounded-xl border border-[#E2E7EE] bg-white p-6 shadow-sm space-y-4">
        <div className="border-b border-[#E2E7EE] pb-3">
          <h3 className="tracking-tight text-base font-bold text-[#202631]">
            Renewal &amp; Subscription History
          </h3>
          <p className="text-xs text-[#697586]">
            Official records of previous renewals, validity extensions, and fee payments.
          </p>
        </div>

        {pastRenewals.length === 0 ? (
          <p className="py-6 text-center text-xs text-slate-400">No previous renewal records found.</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="min-w-full divide-y divide-[#E2E7EE] text-left text-xs">
              <thead className="bg-[#F8FAFC] text-[10px] font-semibold uppercase tracking-wider text-slate-500">
                <tr>
                  <th className="px-4 py-2.5">Application #</th>
                  <th className="px-4 py-2.5">Year</th>
                  <th className="px-4 py-2.5">Status</th>
                  <th className="px-4 py-2.5">Extended Validity</th>
                  <th className="px-4 py-2.5">Amount Paid</th>
                  <th className="px-4 py-2.5">Receipt #</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E2E7EE]">
                {pastRenewals.map((r) => (
                  <tr key={r.id} className="hover:bg-slate-50 transition">
                    <td className="px-4 py-3 font-mono font-bold text-[#202631]">{r.renewalNumber}</td>
                    <td className="px-4 py-3 font-mono">{r.renewalYear}</td>
                    <td className="px-4 py-3">
                      <span className="font-semibold text-xs text-emerald-800">{r.status}</span>
                    </td>
                    <td className="px-4 py-3 font-mono text-slate-600">
                      {r.requestedValidUntil ? new Date(r.requestedValidUntil).toISOString().slice(0, 10) : "N/A"}
                    </td>
                    <td className="px-4 py-3 font-mono">
                      ₹{(Number(r.amount) + Number(r.lateFee)).toFixed(2)}
                    </td>
                    <td className="px-4 py-3">
                      {r.payment?.receipt?.receiptNumber ? (
                        <button
                          onClick={() => setShowReceiptModal(r.payment?.receipt ?? null)}
                          className="font-mono font-semibold text-[#202631] hover:underline"
                        >
                          {r.payment.receipt.receiptNumber}
                        </button>
                      ) : (
                        <span className="text-slate-400">—</span>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Official Receipt Modal */}
      {showReceiptModal && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4 backdrop-blur-sm"
        >
          <div className="w-full max-w-md overflow-hidden rounded-xl border border-[#E2E7EE] bg-white shadow-2xl p-6 space-y-4">
            <div className="flex items-center justify-between border-b border-[#E2E7EE] pb-3">
              <div className="flex items-center gap-2">
                <InstitutionalEmblem variant="navy-on-light" className="h-7 w-7" />
                <div>
                  <h4 className="tracking-tight text-sm font-bold text-[#202631]">
                    Official Subscription Receipt
                  </h4>
                  <p className="text-[10px] text-slate-500 font-medium">Bar Association Treasury Record</p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setShowReceiptModal(null)}
                className="text-slate-400 hover:text-slate-600 transition"
              >
                <XCircle className="h-5 w-5" />
              </button>
            </div>

            <div className="rounded-lg border border-[#e2e8f0] bg-[#F8FAFC] p-4 text-xs space-y-2">
              <div className="flex justify-between border-b border-slate-200/60 pb-2">
                <span className="text-slate-500 uppercase font-semibold text-[10px]">Receipt Folio No.</span>
                <span className="font-mono font-bold text-[#202631] text-xs">{showReceiptModal.receiptNumber}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-500 uppercase font-semibold text-[10px]">Issued Date</span>
                <span className="font-mono text-[#202631]">
                  {showReceiptModal.issuedAt ? new Date(showReceiptModal.issuedAt).toLocaleString("en-IN") : "Confirmed"}
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-500 uppercase font-semibold text-[10px]">Advocate Name</span>
                <span className="font-bold text-[#202631]">{member.fullName}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-500 uppercase font-semibold text-[10px]">Membership No</span>
                <span className="font-mono font-bold text-[#202631]">{member.membershipNumber}</span>
              </div>
              <div className="flex justify-between border-t border-slate-200/60 pt-2">
                <span className="text-slate-500 uppercase font-semibold text-[10px]">Purpose</span>
                <span className="text-slate-700 font-medium">Annual Practice Certificate Renewal</span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-500 uppercase font-semibold text-[10px]">Status</span>
                <span className="font-semibold text-emerald-800">Verified &amp; Stamped</span>
              </div>
            </div>

            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => window.print()}
                className="inline-flex items-center gap-1.5 rounded-lg border border-[#202631] bg-white px-3 py-2 text-xs font-semibold text-[#202631] hover:bg-[#EAF1FC]/50 transition"
              >
                <Printer className="h-3.5 w-3.5" />
                <span>Print / Save PDF</span>
              </button>
              <button
                type="button"
                onClick={() => setShowReceiptModal(null)}
                className="rounded-lg bg-[#3979D5] px-4 py-2 text-xs font-semibold text-white hover:bg-[#2D67BC] transition"
              >
                Close Receipt
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
