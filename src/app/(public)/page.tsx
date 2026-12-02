import Link from "next/link";
import {
  ArrowRight,
  BadgeCheck,
  Building2,
  Calendar,
  Car,
  ChevronRight,
  Clock,
  CreditCard,
  Download,
  ExternalLink,
  FileText,
  Gavel,
  GraduationCap,
  Image as ImageIcon,
  Landmark,
  Mail,
  MapPin,
  Megaphone,
  MessageSquareWarning,
  Phone,
  Scale,
  Search,
  ShieldCheck,
  UserCheck,
  UserPlus,
  Users,
  Vote,
} from "lucide-react";
import { InstitutionalEmblem } from "@/components/shared/InstitutionalEmblem";
import { Badge, getSemanticStatusVariant } from "@/components/ui";
import { ROUTES } from "@/config/routes";
import { getCurrentSession } from "@/lib/auth/session";
import { prisma } from "@/lib/db/prisma";

export const dynamic = "force-dynamic";

const QUICK_SERVICES = [
  {
    title: "Advocate Verification",
    subtitle: "Verify membership & QR ID",
    href: ROUTES.PUBLIC.ADVOCATES,
    icon: BadgeCheck,
  },
  {
    title: "New Registration",
    subtitle: "Apply for bar membership",
    href: ROUTES.AUTH.REGISTER,
    authMemberHref: ROUTES.MEMBER.PROFILE,
    authMemberTitle: "My Member Profile",
    authMemberSubtitle: "View enrollment & address",
    icon: UserPlus,
  },
  {
    title: "Member Login",
    subtitle: "Access advocate portal",
    href: ROUTES.AUTH.MEMBER_LOGIN,
    authMemberHref: ROUTES.MEMBER.DASHBOARD,
    authMemberTitle: "Member Dashboard",
    authMemberSubtitle: "Open advocate workspace",
    icon: ShieldCheck,
  },
  {
    title: "Membership Renewal",
    subtitle: "Pay annual dues & receipts",
    href: ROUTES.MEMBER.RENEWALS,
    icon: CreditCard,
  },
  {
    title: "Vehicle e-Pass",
    subtitle: "Court campus parking pass",
    href: ROUTES.MEMBER.VEHICLE_PASS,
    icon: Car,
  },
  {
    title: "Digital ID Card",
    subtitle: "QR-verified advocate card",
    href: ROUTES.MEMBER.ID_CARD,
    icon: UserCheck,
  },
  {
    title: "Documents Vault",
    subtitle: "Certificates & verification",
    href: ROUTES.MEMBER.DOCUMENTS,
    icon: GraduationCap,
  },
  {
    title: "Online Complaint",
    subtitle: "Confidential grievance cell",
    href: ROUTES.MEMBER.COMPLAINTS,
    icon: MessageSquareWarning,
  },
  {
    title: "News & Events",
    subtitle: "Bulletins, seminars & gallery",
    href: ROUTES.PUBLIC.NEWS,
    icon: Vote,
  },
  {
    title: "Official Documents",
    subtitle: "Constitution, rules & forms",
    href: ROUTES.PUBLIC.DOCUMENTS,
    icon: FileText,
  },
] as const;

const SAMPLE_NOTICES = [
  {
    date: "18 Nov",
    year: "2026",
    category: "Circular",
    title: "Annual Membership Dues & Digital ID Verification Notice",
    summary:
      "Members are requested to verify enrollment details and ensure annual subscription records are updated for uninterrupted court services.",
  },
  {
    date: "12 Nov",
    year: "2026",
    category: "Notice",
    title: "Guidelines for Advocate Vehicle e-Pass Issuance (2W / 4W)",
    summary:
      "Updated verification requirements for QR-enabled parking passes within the District & Sessions Court premises.",
  },
  {
    date: "04 Nov",
    year: "2026",
    category: "Administration",
    title: "Advocate Clerk (Munshi) & Law Intern Identity Card Renewal Schedule",
    summary:
      "Supervising advocates and registered clerks/interns may submit renewal documents through the association office portal.",
  },
  {
    date: "26 Oct",
    year: "2026",
    category: "General",
    title: "Library Reading Room Hours & Reference Statute Catalogue Update",
    summary:
      "Updated comparative reference copies of Bharatiya Nyaya Sanhita (BNS) and procedural manuals are now catalogued in the Bar Library.",
  },
] as const;

const JUDICIAL_PORTALS = [
  {
    title: "Supreme Court of India",
    subtitle: "Official Case Status & Cause Lists",
    href: "https://www.sci.gov.in/",
  },
  {
    title: "High Court Case Status",
    subtitle: "Allahabad High Court / Lucknow Bench",
    href: "https://hclko.allahabadhighcourt.in/status/",
  },
  {
    title: "eCourts Services India",
    subtitle: "District & Sessions Court Case Tracking",
    href: "https://services.ecourts.gov.in/ecourtindia_v6/",
  },
  {
    title: "Board of Revenue, UP",
    subtitle: "Revenue Court & Land Record Services",
    href: "https://bor.up.nic.in/",
  },
] as const;

const COMMITTEE_SEATS = [
  {
    initials: "PR",
    role: "President",
    seatLabel: "Office of the President",
    tenure: "Governing Term 2026–27",
    chamber: "Main Office, Ground Floor",
  },
  {
    initials: "GS",
    role: "General Secretary",
    seatLabel: "Office of the General Secretary",
    tenure: "Governing Term 2026–27",
    chamber: "Secretariat Wing, Bar Bhawan",
  },
  {
    initials: "VP",
    role: "Senior Vice President",
    seatLabel: "Office of the Senior Vice President",
    tenure: "Governing Term 2026–27",
    chamber: "Executive Committee Hall",
  },
  {
    initials: "TR",
    role: "Treasurer",
    seatLabel: "Office of the Treasurer",
    tenure: "Governing Term 2026–27",
    chamber: "Accounts & Membership Desk",
  },
] as const;

const DIRECTORY_PREVIEW_ROWS = [
  {
    membershipNo: "BA-2026-0001",
    name: "Sample Advocate Record A",
    enrollmentNo: "UP/00001/2012",
    category: "Life Member",
    status: "ACTIVE",
  },
  {
    membershipNo: "BA-2026-0002",
    name: "Sample Advocate Record B",
    enrollmentNo: "UP/00002/2016",
    category: "Ordinary Member",
    status: "ACTIVE",
  },
  {
    membershipNo: "BA-2026-0003",
    name: "Sample Advocate Record C",
    enrollmentNo: "UP/00003/2019",
    category: "Ordinary Member",
    status: "EXPIRED",
  },
];

export default async function InstitutionalHomePage() {
  const session = await getCurrentSession();

  let liveNotices: {
    date: string;
    year: string;
    category: string;
    title: string;
    summary: string;
  }[] = SAMPLE_NOTICES.map((n) => ({ ...n }));
  let liveCommittee: {
    initials: string;
    role: string;
    seatLabel: string;
    tenure: string;
    chamber: string;
  }[] = COMMITTEE_SEATS.map((c) => ({ ...c }));
  let liveDirectory: {
    membershipNo: string;
    name: string;
    enrollmentNo: string;
    category: string;
    status: string;
  }[] = DIRECTORY_PREVIEW_ROWS.map((r) => ({ ...r }));
  let liveNews: { id: string; title: string; summary: string; date: string }[] = [];
  let liveEvents: { id: string; title: string; venue: string; date: string }[] = [];
  let liveAlbums: { id: string; title: string; count: number }[] = [];
  let liveDocuments: { id: string; title: string; category: string }[] = [];
  let isLiveDb = false;

  try {
    const [dbNotices, dbCommittee, dbMembers, dbNews, dbEvents, dbAlbums, dbDocs] =
      await Promise.all([
        prisma.notice.findMany({
          where: { status: "PUBLISHED", deletedAt: null },
          orderBy: [{ isPinned: "desc" }, { publishedAt: "desc" }],
          take: 4,
        }),
        prisma.committeeSession.findFirst({
          where: { isCurrent: true, sessionType: "GOVERNING", deletedAt: null },
          include: {
            members: { where: { deletedAt: null }, orderBy: { displayOrder: "asc" }, take: 4 },
          },
        }),
        prisma.member.findMany({
          where: { deletedAt: null, showInPublicDirectory: true },
          orderBy: { membershipNumber: "asc" },
          take: 5,
          select: {
            membershipNumber: true,
            fullName: true,
            enrollmentNumber: true,
            status: true,
            category: { select: { name: true } },
          },
        }),
        prisma.news.findMany({
          where: { status: "PUBLISHED", deletedAt: null },
          orderBy: { publishedAt: "desc" },
          take: 3,
        }),
        prisma.event.findMany({
          where: { status: "PUBLISHED", deletedAt: null },
          orderBy: { startsAt: "desc" },
          take: 3,
        }),
        prisma.galleryAlbum.findMany({
          where: { status: "PUBLISHED", deletedAt: null },
          orderBy: { createdAt: "desc" },
          take: 3,
          include: { _count: { select: { images: true } } },
        }),
        prisma.document.findMany({
          where: { status: "PUBLISHED", isPublic: true, deletedAt: null },
          orderBy: { createdAt: "desc" },
          take: 4,
        }),
      ]);

    isLiveDb = true;

    liveNews = dbNews.map((item) => ({
      id: item.id,
      title: item.title,
      summary: item.summary ?? item.content.slice(0, 140),
      date: (item.publishedAt ?? item.createdAt).toLocaleDateString("en-IN", {
        day: "2-digit",
        month: "short",
        year: "numeric",
      }),
    }));

    liveEvents = dbEvents.map((ev) => ({
      id: ev.id,
      title: ev.title,
      venue: ev.venue ?? "Bar Bhawan Auditorium",
      date: ev.startsAt.toLocaleDateString("en-IN", {
        day: "2-digit",
        month: "short",
        year: "numeric",
      }),
    }));

    liveAlbums = dbAlbums.map((al) => ({
      id: al.id,
      title: al.title,
      count: al._count.images,
    }));

    liveDocuments = dbDocs.map((doc) => ({
      id: doc.id,
      title: doc.title,
      category: doc.category,
    }));

    if (dbNotices.length > 0) {
      liveNotices = dbNotices.map((n) => {
        const dt = n.publishedAt ?? n.createdAt;
        return {
          date: dt.toLocaleDateString("en-IN", { day: "2-digit", month: "short" }),
          year: String(dt.getFullYear()),
          category: n.noticeType.replace("_", " "),
          title: n.title,
          summary: n.summary ?? n.content.slice(0, 160),
        };
      });
    }

    if (dbCommittee && dbCommittee.members.length > 0) {
      liveCommittee = dbCommittee.members.map((m) => {
        const initials = m.designation
          .split(" ")
          .map((w) => w[0])
          .join("")
          .slice(0, 2)
          .toUpperCase();
        return {
          initials,
          role: m.designation,
          seatLabel: m.fullName,
          tenure: dbCommittee.title,
          chamber: m.chamberOffice ?? "Association Secretariat",
        };
      });
    }

    if (dbMembers.length > 0) {
      liveDirectory = dbMembers.map((m) => ({
        membershipNo: m.membershipNumber,
        name: m.fullName,
        enrollmentNo: m.enrollmentNumber,
        category: m.category.name,
        status: m.status,
      }));
    }
  } catch {
    // Graceful structural fallback when DB is unavailable
  }

  return (
    <div className="w-full max-w-full bg-[#F3F5F8]">
      {/* 1. HERO SECTION — CHARCOAL ARCHITECTURAL SPLIT */}
      <section className="border-b border-[#39485B]/70 bg-[#202631] text-white">
        <div className="mx-auto max-w-7xl px-4 py-12 sm:px-6 lg:py-16">
          <div className="grid items-center gap-10 lg:grid-cols-12">
            {/* Left Institutional Identity */}
            <div className="lg:col-span-7">
              <div className="inline-flex items-center gap-2 rounded-full border border-[#3979D5]/40 bg-[#3979D5]/10 px-3 py-1 text-[11px] font-semibold tracking-wider text-[#EAF1FC] uppercase">
                <span className="h-1.5 w-1.5 rounded-full bg-[#3979D5]" aria-hidden="true" />
                <span>District &amp; Sessions Court Bar Association</span>
              </div>

              <h1 className="mt-5 text-3xl leading-[1.15] font-semibold tracking-tight text-white sm:text-[2.5rem]">
                Official Digital Portal for Advocates, Governance &amp; Member Services
              </h1>

              <p className="mt-3 text-sm font-medium text-[#3979D5]">
                न्याय, निष्ठा और अधिवक्ता एकता का प्रतीक — Integrity, Justice &amp; Professional Excellence
              </p>

              <p className="mt-4 max-w-xl text-sm leading-6 text-slate-300 sm:text-[15px]">
                Verify registered advocates, access official circulars and notices, manage
                membership renewals, and apply for court campus services through a unified,
                transparent institutional platform.
              </p>

              <div className="mt-7 flex flex-wrap items-center gap-3">
                {session?.portalType === "MEMBER" ? (
                  <>
                    <Link
                      href={ROUTES.MEMBER.DASHBOARD}
                      className="inline-flex h-10 items-center gap-2 rounded-lg bg-[#3979D5] px-5 text-sm font-semibold text-white shadow-2xs transition hover:bg-[#2D67BC]"
                    >
                      <span>Open My Dashboard</span>
                      <ArrowRight className="h-4 w-4" aria-hidden="true" />
                    </Link>
                    <Link
                      href={ROUTES.MEMBER.RENEWALS}
                      className="inline-flex h-10 items-center gap-2 rounded-lg border border-white/20 bg-[#39485B]/60 px-5 text-sm font-medium text-white transition hover:bg-[#39485B]"
                    >
                      <span>Renewal &amp; Dues</span>
                    </Link>
                  </>
                ) : session?.portalType === "ADMIN" ? (
                  <>
                    <Link
                      href={ROUTES.ADMIN.DASHBOARD}
                      className="inline-flex h-10 items-center gap-2 rounded-lg bg-[#3979D5] px-5 text-sm font-semibold text-white shadow-2xs transition hover:bg-[#2D67BC]"
                    >
                      <span>Open Admin Console</span>
                      <ArrowRight className="h-4 w-4" aria-hidden="true" />
                    </Link>
                    <Link
                      href={ROUTES.PUBLIC.ADVOCATES}
                      className="inline-flex h-10 items-center gap-2 rounded-lg border border-white/20 bg-[#39485B]/60 px-5 text-sm font-medium text-white transition hover:bg-[#39485B]"
                    >
                      <span>Advocate Directory</span>
                    </Link>
                  </>
                ) : (
                  <>
                    <Link
                      href={ROUTES.AUTH.REGISTER}
                      className="inline-flex h-10 items-center gap-2 rounded-lg bg-[#3979D5] px-5 text-sm font-semibold text-white shadow-2xs transition hover:bg-[#2D67BC]"
                    >
                      <span>Apply for Membership</span>
                      <ArrowRight className="h-4 w-4" aria-hidden="true" />
                    </Link>
                    <Link
                      href={ROUTES.AUTH.MEMBER_LOGIN}
                      className="inline-flex h-10 items-center gap-2 rounded-lg border border-white/20 bg-[#39485B]/60 px-5 text-sm font-medium text-white transition hover:bg-[#39485B]"
                    >
                      <span>Member Portal Login</span>
                    </Link>
                  </>
                )}
              </div>

              {/* Clean Typographic Metadata Strip */}
              <div className="mt-9 flex flex-wrap items-center gap-x-8 gap-y-3 border-t border-white/10 pt-6 text-xs text-slate-300">
                <div>
                  <span className="block font-mono text-sm font-semibold text-white">Act XXI · 1860</span>
                  <span>Registered Institutional Body</span>
                </div>
                <div className="hidden h-7 w-px bg-white/15 sm:block" aria-hidden="true" />
                <div>
                  <span className="block font-mono text-sm font-semibold text-white">QR Verified</span>
                  <span>Live Credential Roll</span>
                </div>
                <div className="hidden h-7 w-px bg-white/15 sm:block" aria-hidden="true" />
                <div>
                  <span className="block font-mono text-sm font-semibold text-white">3 Portals</span>
                  <span>Public · Member · Secretariat</span>
                </div>
              </div>
            </div>

            {/* Right Advocate Verification Box */}
            <div className="lg:col-span-5">
              <div className="overflow-hidden rounded-xl border border-[#39485B] bg-white text-[#202631] shadow-2xl">
                <div className="h-1 w-full bg-[#3979D5]" />
                <div className="p-6">
                  <div className="flex items-center gap-3 border-b border-[#E2E7EE] pb-4">
                    <InstitutionalEmblem variant="on-light" className="h-9 w-9" />
                    <div>
                      <h2 className="text-sm font-semibold text-[#202631]">
                        Verify Advocate Record
                      </h2>
                      <p className="text-xs text-[#697586]">
                        Search by Membership No., Enrollment No., or Name
                      </p>
                    </div>
                  </div>

                  <form action={ROUTES.PUBLIC.ADVOCATES} method="get" className="mt-4 space-y-3.5">
                    <div>
                      <label
                        htmlFor="hero-advocate-query"
                        className="block text-[11px] font-semibold tracking-wider text-[#697586] uppercase"
                      >
                        Advocate Identifier
                      </label>
                      <div className="relative mt-1.5">
                        <Search
                          className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-[#697586]"
                          aria-hidden="true"
                        />
                        <input
                          id="hero-advocate-query"
                          name="q"
                          type="search"
                          maxLength={120}
                          placeholder="e.g. BA-2026-0001 or UP/00001/2012"
                          className="h-10 w-full rounded-lg border border-[#E2E7EE] bg-white pr-3 pl-9 text-sm text-[#202631] placeholder:text-[#697586]/75 focus:border-[#3979D5] focus:outline-none focus:ring-3 focus:ring-[#3979D5]/15"
                        />
                      </div>
                    </div>

                    <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                      <div>
                        <label
                          htmlFor="hero-status-filter"
                          className="block text-[11px] font-semibold tracking-wider text-[#697586] uppercase"
                        >
                          Status
                        </label>
                        <select
                          id="hero-status-filter"
                          name="status"
                          defaultValue="ALL"
                          className="mt-1.5 h-10 w-full rounded-lg border border-[#E2E7EE] bg-white px-3 text-sm text-[#202631] focus:border-[#3979D5] focus:outline-none focus:ring-3 focus:ring-[#3979D5]/15"
                        >
                          <option value="ALL">All Statuses</option>
                          <option value="ACTIVE">Active Members</option>
                          <option value="EXPIRED">Expired</option>
                          <option value="SUSPENDED">Suspended</option>
                        </select>
                      </div>
                      <div className="flex items-end">
                        <button
                          type="submit"
                          className="inline-flex h-10 w-full items-center justify-center gap-2 rounded-lg bg-[#3979D5] px-4 text-sm font-semibold text-white transition hover:bg-[#2D67BC] cursor-pointer"
                        >
                          <Search className="h-4 w-4" aria-hidden="true" />
                          <span>Verify Record</span>
                        </button>
                      </div>
                    </div>
                  </form>

                  <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-[#E2E7EE] pt-3.5 text-xs text-[#697586]">
                    <span>Displays approved public credentials only.</span>
                    <Link
                      href={ROUTES.PUBLIC.ADVOCATES}
                      className="font-semibold text-[#3979D5] hover:underline"
                    >
                      Full Directory &rarr;
                    </Link>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* 2. IMPORTANT ANNOUNCEMENT RIBBON */}
      <section
        aria-label="Important announcement"
        className="border-b border-[#D2E2FA] bg-[#EAF1FC] text-[#202631]"
      >
        <div className="mx-auto flex max-w-7xl flex-col gap-2 px-4 py-2.5 sm:flex-row sm:items-center sm:gap-3 sm:px-6">
          <span className="inline-flex w-fit shrink-0 items-center gap-1.5 rounded-full bg-[#3979D5] px-2.5 py-0.5 text-[10px] font-semibold tracking-wider text-white uppercase">
            <Megaphone className="h-3 w-3" aria-hidden="true" />
            <span>Bulletin</span>
          </span>
          <p className="text-xs leading-5 text-[#202631]">
            Digital Member Verification, Online Dues Portal, and Vehicle e-Pass workflows are live.
            Review the Official Notices board below for current schedules.
          </p>
        </div>
      </section>

      {/* 3. QUICK ACCESS SERVICES — STRUCTURED LATTICE */}
      <section id="quick-services" className="scroll-mt-20 mx-auto max-w-7xl px-4 py-12 sm:px-6">
        <div className="flex flex-col justify-between gap-2 pb-5 sm:flex-row sm:items-end">
          <div>
            <p className="text-[11px] font-semibold tracking-wider text-[#3979D5] uppercase">
              Member &amp; Public Utilities
            </p>
            <h2 className="mt-1 text-2xl font-semibold tracking-tight text-[#202631]">
              Quick Access Services
            </h2>
          </div>
          <p className="text-xs text-[#697586] sm:text-sm">
            Direct entry points for advocates, renewals, campus passes, and public verification
          </p>
        </div>

        <div className="grid grid-cols-2 overflow-hidden rounded-xl border border-[#E2E7EE] bg-white shadow-[0_1px_2px_rgba(32,38,49,0.04)] md:grid-cols-5">
          {QUICK_SERVICES.map((service) => {
            const Icon = service.icon;
            const useMemberAlt = session?.portalType === "MEMBER" && "authMemberHref" in service;
            const resolvedHref = useMemberAlt
              ? service.authMemberHref
              : session?.portalType === "ADMIN" &&
                  (service.href === ROUTES.AUTH.REGISTER ||
                    service.href === ROUTES.AUTH.MEMBER_LOGIN)
                ? ROUTES.ADMIN.DASHBOARD
                : service.href;
            const resolvedTitle = useMemberAlt ? service.authMemberTitle : service.title;
            const resolvedSubtitle = useMemberAlt ? service.authMemberSubtitle : service.subtitle;
            return (
              <Link
                key={service.title}
                href={resolvedHref}
                className="group flex flex-col justify-between border-r border-b border-[#E2E7EE] p-5 transition-colors hover:bg-[#EAF1FC]/60"
              >
                <div>
                  <div className="flex h-9 w-9 items-center justify-center rounded-lg border border-[#E2E7EE] bg-[#F3F5F8] text-[#202631] transition group-hover:border-[#3979D5]/40 group-hover:bg-[#3979D5] group-hover:text-white">
                    <Icon className="h-4 w-4" aria-hidden="true" />
                  </div>
                  <h3 className="mt-3.5 text-sm font-semibold text-[#202631] group-hover:text-[#3979D5]">
                    {resolvedTitle}
                  </h3>
                  <p className="mt-1 text-xs leading-4 text-[#697586]">{resolvedSubtitle}</p>
                </div>
                <span className="mt-4 inline-flex items-center gap-1 text-[11px] font-semibold text-[#3979D5]">
                  <span>Open</span>
                  <ChevronRight className="h-3 w-3 transition-transform group-hover:translate-x-0.5" aria-hidden="true" />
                </span>
              </Link>
            );
          })}
        </div>
      </section>

      {/* 4. OFFICIAL NOTICES + ABOUT & HISTORY + JUDICIAL PORTALS */}
      <section id="official-notices" className="scroll-mt-20 border-y border-[#E2E7EE] bg-white">
        <div className="mx-auto max-w-7xl px-4 py-12 sm:px-6">
          <div className="grid gap-10 lg:grid-cols-12">
            {/* Left: Official Notices & Circulars */}
            <div className="lg:col-span-7">
              <div className="flex items-end justify-between border-b border-[#E2E7EE] pb-4">
                <div>
                  <p className="text-[11px] font-semibold tracking-wider text-[#3979D5] uppercase">
                    Secretariat Bulletins
                  </p>
                  <h2 className="mt-1 text-2xl font-semibold tracking-tight text-[#202631]">
                    Official Notices &amp; Circulars
                  </h2>
                </div>
                <Badge variant={isLiveDb ? "info" : "neutral"} dot>
                  {isLiveDb ? "Live Feed" : "Preview"}
                </Badge>
              </div>

              <div className="mt-4 divide-y divide-[#E2E7EE]">
                {liveNotices.map((notice) => (
                  <article
                    key={notice.title}
                    className="flex flex-col gap-3 py-4 transition-colors hover:bg-[#EAF1FC]/30 sm:flex-row sm:items-start sm:gap-4 sm:px-2 sm:rounded-lg"
                  >
                    <div className="flex w-16 shrink-0 flex-col items-center justify-center rounded-lg border border-[#E2E7EE] bg-[#F3F5F8] py-2 text-center">
                      <span className="text-xs font-semibold text-[#202631]">{notice.date}</span>
                      <span className="font-mono text-[10px] text-[#697586]">{notice.year}</span>
                    </div>
                    <div className="min-w-0 flex-1">
                      <span className="inline-flex rounded-full bg-[#EAF1FC] px-2.5 py-0.5 text-[10px] font-semibold text-[#3979D5] uppercase">
                        {notice.category}
                      </span>
                      <h3 className="mt-1.5 text-sm font-semibold leading-5 text-[#202631]">
                        {notice.title}
                      </h3>
                      <p className="mt-1 text-xs leading-5 text-[#697586]">{notice.summary}</p>
                    </div>
                  </article>
                ))}
              </div>
            </div>

            {/* Right: About & Heritage + Judicial Reference Portals */}
            <div id="about-association" className="scroll-mt-20 space-y-6 lg:col-span-5">
              <div className="rounded-xl border border-[#E2E7EE] bg-[#F3F5F8] p-6">
                <div className="flex items-center gap-2 text-[11px] font-semibold tracking-wider text-[#3979D5] uppercase">
                  <Landmark className="h-4 w-4" aria-hidden="true" />
                  <span>About &amp; Institutional History</span>
                </div>
                <h3 className="mt-2 text-lg font-semibold tracking-tight text-[#202631]">
                  Serving the Bar &amp; Legal Community
                </h3>
                <p className="mt-2.5 text-sm leading-6 text-[#697586]">
                  Constituted as a registered institutional body of practicing advocates under the
                  Societies Registration Act XXI of 1860, the Association promotes legal
                  scholarship, maintains court-complex amenities, and administers transparent digital
                  member services.
                </p>
                <div className="mt-4 grid grid-cols-3 divide-x divide-[#E2E7EE] rounded-lg border border-[#E2E7EE] bg-white py-3 text-center">
                  <div>
                    <p className="font-mono text-sm font-semibold text-[#202631]">1860</p>
                    <p className="text-[11px] text-[#697586]">Societies Act</p>
                  </div>
                  <div>
                    <p className="font-mono text-sm font-semibold text-[#202631]">1983–84</p>
                    <p className="text-[11px] text-[#697586]">Reg. Charter</p>
                  </div>
                  <div>
                    <p className="font-mono text-sm font-semibold text-[#3979D5]">Digital</p>
                    <p className="text-[11px] text-[#697586]">QR Registry</p>
                  </div>
                </div>
              </div>

              <div className="rounded-xl border border-[#E2E7EE] bg-white p-6">
                <div className="flex items-center justify-between border-b border-[#E2E7EE] pb-3">
                  <h3 className="flex items-center gap-2 text-sm font-semibold text-[#202631]">
                    <Gavel className="h-4 w-4 text-[#3979D5]" aria-hidden="true" />
                    <span>Judicial &amp; Court Portals</span>
                  </h3>
                  <span className="text-[11px] text-[#697586]">External Links</span>
                </div>
                <ul className="mt-2 divide-y divide-[#E2E7EE]">
                  {JUDICIAL_PORTALS.map((portal) => (
                    <li key={portal.title}>
                      <a
                        href={portal.href}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="group flex items-center justify-between gap-3 rounded-lg py-2.5 transition hover:text-[#3979D5]"
                      >
                        <div className="min-w-0">
                          <p className="truncate text-xs font-semibold text-[#202631] group-hover:text-[#3979D5] sm:text-sm">
                            {portal.title}
                          </p>
                          <p className="truncate text-xs text-[#697586]">{portal.subtitle}</p>
                        </div>
                        <ExternalLink
                          className="h-3.5 w-3.5 shrink-0 text-[#697586] group-hover:text-[#3979D5]"
                          aria-hidden="true"
                        />
                      </a>
                    </li>
                  ))}
                </ul>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* 4B. NEWS, EVENTS, GALLERY & DOWNLOADS — DISTINCT EDITORIAL COMPOSITION */}
      <section id="news-and-events" className="scroll-mt-20 bg-[#F3F5F8] py-12">
        <div className="mx-auto max-w-7xl px-4 sm:px-6">
          <div className="grid gap-8 lg:grid-cols-12">
            {/* Wide Left Column: News & Upcoming Events */}
            <div className="rounded-xl border border-[#E2E7EE] bg-white p-6 lg:col-span-7">
              <div className="flex items-center justify-between border-b border-[#E2E7EE] pb-4">
                <div>
                  <p className="text-[11px] font-semibold tracking-wider text-[#3979D5] uppercase">
                    Bar Updates &amp; Calendar
                  </p>
                  <h2 className="mt-0.5 text-xl font-semibold tracking-tight text-[#202631]">
                    News &amp; Upcoming Events
                  </h2>
                </div>
                <Calendar className="h-4 w-4 text-[#697586]" aria-hidden="true" />
              </div>

              <div className="mt-4 divide-y divide-[#E2E7EE]">
                {liveNews.length === 0 && liveEvents.length === 0 ? (
                  <p className="py-6 text-xs text-[#697586]">
                    No upcoming events or press bulletins published yet.
                  </p>
                ) : (
                  <>
                    {liveNews.map((n) => (
                      <div key={n.id} className="py-3.5 first:pt-1 last:pb-0">
                        <p className="font-mono text-[10px] font-semibold text-[#3979D5] uppercase">
                          {n.date} &middot; News
                        </p>
                        <p className="mt-1 text-sm font-semibold text-[#202631]">{n.title}</p>
                        <p className="mt-1 text-xs leading-5 text-[#697586]">{n.summary}</p>
                      </div>
                    ))}
                    {liveEvents.map((ev) => (
                      <div key={ev.id} className="py-3.5 first:pt-1 last:pb-0">
                        <p className="font-mono text-[10px] font-semibold text-[#697586] uppercase">
                          {ev.date} &middot; {ev.venue}
                        </p>
                        <p className="mt-1 text-sm font-semibold text-[#202631]">{ev.title}</p>
                      </div>
                    ))}
                  </>
                )}
              </div>
            </div>

            {/* Right Column: Gallery + Downloads Stacked Strips */}
            <div className="space-y-6 lg:col-span-5">
              <div
                id="gallery-showcase"
                className="scroll-mt-20 rounded-xl border border-[#E2E7EE] bg-white p-6"
              >
                <div className="flex items-center justify-between border-b border-[#E2E7EE] pb-3">
                  <h2 className="flex items-center gap-2 text-base font-semibold text-[#202631]">
                    <ImageIcon className="h-4 w-4 text-[#3979D5]" aria-hidden="true" />
                    <span>Photo &amp; Event Gallery</span>
                  </h2>
                  <span className="text-[11px] text-[#697586]">Albums</span>
                </div>
                <div className="mt-3 space-y-2">
                  {liveAlbums.length === 0 ? (
                    <p className="py-2 text-xs text-[#697586]">
                      Association seminar and ceremony albums published by the Secretariat appear
                      here.
                    </p>
                  ) : (
                    liveAlbums.map((album) => (
                      <div
                        key={album.id}
                        className="flex items-center justify-between rounded-lg border border-[#E2E7EE] bg-[#F3F5F8] px-3.5 py-2.5"
                      >
                        <span className="text-xs font-medium text-[#202631]">{album.title}</span>
                        <span className="rounded-full bg-white px-2.5 py-0.5 font-mono text-[11px] font-medium text-[#697586] ring-1 ring-[#E2E7EE]">
                          {album.count} Photos
                        </span>
                      </div>
                    ))
                  )}
                </div>
              </div>

              <div
                id="downloads-resources"
                className="scroll-mt-20 rounded-xl border border-[#E2E7EE] bg-white p-6"
              >
                <div className="flex items-center justify-between border-b border-[#E2E7EE] pb-3">
                  <h2 className="flex items-center gap-2 text-base font-semibold text-[#202631]">
                    <Download className="h-4 w-4 text-[#3979D5]" aria-hidden="true" />
                    <span>Downloads &amp; Bylaws</span>
                  </h2>
                  <span className="text-[11px] text-[#697586]">Repository</span>
                </div>
                <div className="mt-3 divide-y divide-[#E2E7EE]">
                  {liveDocuments.length === 0 ? (
                    <p className="py-2 text-xs text-[#697586]">
                      Standard membership guidelines, fee schedules, and forms are managed via the
                      Secretariat.
                    </p>
                  ) : (
                    liveDocuments.map((doc) => (
                      <div
                        key={doc.id}
                        className="flex items-center justify-between py-2.5 first:pt-1 last:pb-0"
                      >
                        <span className="truncate text-xs font-medium text-[#202631]">
                          {doc.title}
                        </span>
                        <Badge variant="info" className="ml-2 shrink-0">
                          {doc.category}
                        </Badge>
                      </div>
                    ))
                  )}
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* 5. GOVERNING COMMITTEE SHOWCASE (CHARCOAL ARCHITECTURAL BAND) */}
      <section id="governing-committee" className="scroll-mt-20 bg-[#202631] text-white">
        <div className="mx-auto max-w-7xl px-4 py-14 sm:px-6">
          <div className="flex flex-col justify-between gap-4 border-b border-[#39485B]/70 pb-6 sm:flex-row sm:items-end">
            <div>
              <p className="text-[11px] font-semibold tracking-wider text-[#3979D5] uppercase">
                Executive Governance
              </p>
              <h2 className="mt-1 text-2xl font-semibold tracking-tight text-white sm:text-3xl">
                Governing Committee
              </h2>
            </div>
            <p className="max-w-lg text-xs leading-5 text-slate-300 sm:text-sm">
              Elected office-bearers responsible for executive administration, financial stewardship,
              and advocate welfare.
            </p>
          </div>

          <div className="mt-8 grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
            {liveCommittee.map((member) => (
              <article
                key={member.role}
                className="flex flex-col justify-between rounded-xl border border-[#39485B] bg-[#28303D] p-5"
              >
                <div className="flex items-center gap-3.5">
                  <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full border border-[#3979D5]/60 bg-[#202631] font-mono text-sm font-semibold text-white">
                    {member.initials}
                  </div>
                  <div className="min-w-0">
                    <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#3979D5]">
                      <Scale className="h-3 w-3" aria-hidden="true" />
                      <span>{member.role}</span>
                    </span>
                    <h3 className="mt-0.5 truncate text-sm font-semibold text-white">
                      {member.seatLabel}
                    </h3>
                  </div>
                </div>
                <div className="mt-4 border-t border-white/10 pt-3 text-[11px] text-slate-300">
                  <p>{member.tenure}</p>
                  <p className="mt-0.5 text-slate-400">{member.chamber}</p>
                </div>
              </article>
            ))}
          </div>
        </div>
      </section>

      {/* 6. ADVOCATE DIRECTORY PREVIEW */}
      <section className="mx-auto max-w-7xl px-4 py-12 sm:px-6">
        <div className="flex flex-col justify-between gap-3 pb-5 sm:flex-row sm:items-end">
          <div>
            <p className="text-[11px] font-semibold tracking-wider text-[#3979D5] uppercase">
              Public Roll of Advocates
            </p>
            <h2 className="mt-1 text-2xl font-semibold tracking-tight text-[#202631]">
              Advocate Directory Preview
            </h2>
          </div>
          <Link
            href={ROUTES.PUBLIC.ADVOCATES}
            className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#3979D5] hover:underline sm:text-sm"
          >
            <span>Open Searchable Directory</span>
            <ArrowRight className="h-4 w-4" aria-hidden="true" />
          </Link>
        </div>

        <div className="overflow-hidden rounded-xl border border-[#E2E7EE] bg-white shadow-[0_1px_2px_rgba(32,38,49,0.04)]">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#E2E7EE] bg-[#F8FAFC] px-5 py-3 text-xs text-[#697586]">
            <span className="inline-flex items-center gap-1.5 font-medium text-[#202631]">
              <Users className="h-3.5 w-3.5 text-[#3979D5]" aria-hidden="true" />
              <span>
                {isLiveDb
                  ? "Live Public Directory (PostgreSQL Connected)"
                  : "Public Directory Preview"}
              </span>
            </span>
            <span>Approved public fields only</span>
          </div>

          <div className="w-full overflow-x-auto">
            <table className="w-full min-w-[600px] border-collapse text-left text-xs sm:text-[13px]">
              <thead>
                <tr className="border-b border-[#E2E7EE] bg-[#F8FAFC] text-[11px] font-semibold tracking-wider text-[#697586] uppercase">
                  <th className="px-5 py-3">Membership No.</th>
                  <th className="px-5 py-3">Advocate Name</th>
                  <th className="px-5 py-3">Enrollment No.</th>
                  <th className="px-5 py-3">Category</th>
                  <th className="px-5 py-3">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E2E7EE] text-[#202631]">
                {liveDirectory.map((row) => (
                  <tr key={row.membershipNo} className="transition-colors hover:bg-[#EAF1FC]/45">
                    <td className="px-5 py-3 font-mono text-xs font-semibold text-[#202631] bams-tabular">
                      {row.membershipNo}
                    </td>
                    <td className="px-5 py-3 font-medium text-[#202631]">{row.name}</td>
                    <td className="px-5 py-3 font-mono text-xs text-[#697586]">
                      {row.enrollmentNo}
                    </td>
                    <td className="px-5 py-3 text-xs text-[#697586]">{row.category}</td>
                    <td className="px-5 py-3">
                      <Badge variant={getSemanticStatusVariant(row.status)} dot>
                        {row.status}
                      </Badge>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </section>

      {/* 7. OFFICE CONTACT & HELPDESK STRIP */}
      <section id="contact-office" className="scroll-mt-20 border-t border-[#E2E7EE] bg-white">
        <div className="mx-auto max-w-7xl px-4 py-10 sm:px-6">
          <div className="grid gap-8 md:grid-cols-3">
            <div className="flex items-start gap-3.5">
              <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-[#EAF1FC] text-[#3979D5]">
                <MapPin className="h-4 w-4" aria-hidden="true" />
              </div>
              <div>
                <h3 className="text-sm font-semibold text-[#202631]">Association Office</h3>
                <p className="mt-1 text-xs leading-5 text-[#697586]">
                  Main Secretariat, Bar Bhawan, District &amp; Sessions Court Campus, Civil Court
                  Complex.
                </p>
                <p className="mt-2 flex items-center gap-1.5 text-xs font-medium text-[#202631]">
                  <Clock className="h-3.5 w-3.5 text-[#3979D5]" aria-hidden="true" />
                  <span>Monday – Saturday, 10:00 AM – 4:30 PM</span>
                </p>
              </div>
            </div>

            <div className="flex items-start gap-3.5">
              <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-[#EAF1FC] text-[#3979D5]">
                <Phone className="h-4 w-4" aria-hidden="true" />
              </div>
              <div>
                <h3 className="text-sm font-semibold text-[#202631]">Membership Helpdesk</h3>
                <p className="mt-1 text-xs leading-5 text-[#697586]">
                  Support for enrollment verification, digital ID issuance, vehicle e-passes, and
                  renewals.
                </p>
                <p className="mt-2 flex items-center gap-1.5 text-xs font-medium text-[#202631]">
                  <Mail className="h-3.5 w-3.5 text-[#3979D5]" aria-hidden="true" />
                  <span>office@barassociation.example.org</span>
                </p>
              </div>
            </div>

            <div className="flex items-start gap-3.5">
              <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-[#EAF1FC] text-[#3979D5]">
                <Building2 className="h-4 w-4" aria-hidden="true" />
              </div>
              <div>
                <h3 className="text-sm font-semibold text-[#202631]">Portal Endpoints</h3>
                <p className="mt-1 text-xs leading-5 text-[#697586]">
                  Direct access to member and secretariat services and live system telemetry.
                </p>
                <div className="mt-2.5 flex flex-wrap gap-2 text-xs font-medium">
                  <Link
                    href={ROUTES.MEMBER.DASHBOARD}
                    className="rounded-lg border border-[#E2E7EE] bg-white px-2.5 py-1 text-[#202631] transition hover:border-[#3979D5]/40 hover:bg-[#EAF1FC]"
                  >
                    Member Portal
                  </Link>
                  <Link
                    href={ROUTES.ADMIN.DASHBOARD}
                    className="rounded-lg border border-[#E2E7EE] bg-white px-2.5 py-1 text-[#202631] transition hover:border-[#3979D5]/40 hover:bg-[#EAF1FC]"
                  >
                    Admin Console
                  </Link>
                  <Link
                    href={ROUTES.API.HEALTH}
                    className="rounded-lg border border-[#E2E7EE] bg-[#F3F5F8] px-2.5 py-1 font-mono text-[#3979D5] transition hover:bg-[#EAF1FC]"
                  >
                    /api/health
                  </Link>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}
