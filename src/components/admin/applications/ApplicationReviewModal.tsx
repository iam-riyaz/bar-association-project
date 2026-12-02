"use client";

import { useEffect, useState } from "react";
import {
  AlertCircle,
  Building,
  Calendar,
  CheckCircle2,
  Clock,
  Download,
  Eye,
  FileCheck2,
  FileText,
  Loader2,
  Mail,
  MapPin,
  Phone,
  ShieldAlert,
  ShieldCheck,
  User,
  X,
  XCircle,
} from "lucide-react";
import type { ApplicationItem } from "./ApplicationsManagementClient";

interface ApplicationDetail extends ApplicationItem {
  fatherOrSpouseName?: string | null;
  dateOfBirth?: string | null;
  residentialAddress?: string | null;
  chamberAddress?: string | null;
  enrollmentDate?: string | null;
  photoUrl?: string | null;
  signatureUrl?: string | null;
  reviewRemarks?: string | null;
  correctionNotes?: string | null;
  reviewedAt?: string | null;
  reviewedBy?: { id: string; fullName: string } | null;
  approvedMember?: { id: string; membershipNumber: string; status: string } | null;
}

interface ApplicationReviewModalProps {
  application: ApplicationItem | null;
  onClose: () => void;
  onSuccess: (updated: ApplicationItem) => void;
  canApprove?: boolean;
  canReject?: boolean;
}

const PRESET_REJECTION_REASONS = [
  "State Bar Council Enrollment Number is invalid or could not be verified",
  "Certificate of Practice (COP) is expired or missing mandatory verification",
  "Uploaded Bar Council sanad or identity documents are blurred / illegible",
  "Chamber address / local practice credentials failed verification",
  "Disciplinary proceeding or show cause notice pending before State Bar Council",
  "Incomplete declaration or mismatch in applicant personal particulars",
];

export function ApplicationReviewModal({
  application,
  onClose,
  onSuccess,
  canApprove = true,
  canReject = true,
}: ApplicationReviewModalProps) {
  const [detail, setDetail] = useState<ApplicationDetail | null>(application);
  const [fetching, setFetching] = useState(false);
  const [action, setAction] = useState<"APPROVE" | "REJECT" | "UNDER_REVIEW">("APPROVE");
  const [reviewRemarks, setReviewRemarks] = useState("Verified against State Bar Council records. Eligible for membership.");
  const [rejectionReason, setRejectionReason] = useState("");
  const [correctionNotes, setCorrectionNotes] = useState("");
  const [initialPassword, setInitialPassword] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [createdCredentials, setCreatedCredentials] = useState<{
    email: string;
    membershipNumber: string;
    initialPassword: string;
  } | null>(null);

  // Fetch full details if needed
  useEffect(() => {
    if (!application?.id) return;
    setDetail(application);
    setFetching(true);
    setError(null);

    fetch(`/api/v1/admin/applications/${application.id}`)
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (data?.success && data.data) {
          setDetail(data.data);
          if (data.data.status === "APPROVED") {
            setAction("APPROVE");
          } else if (data.data.status === "REJECTED") {
            setAction("REJECT");
          }
        }
      })
      .catch((err) => {
        console.error("Failed to load application details:", err);
      })
      .finally(() => {
        setFetching(false);
      });
  }, [application?.id]);

  if (!application || !detail) return null;

  const isProcessed = detail.status === "APPROVED" || detail.status === "REJECTED";

  async function handleSubmitReview() {
    if (!detail) return;
    setError(null);

    if (action === "REJECT" && !rejectionReason.trim()) {
      setError("Please provide a specific reason for rejection.");
      return;
    }

    try {
      setSubmitting(true);
      const payload: Record<string, unknown> = {
        status: action === "APPROVE" ? "APPROVED" : action === "REJECT" ? "REJECTED" : "UNDER_REVIEW",
        reviewRemarks:
          action === "APPROVE"
            ? reviewRemarks.trim() || "Approved"
            : action === "REJECT"
              ? rejectionReason.trim()
              : reviewRemarks.trim() || "Marked under review",
      };

      if (action === "REJECT" && correctionNotes.trim()) {
        payload.correctionNotes = correctionNotes.trim();
      }

      if (action === "APPROVE" && initialPassword.trim()) {
        payload.initialPassword = initialPassword.trim();
      }

      const res = await fetch(`/api/v1/admin/applications/${detail.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });

      const json = await res.json();
      if (!res.ok || !json.success) {
        throw new Error(json.error?.message || "Failed to submit application review.");
      }

      const updatedApplication: ApplicationItem = {
        id: detail.id,
        applicationNumber: detail.applicationNumber,
        fullName: detail.fullName,
        email: detail.email,
        mobile: detail.mobile,
        enrollmentNumber: detail.enrollmentNumber,
        stateBarCouncil: detail.stateBarCouncil,
        copNumber: detail.copNumber,
        createdAt: detail.createdAt,
        status: payload.status as ApplicationItem["status"],
        category: detail.category,
        documents: detail.documents,
      };

      onSuccess(updatedApplication);

      if (json.data?.initialPassword) {
        setCreatedCredentials({
          email: detail.email,
          membershipNumber: json.data.member?.membershipNumber ?? "Enrolled",
          initialPassword: json.data.initialPassword,
        });
      } else {
        onClose();
      }
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "An error occurred while updating application.");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div
      role="dialog"
      aria-modal="true"
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4 backdrop-blur-xs"
    >
      <div className="w-full max-w-3xl max-h-[92vh] flex flex-col overflow-hidden rounded-xl border border-slate-200 bg-white shadow-2xl">
        {/* Modal Header */}
        <div className="flex items-center justify-between border-b border-slate-200 bg-[#202631] px-6 py-4 text-white">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-white/10 text-[#3979D5]">
              <FileCheck2 className="h-5 w-5" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h2 className="tracking-tight text-lg font-bold">Scrutiny &amp; Membership Adjudication</h2>
                <span
                  className={`inline-flex items-center px-2 py-0.5 rounded text-[10px] font-bold tracking-wider uppercase ${
                    detail.status === "APPROVED"
                      ? "bg-emerald-500/20 text-emerald-300 border border-emerald-400/40"
                      : detail.status === "REJECTED"
                        ? "bg-rose-500/20 text-rose-300 border border-rose-400/40"
                        : detail.status === "UNDER_REVIEW"
                          ? "bg-amber-500/20 text-amber-300 border border-amber-400/40"
                          : "bg-blue-500/20 text-blue-300 border border-blue-400/40"
                  }`}
                >
                  {detail.status.replace(/_/g, " ")}
                </span>
              </div>
              <p className="text-xs text-slate-300 font-mono mt-0.5">
                Application: <strong>{detail.applicationNumber}</strong> &middot; Category: {detail.category?.name}
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="rounded p-1 text-slate-300 transition hover:bg-white/10 hover:text-white"
            title="Close dialog"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Modal Scrollable Body */}
        {createdCredentials ? (
          <div className="p-8 text-center space-y-5">
            <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-full bg-emerald-100 text-emerald-700">
              <CheckCircle2 className="h-8 w-8" />
            </div>
            <div>
              <h3 className="tracking-tight text-xl font-bold text-[#202631]">
                Membership Application Approved!
              </h3>
              <p className="text-xs text-slate-600 mt-1">
                The member account has been successfully provisioned. Provide these login details to the advocate:
              </p>
            </div>

            <div className="rounded-xl border border-emerald-300 bg-emerald-50/60 p-4 text-left font-mono text-xs space-y-3 max-w-lg mx-auto">
              <div className="flex justify-between items-center border-b border-emerald-200 pb-2">
                <span className="text-slate-600 font-sans">Login Portal:</span>
                <a href="/auth/member/login" target="_blank" rel="noreferrer" className="font-bold text-blue-600 underline">
                  /auth/member/login
                </a>
              </div>
              <div className="flex justify-between items-center border-b border-emerald-200 pb-2">
                <span className="text-slate-600 font-sans">Identifier / Email:</span>
                <span className="font-bold text-slate-900">{createdCredentials.email}</span>
              </div>
              <div className="flex justify-between items-center border-b border-emerald-200 pb-2">
                <span className="text-slate-600 font-sans">Membership Number:</span>
                <span className="font-bold text-emerald-800">{createdCredentials.membershipNumber}</span>
              </div>
              <div className="flex justify-between items-center">
                <span className="text-slate-600 font-sans">Initial Password:</span>
                <span className="bg-amber-100 border border-amber-300 px-2.5 py-1 rounded font-bold text-sm text-[#202631]">
                  {createdCredentials.initialPassword}
                </span>
              </div>
            </div>

            <p className="text-[11px] text-slate-500 max-w-md mx-auto">
              Advocates can change their password at any time in their Member Profile or reset it via &ldquo;Forgot Password&rdquo;.
            </p>

            <button
              type="button"
              onClick={onClose}
              className="rounded-lg bg-[#3979D5] px-6 py-2.5 text-xs font-bold text-white hover:bg-[#2D67BC] transition"
            >
              Done &middot; Return to Applications
            </button>
          </div>
        ) : (
          <div className="flex-1 overflow-y-auto p-6 space-y-6">
          {error && (
            <div className="flex items-start gap-2.5 rounded-lg border border-rose-200 bg-rose-50 p-3.5 text-xs text-rose-800">
              <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" />
              <span>{error}</span>
            </div>
          )}

          {fetching && (
            <div className="flex items-center justify-center py-4 text-xs text-slate-500 gap-2">
              <Loader2 className="h-4 w-4 animate-spin text-[#202631]" />
              <span>Loading complete application dossier...</span>
            </div>
          )}

          {/* 1. Applicant Particulars */}
          <div className="rounded-lg border border-slate-200 bg-slate-50/70 p-4">
            <h3 className="tracking-tight text-sm font-bold text-[#202631] border-b border-slate-200 pb-2 mb-3 flex items-center justify-between">
              <span>Applicant Particulars</span>
              <span className="text-[11px] font-mono text-slate-500">
                Submitted: {new Date(detail.createdAt).toLocaleDateString()}
              </span>
            </h3>

            <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-3.5 text-xs">
              <div>
                <span className="text-slate-500 block">Advocate Full Name</span>
                <span className="font-semibold text-slate-900">{detail.fullName}</span>
              </div>
              <div>
                <span className="text-slate-500 block">Father / Spouse Name</span>
                <span className="font-medium text-slate-800">{detail.fatherOrSpouseName || "—"}</span>
              </div>
              <div>
                <span className="text-slate-500 block">Date of Birth</span>
                <span className="font-medium text-slate-800">
                  {detail.dateOfBirth ? new Date(detail.dateOfBirth).toLocaleDateString() : "—"}
                </span>
              </div>
              <div>
                <span className="text-slate-500 block">Enrollment Number</span>
                <span className="font-mono font-semibold text-[#202631]">{detail.enrollmentNumber}</span>
              </div>
              <div>
                <span className="text-slate-500 block">State Bar Council</span>
                <span className="font-medium text-slate-800">{detail.stateBarCouncil}</span>
              </div>
              <div>
                <span className="text-slate-500 block">Certificate of Practice (COP)</span>
                <span className="font-mono font-medium text-slate-800">{detail.copNumber || "Pending Submission"}</span>
              </div>
              <div>
                <span className="text-slate-500 block">Email Address</span>
                <a href={`mailto:${detail.email}`} className="font-medium text-blue-600 hover:underline">
                  {detail.email}
                </a>
              </div>
              <div>
                <span className="text-slate-500 block">Mobile Number</span>
                <span className="font-medium text-slate-800">{detail.mobile}</span>
              </div>
              <div>
                <span className="text-slate-500 block">Applied Category</span>
                <span className="font-semibold text-emerald-800">{detail.category?.name}</span>
              </div>
            </div>

            {/* Address rows */}
            <div className="mt-3.5 pt-3 border-t border-slate-200 grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
              <div>
                <span className="text-slate-500 block flex items-center gap-1">
                  <MapPin className="h-3 w-3 text-slate-400" />
                  <span>Residential Address</span>
                </span>
                <p className="mt-0.5 text-slate-700 leading-relaxed">{detail.residentialAddress || "Not provided"}</p>
              </div>
              <div>
                <span className="text-slate-500 block flex items-center gap-1">
                  <Building className="h-3 w-3 text-slate-400" />
                  <span>Chamber / Office Address</span>
                </span>
                <p className="mt-0.5 text-slate-700 leading-relaxed">{detail.chamberAddress || "Court complex chamber"}</p>
              </div>
            </div>
          </div>

          {/* 2. Verification Documents */}
          <div className="rounded-lg border border-slate-200 p-4">
            <h3 className="tracking-tight text-sm font-bold text-[#202631] mb-2 flex items-center gap-2">
              <FileText className="h-4 w-4 text-[#3979D5]" />
              <span>Uploaded Verification Documents</span>
              <span className="text-xs font-normal text-slate-500">
                ({detail.documents?.length || 0} attached)
              </span>
            </h3>

            {detail.documents && detail.documents.length > 0 ? (
              <div className="divide-y divide-slate-100 mt-2">
                {detail.documents.map((doc) => (
                  <div key={doc.id} className="flex flex-wrap items-center justify-between gap-3 py-2.5 text-xs">
                    <div>
                      <span className="font-semibold text-slate-800 block">
                        {doc.documentType.replace(/_/g, " ")}
                      </span>
                      <span className="font-mono text-[11px] text-slate-500">{doc.fileName}</span>
                    </div>

                    <div className="flex items-center gap-2">
                      <span
                        className={`inline-flex items-center px-2 py-0.5 rounded text-[10px] font-semibold ${
                          doc.verificationStatus === "VERIFIED"
                            ? "bg-emerald-100 text-emerald-800"
                            : doc.verificationStatus === "REJECTED"
                              ? "bg-rose-100 text-rose-800"
                              : "bg-amber-100 text-amber-800"
                        }`}
                      >
                        {doc.verificationStatus}
                      </span>
                      <a
                        href={`/api/v1/documents/${doc.id}/preview`}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1 rounded border border-slate-300 px-2.5 py-1 text-[11px] font-medium text-slate-700 hover:bg-slate-100 transition"
                      >
                        <Eye className="h-3 w-3" />
                        <span>Preview</span>
                      </a>
                      <a
                        href={`/api/v1/documents/${doc.id}/download`}
                        className="inline-flex items-center gap-1 rounded border border-slate-300 px-2.5 py-1 text-[11px] font-medium text-slate-700 hover:bg-slate-100 transition"
                      >
                        <Download className="h-3 w-3" />
                        <span>Download</span>
                      </a>
                    </div>
                  </div>
                ))}
              </div>
            ) : (
              <p className="text-xs text-slate-500 italic py-2">
                No electronic document files were uploaded with this submission.
              </p>
            )}
          </div>

          {/* 3. Already Processed Banner */}
          {isProcessed ? (
            <div
              className={`rounded-lg p-4 border ${
                detail.status === "APPROVED"
                  ? "bg-emerald-50 border-emerald-200 text-emerald-900"
                  : "bg-rose-50 border-rose-200 text-rose-900"
              }`}
            >
              <div className="flex items-center gap-2 tracking-tight font-bold text-base">
                {detail.status === "APPROVED" ? (
                  <>
                    <CheckCircle2 className="h-5 w-5 text-emerald-600" />
                    <span>Application Approved &amp; Member Enrolled</span>
                  </>
                ) : (
                  <>
                    <XCircle className="h-5 w-5 text-rose-600" />
                    <span>Application Rejected</span>
                  </>
                )}
              </div>

              <div className="mt-2 grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs">
                {detail.approvedMember && (
                  <div>
                    <span className="font-semibold">Permanent Membership No:</span>{" "}
                    <span className="font-mono font-bold text-slate-900">
                      {detail.approvedMember.membershipNumber}
                    </span>
                  </div>
                )}
                {detail.reviewedBy && (
                  <div>
                    <span className="font-semibold">Reviewed By:</span> {detail.reviewedBy.fullName}
                  </div>
                )}
                {detail.reviewedAt && (
                  <div>
                    <span className="font-semibold">Processed At:</span>{" "}
                    {new Date(detail.reviewedAt).toLocaleString()}
                  </div>
                )}
              </div>

              {detail.reviewRemarks && (
                <div className="mt-2.5 pt-2 border-t border-slate-200/60 text-xs">
                  <span className="font-semibold">Review Remarks:</span> {detail.reviewRemarks}
                </div>
              )}

              {/* Login Guide for this Approved Member */}
              <div className="mt-3.5 rounded-lg border border-emerald-300 bg-white p-3.5 text-xs text-slate-800 space-y-2">
                <div className="font-semibold text-[#202631] flex items-center gap-1.5">
                  <User className="h-4 w-4 text-[#3979D5]" />
                  <span>Advocate Member Portal Login Credentials:</span>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-[11px] font-mono">
                  <div>
                    <span className="text-slate-500 font-sans block">Member Portal:</span>
                    <a href="/auth/member/login" target="_blank" className="font-bold text-blue-600 underline">
                      /auth/member/login
                    </a>
                  </div>
                  <div>
                    <span className="text-slate-500 font-sans block">Accepted Identifier:</span>
                    <span className="font-semibold text-slate-900">{detail.email}</span>
                  </div>
                </div>
                <div className="text-[11px] text-slate-600 bg-slate-50 p-2 rounded border border-slate-200">
                  <span className="font-semibold text-[#202631]">Password:</span> The advocate can log in using their email or membership number ({detail.approvedMember?.membershipNumber}). If the advocate forgot their password or needs to set a new password, they can use{" "}
                  <a href="/auth/forgot-password" target="_blank" className="font-bold text-blue-600 underline">
                    /auth/forgot-password
                  </a>{" "}
                  to receive an instant reset link.
                </div>
              </div>
            </div>
          ) : (
            /* 4. Action Decision Console */
            <div className="rounded-lg border border-[#3979D5]/40 bg-[#FFFDF7] p-4 space-y-4">
              <h3 className="tracking-tight text-sm font-bold text-[#202631] flex items-center gap-2">
                <ShieldCheck className="h-4 w-4 text-[#3979D5]" />
                <span>Adjudication &amp; Approval Decision</span>
              </h3>

              {/* Action Tabs */}
              <div className="flex flex-wrap gap-2">
                {canApprove && (
                  <button
                    type="button"
                    onClick={() => setAction("APPROVE")}
                    className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-bold transition ${
                      action === "APPROVE"
                        ? "bg-emerald-700 text-white shadow-xs"
                        : "bg-white border border-slate-300 text-slate-700 hover:bg-slate-50"
                    }`}
                  >
                    <CheckCircle2 className="h-4 w-4" />
                    <span>Approve &amp; Enroll Member</span>
                  </button>
                )}

                {canReject && (
                  <button
                    type="button"
                    onClick={() => setAction("REJECT")}
                    className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-bold transition ${
                      action === "REJECT"
                        ? "bg-rose-700 text-white shadow-xs"
                        : "bg-white border border-slate-300 text-slate-700 hover:bg-slate-50"
                    }`}
                  >
                    <XCircle className="h-4 w-4" />
                    <span>Reject Application</span>
                  </button>
                )}

                <button
                  type="button"
                  onClick={() => setAction("UNDER_REVIEW")}
                  className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-bold transition ${
                    action === "UNDER_REVIEW"
                      ? "bg-amber-600 text-white shadow-xs"
                      : "bg-white border border-slate-300 text-slate-700 hover:bg-slate-50"
                  }`}
                >
                  <Clock className="h-4 w-4" />
                  <span>Mark Under Review</span>
                </button>
              </div>

              {/* Approval Fields */}
              {action === "APPROVE" && (
                <div className="space-y-3 pt-2">
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">
                      Approval &amp; Scrutiny Remarks
                    </label>
                    <textarea
                      rows={2}
                      value={reviewRemarks}
                      onChange={(e) => setReviewRemarks(e.target.value)}
                      placeholder="e.g. Verified credentials against State Bar Council records. Approved for enrollment."
                      className="w-full rounded-md border border-slate-300 p-2 text-xs text-slate-800 focus:border-[#202631] focus:outline-hidden"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">
                      Initial Member Portal Password (Optional)
                    </label>
                    <input
                      type="text"
                      value={initialPassword}
                      onChange={(e) => setInitialPassword(e.target.value)}
                      placeholder="Leave blank to auto-generate a secure temporary password"
                      className="w-full rounded-md border border-slate-300 p-2 text-xs font-mono text-slate-800 focus:border-[#202631] focus:outline-hidden"
                    />
                    <p className="text-[11px] text-slate-500 mt-0.5">
                      Upon approval, the system assigns a permanent membership number (`BA-YYYY-XXXX`), provisions their digital QR ID card, and links all uploaded credentials.
                    </p>
                  </div>
                </div>
              )}

              {/* Rejection Fields */}
              {action === "REJECT" && (
                <div className="space-y-3 pt-2">
                  <div>
                    <label className="block text-xs font-semibold text-rose-800 mb-1">
                      Reason for Rejection (Mandatory)
                    </label>
                    <textarea
                      rows={2}
                      value={rejectionReason}
                      onChange={(e) => setRejectionReason(e.target.value)}
                      placeholder="State clearly why the application cannot be accepted..."
                      className="w-full rounded-md border border-rose-300 p-2 text-xs text-slate-800 focus:border-rose-600 focus:outline-hidden bg-rose-50/30"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-medium text-slate-600 mb-1">
                      Quick Preset Rejection Reasons:
                    </label>
                    <div className="flex flex-wrap gap-1.5">
                      {PRESET_REJECTION_REASONS.map((preset) => (
                        <button
                          key={preset}
                          type="button"
                          onClick={() => setRejectionReason(preset)}
                          className="rounded border border-slate-200 bg-white px-2 py-1 text-[11px] text-slate-700 hover:bg-slate-100 hover:border-slate-300 transition text-left"
                        >
                          &bull; {preset}
                        </button>
                      ))}
                    </div>
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">
                      Correction Notes for Applicant (Optional)
                    </label>
                    <input
                      type="text"
                      value={correctionNotes}
                      onChange={(e) => setCorrectionNotes(e.target.value)}
                      placeholder="e.g. Please re-upload a clear scanned copy of your Bar Council Sanad"
                      className="w-full rounded-md border border-slate-300 p-2 text-xs text-slate-800 focus:border-[#202631] focus:outline-hidden"
                    />
                  </div>
                </div>
              )}

              {/* Under Review Fields */}
              {action === "UNDER_REVIEW" && (
                <div className="pt-2">
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Internal Investigation / Review Notes
                  </label>
                  <textarea
                    rows={2}
                    value={reviewRemarks}
                    onChange={(e) => setReviewRemarks(e.target.value)}
                    placeholder="e.g. Application held pending verification of court chamber allotment."
                    className="w-full rounded-md border border-slate-300 p-2 text-xs text-slate-800 focus:border-[#202631] focus:outline-hidden"
                  />
                </div>
              )}
            </div>
          )}
        </div>
        )}

        {/* Modal Footer Controls */}
        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-200 bg-slate-50 px-6 py-3.5">
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg border border-slate-300 bg-white px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-100 transition"
          >
            Cancel / Close
          </button>

          {!isProcessed && (
            <button
              type="button"
              disabled={submitting}
              onClick={handleSubmitReview}
              className={`inline-flex items-center gap-1.5 rounded-lg px-5 py-2 text-xs font-bold text-white shadow-xs transition disabled:opacity-50 ${
                action === "APPROVE"
                  ? "bg-emerald-700 hover:bg-emerald-800"
                  : action === "REJECT"
                    ? "bg-rose-700 hover:bg-rose-800"
                    : "bg-amber-600 hover:bg-amber-700"
              }`}
            >
              {submitting ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" />
                  <span>Processing...</span>
                </>
              ) : action === "APPROVE" ? (
                <>
                  <CheckCircle2 className="h-4 w-4" />
                  <span>Confirm Approval &amp; Enroll Member</span>
                </>
              ) : action === "REJECT" ? (
                <>
                  <XCircle className="h-4 w-4" />
                  <span>Confirm Rejection</span>
                </>
              ) : (
                <>
                  <Clock className="h-4 w-4" />
                  <span>Save Under Review</span>
                </>
              )}
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
