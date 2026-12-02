import Link from "next/link";
import { Scale } from "lucide-react";
import { ROUTES } from "@/config/routes";

export default function NotFound() {
  return (
    <main className="flex min-h-screen flex-col items-center justify-center bg-[#F3F5F8] px-4 py-16">
      <div className="w-full max-w-md rounded-xl border border-[#E2E7EE] bg-white p-8 text-center shadow-sm">
        <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-xl bg-[#202631] text-[#3979D5]">
          <Scale className="h-6 w-6" aria-hidden="true" />
        </div>
        <p className="mt-4 text-xs font-semibold tracking-wider text-[#3979D5] uppercase">
          Error 404
        </p>
        <h1 className="mt-1 text-xl font-semibold tracking-tight text-[#202631]">
          Page Not Found
        </h1>
        <p className="mt-2 text-sm leading-6 text-[#697586]">
          The requested page does not exist or has not been published yet. Return to the official
          portal homepage to continue.
        </p>
        <div className="mt-6 flex flex-wrap items-center justify-center gap-3">
          <Link
            href={ROUTES.PUBLIC.HOME}
            className="inline-flex h-9 items-center rounded-lg bg-[#3979D5] px-4 text-xs font-semibold text-white transition hover:bg-[#2D67BC]"
          >
            Back to Homepage
          </Link>
          <Link
            href={ROUTES.AUTH.MEMBER_LOGIN}
            className="inline-flex h-9 items-center rounded-lg border border-[#E2E7EE] bg-white px-4 text-xs font-medium text-[#202631] transition hover:bg-[#EAF1FC]"
          >
            Member Portal
          </Link>
        </div>
      </div>
    </main>
  );
}
