"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
  ArrowLeft,
  Bell,
  CreditCard,
  ExternalLink,
  FileText,
  LayoutDashboard,
  RefreshCw,
  User,
} from "lucide-react";
import { InstitutionalEmblem } from "@/components/shared/InstitutionalEmblem";
import { LogoutButton } from "@/components/shared/LogoutButton";
import { ROUTES } from "@/config/routes";

const MEMBER_LINKS = [
  { label: "Dashboard", href: ROUTES.MEMBER.DASHBOARD, icon: LayoutDashboard },
  { label: "Annual Renewal", href: ROUTES.MEMBER.RENEWALS, icon: RefreshCw },
  { label: "Documents", href: ROUTES.MEMBER.DOCUMENTS, icon: FileText },
  { label: "Payments & Receipts", href: ROUTES.MEMBER.PAYMENTS, icon: CreditCard },
  { label: "Notifications", href: ROUTES.MEMBER.NOTIFICATIONS, icon: Bell },
] as const;

export function MemberNavigation() {
  const pathname = usePathname();
  const router = useRouter();

  const isSubpage = pathname !== ROUTES.MEMBER.DASHBOARD;
  const activeLink = MEMBER_LINKS.find(
    (m) => m.href !== ROUTES.MEMBER.DASHBOARD && pathname.startsWith(m.href)
  );

  return (
    <header className="sticky top-0 z-40 bg-[#202631] text-white shadow-md border-b border-[#3979D5]/30">
      <div className="mx-auto flex max-w-7xl items-center justify-between gap-4 px-4 py-2.5 sm:px-6">
        <Link href={ROUTES.MEMBER.DASHBOARD} className="flex items-center gap-2.5 transition hover:opacity-95">
          <InstitutionalEmblem className="h-9 w-9" />
          <div>
            <p className="tracking-tight text-sm font-bold tracking-tight text-white sm:text-base">
              Bar Association
            </p>
            <p className="text-[10px] font-semibold tracking-wider text-[#3979D5] uppercase">
              Advocate Member Portal
            </p>
          </div>
        </Link>

        {/* Quick links */}
        <nav className="hidden md:flex items-center gap-1">
          {MEMBER_LINKS.map((item) => {
            const Icon = item.icon;
            const isActive =
              item.href === pathname ||
              (item.href !== ROUTES.MEMBER.DASHBOARD && pathname.startsWith(item.href));
            return (
              <Link
                key={item.href}
                href={item.href}
                className={`inline-flex items-center gap-1.5 rounded px-2.5 py-1.5 text-xs font-medium transition ${
                  isActive
                    ? "bg-[#3979D5] text-[#3979D5] font-semibold"
                    : "text-slate-200 hover:bg-white/10 hover:text-white"
                }`}
              >
                <Icon className="h-3.5 w-3.5" />
                <span>{item.label}</span>
              </Link>
            );
          })}
        </nav>

        <div className="flex items-center gap-2 sm:gap-3">
          <Link
            href={ROUTES.PUBLIC.HOME}
            className="hidden sm:inline-flex items-center gap-1.5 rounded border border-white/20 px-3 py-1.5 text-xs font-medium text-slate-200 transition hover:bg-white/10 hover:text-white"
            title="Open public website"
          >
            <ExternalLink className="h-3.5 w-3.5 text-[#3979D5]" />
            <span>Public Site</span>
          </Link>
          <LogoutButton portal="MEMBER" redirectTo={ROUTES.AUTH.MEMBER_LOGIN} />
        </div>
      </div>

      {isSubpage && (
        <div className="border-t border-white/10 bg-[#1A2029] px-4 py-2 text-xs sm:px-6">
          <div className="mx-auto flex max-w-7xl items-center justify-between gap-3">
            <div className="flex items-center gap-2">
              <Link
                href={ROUTES.MEMBER.DASHBOARD}
                className="inline-flex items-center gap-1.5 rounded bg-[#3979D5] px-3 py-1 text-xs font-bold text-white shadow-xs transition hover:bg-[#2D67BC]"
              >
                <ArrowLeft className="h-3.5 w-3.5" />
                <span>Back to Member Dashboard</span>
              </Link>

              <button
                type="button"
                onClick={() => router.back()}
                className="inline-flex items-center gap-1 rounded border border-white/20 px-2.5 py-1 text-[11px] font-medium text-slate-300 transition hover:bg-white/10 hover:text-white"
              >
                <span>&larr; Previous</span>
              </button>
            </div>

            <div className="text-[11px] text-slate-400">
              Active: <span className="text-[#3979D5] font-medium">{activeLink?.label ?? "Section"}</span>
            </div>
          </div>
        </div>
      )}
    </header>
  );
}
