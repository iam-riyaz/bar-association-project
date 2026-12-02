"use client";

import { useState } from "react";
import { AlertCircle, Edit2, Loader2, RefreshCw, RotateCcw, UserCheck, UserX, X } from "lucide-react";
import type { ModalConfirmConfig } from "./ConfirmationModal";

export interface FullMemberDetail {
  id: string;
  membershipNumber: string;
  enrollmentNumber: string;
  enrollmentDate: string;
  stateBarCouncil: string;
  copNumber: string | null;
  fullName: string;
  fatherOrSpouseName: string | null;
  dateOfBirth: string | null;
  email: string;
  mobile: string;
  residentialAddress: string | null;
  chamberAddress: string | null;
  photoUrl: string | null;
  status: "ACTIVE" | "EXPIRED" | "SUSPENDED" | "RESIGNED" | "DECEASED";
  joinedAt: string;
  validUntil: string | null;
  deletedAt: string | null;
  showInPublicDirectory: boolean;
  category: { id: string; code: string; name: string; durationMonths: number | null };
  renewalStatus: string;
  daysUntilExpiry: number | null;
  histories: {
    id: string;
    previousStatus: string | null;
    newStatus: string;
    effectiveFrom: string;
    effectiveUntil: string | null;
    reason: string | null;
    category: { code: string; name: string };
  }[];
  documents: {
    id: string;
    documentType: string;
    fileName: string;
    mimeType: string;
    sizeBytes: number;
    verificationStatus: string;
    verificationNotes: string | null;
    createdAt: string;
    verifiedBy: { fullName: string } | null;
  }[];
  idCards: {
    id: string;
    cardNumber: string;
    status: string;
    issuedAt: string;
    validUntil: string | null;
  }[];
  payments?: {
    id: string;
    amount: string;
    currency: string;
    paymentMode: string;
    status: string;
    paidAt: string | null;
    createdAt: string;
    feeCategory: { code: string; name: string };
    receipt: { id: string; receiptNumber: string; issuedAt: string } | null;
  }[];
  activityLogs: {
    id: string;
    action: string;
    createdAt: string;
    actor: { fullName: string; email: string } | null;
    details: unknown;
  }[];
  canViewFinance: boolean;
}

interface MemberDetailDrawerProps {
  member: FullMemberDetail | null;
  isOpen: boolean;
  onClose: () => void;
  canEdit: boolean;
  canDelete: boolean;
  canExport: boolean;
  onTriggerAction: (config: ModalConfirmConfig) => void;
  onRefresh: () => void;
  categories: { code: string; name: string }[];
}

export function MemberDetailDrawer({
  member,
  isOpen,
  onClose,
  canEdit,
  canDelete,
  onTriggerAction,
  onRefresh,
  categories,
}: MemberDetailDrawerProps) {
  const [activeTab, setActiveTab] = useState<"overview" | "edit" | "history" | "documents" | "payments" | "audit">("overview");
  const [editForm, setEditForm] = useState({
    fullName: "",
    fatherOrSpouseName: "",
    email: "",
    mobile: "",
    enrollmentNumber: "",
    stateBarCouncil: "",
    copNumber: "",
    categoryCode: "",
    chamberAddress: "",
    residentialAddress: "",
    showInPublicDirectory: true,
  });
  const [savingEdit, setSavingEdit] = useState(false);
  const [editFeedback, setEditFeedback] = useState<{ type: "success" | "error"; text: string } | null>(null);

  if (!isOpen || !member) return null;

  function initEditForm() {
    setEditForm({
      fullName: member!.fullName,
      fatherOrSpouseName: member!.fatherOrSpouseName ?? "",
      email: member!.email,
      mobile: member!.mobile,
      enrollmentNumber: member!.enrollmentNumber,
      stateBarCouncil: member!.stateBarCouncil,
      copNumber: member!.copNumber ?? "",
      categoryCode: member!.category.code,
      chamberAddress: member!.chamberAddress ?? "",
      residentialAddress: member!.residentialAddress ?? "",
      showInPublicDirectory: member!.showInPublicDirectory,
    });
    setEditFeedback(null);
    setActiveTab("edit");
  }

  async function handleSaveEdit(e: React.FormEvent) {
    e.preventDefault();
    setSavingEdit(true);
    setEditFeedback(null);
    try {
      const res = await fetch(`/api/v1/admin/members/${member!.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "UPDATE",
          fullName: editForm.fullName,
          fatherOrSpouseName: editForm.fatherOrSpouseName || null,
          email: editForm.email,
          mobile: editForm.mobile,
          enrollmentNumber: editForm.enrollmentNumber,
          stateBarCouncil: editForm.stateBarCouncil,
          copNumber: editForm.copNumber || null,
          categoryCode: editForm.categoryCode,
          chamberAddress: editForm.chamberAddress || null,
          residentialAddress: editForm.residentialAddress || null,
          showInPublicDirectory: editForm.showInPublicDirectory,
        }),
      });
      const json = await res.json();
      if (!res.ok || !json.success) {
        setEditFeedback({ type: "error", text: json.error?.message ?? "Failed to update member." });
        return;
      }
      setEditFeedback({ type: "success", text: "Member information updated successfully." });
      onRefresh();
    } catch {
      setEditFeedback({ type: "error", text: "Network error while updating member." });
    } finally {
      setSavingEdit(false);
    }
  }

  const isDeactivated = Boolean(member.deletedAt);

  return (
    <div
      role="dialog"
      aria-modal="true"
      className="fixed inset-0 z-40 flex justify-end bg-black/40 backdrop-blur-xs"
    >
      <div className="w-full max-w-3xl bg-white shadow-2xl h-full flex flex-col animate-in slide-in-from-right duration-200">
        {/* Drawer Header */}
        <div className="border-b border-[#E2E7EE] p-5 bg-[#202631] text-white flex items-start justify-between">
          <div className="min-w-0">
            <div className="flex items-center gap-2">
              <span className="font-mono text-xs font-semibold text-[#3979D5] uppercase">{member.membershipNumber}</span>
              <span
                className={`rounded px-2 py-0.5 text-[10px] font-bold tracking-wide uppercase ${
                  isDeactivated
                    ? "bg-gray-700 text-gray-200"
                    : member.status === "ACTIVE"
                      ? "bg-emerald-800 text-emerald-100"
                      : member.status === "SUSPENDED"
                        ? "bg-red-800 text-red-100"
                        : "bg-amber-800 text-amber-100"
                }`}
              >
                {isDeactivated ? "DEACTIVATED" : member.status}
              </span>
            </div>
            <h2 className="mt-1 tracking-tight text-xl font-bold truncate text-white">{member.fullName}</h2>
            <p className="text-xs text-slate-300">
              Enrollment: <span className="font-mono">{member.enrollmentNumber}</span> &middot; {member.stateBarCouncil}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded p-1.5 text-slate-300 hover:bg-white/10 hover:text-white"
          >
            <X className="h-5 w-5" aria-hidden="true" />
          </button>
        </div>

        {/* Quick Action Ribbon */}
        <div className="border-b border-[#E2E7EE] bg-[#F3F5F8] px-5 py-2.5 flex flex-wrap items-center justify-between gap-2 text-xs">
          <div className="flex flex-wrap items-center gap-1.5">
            {canEdit ? (
              <>
                <button
                  type="button"
                  onClick={initEditForm}
                  className="inline-flex items-center gap-1 rounded border border-[#E2E7EE] bg-white px-2.5 py-1.5 font-semibold text-[#202631] hover:bg-[#E2E7EE]"
                >
                  <Edit2 className="h-3 w-3" aria-hidden="true" />
                  <span>Edit Profile</span>
                </button>

                <button
                  type="button"
                  onClick={() =>
                    onTriggerAction({
                      title: `Renew Membership for ${member.fullName}`,
                      description: `Extend validity for ${member.category.name} (${member.category.durationMonths ?? 12} months). Active digital ID card validity will also be updated.`,
                      confirmLabel: "Confirm Renewal",
                      variant: "primary",
                      promptReason: true,
                      onConfirm: async (reason) => {
                        await fetch(`/api/v1/admin/members/${member.id}`, {
                          method: "PATCH",
                          headers: { "Content-Type": "application/json" },
                          body: JSON.stringify({ action: "RENEW", reason }),
                        });
                        onRefresh();
                      },
                    })
                  }
                  className="inline-flex items-center gap-1 rounded bg-[#3979D5] px-2.5 py-1.5 font-semibold text-white hover:bg-[#2D67BC]"
                >
                  <RefreshCw className="h-3 w-3 text-[#3979D5]" aria-hidden="true" />
                  <span>Renew Membership</span>
                </button>

                {member.status !== "ACTIVE" && !isDeactivated ? (
                  <button
                    type="button"
                    onClick={() =>
                      onTriggerAction({
                        title: `Activate Membership for ${member.fullName}`,
                        description: "Restore member to ACTIVE status and enable public directory listing.",
                        confirmLabel: "Activate Member",
                        variant: "primary",
                        promptReason: true,
                        onConfirm: async (reason) => {
                          await fetch(`/api/v1/admin/members/${member.id}`, {
                            method: "PATCH",
                            headers: { "Content-Type": "application/json" },
                            body: JSON.stringify({ action: "ACTIVATE", reason }),
                          });
                          onRefresh();
                        },
                      })
                    }
                    className="inline-flex items-center gap-1 rounded bg-emerald-700 px-2.5 py-1.5 font-semibold text-white hover:bg-emerald-800"
                  >
                    <UserCheck className="h-3 w-3" aria-hidden="true" />
                    <span>Activate</span>
                  </button>
                ) : null}

                {member.status === "ACTIVE" && !isDeactivated ? (
                  <button
                    type="button"
                    onClick={() =>
                      onTriggerAction({
                        title: `Suspend Membership for ${member.fullName}`,
                        description: "Suspend this member from active association rolls. A mandatory reason is required.",
                        confirmLabel: "Suspend Member",
                        variant: "warning",
                        promptReason: true,
                        requireReason: true,
                        onConfirm: async (reason) => {
                          await fetch(`/api/v1/admin/members/${member.id}`, {
                            method: "PATCH",
                            headers: { "Content-Type": "application/json" },
                            body: JSON.stringify({ action: "SUSPEND", reason }),
                          });
                          onRefresh();
                        },
                      })
                    }
                    className="inline-flex items-center gap-1 rounded bg-amber-600 px-2.5 py-1.5 font-semibold text-white hover:bg-amber-700"
                  >
                    <AlertCircle className="h-3 w-3" aria-hidden="true" />
                    <span>Suspend</span>
                  </button>
                ) : null}

                {isDeactivated ? (
                  <button
                    type="button"
                    onClick={() =>
                      onTriggerAction({
                        title: `Restore Deactivated Member (${member.membershipNumber})`,
                        description: "Restore this previously deactivated membership record back to active status.",
                        confirmLabel: "Restore Record",
                        variant: "primary",
                        promptReason: true,
                        onConfirm: async (reason) => {
                          await fetch(`/api/v1/admin/members/${member.id}`, {
                            method: "PATCH",
                            headers: { "Content-Type": "application/json" },
                            body: JSON.stringify({ action: "RESTORE", reason }),
                          });
                          onRefresh();
                        },
                      })
                    }
                    className="inline-flex items-center gap-1 rounded bg-emerald-700 px-2.5 py-1.5 font-semibold text-white hover:bg-emerald-800"
                  >
                    <RotateCcw className="h-3 w-3" aria-hidden="true" />
                    <span>Restore Record</span>
                  </button>
                ) : null}
              </>
            ) : null}

            {canDelete && !isDeactivated ? (
              <button
                type="button"
                onClick={() =>
                  onTriggerAction({
                    title: `Deactivate Membership (${member.membershipNumber})`,
                    description: "Soft-deactivate this member, revoking all active sessions and hiding them from the public directory. A mandatory reason is required.",
                    confirmLabel: "Deactivate",
                    variant: "danger",
                    promptReason: true,
                    requireReason: true,
                    onConfirm: async (reason) => {
                      await fetch(`/api/v1/admin/members/${member.id}`, {
                        method: "PATCH",
                        headers: { "Content-Type": "application/json" },
                        body: JSON.stringify({ action: "DEACTIVATE", reason }),
                      });
                      onRefresh();
                    },
                  })
                }
                className="inline-flex items-center gap-1 rounded border border-red-200 bg-red-50 px-2.5 py-1.5 font-semibold text-red-800 hover:bg-red-100"
              >
                <UserX className="h-3 w-3" aria-hidden="true" />
                <span>Deactivate</span>
              </button>
            ) : null}
          </div>
        </div>

        {/* Tab Navigation */}
        <div className="border-b border-[#E2E7EE] px-5 flex gap-4 text-xs font-semibold">
          {[
            { id: "overview", label: "Overview" },
            { id: "edit", label: "Edit Information" },
            { id: "history", label: `History (${member.histories.length})` },
            { id: "documents", label: `Documents (${member.documents.length})` },
            ...(member.canViewFinance ? [{ id: "payments", label: `Payments (${member.payments?.length ?? 0})` }] : []),
            { id: "audit", label: `Audit Log (${member.activityLogs.length})` },
          ].map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setActiveTab(tab.id as typeof activeTab)}
              className={`py-3 border-b-2 -mb-px transition ${
                activeTab === tab.id ? "border-[#202631] text-[#202631]" : "border-transparent text-[#697586] hover:text-[#202631]"
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        {/* Tab Body */}
        <div className="flex-1 overflow-y-auto p-5 text-xs text-[#202631]">
          {activeTab === "overview" && (
            <div className="space-y-4">
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-center">
                <div className="rounded border border-[#E2E7EE] bg-[#F3F5F8] p-3">
                  <p className="text-[10px] uppercase font-semibold text-[#697586]">Category</p>
                  <p className="mt-0.5 font-bold text-[#202631]">{member.category.name}</p>
                </div>
                <div className="rounded border border-[#E2E7EE] bg-[#F3F5F8] p-3">
                  <p className="text-[10px] uppercase font-semibold text-[#697586]">Renewal Status</p>
                  <p className="mt-0.5 font-bold text-[#202631]">{member.renewalStatus}</p>
                  {member.daysUntilExpiry !== null ? (
                    <p className="text-[10px] text-[#697586]">{member.daysUntilExpiry} days left</p>
                  ) : null}
                </div>
                <div className="rounded border border-[#E2E7EE] bg-[#F3F5F8] p-3">
                  <p className="text-[10px] uppercase font-semibold text-[#697586]">Valid Until</p>
                  <p className="mt-0.5 font-mono font-bold text-[#202631]">
                    {member.validUntil ? member.validUntil.slice(0, 10) : "Lifetime"}
                  </p>
                </div>
                <div className="rounded border border-[#E2E7EE] bg-[#F3F5F8] p-3">
                  <p className="text-[10px] uppercase font-semibold text-[#697586]">Public Directory</p>
                  <p className="mt-0.5 font-bold text-[#202631]">{member.showInPublicDirectory ? "Listed" : "Hidden"}</p>
                </div>
              </div>

              <div className="rounded border border-[#E2E7EE] p-4 space-y-2.5">
                <h4 className="font-semibold text-sm text-[#202631]">Contact &amp; Chamber Information</h4>
                <div className="grid grid-cols-2 gap-y-2 text-xs">
                  <div>
                    <span className="text-[#697586]">Email:</span> <span className="font-mono font-medium">{member.email}</span>
                  </div>
                  <div>
                    <span className="text-[#697586]">Mobile:</span> <span className="font-mono font-medium">{member.mobile}</span>
                  </div>
                  <div>
                    <span className="text-[#697586]">COP Number:</span> <span className="font-mono font-medium">{member.copNumber ?? "N/A"}</span>
                  </div>
                  <div>
                    <span className="text-[#697586]">Joined Date:</span> <span>{member.joinedAt.slice(0, 10)}</span>
                  </div>
                  <div className="col-span-2">
                    <span className="text-[#697586]">Chamber Address:</span> <span>{member.chamberAddress ?? "Not specified"}</span>
                  </div>
                  <div className="col-span-2">
                    <span className="text-[#697586]">Residential Address:</span> <span>{member.residentialAddress ?? "Not specified"}</span>
                  </div>
                </div>
              </div>

              {member.idCards.length > 0 ? (
                <div className="rounded border border-[#E2E7EE] p-4">
                  <h4 className="font-semibold text-sm text-[#202631] flex items-center justify-between">
                    <span>Active Digital Membership ID Card</span>
                    <span className="font-mono text-xs text-[#3979D5]">{member.idCards[0]?.cardNumber}</span>
                  </h4>
                  <p className="text-[#697586] mt-1 text-[11px]">
                    Issued: {member.idCards[0]?.issuedAt.slice(0, 10)} &middot; Status: {member.idCards[0]?.status}
                  </p>
                </div>
              ) : null}
            </div>
          )}

          {activeTab === "edit" && (
            <form onSubmit={handleSaveEdit} className="space-y-3.5">
              {editFeedback ? (
                <div
                  role="alert"
                  className={`rounded p-3 text-xs ${
                    editFeedback.type === "success" ? "border border-emerald-200 bg-emerald-50 text-emerald-900" : "border border-red-200 bg-red-50 text-red-800"
                  }`}
                >
                  {editFeedback.text}
                </div>
              ) : null}

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-[11px] font-semibold text-[#202631] uppercase">Full Name</label>
                  <input
                    required
                    value={editForm.fullName}
                    onChange={(e) => setEditForm({ ...editForm, fullName: e.target.value })}
                    className="mt-1 h-8 w-full rounded border border-[#E2E7EE] px-2.5 text-xs"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-semibold text-[#202631] uppercase">Category</label>
                  <select
                    value={editForm.categoryCode}
                    onChange={(e) => setEditForm({ ...editForm, categoryCode: e.target.value })}
                    className="mt-1 h-8 w-full rounded border border-[#E2E7EE] px-2.5 text-xs"
                  >
                    {categories.map((c) => (
                      <option key={c.code} value={c.code}>{c.name}</option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-[11px] font-semibold text-[#202631] uppercase">Email</label>
                  <input
                    type="email"
                    required
                    value={editForm.email}
                    onChange={(e) => setEditForm({ ...editForm, email: e.target.value })}
                    className="mt-1 h-8 w-full rounded border border-[#E2E7EE] px-2.5 text-xs"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-semibold text-[#202631] uppercase">Mobile</label>
                  <input
                    required
                    value={editForm.mobile}
                    onChange={(e) => setEditForm({ ...editForm, mobile: e.target.value })}
                    className="mt-1 h-8 w-full rounded border border-[#E2E7EE] px-2.5 text-xs"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-semibold text-[#202631] uppercase">Enrollment Number</label>
                  <input
                    required
                    value={editForm.enrollmentNumber}
                    onChange={(e) => setEditForm({ ...editForm, enrollmentNumber: e.target.value })}
                    className="mt-1 h-8 w-full rounded border border-[#E2E7EE] px-2.5 text-xs"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-semibold text-[#202631] uppercase">COP Number</label>
                  <input
                    value={editForm.copNumber}
                    onChange={(e) => setEditForm({ ...editForm, copNumber: e.target.value })}
                    placeholder="Optional COP Number"
                    className="mt-1 h-8 w-full rounded border border-[#E2E7EE] px-2.5 text-xs"
                  />
                </div>
                <div className="col-span-2">
                  <label className="block text-[11px] font-semibold text-[#202631] uppercase">Chamber Address</label>
                  <input
                    value={editForm.chamberAddress}
                    onChange={(e) => setEditForm({ ...editForm, chamberAddress: e.target.value })}
                    className="mt-1 h-8 w-full rounded border border-[#E2E7EE] px-2.5 text-xs"
                  />
                </div>
                <div className="col-span-2">
                  <label className="block text-[11px] font-semibold text-[#202631] uppercase">Residential Address</label>
                  <input
                    value={editForm.residentialAddress}
                    onChange={(e) => setEditForm({ ...editForm, residentialAddress: e.target.value })}
                    className="mt-1 h-8 w-full rounded border border-[#E2E7EE] px-2.5 text-xs"
                  />
                </div>
                <div className="col-span-2">
                  <label className="flex items-center gap-2 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={editForm.showInPublicDirectory}
                      onChange={(e) => setEditForm({ ...editForm, showInPublicDirectory: e.target.checked })}
                      className="rounded border-[#E2E7EE]"
                    />
                    <span>Show in Public Advocate Directory</span>
                  </label>
                </div>
              </div>

              <div className="pt-2 flex justify-end">
                <button
                  type="submit"
                  disabled={savingEdit}
                  className="inline-flex items-center gap-1.5 rounded bg-[#3979D5] px-4 py-2 text-xs font-semibold text-white hover:bg-[#2D67BC] disabled:opacity-50"
                >
                  {savingEdit ? <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" /> : null}
                  <span>Save Member Changes</span>
                </button>
              </div>
            </form>
          )}

          {activeTab === "history" && (
            <div className="space-y-3">
              <h4 className="font-semibold text-sm text-[#202631]">Membership Status &amp; Category History</h4>
              <div className="divide-y divide-[#E2E7EE] border border-[#E2E7EE] rounded bg-white">
                {member.histories.map((h) => (
                  <div key={h.id} className="p-3">
                    <div className="flex items-center justify-between text-xs font-semibold">
                      <span className="text-[#202631]">
                        {h.previousStatus ? `${h.previousStatus} → ` : ""}
                        <span className="text-emerald-700">{h.newStatus}</span>
                      </span>
                      <span className="font-mono text-[#697586] text-[11px]">{h.effectiveFrom.slice(0, 10)}</span>
                    </div>
                    <p className="text-[11px] text-[#697586] mt-0.5">
                      Category: {h.category.name} &middot; Reason: {h.reason ?? "Status updated"}
                    </p>
                  </div>
                ))}
              </div>
            </div>
          )}

          {activeTab === "documents" && (
            <div className="space-y-3">
              <h4 className="font-semibold text-sm text-[#202631]">Verification Documents</h4>
              {member.documents.length === 0 ? (
                <p className="text-[#697586] py-4 text-center">No documents uploaded for this member.</p>
              ) : (
                <div className="divide-y divide-[#E2E7EE] border border-[#E2E7EE] rounded bg-white">
                  {member.documents.map((doc) => (
                    <div key={doc.id} className="p-3 flex items-center justify-between">
                      <div>
                        <span className="font-semibold text-[#202631]">{doc.documentType}</span>
                        <span className="ml-2 text-[11px] text-[#697586]">{doc.fileName}</span>
                        <div className="mt-1 flex items-center gap-2 text-[10px]">
                          <span
                            className={`rounded px-1.5 py-0.5 font-semibold ${
                              doc.verificationStatus === "VERIFIED"
                                ? "bg-emerald-100 text-emerald-800"
                                : doc.verificationStatus === "REJECTED"
                                  ? "bg-red-100 text-red-800"
                                  : "bg-amber-100 text-amber-800"
                            }`}
                          >
                            {doc.verificationStatus}
                          </span>
                          {doc.verifiedBy ? <span>Verified by {doc.verifiedBy.fullName}</span> : null}
                          {doc.verificationNotes ? <span>&middot; {doc.verificationNotes}</span> : null}
                        </div>
                      </div>
                      <a
                        href={`/api/v1/documents/${doc.id}/download`}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="rounded border border-[#E2E7EE] bg-white px-2.5 py-1 text-[11px] font-semibold text-[#202631] hover:bg-[#EAF1FC]/50"
                      >
                        Download
                      </a>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          {activeTab === "payments" && member.canViewFinance && (
            <div className="space-y-3">
              <h4 className="font-semibold text-sm text-[#202631]">Fee &amp; Payment History</h4>
              {!member.payments || member.payments.length === 0 ? (
                <p className="text-[#697586] py-4 text-center">No payment records found.</p>
              ) : (
                <div className="divide-y divide-[#E2E7EE] border border-[#E2E7EE] rounded bg-white">
                  {member.payments.map((p) => (
                    <div key={p.id} className="p-3 flex items-center justify-between">
                      <div>
                        <span className="font-bold text-[#202631]">INR {p.amount}</span>
                        <span className="ml-2 font-medium">{p.feeCategory.name}</span>
                        <div className="mt-0.5 text-[11px] text-[#697586]">
                          Mode: {p.paymentMode} &middot; Status: {p.status} &middot; {p.paidAt ? p.paidAt.slice(0, 10) : p.createdAt.slice(0, 10)}
                        </div>
                      </div>
                      {p.receipt ? (
                        <a
                          href={`/api/v1/receipts/${p.receipt.id}`}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="font-mono text-[11px] font-semibold text-[#3979D5] hover:underline"
                        >
                          {p.receipt.receiptNumber}
                        </a>
                      ) : null}
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          {activeTab === "audit" && (
            <div className="space-y-3">
              <h4 className="font-semibold text-sm text-[#202631]">Member Activity &amp; Audit Trail</h4>
              {member.activityLogs.length === 0 ? (
                <p className="text-[#697586] py-4 text-center">No audit activity logged for this member.</p>
              ) : (
                <div className="divide-y divide-[#E2E7EE] border border-[#E2E7EE] rounded bg-white">
                  {member.activityLogs.map((log) => (
                    <div key={log.id} className="p-3">
                      <div className="flex items-center justify-between text-[11px]">
                        <span className="font-mono font-bold text-[#202631]">{log.action}</span>
                        <span className="font-mono text-[#697586]">{log.createdAt.slice(0, 19).replace("T", " ")} UTC</span>
                      </div>
                      <p className="text-[11px] text-[#697586] mt-0.5">
                        Actor: {log.actor?.fullName ?? "System"} &middot; {log.details ? JSON.stringify(log.details) : "—"}
                      </p>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
