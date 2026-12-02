"use client";

import { useState, type FormEvent } from "react";
import { Loader2, Save, ShieldCheck, User } from "lucide-react";
import {
  Alert,
  Badge,
  Card,
  CardContent,
  CardHeader,
  CardTitle,
  DataTable,
  FormLabel,
  getSemanticStatusVariant,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableHeaderCell,
  TableRow,
  TableScroll,
  Textarea,
} from "@/components/ui";

export interface MemberProfileViewData {
  id: string;
  membershipNumber: string;
  enrollmentNumber: string;
  enrollmentDate: string;
  stateBarCouncil: string;
  copNumber: string | null;
  fullName: string;
  email: string;
  mobile: string;
  residentialAddress: string;
  chamberAddress: string | null;
  showInPublicDirectory: boolean;
  status: string;
  joinedAt: string;
  validUntil: string | null;
  category: { code: string; name: string; durationMonths: number | null };
  activeCardNumber: string | null;
  histories: {
    id: string;
    categoryName: string;
    status: string;
    effectiveFrom: string;
    effectiveUntil: string | null;
    remarks: string | null;
  }[];
}

export function MemberProfileClient({ initialProfile }: { initialProfile: MemberProfileViewData }) {
  const [residentialAddress, setResidentialAddress] = useState(initialProfile.residentialAddress);
  const [chamberAddress, setChamberAddress] = useState(initialProfile.chamberAddress ?? "");
  const [showInPublicDirectory, setShowInPublicDirectory] = useState(
    initialProfile.showInPublicDirectory
  );
  const [saving, setSaving] = useState(false);
  const [feedback, setFeedback] = useState<{ type: "success" | "error"; text: string } | null>(
    null
  );

  async function handleSave(e: FormEvent) {
    e.preventDefault();
    setSaving(true);
    setFeedback(null);
    try {
      const res = await fetch("/api/v1/member/profile", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          residentialAddress,
          chamberAddress: chamberAddress.trim() || null,
          showInPublicDirectory,
        }),
      });
      const json = await res.json();
      if (!res.ok || !json.success) {
        setFeedback({
          type: "error",
          text: json.error?.message ?? "Failed to update profile details.",
        });
        return;
      }
      setFeedback({ type: "success", text: "Profile preferences saved to Bar registry." });
    } catch {
      setFeedback({ type: "error", text: "Network error while saving profile." });
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="space-y-6">
      <Card>
        <CardHeader>
          <div className="flex items-center gap-2">
            <User className="h-4 w-4 text-[#3979D5]" aria-hidden="true" />
            <CardTitle>Personal &amp; Chamber Information</CardTitle>
          </div>
        </CardHeader>
        <CardContent className="space-y-6">
          <div className="grid gap-4 sm:grid-cols-3">
            <div className="rounded-lg border border-[#E2E7EE] bg-[#F3F5F8] p-3.5">
              <p className="text-[11px] font-semibold text-[#697586] uppercase">Full Name</p>
              <p className="mt-1 text-sm font-semibold text-[#202631]">{initialProfile.fullName}</p>
            </div>
            <div className="rounded-lg border border-[#E2E7EE] bg-[#F3F5F8] p-3.5">
              <p className="text-[11px] font-semibold text-[#697586] uppercase">Registered Email</p>
              <p className="mt-1 text-sm font-medium text-[#202631]">{initialProfile.email}</p>
            </div>
            <div className="rounded-lg border border-[#E2E7EE] bg-[#F3F5F8] p-3.5">
              <p className="text-[11px] font-semibold text-[#697586] uppercase">Registered Mobile</p>
              <p className="mt-1 font-mono text-sm font-medium text-[#202631]">
                {initialProfile.mobile}
              </p>
            </div>
          </div>

          <form onSubmit={handleSave} className="space-y-4">
            {feedback ? (
              <Alert tone={feedback.type === "success" ? "success" : "error"}>
                {feedback.text}
              </Alert>
            ) : null}

            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <FormLabel htmlFor="residential-address">Residential Address</FormLabel>
                <Textarea
                  id="residential-address"
                  rows={3}
                  required
                  minLength={5}
                  value={residentialAddress}
                  onChange={(e) => setResidentialAddress(e.target.value)}
                  className="mt-1.5"
                />
              </div>

              <div>
                <FormLabel htmlFor="chamber-address">Court Chamber / Office Address</FormLabel>
                <Textarea
                  id="chamber-address"
                  rows={3}
                  value={chamberAddress}
                  onChange={(e) => setChamberAddress(e.target.value)}
                  placeholder="Chamber number, wing, court premises"
                  className="mt-1.5"
                />
              </div>
            </div>

            <label className="flex items-center gap-2.5 text-xs font-medium text-[#202631] cursor-pointer">
              <input
                type="checkbox"
                checked={showInPublicDirectory}
                onChange={(e) => setShowInPublicDirectory(e.target.checked)}
                className="h-4 w-4 rounded border-[#E2E7EE] text-[#3979D5] focus:ring-[#3979D5]"
              />
              <span>
                List my verified name, membership number, and status in the Public Advocate Directory
              </span>
            </label>

            <button
              type="submit"
              disabled={saving}
              className="inline-flex h-9 items-center gap-2 rounded-lg bg-[#3979D5] px-4 text-xs font-semibold text-white transition hover:bg-[#2D67BC] disabled:opacity-60 cursor-pointer"
            >
              {saving ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
              ) : (
                <Save className="h-3.5 w-3.5" />
              )}
              <span>{saving ? "Saving..." : "Save Profile Changes"}</span>
            </button>
          </form>
        </CardContent>
      </Card>

      <Card id="membership-details" className="scroll-mt-24">
        <CardHeader>
          <div className="flex items-center gap-2">
            <ShieldCheck className="h-4 w-4 text-[#3979D5]" aria-hidden="true" />
            <CardTitle>Membership &amp; Bar Enrollment Details</CardTitle>
          </div>
          <Badge variant={getSemanticStatusVariant(initialProfile.status)} dot>
            {initialProfile.status}
          </Badge>
        </CardHeader>
        <CardContent className="space-y-6">
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            <div className="rounded-lg border border-[#E2E7EE] bg-[#F3F5F8] p-3.5">
              <p className="text-[11px] font-semibold text-[#697586] uppercase">Membership Number</p>
              <p className="mt-1 font-mono text-sm font-semibold text-[#202631]">
                {initialProfile.membershipNumber}
              </p>
            </div>
            <div className="rounded-lg border border-[#E2E7EE] bg-[#F3F5F8] p-3.5">
              <p className="text-[11px] font-semibold text-[#697586] uppercase">Category</p>
              <p className="mt-1 text-sm font-semibold text-[#202631]">
                {initialProfile.category.name}
              </p>
            </div>
            <div className="rounded-lg border border-[#E2E7EE] bg-[#F3F5F8] p-3.5">
              <p className="text-[11px] font-semibold text-[#697586] uppercase">Active Digital ID</p>
              <p className="mt-1 font-mono text-sm font-semibold text-[#202631]">
                {initialProfile.activeCardNumber ?? "Pending Issuance"}
              </p>
            </div>
            <div className="rounded-lg border border-[#E2E7EE] bg-[#F3F5F8] p-3.5">
              <p className="text-[11px] font-semibold text-[#697586] uppercase">
                State Bar Enrollment
              </p>
              <p className="mt-1 font-mono text-sm font-medium text-[#202631]">
                {initialProfile.enrollmentNumber}
              </p>
              <p className="text-[11px] text-[#697586]">{initialProfile.stateBarCouncil}</p>
            </div>
            <div className="rounded-lg border border-[#E2E7EE] bg-[#F3F5F8] p-3.5">
              <p className="text-[11px] font-semibold text-[#697586] uppercase">COP / Sanad Date</p>
              <p className="mt-1 font-mono text-sm font-medium text-[#202631]">
                {initialProfile.copNumber ?? "Not Recorded"}
              </p>
              <p className="text-[11px] text-[#697586]">
                Enrolled: {initialProfile.enrollmentDate.slice(0, 10)}
              </p>
            </div>
            <div className="rounded-lg border border-[#E2E7EE] bg-[#F3F5F8] p-3.5">
              <p className="text-[11px] font-semibold text-[#697586] uppercase">Validity Window</p>
              <p className="mt-1 font-mono text-sm font-semibold text-[#202631]">
                {initialProfile.validUntil ? initialProfile.validUntil.slice(0, 10) : "Lifetime"}
              </p>
              <p className="text-[11px] text-[#697586]">
                Joined: {initialProfile.joinedAt.slice(0, 10)}
              </p>
            </div>
          </div>

          {initialProfile.histories.length > 0 ? (
            <div>
              <h3 className="mb-2.5 text-xs font-semibold tracking-wider text-[#697586] uppercase">
                Membership Status History
              </h3>
              <TableContainer>
                <TableScroll>
                  <DataTable>
                    <TableHead>
                      <tr>
                        <TableHeaderCell>Category</TableHeaderCell>
                        <TableHeaderCell>Status</TableHeaderCell>
                        <TableHeaderCell>Effective From</TableHeaderCell>
                        <TableHeaderCell>Remarks</TableHeaderCell>
                      </tr>
                    </TableHead>
                    <TableBody>
                      {initialProfile.histories.map((h) => (
                        <TableRow key={h.id}>
                          <TableCell className="font-medium">{h.categoryName}</TableCell>
                          <TableCell>
                            <Badge variant={getSemanticStatusVariant(h.status)} dot>
                              {h.status}
                            </Badge>
                          </TableCell>
                          <TableCell className="font-mono text-[#697586]">
                            {h.effectiveFrom.slice(0, 10)}
                          </TableCell>
                          <TableCell className="text-[#697586]">{h.remarks ?? "—"}</TableCell>
                        </TableRow>
                      ))}
                    </TableBody>
                  </DataTable>
                </TableScroll>
              </TableContainer>
            </div>
          ) : null}
        </CardContent>
      </Card>
    </div>
  );
}
