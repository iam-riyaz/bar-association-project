import { Metadata } from "next";
import { AccessDeniedView } from "@/components/shared/AccessDeniedView";
import { SectionHeader } from "@/components/ui";
import { SettingsAuditClient } from "@/components/admin/settings/SettingsAuditClient";
import { ROUTES } from "@/config/routes";
import { checkAdminPagePermission } from "@/lib/auth/page-guard";
import { PERMISSIONS } from "@/lib/auth/permissions";
import { hasPermission } from "@/lib/auth/session";
import { prisma } from "@/lib/db/prisma";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "System Settings & Audit | BAMS Admin",
  description: "Configure institutional settings and inspect immutable audit logs",
};

export default async function AdminSettingsPage({
  searchParams,
}: {
  searchParams: Promise<{ tab?: string }>;
}) {
  const [{ tab }, guard] = await Promise.all([
    searchParams,
    checkAdminPagePermission(
      [PERMISSIONS.SETTINGS_MANAGE, PERMISSIONS.AUDIT_VIEW],
      ROUTES.ADMIN.SETTINGS
    ),
  ]);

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
  const canManageSettings = hasPermission(session, PERMISSIONS.SETTINGS_MANAGE);
  const canViewAudit = hasPermission(session, PERMISSIONS.AUDIT_VIEW);

  const [settings, logs] = await Promise.all([
    canManageSettings
      ? prisma.systemSetting.findMany({ orderBy: [{ group: "asc" }, { key: "asc" }] })
      : Promise.resolve([]),
    canViewAudit
      ? prisma.activityLog.findMany({
          take: 40,
          orderBy: { createdAt: "desc" },
          include: { actor: { select: { fullName: true } } },
        })
      : Promise.resolve([]),
  ]);

  return (
    <main className="mx-auto max-w-7xl px-4 py-8 sm:px-6 space-y-6">
      <SectionHeader
        eyebrow="System Governance"
        title="System Settings & Audit Trail"
      />

      <SettingsAuditClient
        initialSettings={settings.map((s) => ({
          id: s.id,
          key: s.key,
          group: s.group,
          description: s.description,
          isPublic: s.isPublic,
          value: s.value,
        }))}
        initialLogs={logs.map((l) => ({
          id: l.id,
          action: l.action,
          entityType: l.entityType,
          entityId: l.entityId,
          actorName: l.actor?.fullName ?? "System",
          createdAt: l.createdAt.toISOString(),
        }))}
        canManageSettings={canManageSettings}
        canViewAudit={canViewAudit}
        defaultTab={tab === "audit" ? "audit" : "settings"}
      />
    </main>
  );
}
