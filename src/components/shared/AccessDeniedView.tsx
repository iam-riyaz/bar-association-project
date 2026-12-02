import Link from "next/link";
import { ArrowLeft, Home, ShieldAlert } from "lucide-react";
import { ROUTES } from "@/config/routes";
import { ROLE_DISPLAY_NAMES, type SystemRole } from "@/lib/auth/constants";

interface AccessDeniedViewProps {
  title?: string;
  userRole?: string;
  requiredPermissions?: string[];
  reason?: "forbidden_portal" | "missing_permission";
}

export function AccessDeniedView({
  title = "Access Restricted (403)",
  userRole = "USER",
  requiredPermissions = [],
  reason = "missing_permission",
}: AccessDeniedViewProps) {
  const displayRole =
    ROLE_DISPLAY_NAMES[userRole as SystemRole] ?? userRole.replace(/_/g, " ");
  const isMemberOnAdmin = reason === "forbidden_portal";

  return (
    <main className="mx-auto max-w-2xl px-4 py-12 sm:px-6">
      <div className="rounded-xl border border-[#EFC2C2] bg-white p-6 shadow-sm sm:p-8">
        <div className="flex items-start gap-3.5 border-b border-[#E2E7EE] pb-5">
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-[#FCEEEE] text-[#C44747] ring-1 ring-[#EFC2C2]">
            <ShieldAlert className="h-5 w-5" aria-hidden="true" />
          </div>
          <div>
            <p className="text-[11px] font-semibold tracking-wider text-[#C44747] uppercase">
              Authorization Enforced &middot; HTTP 403
            </p>
            <h1 className="mt-0.5 text-xl font-semibold tracking-tight text-[#202631] sm:text-2xl">
              {title}
            </h1>
          </div>
        </div>

        <p className="mt-4 text-sm leading-6 text-[#697586]">
          {isMemberOnAdmin ? (
            <>
              You are currently signed in as an Advocate Member (
              <strong className="text-[#202631]">{displayRole}</strong>). Administrative control
              modules require an authorized office staff account.
            </>
          ) : (
            <>
              Your current role (<strong className="text-[#202631]">{displayRole}</strong>) does
              not hold permission to open this module
              {requiredPermissions.length > 0 ? (
                <>
                  {" "}
                  (requires{" "}
                  <code className="rounded bg-[#F3F5F8] px-1.5 py-0.5 font-mono text-xs text-[#202631]">
                    {requiredPermissions.join(" or ")}
                  </code>
                  )
                </>
              ) : null}
              . Direct URL access is blocked by server-side RBAC policy.
            </>
          )}
        </p>

        <div className="mt-6 flex flex-wrap items-center gap-3">
          <Link
            href={isMemberOnAdmin ? ROUTES.MEMBER.DASHBOARD : ROUTES.ADMIN.DASHBOARD}
            className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-[#3979D5] px-4 text-xs font-semibold text-white transition hover:bg-[#2D67BC]"
          >
            <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
            <span>
              {isMemberOnAdmin ? "Return to Member Dashboard" : "Return to Admin Dashboard"}
            </span>
          </Link>
          <Link
            href={ROUTES.PUBLIC.HOME}
            className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-[#E2E7EE] bg-white px-4 text-xs font-medium text-[#202631] transition hover:bg-[#EAF1FC]"
          >
            <Home className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Public Website</span>
          </Link>
        </div>
      </div>
    </main>
  );
}
