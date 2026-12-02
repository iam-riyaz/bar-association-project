import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { InstitutionalEmblem } from "@/components/shared/InstitutionalEmblem";
import { RegistrationForm } from "@/components/shared/RegistrationForm";
import { ROUTES } from "@/config/routes";
import { redirectIfAuthenticated } from "@/lib/auth/page-guard";

export const dynamic = "force-dynamic";

export default async function MemberRegisterPage() {
  await redirectIfAuthenticated({});

  return (
    <main className="flex min-h-screen flex-col items-center justify-center bg-[#F3F5F8] px-4 py-12">
      <div className="w-full max-w-xl overflow-hidden rounded-xl border border-[#E2E7EE] bg-white shadow-sm">
        <div className="h-1 w-full bg-[#3979D5]" />
        <div className="p-7 sm:p-8">
          <div className="flex items-center gap-3.5 border-b border-[#E2E7EE] pb-5">
            <InstitutionalEmblem variant="on-light" className="h-10 w-10" />
            <div>
              <p className="text-[11px] font-semibold tracking-wider text-[#3979D5] uppercase">
                New Advocate Onboarding
              </p>
              <h1 className="text-xl font-semibold tracking-tight text-[#202631]">
                Membership Registration Application
              </h1>
            </div>
          </div>

          <RegistrationForm />

          <div className="mt-6 flex flex-wrap items-center justify-between gap-2 border-t border-[#E2E7EE] pt-4 text-xs">
            <Link
              href={ROUTES.PUBLIC.HOME}
              className="inline-flex items-center gap-1 text-[#697586] transition hover:text-[#202631]"
            >
              <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Return Home</span>
            </Link>
            <Link
              href={ROUTES.AUTH.MEMBER_LOGIN}
              className="font-semibold text-[#3979D5] hover:underline"
            >
              Already a Member? Sign In &rarr;
            </Link>
          </div>
        </div>
      </div>
    </main>
  );
}
