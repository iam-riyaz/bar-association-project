"use client";

import { useEffect } from "react";
import { AlertTriangle, CheckCircle2, Info, Loader2, X } from "lucide-react";

export interface ModalConfirmConfig {
  title: string;
  description: string;
  confirmLabel: string;
  variant?: "danger" | "warning" | "primary";
  promptReason?: boolean;
  reasonPlaceholder?: string;
  requireReason?: boolean;
  onConfirm: (reason?: string) => Promise<void> | void;
}

interface ConfirmationModalProps {
  isOpen: boolean;
  onClose: () => void;
  config: ModalConfirmConfig | null;
  loading?: boolean;
  reason: string;
  onReasonChange: (val: string) => void;
}

export function ConfirmationModal({
  isOpen,
  onClose,
  config,
  loading = false,
  reason,
  onReasonChange,
}: ConfirmationModalProps) {
  useEffect(() => {
    if (!isOpen) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape" && !loading) {
        onClose();
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [isOpen, loading, onClose]);

  if (!isOpen || !config) return null;

  const isDanger = config.variant === "danger";
  const isWarning = config.variant === "warning";

  const confirmBg = isDanger
    ? "bg-red-700 hover:bg-red-800 text-white"
    : isWarning
      ? "bg-amber-600 hover:bg-amber-700 text-white"
      : "bg-[#3979D5] hover:bg-[#2D67BC] text-white";

  const reasonValid = !config.requireReason || (reason && reason.trim().length >= 3);

  return (
    <div
      role="dialog"
      aria-modal="true"
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 backdrop-blur-xs"
    >
      <div className="w-full max-w-md rounded-lg border border-[#E2E7EE] bg-white p-6 shadow-xl animate-in fade-in-0 zoom-in-95">
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-center gap-2.5">
            {isDanger ? (
              <span className="flex h-9 w-9 items-center justify-center rounded-full bg-red-100 text-red-700">
                <AlertTriangle className="h-5 w-5" aria-hidden="true" />
              </span>
            ) : isWarning ? (
              <span className="flex h-9 w-9 items-center justify-center rounded-full bg-amber-100 text-amber-700">
                <Info className="h-5 w-5" aria-hidden="true" />
              </span>
            ) : (
              <span className="flex h-9 w-9 items-center justify-center rounded-full bg-emerald-100 text-emerald-800">
                <CheckCircle2 className="h-5 w-5" aria-hidden="true" />
              </span>
            )}
            <h3 className="tracking-tight text-lg font-bold text-[#202631]">{config.title}</h3>
          </div>
          <button
            type="button"
            disabled={loading}
            onClick={onClose}
            className="rounded p-1 text-[#697586] hover:bg-[#EAF1FC]/50 hover:text-[#202631]"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>

        <p className="mt-3 text-xs leading-5 text-[#697586]">{config.description}</p>

        {config.promptReason ? (
          <div className="mt-4">
            <label className="block text-[11px] font-semibold text-[#202631] uppercase">
              Reason / Administrative Notes {config.requireReason ? <span className="text-red-600">*</span> : null}
            </label>
            <textarea
              rows={3}
              value={reason}
              onChange={(e) => onReasonChange(e.target.value)}
              placeholder={config.reasonPlaceholder ?? "Enter administrative reason for audit trail..."}
              className="mt-1 w-full rounded border border-[#E2E7EE] bg-[#F3F5F8] p-2 text-xs text-[#202631] focus:border-[#3979D5] focus:bg-white focus:outline-none"
            />
            {config.requireReason && (!reason || reason.trim().length < 3) ? (
              <p className="mt-1 text-[10px] text-red-600">A brief reason (minimum 3 characters) is required.</p>
            ) : null}
          </div>
        ) : null}

        <div className="mt-6 flex justify-end gap-2.5">
          <button
            type="button"
            disabled={loading}
            onClick={onClose}
            className="rounded border border-[#E2E7EE] bg-white px-3.5 py-2 text-xs font-semibold text-[#202631] hover:bg-[#EAF1FC]/50"
          >
            Cancel
          </button>
          <button
            type="button"
            disabled={loading || !reasonValid}
            onClick={() => config.onConfirm(reason)}
            className={`inline-flex items-center gap-1.5 rounded px-4 py-2 text-xs font-semibold transition disabled:opacity-50 ${confirmBg}`}
          >
            {loading ? <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" /> : null}
            <span>{config.confirmLabel}</span>
          </button>
        </div>
      </div>
    </div>
  );
}
