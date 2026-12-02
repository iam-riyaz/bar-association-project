import { Metadata } from "next";
import { AccessDeniedView } from "@/components/shared/AccessDeniedView";
import { ROUTES } from "@/config/routes";
import { checkAdminPagePermission } from "@/lib/auth/page-guard";
import { PERMISSIONS } from "@/lib/auth/permissions";
import { hasPermission } from "@/lib/auth/session";
import { ReportsCenterClient } from "@/components/admin/reports/ReportsCenterClient";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Reports & Export Center | BAMS Admin",
  description: "Centralized reporting and institutional export hub for the Bar Association",
};

export default async function AdminReportsPage() {
  const guard = await checkAdminPagePermission(PERMISSIONS.REPORTS_VIEW, ROUTES.ADMIN.REPORTS);
  if (!guard.allowed) {
    return (
      <AccessDeniedView
        reason={guard.reason}
        userRole={guard.reason === "forbidden_portal" ? guard.userRole : guard.session.role}
        requiredPermissions={guard.reason === "missing_permission" ? guard.required : []}
      />
    );
  }
  const session = guard.session;
  const canExport = hasPermission(session, PERMISSIONS.REPORTS_EXPORT);

  return (
    <main className="mx-auto max-w-7xl px-4 py-8 sm:px-6">
      <ReportsCenterClient
        actorRole={session.role}
        canExport={canExport}
      />
    </main>
  );
}
