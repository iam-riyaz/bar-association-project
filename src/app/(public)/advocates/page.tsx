import Link from "next/link";
import type { MemberStatus } from "@prisma/client";
import { ArrowLeft, RotateCcw, Search, ShieldCheck } from "lucide-react";
import { Badge, getSemanticStatusVariant } from "@/components/ui";
import { ROUTES } from "@/config/routes";
import { getCurrentSession } from "@/lib/auth/session";
import { prisma } from "@/lib/db/prisma";

export const dynamic = "force-dynamic";

const ALLOWED_STATUSES = ["ALL", "ACTIVE", "EXPIRED", "SUSPENDED"] as const;
type DirectoryStatusFilter = (typeof ALLOWED_STATUSES)[number];

function parseStatusFilter(rawStatus?: string): {
  status: DirectoryStatusFilter;
  wasInvalid: boolean;
} {
  if (!rawStatus) {
    return { status: "ALL", wasInvalid: false };
  }
  const normalized = rawStatus.trim().toUpperCase();
  if ((ALLOWED_STATUSES as readonly string[]).includes(normalized)) {
    return { status: normalized as DirectoryStatusFilter, wasInvalid: false };
  }
  return { status: "ALL", wasInvalid: true };
}

interface AdvocatesPageProps {
  searchParams: Promise<{ q?: string; status?: string; page?: string }>;
}

export default async function AdvocateDirectoryPage({ searchParams }: AdvocatesPageProps) {
  const [params, session] = await Promise.all([searchParams, getCurrentSession()]);
  const query = (params.q ?? "").trim().slice(0, 120);
  const { status, wasInvalid } = parseStatusFilter(params.status);
  const page = Math.max(1, Number.parseInt(params.page ?? "1", 10) || 1);
  const pageSize = 20;
  const hasActiveFilter = Boolean(query) || status !== "ALL";

  const where = {
    deletedAt: null,
    showInPublicDirectory: true,
    ...(status !== "ALL" ? { status: status as MemberStatus } : {}),
    ...(query
      ? {
          OR: [
            { fullName: { contains: query, mode: "insensitive" as const } },
            { membershipNumber: { contains: query, mode: "insensitive" as const } },
            { enrollmentNumber: { contains: query, mode: "insensitive" as const } },
            { copNumber: { contains: query, mode: "insensitive" as const } },
          ],
        }
      : {}),
  };

  let total = 0;
  let members: {
    membershipNumber: string;
    fullName: string;
    enrollmentNumber: string;
    copNumber: string | null;
    status: MemberStatus;
    category: { name: string };
  }[] = [];
  let dbUnavailable = false;

  try {
    [total, members] = await Promise.all([
      prisma.member.count({ where }),
      prisma.member.findMany({
        where,
        skip: (page - 1) * pageSize,
        take: pageSize,
        orderBy: { membershipNumber: "asc" },
        select: {
          membershipNumber: true,
          fullName: true,
          enrollmentNumber: true,
          copNumber: true,
          status: true,
          category: { select: { name: true } },
        },
      }),
    ]);
  } catch {
    dbUnavailable = true;
  }

  return (
    <div className="bg-[#F3F5F8] py-10">
      <div className="mx-auto max-w-6xl px-4 sm:px-6">
        <Link
          href={ROUTES.PUBLIC.HOME}
          className="inline-flex items-center gap-1.5 text-xs font-medium text-[#3979D5] hover:underline"
        >
          <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
          <span>Back to Official Homepage</span>
        </Link>

        <div className="mt-4 overflow-hidden rounded-xl border border-[#E2E7EE] bg-white shadow-[0_1px_2px_rgba(32,38,49,0.04)]">
          <div className="border-b border-[#E2E7EE] p-6 sm:p-8">
            <p className="text-[11px] font-semibold tracking-wider text-[#3979D5] uppercase">
              Public Roll &amp; Verification
            </p>
            <h1 className="mt-1 text-2xl font-semibold tracking-tight text-[#202631] sm:text-3xl">
              Advocate Directory &amp; Credential Verification
            </h1>
            <p className="mt-2 max-w-2xl text-sm leading-6 text-[#697586]">
              Verify active membership status using Membership Number, State Bar Council Enrollment
              Number, COP Number, or Advocate Name. Private contact details and documents are never
              exposed.
            </p>

            <form action={ROUTES.PUBLIC.ADVOCATES} method="get" className="mt-6 grid gap-3 sm:grid-cols-12">
              <div className="sm:col-span-6">
                <label htmlFor="directory-q" className="sr-only">
                  Search advocate
                </label>
                <div className="relative">
                  <Search
                    className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-[#697586]"
                    aria-hidden="true"
                  />
                  <input
                    id="directory-q"
                    name="q"
                    type="search"
                    maxLength={120}
                    defaultValue={query}
                    placeholder="Enter Membership No., Enrollment No., or Name"
                    className="h-10 w-full rounded-lg border border-[#E2E7EE] bg-white pr-3 pl-9 text-sm text-[#202631] placeholder:text-[#697586]/75 focus:border-[#3979D5] focus:outline-none focus:ring-3 focus:ring-[#3979D5]/15"
                  />
                </div>
              </div>

              <div className="sm:col-span-3">
                <label htmlFor="directory-status" className="sr-only">
                  Filter by status
                </label>
                <select
                  id="directory-status"
                  name="status"
                  defaultValue={status}
                  className="h-10 w-full rounded-lg border border-[#E2E7EE] bg-white px-3 text-sm text-[#202631] focus:border-[#3979D5] focus:outline-none focus:ring-3 focus:ring-[#3979D5]/15"
                >
                  <option value="ALL">All Statuses</option>
                  <option value="ACTIVE">Active</option>
                  <option value="EXPIRED">Expired</option>
                  <option value="SUSPENDED">Suspended</option>
                </select>
              </div>

              <div className="sm:col-span-3">
                <button
                  type="submit"
                  className="inline-flex h-10 w-full items-center justify-center gap-2 rounded-lg bg-[#3979D5] px-4 text-sm font-semibold text-white transition hover:bg-[#2D67BC] cursor-pointer"
                >
                  <Search className="h-4 w-4" aria-hidden="true" />
                  <span>Search Roll</span>
                </button>
              </div>
            </form>

            {wasInvalid ? (
              <p className="mt-3 text-xs text-[#C58A28]">
                Unrecognized status filter was reset to All Statuses.
              </p>
            ) : null}

            <div className="mt-4 flex flex-wrap items-center justify-between gap-2 text-xs text-[#697586]">
              <span>
                Showing <strong className="font-semibold text-[#202631] bams-tabular">{members.length}</strong>{" "}
                of <strong className="font-semibold text-[#202631] bams-tabular">{total}</strong>{" "}
                matching public records
              </span>
              {hasActiveFilter ? (
                <Link
                  href={ROUTES.PUBLIC.ADVOCATES}
                  className="inline-flex items-center gap-1 font-medium text-[#3979D5] hover:underline"
                >
                  <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Reset Search</span>
                </Link>
              ) : null}
            </div>
          </div>

          {dbUnavailable ? (
            <div className="p-8 text-center text-sm text-[#697586]">
              Public directory database connection is temporarily unavailable.
            </div>
          ) : members.length === 0 ? (
            <div className="p-10 text-center text-sm text-[#697586]">
              No matching public advocate records found. Adjust your search criteria or reset
              filters.
            </div>
          ) : (
            <div className="w-full overflow-x-auto">
              <table className="w-full min-w-[640px] border-collapse text-left text-xs sm:text-[13px]">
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
                  {members.map((m) => (
                    <tr key={m.membershipNumber} className="transition-colors hover:bg-[#EAF1FC]/45">
                      <td className="px-5 py-3.5 font-mono text-xs font-semibold text-[#202631] bams-tabular">
                        {m.membershipNumber}
                      </td>
                      <td className="px-5 py-3.5 font-medium text-[#202631]">{m.fullName}</td>
                      <td className="px-5 py-3.5 font-mono text-xs text-[#697586]">
                        {m.enrollmentNumber}
                      </td>
                      <td className="px-5 py-3.5 text-xs text-[#697586]">{m.category.name}</td>
                      <td className="px-5 py-3.5">
                        <Badge variant={getSemanticStatusVariant(m.status)} dot>
                          {m.status}
                        </Badge>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}

          <div className="flex flex-wrap items-center justify-between gap-3 border-t border-[#E2E7EE] bg-[#F8FAFC] px-6 py-4 text-xs text-[#697586]">
            <span className="inline-flex items-center gap-1.5">
              <ShieldCheck className="h-4 w-4 text-[#3979D5]" aria-hidden="true" />
              <span>Live PostgreSQL verification — approved public fields only</span>
            </span>
            <Link
              href={
                session?.portalType === "MEMBER"
                  ? ROUTES.MEMBER.PROFILE
                  : session?.portalType === "ADMIN"
                    ? ROUTES.ADMIN.DASHBOARD
                    : ROUTES.AUTH.MEMBER_LOGIN
              }
              className="font-semibold text-[#3979D5] hover:underline"
            >
              {session?.portalType === "MEMBER"
                ? "Go to My Member Profile →"
                : session?.portalType === "ADMIN"
                  ? "Return to Admin Console →"
                  : "Are you a member? Log in to view your full profile →"}
            </Link>
          </div>
        </div>
      </div>
    </div>
  );
}
