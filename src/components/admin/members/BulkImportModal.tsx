"use client";

import { useState } from "react";
import { Download, FileSpreadsheet, Loader2, RefreshCw, Upload, X } from "lucide-react";

interface BulkImportModalProps {
  isOpen: boolean;
  onClose: () => void;
  onImportSuccess: () => void;
}

export function BulkImportModal({ isOpen, onClose, onImportSuccess }: BulkImportModalProps) {
  const [file, setFile] = useState<File | null>(null);
  const [loading, setLoading] = useState(false);
  const [dryRunResult, setDryRunResult] = useState<{
    dryRun: boolean;
    totalRows: number;
    validCount: number;
    duplicateCount: number;
    errorCount: number;
    issues: { rowNumber: number; status: "ERROR" | "DUPLICATE"; message: string; identifier: string }[];
  } | null>(null);
  const [finalMessage, setFinalMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  if (!isOpen) return null;

  async function handleDryRun() {
    if (!file) return;
    setLoading(true);
    setError(null);
    setDryRunResult(null);
    setFinalMessage(null);

    const fd = new FormData();
    fd.append("file", file);
    fd.append("dryRun", "true");

    try {
      const res = await fetch("/api/v1/admin/members/import", { method: "POST", body: fd });
      const json = await res.json();
      if (!res.ok || !json.success) {
        setError(json.error?.message ?? "Dry run validation failed.");
        return;
      }
      setDryRunResult(json.data);
    } catch {
      setError("Network error while validating file.");
    } finally {
      setLoading(false);
    }
  }

  async function handleFinalImport() {
    if (!file) return;
    setLoading(true);
    setError(null);

    const fd = new FormData();
    fd.append("file", file);
    fd.append("dryRun", "false");

    try {
      const res = await fetch("/api/v1/admin/members/import", { method: "POST", body: fd });
      const json = await res.json();
      if (!res.ok || !json.success) {
        setError(json.error?.message ?? "Bulk import failed.");
        return;
      }
      setFinalMessage(`Successfully imported ${json.data.importedCount} members. Skipped ${json.data.skippedCount} invalid/duplicate rows.`);
      setDryRunResult(null);
      setFile(null);
      onImportSuccess();
    } catch {
      setError("Network error while importing members.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <div
      role="dialog"
      aria-modal="true"
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 backdrop-blur-xs"
    >
      <div className="w-full max-w-2xl rounded-lg border border-[#E2E7EE] bg-white p-6 shadow-xl max-h-[90vh] flex flex-col">
        <div className="flex items-center justify-between border-b border-[#E2E7EE] pb-3">
          <div className="flex items-center gap-2">
            <FileSpreadsheet className="h-5 w-5 text-[#202631]" aria-hidden="true" />
            <h3 className="tracking-tight text-lg font-bold text-[#202631]">Bulk Import Members (CSV / Excel)</h3>
          </div>
          <button type="button" onClick={onClose} className="rounded p-1 text-[#697586] hover:bg-[#EAF1FC]/50">
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto py-4 space-y-4 text-xs">
          <div className="rounded border border-[#E2E7EE] bg-[#F3F5F8] p-3 flex items-center justify-between">
            <div>
              <p className="font-semibold text-[#202631]">Need the standard CSV template?</p>
              <p className="text-[11px] text-[#697586]">Download the pre-formatted template with sample columns.</p>
            </div>
            <a
              href="/api/v1/admin/members/import"
              download
              className="inline-flex items-center gap-1.5 rounded bg-white border border-[#E2E7EE] px-3 py-1.5 font-semibold text-[#202631] hover:bg-[#E2E7EE]"
            >
              <Download className="h-3.5 w-3.5 text-[#3979D5]" aria-hidden="true" />
              <span>Download Template</span>
            </a>
          </div>

          <div>
            <label className="block text-[11px] font-semibold text-[#202631] uppercase">Select .csv or .xlsx File</label>
            <input
              type="file"
              accept=".csv, .xlsx, application/vnd.openxmlformats-officedocument.spreadsheetml.sheet, text/csv"
              onChange={(e) => {
                setFile(e.target.files?.[0] ?? null);
                setDryRunResult(null);
                setError(null);
                setFinalMessage(null);
              }}
              className="mt-1.5 w-full rounded border border-[#E2E7EE] p-2 text-xs"
            />
          </div>

          {error ? (
            <div role="alert" className="rounded border border-red-200 bg-red-50 p-3 text-red-800">
              {error}
            </div>
          ) : null}

          {finalMessage ? (
            <div className="rounded border border-emerald-200 bg-emerald-50 p-3 text-emerald-900 font-semibold">
              {finalMessage}
            </div>
          ) : null}

          {dryRunResult ? (
            <div className="space-y-3 rounded border border-[#E2E7EE] p-3.5 bg-[#F3F5F8]/60">
              <h4 className="font-semibold text-[#202631]">Validation Summary</h4>
              <div className="grid grid-cols-4 gap-2 text-center">
                <div className="rounded bg-white p-2 border border-[#E2E7EE]">
                  <p className="text-base font-bold text-[#202631]">{dryRunResult.totalRows}</p>
                  <p className="text-[10px] text-[#697586]">Total Rows</p>
                </div>
                <div className="rounded bg-white p-2 border border-emerald-200 text-emerald-800">
                  <p className="text-base font-bold">{dryRunResult.validCount}</p>
                  <p className="text-[10px]">Ready to Import</p>
                </div>
                <div className="rounded bg-white p-2 border border-amber-200 text-amber-800">
                  <p className="text-base font-bold">{dryRunResult.duplicateCount}</p>
                  <p className="text-[10px]">Duplicates</p>
                </div>
                <div className="rounded bg-white p-2 border border-red-200 text-red-800">
                  <p className="text-base font-bold">{dryRunResult.errorCount}</p>
                  <p className="text-[10px]">Errors</p>
                </div>
              </div>

              {dryRunResult.issues.length > 0 ? (
                <div className="max-h-40 overflow-y-auto rounded border border-[#E2E7EE] bg-white p-2">
                  <table className="w-full text-left text-[11px]">
                    <thead>
                      <tr className="border-b border-[#E2E7EE] text-[#697586]">
                        <th className="py-1">Row</th>
                        <th>Identifier</th>
                        <th>Type</th>
                        <th>Issue</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#f0f3f6]">
                      {dryRunResult.issues.map((iss, i) => (
                        <tr key={i}>
                          <td className="py-1 font-mono text-[#697586]">{iss.rowNumber}</td>
                          <td className="font-medium text-[#202631] truncate max-w-[120px]">{iss.identifier}</td>
                          <td>
                            <span
                              className={`rounded px-1.5 py-0.5 text-[10px] font-semibold ${
                                iss.status === "DUPLICATE" ? "bg-amber-100 text-amber-800" : "bg-red-100 text-red-800"
                              }`}
                            >
                              {iss.status}
                            </span>
                          </td>
                          <td className="text-[#697586]">{iss.message}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              ) : null}
            </div>
          ) : null}
        </div>

        <div className="border-t border-[#E2E7EE] pt-3 flex items-center justify-between">
          <button
            type="button"
            disabled={!file || loading}
            onClick={handleDryRun}
            className="inline-flex items-center gap-1.5 rounded border border-[#E2E7EE] bg-white px-3 py-1.5 text-xs font-semibold text-[#202631] hover:bg-[#EAF1FC]/50 disabled:opacity-50"
          >
            {loading && !dryRunResult ? <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" /> : <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />}
            <span>Validate / Preview</span>
          </button>

          <div className="flex gap-2">
            <button
              type="button"
              onClick={onClose}
              className="rounded border border-[#E2E7EE] bg-white px-3.5 py-1.5 text-xs font-semibold text-[#202631]"
            >
              Close
            </button>
            <button
              type="button"
              disabled={!dryRunResult || dryRunResult.validCount === 0 || loading}
              onClick={handleFinalImport}
              className="inline-flex items-center gap-1.5 rounded bg-[#3979D5] px-4 py-1.5 text-xs font-semibold text-white hover:bg-[#2D67BC] disabled:opacity-50"
            >
              {loading && dryRunResult ? <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" /> : <Upload className="h-3.5 w-3.5 text-[#3979D5]" aria-hidden="true" />}
              <span>Import Valid Records</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
