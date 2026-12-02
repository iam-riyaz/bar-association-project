"use client";

import { useEffect, useState } from "react";
import { AlertCircle, CheckCircle2, Eye, Loader2, RefreshCw, UserCheck, X } from "lucide-react";

interface DuplicateScanReport {
  scannedMembersCount: number;
  scannedPendingApplicationsCount: number;
  duplicateGroupsCount: number;
  applicationOverlapsCount: number;
  memberDuplicateGroups: {
    reason: string;
    matchKey: string;
    records: { id: string; membershipNumber: string; fullName: string; email: string; mobile: string; status: string; isDeactivated: boolean }[];
  }[];
  applicationOverlaps: {
    applicationNumber: string;
    applicantName: string;
    matchedMembershipNumber: string;
    matchedField: string;
  }[];
}

interface DuplicateScannerModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSelectMember: (id: string) => void;
}

export function DuplicateScannerModal({ isOpen, onClose, onSelectMember }: DuplicateScannerModalProps) {
  const [data, setData] = useState<DuplicateScanReport | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!isOpen) return;
    fetchScan();
  }, [isOpen]);

  async function fetchScan() {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch("/api/v1/admin/members/duplicates");
      const json = await res.json();
      if (!res.ok || !json.success) {
        setError(json.error?.message ?? "Failed to run duplicate scan.");
        return;
      }
      setData(json.data);
    } catch {
      setError("Network error while scanning for duplicate members.");
    } finally {
      setLoading(false);
    }
  }

  if (!isOpen) return null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 backdrop-blur-xs"
    >
      <div className="w-full max-w-2xl rounded-lg border border-[#E2E7EE] bg-white p-6 shadow-xl max-h-[90vh] flex flex-col">
        <div className="flex items-center justify-between border-b border-[#E2E7EE] pb-3">
          <div className="flex items-center gap-2">
            <UserCheck className="h-5 w-5 text-[#202631]" aria-hidden="true" />
            <h3 className="tracking-tight text-lg font-bold text-[#202631]">Duplicate Member Detection Scanner</h3>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              disabled={loading}
              onClick={fetchScan}
              className="rounded p-1 text-[#697586] hover:bg-[#EAF1FC]/50 disabled:opacity-50"
              title="Rescan"
            >
              <RefreshCw className={`h-4 w-4 ${loading ? "animate-spin" : ""}`} aria-hidden="true" />
            </button>
            <button type="button" onClick={onClose} className="rounded p-1 text-[#697586] hover:bg-[#EAF1FC]/50">
              <X className="h-4 w-4" aria-hidden="true" />
            </button>
          </div>
        </div>

        <div className="flex-1 overflow-y-auto py-4 space-y-4 text-xs">
          {error ? (
            <div role="alert" className="rounded border border-red-200 bg-red-50 p-3 text-red-800">
              {error}
            </div>
          ) : null}

          {data ? (
            <>
              <div className="grid grid-cols-4 gap-2 text-center">
                <div className="rounded border border-[#E2E7EE] bg-[#F3F5F8] p-2.5">
                  <p className="text-base font-bold text-[#202631]">{data.scannedMembersCount}</p>
                  <p className="text-[10px] text-[#697586]">Members Scanned</p>
                </div>
                <div className="rounded border border-[#E2E7EE] bg-[#F3F5F8] p-2.5">
                  <p className="text-base font-bold text-[#202631]">{data.scannedPendingApplicationsCount}</p>
                  <p className="text-[10px] text-[#697586]">Applications Scanned</p>
                </div>
                <div
                  className={`rounded border p-2.5 ${
                    data.duplicateGroupsCount > 0 ? "border-amber-300 bg-amber-50 text-amber-900" : "border-emerald-200 bg-emerald-50 text-emerald-900"
                  }`}
                >
                  <p className="text-base font-bold">{data.duplicateGroupsCount}</p>
                  <p className="text-[10px]">Member Duplicates</p>
                </div>
                <div
                  className={`rounded border p-2.5 ${
                    data.applicationOverlapsCount > 0 ? "border-amber-300 bg-amber-50 text-amber-900" : "border-emerald-200 bg-emerald-50 text-emerald-900"
                  }`}
                >
                  <p className="text-base font-bold">{data.applicationOverlapsCount}</p>
                  <p className="text-[10px]">App Overlaps</p>
                </div>
              </div>

              {data.duplicateGroupsCount === 0 && data.applicationOverlapsCount === 0 ? (
                <div className="rounded border border-emerald-200 bg-emerald-50 p-4 text-center text-emerald-900 font-semibold flex items-center justify-center gap-2">
                  <CheckCircle2 className="h-5 w-5 text-emerald-700" aria-hidden="true" />
                  <span>No duplicate members or application conflicts found.</span>
                </div>
              ) : null}

              {data.memberDuplicateGroups.length > 0 ? (
                <div className="space-y-2">
                  <h4 className="font-semibold text-[#202631] flex items-center gap-1.5">
                    <AlertCircle className="h-4 w-4 text-amber-600" aria-hidden="true" />
                    <span>Potential Duplicate Members</span>
                  </h4>
                  <div className="space-y-2">
                    {data.memberDuplicateGroups.map((grp, i) => (
                      <div key={i} className="rounded border border-amber-200 bg-amber-50/50 p-3">
                        <p className="text-[11px] font-semibold text-amber-900">
                          {grp.reason} &middot; <span className="font-mono">{grp.matchKey}</span>
                        </p>
                        <div className="mt-2 divide-y divide-amber-200 rounded border border-amber-200 bg-white">
                          {grp.records.map((rec) => (
                            <div key={rec.id} className="flex items-center justify-between p-2">
                              <div>
                                <span className="font-mono font-bold text-[#202631]">{rec.membershipNumber}</span>
                                <span className="ml-2 font-medium">{rec.fullName}</span>
                                <span className="ml-2 text-[#697586]">({rec.email} &middot; {rec.mobile})</span>
                                {rec.isDeactivated ? (
                                  <span className="ml-2 rounded bg-gray-100 px-1 text-[10px] text-gray-600">Deactivated</span>
                                ) : null}
                              </div>
                              <button
                                type="button"
                                onClick={() => {
                                  onClose();
                                  onSelectMember(rec.id);
                                }}
                                className="inline-flex items-center gap-1 rounded bg-[#3979D5] px-2 py-1 text-[11px] font-semibold text-white hover:bg-[#2D67BC]"
                              >
                                <Eye className="h-3 w-3" aria-hidden="true" />
                                <span>Inspect</span>
                              </button>
                            </div>
                          ))}
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              ) : null}

              {data.applicationOverlaps.length > 0 ? (
                <div className="space-y-2">
                  <h4 className="font-semibold text-[#202631] flex items-center gap-1.5">
                    <AlertCircle className="h-4 w-4 text-amber-600" aria-hidden="true" />
                    <span>Pending Applications Overlapping Existing Members</span>
                  </h4>
                  <div className="rounded border border-amber-200 bg-white divide-y divide-[#E2E7EE]">
                    {data.applicationOverlaps.map((app, i) => (
                      <div key={i} className="flex items-center justify-between p-2.5">
                        <div>
                          <span className="font-mono font-semibold text-[#202631]">{app.applicationNumber}</span>
                          <span className="ml-2 font-medium">{app.applicantName}</span>
                          <span className="ml-2 text-[#697586]">
                            matches member <strong className="font-mono text-[#202631]">{app.matchedMembershipNumber}</strong> via {app.matchedField}
                          </span>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              ) : null}
            </>
          ) : (
            <div className="py-8 text-center text-[#697586]">
              <Loader2 className="h-6 w-6 animate-spin mx-auto text-[#202631]" aria-hidden="true" />
              <p className="mt-2">Scanning database for duplicate records...</p>
            </div>
          )}
        </div>

        <div className="border-t border-[#E2E7EE] pt-3 flex justify-end">
          <button
            type="button"
            onClick={onClose}
            className="rounded border border-[#E2E7EE] bg-white px-4 py-1.5 text-xs font-semibold text-[#202631]"
          >
            Close
          </button>
        </div>
      </div>
    </div>
  );
}
