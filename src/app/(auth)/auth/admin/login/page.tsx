import Link from "next/link";
import { ArrowLeft, Shield } from "lucide-react";
import { InstitutionalEmblem } from "@/components/shared/InstitutionalEmblem";
import { PortalLoginForm } from "@/components/shared/PortalLoginForm";
import { ROUTES } from "@/config/routes";
import { redirectIfAuthenticated } from "@/lib/auth/page-guard";

export const dynamic = "force-dynamic";

interface AdminLoginPageProps {
  searchParams: Promise<{ next?: string }>;
}

export default async function AdminLoginPage({ searchParams }: AdminLoginPageProps) {
  const { next } = await searchParams;
  await redirectIfAuthenticated({ preferredPortal: "ADMIN", rawNext: next });
  await redirectIfAuthenticated({ rawNext: next });

  return (
    <main className="flex min-h-screen flex-col items-center justify-center bg-[#202631] px-4 py-12">
      <div className="w-full max-w-md overflow-hidden rounded-xl border border-[#39485B] bg-white shadow-2xl">
        <div className="h-1 w-full bg-[#3979D5]" />
        <div className="p-7 sm:p-8">
          <div className="flex items-center gap-3.5 border-b border-[#E2E7EE] pb-5">
            <InstitutionalEmblem variant="on-light" className="h-10 w-10" />
            <div>
              <p className="inline-flex items-center gap-1 text-[11px] font-semibold tracking-wider text-[#3979D5] uppercase">
                <Shield className="h-3 w-3" aria-hidden="true" />
                <span>Restricted Office Entry</span>
              </p>
              <h1 className="text-xl font-semibold tracking-tight text-[#202631]">
                Administrator &amp; Staff Login
              </h1>
            </div>
          </div>

          <PortalLoginForm
            portal="ADMIN"
            redirectTo={ROUTES.ADMIN.DASHBOARD}
            requestedNext={next}
            identifierPlaceholder="superadmin@barassociation.example.org"
          />

          <div className="mt-6 border-t border-[#E2E7EE] pt-4">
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
