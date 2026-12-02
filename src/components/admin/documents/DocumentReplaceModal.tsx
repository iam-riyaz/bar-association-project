"use client";

import { useState } from "react";
import { AlertCircle, Calendar, FileUp, Loader2, Upload, X } from "lucide-react";
import type { DocumentItem } from "@/lib/documents/constants";

interface DocumentReplaceModalProps {
  document: DocumentItem | null;
  onClose: () => void;
  onSuccess: (newDoc: DocumentItem) => void;
}

export function DocumentReplaceModal({
  document,
  onClose,
  onSuccess,
}: DocumentReplaceModalProps) {
  const [file, setFile] = useState<File | null>(null);
  const [expiresAt, setExpiresAt] = useState<string>(
    document?.expiresAt ? new Date(document.expiresAt).toISOString().split("T")[0] : ""
  );
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  if (!document) return null;

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!document) return;
    setError(null);

    if (!file) {
      setError("Please select a file to upload.");
      return;
    }

    if (file.size > 5 * 1024 * 1024) {
      setError("File exceeds the maximum allowed size of 5 MB.");
      return;
    }

    try {
      setSubmitting(true);
      const fd = new FormData();
      fd.append("file", file);
      if (expiresAt) {
        fd.append("expiresAt", expiresAt);
      }

      const res = await fetch(`/api/v1/documents/${document.id}/replace`, {
        method: "POST",
        body: fd,
      });

      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error?.message || "Failed to replace document");
      }

      onSuccess(data.data);
      onClose();
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "An error occurred");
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
      <div className="w-full max-w-lg overflow-hidden rounded-xl border border-[#E2E7EE] bg-white shadow-2xl">
        {/* Header */}
        <div className="flex items-center justify-between border-b border-[#E2E7EE] bg-[#F3F5F8] px-6 py-4">
          <div className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-[#202631] text-white">
              <FileUp className="h-5 w-5" />
            </div>
            <div>
              <h3 className="tracking-tight text-base font-bold text-[#202631]">
                Replace / Resubmit Document
              </h3>
              <p className="text-xs text-[#697586]">
                {document.categoryLabel || document.documentType} (Upgrading to v{document.version + 1})
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded p-1 text-[#697586] hover:bg-[#E2E7EE] hover:text-[#202631]"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Form Body */}
        <form onSubmit={handleSubmit} className="p-6">
          {error ? (
            <div className="mb-4 flex items-center gap-2 rounded-lg border border-red-200 bg-red-50 p-3 text-xs text-red-800">
              <AlertCircle className="h-4 w-4 shrink-0 text-red-600" />
              <span>{error}</span>
            </div>
          ) : null}

          {/* Current Version Box */}
          <div className="rounded-lg border border-[#E2E7EE] bg-[#F3F5F8] p-3 text-xs">
            <p className="font-semibold text-[#202631]">Replacing Current v{document.version}:</p>
            <p className="mt-0.5 text-[#697586]">
              {document.fileName} • Status:{" "}
              <span className="font-semibold text-[#202631]">{document.verificationStatus}</span>
            </p>
            {document.rejectionReason ? (
              <p className="mt-1 text-rose-700">
                <strong>Rejection Reason:</strong> {document.rejectionReason}
              </p>
            ) : null}
          </div>

          {/* File Picker */}
          <div className="mt-5">
            <label className="text-xs font-bold tracking-wider text-[#697586] uppercase">
              Upload New Document File *
            </label>
            <div className="mt-2 rounded-lg border-2 border-dashed border-[#E2E7EE] p-6 text-center hover:border-[#202631]">
              <Upload className="mx-auto h-8 w-8 text-[#697586]" />
              <p className="mt-2 text-xs font-semibold text-[#202631]">
                {file ? file.name : "Click to select or drag and drop"}
              </p>
              <p className="mt-1 text-[11px] text-[#697586]">
                Allowed formats: PDF, JPEG, PNG, WebP (Max size: 5 MB)
              </p>
              <input
                type="file"
                required
                accept=".pdf,.jpg,.jpeg,.png,.webp,application/pdf,image/jpeg,image/png,image/webp"
                onChange={(e) => setFile(e.target.files?.[0] || null)}
                className="mt-3 block w-full text-xs text-[#697586] file:mr-3 file:rounded-md file:border-0 file:bg-[#202631] file:px-3 file:py-1.5 file:text-xs file:font-semibold file:text-white hover:file:bg-[#3979D5]"
              />
            </div>
          </div>

          {/* Optional Expiry Date */}
          <div className="mt-4">
            <label htmlFor="expiryDate" className="flex items-center gap-1.5 text-xs font-semibold text-[#202631]">
              <Calendar className="h-3.5 w-3.5 text-[#697586]" />
              <span>Document Expiration Date (If Applicable)</span>
            </label>
            <input
              id="expiryDate"
              type="date"
              value={expiresAt}
              onChange={(e) => setExpiresAt(e.target.value)}
              className="mt-1 w-full rounded-md border border-[#E2E7EE] p-2 text-xs text-[#202631] focus:border-[#202631] focus:ring-1 focus:ring-[#202631]"
            />
            <p className="mt-1 text-[11px] text-[#697586]">
              Required for Certificates of Practice, vehicle insurance, or periodic licenses.
            </p>
          </div>

          {/* Footer */}
          <div className="mt-6 flex justify-end gap-2 border-t border-[#E2E7EE] pt-4">
            <button
              type="button"
              onClick={onClose}
              disabled={submitting}
              className="rounded border border-[#E2E7EE] bg-white px-4 py-2 text-xs font-semibold text-[#697586] hover:bg-[#EAF1FC]/50"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="inline-flex items-center gap-1.5 rounded bg-[#3979D5] px-4 py-2 text-xs font-semibold text-white hover:bg-[#2D67BC]"
            >
              {submitting ? (
                <>
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  <span>Uploading Version {document.version + 1}...</span>
                </>
              ) : (
                <>
                  <FileUp className="h-3.5 w-3.5" />
                  <span>Upload &amp; Resubmit (v{document.version + 1})</span>
                </>
              )}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
