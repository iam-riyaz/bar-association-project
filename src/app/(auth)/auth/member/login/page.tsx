import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { InstitutionalEmblem } from "@/components/shared/InstitutionalEmblem";
import { PortalLoginForm } from "@/components/shared/PortalLoginForm";
import { ROUTES } from "@/config/routes";
import { redirectIfAuthenticated } from "@/lib/auth/page-guard";

export const dynamic = "force-dynamic";

interface MemberLoginPageProps {
  searchParams: Promise<{ next?: string }>;
}

export default async function MemberLoginPage({ searchParams }: MemberLoginPageProps) {
  const { next } = await searchParams;
  await redirectIfAuthenticated({ preferredPortal: "MEMBER", rawNext: next });
  await redirectIfAuthenticated({ rawNext: next });

  return (
    <main className="flex min-h-screen flex-col items-center justify-center bg-[#F3F5F8] px-4 py-12">
      <div className="w-full max-w-md overflow-hidden rounded-xl border border-[#E2E7EE] bg-white shadow-sm">
        <div className="h-1 w-full bg-[#3979D5]" />
        <div className="p-7 sm:p-8">
          <div className="flex items-center gap-3.5 border-b border-[#E2E7EE] pb-5">
            <InstitutionalEmblem variant="on-light" className="h-10 w-10" />
            <div>
              <p className="text-[11px] font-semibold tracking-wider text-[#3979D5] uppercase">
                Advocate Member Entry
              </p>
              <h1 className="text-xl font-semibold tracking-tight text-[#202631]">
                Member Portal Login
              </h1>
            </div>
          </div>

          <PortalLoginForm
            portal="MEMBER"
            redirectTo={ROUTES.MEMBER.DASHBOARD}
            requestedNext={next}
            identifierPlaceholder="advocate1@barassociation.example.org or BA-2026-0001"
          />

          <div className="mt-6 flex flex-wrap items-center justify-between gap-2 border-t border-[#E2E7EE] pt-4 text-xs">
            <Link
              href={ROUTES.AUTH.REGISTER}
              className="font-semibold text-[#202631] transition hover:text-[#3979D5]"
            >
              New Advocate Registration
            </Link>
            <Link
              href={ROUTES.AUTH.FORGOT_PASSWORD}
              className="font-medium text-[#3979D5] hover:underline"
            >
              Forgot Password?
            </Link>
          </div>

          <div className="mt-4">
            <Link
              href={ROUTES.PUBLIC.HOME}
              className="inline-flex items-center gap-1.5 text-xs font-medium text-[#697586] transition hover:text-[#202631]"
            >
              <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Return to Official Homepage</span>
            </Link>
          </div>
        </div>
      </div>
    </main>
  );
}
