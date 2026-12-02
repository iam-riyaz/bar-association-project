import Link from "next/link";
import {
  Bell,
  Car,
  ChevronRight,
  CreditCard,
  FileText,
  IdCard,
  MessageSquareWarning,
  RefreshCw,
  Settings,
  ShieldCheck,
  User,
} from "lucide-react";
import { Badge, getSemanticStatusVariant, StatStrip } from "@/components/ui";
import { ROUTES } from "@/config/routes";
import { requireMemberPageSession } from "@/lib/auth/page-guard";
import { prisma } from "@/lib/db/prisma";

export const dynamic = "force-dynamic";

export default async function MemberPortalPage() {
  const session = await requireMemberPageSession(ROUTES.MEMBER.DASHBOARD);

  const [member, paymentsCount, vehiclePassesCount, complaintsCount, unreadNotifications, docsCount] =
    await Promise.all([
      prisma.member.findUnique({
        where: { id: session.memberId },
        include: {
          category: true,
          idCards: { where: { status: "ACTIVE" }, take: 1 },
        },
      }),
      prisma.payment.count({ where: { memberId: session.memberId } }),
      prisma.vehiclePass.count({ where: { memberId: session.memberId, deletedAt: null } }),
      prisma.complaint.count({ where: { memberId: session.memberId, deletedAt: null } }),
      prisma.notification.count({ where: { userId: session.userId, readAt: null } }),
      prisma.memberDocument.count({
        where: { memberId: session.memberId, deletedAt: null, isLatest: true },
      }),
    ]);

  const serviceTiles = [
    {
      title: "My Profile & Chamber",
      desc: "Update residential/chamber address & directory visibility",
      href: ROUTES.MEMBER.PROFILE,
      icon: User,
    },
    {
      title: "Membership Details",
      desc: `Status: ${member?.status ?? "ACTIVE"} · ${member?.category.name ?? "Advocate"}`,
      href: `${ROUTES.MEMBER.PROFILE}#membership-details`,
      icon: ShieldCheck,
    },
    {
      title: "Digital ID Card",
      desc: member?.idCards[0]?.cardNumber ?? "View QR-verified membership ID",
      href: ROUTES.MEMBER.ID_CARD,
      icon: IdCard,
    },
    {
      title: "Membership Renewal",
      desc: "Check validity period & renew annual dues",
      href: ROUTES.MEMBER.RENEWALS,
      icon: RefreshCw,
    },
    {
      title: "Documents Vault",
      desc: `${docsCount} active credential documents uploaded`,
      href: ROUTES.MEMBER.DOCUMENTS,
      icon: FileText,
    },
    {
      title: "Payments & Receipts",
      desc: `${paymentsCount} recorded transactions & receipts`,
      href: ROUTES.MEMBER.PAYMENTS,
      icon: CreditCard,
    },
    {
      title: "Vehicle e-Pass",
      desc: `${vehiclePassesCount} campus parking pass records`,
      href: ROUTES.MEMBER.VEHICLE_PASS,
      icon: Car,
    },
    {
      title: "Grievances & Complaints",
      desc: `${complaintsCount} filed grievances & status`,
      href: ROUTES.MEMBER.COMPLAINTS,
      icon: MessageSquareWarning,
    },
    {
      title: "Notifications & Circulars",
      desc: `${unreadNotifications} unread association bulletins`,
      href: ROUTES.MEMBER.NOTIFICATIONS,
      icon: Bell,
    },
    {
      title: "Account Settings",
      desc: "Change password & notification preferences",
      href: ROUTES.MEMBER.SETTINGS,
      icon: Settings,
    },
  ];

  const validLabel = member?.validUntil
    ? member.validUntil.toISOString().slice(0, 10)
    : "Lifetime";

  return (
    <main className="mx-auto max-w-6xl space-y-6 px-4 py-8 sm:px-6">
      {/* Welcome Banner */}
      <div className="rounded-xl border border-[#E2E7EE] bg-white p-6 shadow-[0_1px_2px_rgba(32,38,49,0.04)]">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <p className="text-[11px] font-semibold tracking-wider text-[#3979D5] uppercase">
                Advocate Self-Service Portal
              </p>
              <Badge variant={getSemanticStatusVariant(member?.status ?? "ACTIVE")} dot>
                {member?.status ?? "ACTIVE"}
              </Badge>
            </div>
            <h1 className="mt-1 text-2xl font-semibold tracking-tight text-[#202631]">
              Welcome, {member?.fullName ?? session.fullName}
            </h1>
            <p className="mt-1 text-xs text-[#697586]">
              Membership No.:{" "}
              <strong className="font-mono font-semibold text-[#202631]">
                {member?.membershipNumber ?? "N/A"}
              </strong>{" "}
              &middot; Enrollment No.:{" "}
              <strong className="font-mono font-semibold text-[#202631]">
                {member?.enrollmentNumber ?? "N/A"}
              </strong>
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2.5">
            <Link
              href={ROUTES.MEMBER.RENEWALS}
              className="inline-flex h-9 items-center rounded-lg bg-[#3979D5] px-4 text-xs font-semibold text-white transition hover:bg-[#2D67BC]"
            >
              Renew Membership
            </Link>
            <Link
              href={ROUTES.MEMBER.ID_CARD}
              className="inline-flex h-9 items-center rounded-lg border border-[#E2E7EE] bg-white px-4 text-xs font-medium text-[#202631] transition hover:bg-[#EAF1FC]"
            >
              View Digital ID
            </Link>
          </div>
        </div>
      </div>

      {/* Unified KPI Stat Strip */}
      <StatStrip
        items={[
          {
            label: "Membership Number",
            value: member?.membershipNumber ?? "N/A",
            sublabel: member?.category.name ?? "Advocate",
          },
          {
            label: "Validity Status",
            value: validLabel,
            sublabel: `Status: ${member?.status ?? "ACTIVE"}`,
            tone: member?.status === "ACTIVE" ? "success" : "warning",
          },
          {
            label: "Payments & Passes",
            value: `${paymentsCount} Payments`,
            sublabel: `${vehiclePassesCount} Vehicle Passes`,
            tone: "info",
          },
          {
            label: "Inbox & Grievances",
            value: `${unreadNotifications} Unread`,
            sublabel: `${complaintsCount} Complaints Filed`,
          },
        ]}
      />

      {/* Member Services Grid */}
      <section className="overflow-hidden rounded-xl border border-[#E2E7EE] bg-white shadow-[0_1px_2px_rgba(32,38,49,0.04)]">
        <div className="flex items-center justify-between border-b border-[#E2E7EE] bg-[#F8FAFC] px-5 py-3.5">
          <h2 className="text-sm font-semibold text-[#202631]">
            Member Services &amp; Workspace
          </h2>
          <span className="font-mono text-[11px] text-[#697586]">
            ID: {member?.idCards[0]?.cardNumber ?? "Pending"}
          </span>
        </div>

        <div className="grid divide-y divide-[#E2E7EE] sm:grid-cols-2 sm:divide-x lg:grid-cols-3">
          {serviceTiles.map((tile) => {
            const Icon = tile.icon;
            return (
              <Link
                key={tile.title}
                href={tile.href}
                className="group flex items-center justify-between gap-3 p-4 transition-colors hover:bg-[#EAF1FC]/50"
              >
                <div className="flex min-w-0 items-start gap-3">
                  <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-[#E2E7EE] bg-[#F3F5F8] text-[#202631] transition group-hover:border-[#3979D5]/40 group-hover:bg-[#3979D5] group-hover:text-white">
                    <Icon className="h-4 w-4" aria-hidden="true" />
                  </div>
                  <div className="min-w-0">
                    <p className="text-xs font-semibold text-[#202631] group-hover:text-[#3979D5]">
                      {tile.title}
                    </p>
                    <p className="mt-0.5 truncate text-[11px] text-[#697586]">{tile.desc}</p>
                  </div>
                </div>
                <ChevronRight
                  className="h-4 w-4 shrink-0 text-[#697586]/60 transition-transform group-hover:translate-x-0.5 group-hover:text-[#3979D5]"
                  aria-hidden="true"
                />
              </Link>
            );
          })}
        </div>
      </section>
    </main>
  );
}
