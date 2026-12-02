import Link from "next/link";
import {
  Bell,
  Briefcase,
  Car,
  CheckSquare,
  ChevronRight,
  FileCheck2,
  FileSpreadsheet,
  GraduationCap,
  MessageSquare,
  Newspaper,
  Receipt,
  RefreshCw,
  Settings,
  Shield,
  UserCheck,
  UserCog,
  Users,
  Vote,
} from "lucide-react";
import { AccessDeniedView } from "@/components/shared/AccessDeniedView";
import {
  Badge,
  DataTable,
  SectionHeader,
  StatStrip,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableHeaderCell,
  TableRow,
  TableScroll,
} from "@/components/ui";
import { ROUTES } from "@/config/routes";
import { ROLE_DISPLAY_NAMES, type SystemRole } from "@/lib/auth/constants";
import { requireAdminPageSession } from "@/lib/auth/page-guard";
import { PERMISSIONS } from "@/lib/auth/permissions";
import { hasPermission } from "@/lib/auth/session";
import { prisma } from "@/lib/db/prisma";

export const dynamic = "force-dynamic";

export default async function AdminDashboardPage() {
  const auth = await requireAdminPageSession(ROUTES.ADMIN.DASHBOARD);

  if (auth.status === "forbidden_portal") {
    return (
      <AccessDeniedView
        reason="forbidden_portal"
        userRole={auth.memberSession.role}
      />
    );
  }

  const session = auth.session;

  const canViewMembers = hasPermission(session, PERMISSIONS.MEMBERS_VIEW);
  const canViewApplications = hasPermission(session, PERMISSIONS.APPLICATIONS_VIEW);
  const canViewFinance =
    hasPermission(session, PERMISSIONS.PAYMENTS_VIEW) ||
    hasPermission(session, PERMISSIONS.FEES_MANAGE);
  const canViewComplaints = hasPermission(session, PERMISSIONS.COMPLAINTS_VIEW);
  const canViewAudit = hasPermission(session, PERMISSIONS.AUDIT_VIEW);
  const canViewRoles = hasPermission(session, PERMISSIONS.ROLES_VIEW);
  const canSendNotifications = hasPermission(session, PERMISSIONS.NOTIFICATIONS_SEND);
  const canViewDocuments = hasPermission(session, PERMISSIONS.DOCUMENTS_VIEW);
  const canViewVehiclePasses = hasPermission(session, PERMISSIONS.VEHICLE_PASSES_VIEW);
  const canViewClerks = hasPermission(session, PERMISSIONS.CLERKS_VIEW);
  const canViewInterns = hasPermission(session, PERMISSIONS.INTERNS_VIEW);
  const canViewCommittees = hasPermission(session, PERMISSIONS.COMMITTEES_VIEW);
  const canViewElections = hasPermission(session, PERMISSIONS.ELECTIONS_VIEW);
  const canViewCms = hasPermission(session, PERMISSIONS.CMS_VIEW);
  const canViewReports = hasPermission(session, PERMISSIONS.REPORTS_VIEW);
  const canViewUsers = hasPermission(session, PERMISSIONS.USERS_VIEW);
  const canManageSettings = hasPermission(session, PERMISSIONS.SETTINGS_MANAGE);

  const [
    totalMembers,
    activeMembers,
    pendingApps,
    capturedPayments,
    openComplaints,
    pendingDocs,
    recentLogs,
  ] = await Promise.all([
    canViewMembers ? prisma.member.count({ where: { deletedAt: null } }) : Promise.resolve(null),
    canViewMembers
      ? prisma.member.count({ where: { deletedAt: null, status: "ACTIVE" } })
      : Promise.resolve(null),
    canViewApplications
      ? prisma.membershipApplication.count({ where: { deletedAt: null, status: "PENDING" } })
      : Promise.resolve(null),
    canViewFinance
      ? prisma.payment.aggregate({
          where: { status: "CAPTURED" },
          _sum: { amount: true },
          _count: true,
        })
      : Promise.resolve(null),
    canViewComplaints
      ? prisma.complaint.count({
          where: {
            deletedAt: null,
            status: { in: ["SUBMITTED", "UNDER_REVIEW", "ASSIGNED", "IN_PROGRESS"] },
          },
        })
      : Promise.resolve(null),
    canViewDocuments
      ? prisma.memberDocument.count({
          where: { deletedAt: null, isLatest: true, verificationStatus: "PENDING" },
        })
      : Promise.resolve(null),
    canViewAudit
      ? prisma.activityLog.findMany({
          take: 8,
          orderBy: { createdAt: "desc" },
          include: { actor: { select: { fullName: true } } },
        })
      : Promise.resolve([]),
  ]);

  const moduleCards = [
    {
      title: "Member Management",
      desc: "Directory, profile updates, status changes, bulk import/export",
      href: ROUTES.ADMIN.MEMBERS,
      icon: Users,
      allowed: canViewMembers,
      badge: totalMembers !== null ? `${totalMembers} total` : undefined,
    },
    {
      title: "Membership Applications",
      desc: "Enrollment applications, scrutiny, approval workflow",
      href: ROUTES.ADMIN.APPLICATIONS,
      icon: FileCheck2,
      allowed: canViewApplications,
      badge: pendingApps !== null ? `${pendingApps} pending` : undefined,
    },
    {
      title: "Document Verification",
      desc: "Advocate certificates, COP, ID proofs, expiry tracking",
      href: ROUTES.ADMIN.DOCUMENTS,
      icon: CheckSquare,
      allowed: canViewDocuments,
      badge: pendingDocs !== null ? `${pendingDocs} pending` : undefined,
    },
    {
      title: "Membership Renewals",
      desc: "Annual validity renewal, grace periods, overdue tracking",
      href: ROUTES.ADMIN.RENEWALS,
      icon: RefreshCw,
      allowed: canViewMembers,
    },
    {
      title: "Payments & Finance",
      desc: "Collections, receipts ledger, fee schedules, reconciliations",
      href: ROUTES.ADMIN.PAYMENTS,
      icon: Receipt,
      allowed: canViewFinance,
      badge: capturedPayments ? `${capturedPayments._count} receipts` : undefined,
    },
    {
      title: "Vehicle Passes",
      desc: "Court campus parking decals & registration verification",
      href: ROUTES.ADMIN.VEHICLE_PASSES,
      icon: Car,
      allowed: canViewVehiclePasses,
    },
    {
      title: "Advocate Clerks",
      desc: "Authorized clerk cards & advocate supervision",
      href: ROUTES.ADMIN.CLERKS,
      icon: Briefcase,
      allowed: canViewClerks,
    },
    {
      title: "Legal Interns",
      desc: "Law college intern affiliations & mentor tracking",
      href: ROUTES.ADMIN.INTERNS,
      icon: GraduationCap,
      allowed: canViewInterns,
    },
    {
      title: "Grievances & Complaints",
      desc: "Redressal portal, investigation officers, resolution tracking",
      href: ROUTES.ADMIN.COMPLAINTS,
      icon: MessageSquare,
      allowed: canViewComplaints,
      badge: openComplaints !== null ? `${openComplaints} open` : undefined,
    },
    {
      title: "Committees & Sessions",
      desc: "Governing council, elders committee, designated office bearers",
      href: ROUTES.ADMIN.COMMITTEES,
      icon: UserCheck,
      allowed: canViewCommittees,
    },
    {
      title: "Bar Elections",
      desc: "Election schedules, nominations, voter lists, polling oversight",
      href: ROUTES.ADMIN.ELECTIONS,
      icon: Vote,
      allowed: canViewElections,
    },
    {
      title: "News, Notices & Gallery CMS",
      desc: "Official Bar circulars, bulletins, events, and photo albums",
      href: ROUTES.ADMIN.CMS,
      icon: Newspaper,
      allowed: canViewCms,
    },
    {
      title: "Communications Center",
      desc: "Broadcast alerts across In-App, Email, SMS, and WhatsApp",
      href: ROUTES.ADMIN.NOTIFICATIONS,
      icon: Bell,
      allowed: canSendNotifications,
    },
    {
      title: "Reports & Export Center",
      desc: "Official PDF, Excel, and CSV institutional reports with live metrics",
      href: ROUTES.ADMIN.REPORTS,
      icon: FileSpreadsheet,
      allowed: canViewReports,
      badge: "PDF · Excel · CSV",
    },
    {
      title: "User & Staff Accounts",
      desc: "Create staff accounts, assign office roles, and manage access",
      href: ROUTES.ADMIN.USERS,
      icon: UserCog,
      allowed: canViewUsers,
    },
    {
      title: "Roles & RBAC Matrix",
      desc: "Configure permission policies for administrative designations",
      href: ROUTES.ADMIN.ROLES,
      icon: Shield,
      allowed: canViewRoles,
    },
    {
      title: "System Settings & Audit",
      desc: "Association parameters and immutable security activity log",
      href: ROUTES.ADMIN.SETTINGS,
      icon: Settings,
      allowed: canManageSettings || canViewAudit,
    },
  ].filter((m) => m.allowed);

  const roleLabel =
    ROLE_DISPLAY_NAMES[session.role as SystemRole] ?? session.role.replace(/_/g, " ");

  const kpiItems = [
    {
      label: "Registered Members",
      value: totalMembers !== null ? totalMembers.toLocaleString() : "Restricted",
      sublabel: activeMembers !== null ? `${activeMembers} Active` : "Requires members:view",
      tone: (totalMembers !== null ? "default" : "default") as "default",
    },
    {
      label: "Pending Applications",
      value: pendingApps !== null ? pendingApps.toLocaleString() : "Restricted",
      sublabel: pendingApps !== null ? "Awaiting scrutiny" : "Requires applications:view",
      tone: (pendingApps !== null && pendingApps > 0 ? "warning" : "default") as
        | "warning"
        | "default",
    },
    {
      label: "Captured Collections",
      value:
        capturedPayments !== null
          ? `INR ${Number(capturedPayments._sum.amount ?? 0).toLocaleString("en-IN", {
              minimumFractionDigits: 2,
              maximumFractionDigits: 2,
            })}`
          : "Restricted",
      sublabel:
        capturedPayments !== null
          ? `${capturedPayments._count} Verified Receipts`
          : "Requires payments:view",
      tone: (capturedPayments !== null ? "success" : "default") as "success" | "default",
    },
    {
      label: "Open Complaints",
      value: openComplaints !== null ? openComplaints.toLocaleString() : "Restricted",
      sublabel: `${session.permissions.length} Assigned Permissions`,
      tone: (openComplaints !== null && openComplaints > 0 ? "info" : "default") as
        | "info"
        | "default",
    },
  ];

  return (
    <main className="mx-auto max-w-6xl space-y-6 px-4 py-8 sm:px-6">
      <SectionHeader
        eyebrow={`${roleLabel} · Control Center`}
        title="Bar Association Management System"
        description={`Signed in as ${session.fullName} (${session.email})`}
        actions={
          <>
            {canViewReports ? (
              <Link
                href={ROUTES.ADMIN.REPORTS}
                className="inline-flex h-9 items-center rounded-lg bg-[#3979D5] px-3.5 text-xs font-semibold text-white transition hover:bg-[#2D67BC]"
              >
                Reports &amp; Export
              </Link>
            ) : null}
            {canSendNotifications ? (
              <Link
                href={ROUTES.ADMIN.NOTIFICATIONS}
                className="inline-flex h-9 items-center rounded-lg bg-[#202631] px-3.5 text-xs font-semibold text-white transition hover:bg-[#39485B]"
              >
                Communications
              </Link>
            ) : null}
            {canViewRoles ? (
              <Link
                href={ROUTES.ADMIN.ROLES}
                className="inline-flex h-9 items-center rounded-lg border border-[#E2E7EE] bg-white px-3.5 text-xs font-medium text-[#202631] transition hover:bg-[#EAF1FC]"
              >
                Roles &amp; Matrix
              </Link>
            ) : null}
          </>
        }
      />

      <StatStrip items={kpiItems} />

      {/* Permitted Management Consoles Lattice */}
      <section className="overflow-hidden rounded-xl border border-[#E2E7EE] bg-white shadow-[0_1px_2px_rgba(32,38,49,0.04)]">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#E2E7EE] bg-[#F8FAFC] px-5 py-3.5">
          <div>
            <h2 className="text-sm font-semibold text-[#202631]">
              Authorized Management Consoles
            </h2>
            <p className="text-[11px] text-[#697586]">
              Workspaces scoped to your active role permissions ({moduleCards.length} modules
              available)
            </p>
          </div>
          <Badge variant="charcoal">{roleLabel}</Badge>
        </div>

        <div className="grid divide-y divide-[#E2E7EE] sm:grid-cols-2 sm:divide-x lg:grid-cols-3">
          {moduleCards.map((mod) => {
            const Icon = mod.icon;
            return (
              <Link
                key={mod.title}
                href={mod.href}
                className="group flex flex-col justify-between p-4 transition-colors hover:bg-[#EAF1FC]/50"
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="flex min-w-0 items-center gap-3">
                    <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-[#E2E7EE] bg-[#F3F5F8] text-[#202631] transition group-hover:border-[#3979D5]/40 group-hover:bg-[#3979D5] group-hover:text-white">
                      <Icon className="h-4 w-4" aria-hidden="true" />
                    </div>
                    <span className="truncate text-xs font-semibold text-[#202631] group-hover:text-[#3979D5]">
                      {mod.title}
                    </span>
                  </div>
                  <div className="flex shrink-0 items-center gap-1.5">
                    {mod.badge ? <Badge variant="info">{mod.badge}</Badge> : null}
                    <ChevronRight
                      className="h-3.5 w-3.5 text-[#697586]/60 transition-transform group-hover:translate-x-0.5 group-hover:text-[#3979D5]"
                      aria-hidden="true"
                    />
                  </div>
                </div>
                <p className="mt-2.5 pl-12 text-[11px] leading-4 text-[#697586]">{mod.desc}</p>
              </Link>
            );
          })}
        </div>
      </section>

      {canViewAudit ? (
        <TableContainer>
          <div className="flex items-center justify-between border-b border-[#E2E7EE] bg-white px-5 py-3.5">
            <div>
              <h2 className="text-sm font-semibold text-[#202631]">
                Recent Immutable Audit Activity
              </h2>
              <p className="text-[11px] text-[#697586]">
                Latest verified security, role, and ledger mutations
              </p>
            </div>
            <Link
              href={`${ROUTES.ADMIN.SETTINGS}?tab=audit`}
              className="text-xs font-semibold text-[#3979D5] hover:underline"
            >
              View Full Audit Log &rarr;
            </Link>
          </div>
          <TableScroll>
            <DataTable>
              <TableHead>
                <tr>
                  <TableHeaderCell>Action</TableHeaderCell>
                  <TableHeaderCell>Entity</TableHeaderCell>
                  <TableHeaderCell>Actor</TableHeaderCell>
                  <TableHeaderCell className="text-right">Timestamp (UTC)</TableHeaderCell>
                </tr>
              </TableHead>
              <TableBody>
                {recentLogs.length === 0 ? (
                  <TableRow>
                    <TableCell colSpan={4} className="text-[#697586]">
                      No audit events recorded yet.
                    </TableCell>
                  </TableRow>
                ) : (
                  recentLogs.map((log) => (
                    <TableRow key={log.id}>
                      <TableCell className="font-mono text-xs font-semibold text-[#202631]">
                        {log.action}
                      </TableCell>
                      <TableCell className="text-[#697586]">{log.entityType}</TableCell>
                      <TableCell>{log.actor?.fullName ?? "System"}</TableCell>
                      <TableCell className="text-right font-mono text-[11px] text-[#697586] bams-tabular">
                        {log.createdAt.toISOString().slice(0, 19).replace("T", " ")}
                      </TableCell>
                    </TableRow>
                  ))
                )}
              </TableBody>
            </DataTable>
          </TableScroll>
        </TableContainer>
      ) : null}
    </main>
  );
}
