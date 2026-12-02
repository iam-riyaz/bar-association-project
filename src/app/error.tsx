"use client";

import { useEffect } from "react";
import Link from "next/link";
import { AlertTriangle } from "lucide-react";
import { ROUTES } from "@/config/routes";

export default function RouteError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  useEffect(() => {
    console.error("[ui] Unhandled route error:", error);
  }, [error]);

  return (
    <main className="flex min-h-screen flex-col items-center justify-center bg-[#F3F5F8] px-4 py-16">
      <div className="w-full max-w-md rounded-xl border border-[#E2E7EE] bg-white p-8 text-center shadow-sm">
        <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-xl bg-[#FCEEEE] text-[#C44747] ring-1 ring-[#EFC2C2]">
          <AlertTriangle className="h-6 w-6" aria-hidden="true" />
        </div>
        <h1 className="mt-4 text-xl font-semibold tracking-tight text-[#202631]">
          Something Went Wrong
        </h1>
        <p className="mt-2 text-sm leading-6 text-[#697586]">
          An unexpected error prevented this page from loading properly. You can try reloading the
          view or returning to the homepage.
        </p>
        {error.digest ? (
          <p className="mt-3 font-mono text-xs text-[#697586]">Reference ID: {error.digest}</p>
        ) : null}
        <div className="mt-6 flex flex-wrap items-center justify-center gap-3">
          <button
            type="button"
            onClick={() => reset()}
            className="h-9 rounded-lg bg-[#3979D5] px-4 text-xs font-semibold text-white transition hover:bg-[#2D67BC] cursor-pointer"
          >
            Try Again
          </button>
          <Link
            href={ROUTES.PUBLIC.HOME}
            className="inline-flex h-9 items-center rounded-lg border border-[#E2E7EE] bg-white px-4 text-xs font-medium text-[#202631] transition hover:bg-[#EAF1FC]"
          >
            Return Home
          </Link>
        </div>
      </div>
    </main>
  );
}
