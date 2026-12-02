"use client";

import { useState } from "react";
import { BadgeCheck, ExternalLink, Loader2, RefreshCw, ShieldCheck } from "lucide-react";
import { Alert, Card, CardContent } from "@/components/ui";

export interface MemberIdCardViewData {
  hasCard: boolean;
  card?: {
    id: string;
    cardNumber: string;
    status: string;
    issuedAt: string;
    validUntil: string | null;
    qrVerificationUrl: string;
    fullName: string;
    membershipNumber: string;
    enrollmentNumber: string;
    categoryName: string;
    memberStatus: string;
  };
}

export function MemberIdCardClient({ data }: { data: MemberIdCardViewData }) {
  const [requesting, setRequesting] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function handleRequestReplacement() {
    setRequesting(true);
    setMessage(null);
    setError(null);
    try {
      const res = await fetch("/api/v1/member/id-card", { method: "POST" });
      const json = await res.json();
      if (!res.ok || !json.success) {
        setError(json.error?.message ?? "Unable to submit replacement request.");
        return;
      }
      setMessage(
        json.data?.message ?? "Replacement request recorded for administrative review."
      );
    } catch {
      setError("Network error while submitting replacement request.");
    } finally {
      setRequesting(false);
    }
  }

  if (!data.hasCard || !data.card) {
    return (
      <Card>
        <CardContent className="space-y-4">
          <h2 className="text-base font-semibold text-[#202631]">
            No Active Digital ID Card Issued
          </h2>
          <p className="text-sm text-[#697586]">
            Your permanent membership ID card has not been issued yet or is pending administrative
            renewal. You can request issuance or replacement below.
          </p>
          {message ? <Alert tone="success">{message}</Alert> : null}
          {error ? <Alert tone="error">{error}</Alert> : null}
          <button
            type="button"
            onClick={handleRequestReplacement}
            disabled={requesting}
            className="inline-flex h-9 items-center gap-2 rounded-lg bg-[#3979D5] px-4 text-xs font-semibold text-white transition hover:bg-[#2D67BC] disabled:opacity-60 cursor-pointer"
          >
            {requesting ? (
              <Loader2 className="h-3.5 w-3.5 animate-spin" />
            ) : (
              <RefreshCw className="h-3.5 w-3.5" />
            )}
            <span>Request ID Card Issuance</span>
          </button>
        </CardContent>
      </Card>
    );
  }

  const { card } = data;

  return (
    <div className="grid gap-6 lg:grid-cols-12">
      {/* Charcoal & Electric Blue Digital ID Card */}
      <div className="lg:col-span-7">
        <div className="overflow-hidden rounded-xl border border-[#39485B] bg-[#202631] text-white shadow-xl">
          <div className="h-1.5 w-full bg-[#3979D5]" />
          <div className="flex items-center justify-between border-b border-white/10 px-6 py-4">
            <div>
              <p className="text-[10px] font-semibold tracking-widest text-[#3979D5] uppercase">
                District &amp; Sessions Court Bar Association
              </p>
              <p className="mt-0.5 text-base font-semibold text-white">
                Official Advocate Identity Card
              </p>
            </div>
            <span className="inline-flex items-center gap-1 rounded-full bg-[#16845B]/20 px-2.5 py-0.5 text-[11px] font-semibold text-emerald-200 ring-1 ring-[#16845B]/60">
              <BadgeCheck className="h-3.5 w-3.5" aria-hidden="true" />
              <span>{card.status}</span>
            </span>
          </div>

          <div className="grid gap-5 p-6 sm:grid-cols-2">
            <div>
              <p className="text-[10px] font-semibold tracking-wider text-slate-400 uppercase">
                Advocate Name
              </p>
              <p className="mt-0.5 text-lg font-semibold text-white">{card.fullName}</p>
            </div>
            <div>
              <p className="text-[10px] font-semibold tracking-wider text-slate-400 uppercase">
                Card Number
              </p>
              <p className="mt-0.5 font-mono text-base font-semibold text-[#EAF1FC]">
                {card.cardNumber}
              </p>
            </div>
            <div>
              <p className="text-[10px] font-semibold tracking-wider text-slate-400 uppercase">
                Bar Membership No.
              </p>
              <p className="mt-0.5 font-mono text-sm font-medium">{card.membershipNumber}</p>
            </div>
            <div>
              <p className="text-[10px] font-semibold tracking-wider text-slate-400 uppercase">
                State Bar Enrollment No.
              </p>
              <p className="mt-0.5 font-mono text-sm text-slate-200">{card.enrollmentNumber}</p>
            </div>
            <div>
              <p className="text-[10px] font-semibold tracking-wider text-slate-400 uppercase">
                Category
              </p>
              <p className="mt-0.5 text-sm text-slate-200">{card.categoryName}</p>
            </div>
            <div>
              <p className="text-[10px] font-semibold tracking-wider text-slate-400 uppercase">
                Valid Until
              </p>
              <p className="mt-0.5 font-mono text-sm text-slate-200">
                {card.validUntil ? card.validUntil.slice(0, 10) : "Lifetime"}
              </p>
            </div>
          </div>
        </div>
      </div>

      {/* Verification & Replacement Controls */}
      <div className="space-y-4 lg:col-span-5">
        <Card>
          <CardContent className="space-y-3">
            <div className="flex items-center gap-2 text-[#202631]">
              <ShieldCheck className="h-4 w-4 text-[#3979D5]" aria-hidden="true" />
              <h2 className="text-sm font-semibold">Live Credential Verification</h2>
            </div>
            <p className="text-xs leading-5 text-[#697586]">
              Court authorities and registry counters can verify this card directly via its signed
              verification endpoint.
            </p>
            <a
              href={card.qrVerificationUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-[#E2E7EE] bg-white px-3.5 text-xs font-medium text-[#202631] transition hover:border-[#3979D5]/40 hover:bg-[#EAF1FC]"
            >
              <ExternalLink className="h-3.5 w-3.5 text-[#3979D5]" aria-hidden="true" />
              <span>Open Live Verification Record</span>
            </a>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="space-y-3">
            <h3 className="text-sm font-semibold text-[#202631]">Lost or Damaged Card?</h3>
            <p className="text-xs leading-5 text-[#697586]">
              Submit an official replacement request to the Membership Desk for re-issuance.
            </p>
            {message ? <Alert tone="success">{message}</Alert> : null}
            {error ? <Alert tone="error">{error}</Alert> : null}
            <button
              type="button"
              onClick={handleRequestReplacement}
              disabled={requesting}
              className="inline-flex h-9 items-center gap-2 rounded-lg bg-[#3979D5] px-4 text-xs font-semibold text-white transition hover:bg-[#2D67BC] disabled:opacity-60 cursor-pointer"
            >
              {requesting ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
              ) : (
                <RefreshCw className="h-3.5 w-3.5" />
              )}
              <span>{requesting ? "Submitting..." : "Request Replacement Card"}</span>
            </button>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
