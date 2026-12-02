"use client";

import { useEffect, useState, useRef } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
  ArrowLeft,
  Bell,
  Briefcase,
  Car,
  CheckSquare,
  ChevronDown,
  ChevronRight,
  ExternalLink,
  FileCheck2,
  FileSpreadsheet,
  GraduationCap,
  LayoutDashboard,
  MessageSquare,
  Newspaper,
  Receipt,
  RefreshCw,
  Shield,
  UserCheck,
  Users,
  Vote,
} from "lucide-react";
import { InstitutionalEmblem } from "@/components/shared/InstitutionalEmblem";
import { LogoutButton } from "@/components/shared/LogoutButton";
import { ROUTES } from "@/config/routes";

const ADMIN_MODULES = [
  { label: "Dashboard", href: ROUTES.ADMIN.DASHBOARD, icon: LayoutDashboard },
  { label: "Membership Applications", href: ROUTES.ADMIN.APPLICATIONS, icon: FileCheck2 },
  { label: "Member Directory", href: ROUTES.ADMIN.MEMBERS, icon: Users },
  { label: "Document Verification", href: ROUTES.ADMIN.DOCUMENTS, icon: CheckSquare },
  { label: "Financial Accounting & Dues", href: ROUTES.ADMIN.PAYMENTS, icon: Receipt },
  { label: "Membership Renewals", href: ROUTES.ADMIN.RENEWALS, icon: RefreshCw },
  { label: "Vehicle Passes", href: ROUTES.ADMIN.VEHICLE_PASSES, icon: Car },
  { label: "Advocate Clerks", href: ROUTES.ADMIN.CLERKS, icon: Briefcase },
  { label: "Law Interns", href: ROUTES.ADMIN.INTERNS, icon: GraduationCap },
  { label: "Grievances & Complaints", href: ROUTES.ADMIN.COMPLAINTS, icon: MessageSquare },
  { label: "Committees & Sessions", href: ROUTES.ADMIN.COMMITTEES, icon: UserCheck },
  { label: "Bar Elections", href: ROUTES.ADMIN.ELECTIONS, icon: Vote },
  { label: "Notices & News CMS", href: ROUTES.ADMIN.CMS, icon: Newspaper },
  { label: "Reports & Export Center", href: ROUTES.ADMIN.REPORTS, icon: FileSpreadsheet },
  { label: "Communications Center", href: ROUTES.ADMIN.NOTIFICATIONS, icon: Bell },
  { label: "Roles & RBAC Matrix", href: ROUTES.ADMIN.ROLES, icon: Shield },
] as const;

export function AdminNavigation() {
  const pathname = usePathname();
  const router = useRouter();
  const [switcherOpen, setSwitcherOpen] = useState(false);
  const [adminRole, setAdminRole] = useState<string>("ADMIN");
  const switcherRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    fetch("/api/v1/auth/me")
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (data?.success && data.data?.user?.role) {
          setAdminRole(data.data.user.role);
        }
      })
      .catch(() => {});
  }, []);

  useEffect(() => {
    function handleClickOutside(e: MouseEvent) {
      if (switcherRef.current && !switcherRef.current.contains(e.target as Node)) {
        setSwitcherOpen(false);
      }
    }
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  // Determine active module
  const activeModule = ADMIN_MODULES.find(
    (m) => m.href !== ROUTES.ADMIN.DASHBOARD && pathname.startsWith(m.href)
  ) ?? (pathname === ROUTES.ADMIN.DASHBOARD ? ADMIN_MODULES[0] : null);

  const isSubpage = pathname !== ROUTES.ADMIN.DASHBOARD;

  return (
    <header className="sticky top-0 z-40 bg-[#202631] text-white shadow-md border-b border-[#3979D5]/30">
      {/* 1. Primary Top Brand Bar */}
      <div className="mx-auto flex max-w-7xl items-center justify-between gap-4 px-4 py-2.5 sm:px-6">
        <div className="flex items-center gap-3">
          <Link href={ROUTES.ADMIN.DASHBOARD} className="flex items-center gap-2.5 transition hover:opacity-95">
            <InstitutionalEmblem className="h-9 w-9" />
            <div>
              <p className="tracking-tight text-sm font-bold tracking-tight text-white sm:text-base">
                Bar Association
              </p>
              <p className="text-[10px] font-semibold tracking-wider text-[#3979D5] uppercase">
                Admin Console &middot; {adminRole.replace(/_/g, " ")}
              </p>
            </div>
          </Link>
        </div>

        <div className="flex items-center gap-2 sm:gap-3">
          {/* Module Switcher Dropdown */}
          <div className="relative" ref={switcherRef}>
            <button
              type="button"
              onClick={() => setSwitcherOpen((v) => !v)}
              className="inline-flex items-center gap-1.5 rounded border border-white/20 bg-white/10 px-3 py-1.5 text-xs font-medium text-white transition hover:bg-white/20"
              aria-expanded={switcherOpen}
            >
              <span>{activeModule?.label ?? "Modules"}</span>
              <ChevronDown className="h-3.5 w-3.5 text-[#3979D5]" />
            </button>

            {switcherOpen && (
              <div className="absolute right-0 mt-1.5 w-64 max-h-96 overflow-y-auto rounded-lg border border-slate-200 bg-white py-1.5 shadow-xl z-50 text-slate-800">
                <div className="px-3 py-1 text-[10px] font-bold tracking-wider text-slate-400 uppercase border-b border-slate-100">
                  Switch Admin Section
                </div>
                {ADMIN_MODULES.map((mod) => {
                  const Icon = mod.icon;
                  const isActive = mod.href === pathname || (mod.href !== ROUTES.ADMIN.DASHBOARD && pathname.startsWith(mod.href));
                  return (
                    <Link
                      key={mod.href}
                      href={mod.href}
                      onClick={() => setSwitcherOpen(false)}
                      className={`flex items-center gap-2.5 px-3 py-2 text-xs transition ${
                        isActive
                          ? "bg-[#202631] text-white font-semibold"
                          : "text-slate-700 hover:bg-slate-100"
                      }`}
                    >
                      <Icon className={`h-4 w-4 ${isActive ? "text-[#3979D5]" : "text-slate-400"}`} />
                      <span>{mod.label}</span>
                    </Link>
                  );
                })}
              </div>
            )}
          </div>

          {/* Quick link back to public portal */}
          <Link
            href={ROUTES.PUBLIC.HOME}
            className="hidden sm:inline-flex items-center gap-1.5 rounded border border-white/20 px-3 py-1.5 text-xs font-medium text-slate-200 transition hover:bg-white/10 hover:text-white"
            title="Open public website in same tab"
          >
            <ExternalLink className="h-3.5 w-3.5 text-[#3979D5]" />
            <span>Public Site</span>
          </Link>

          {/* Logout */}
          <LogoutButton portal="ADMIN" redirectTo={ROUTES.AUTH.ADMIN_LOGIN} />
        </div>
      </div>

      {/* 2. Secondary Contextual Breadcrumb & Dedicated "Back to Dashboard" Bar */}
      {isSubpage && (
        <div className="border-t border-white/10 bg-[#1A2029] px-4 py-2 text-xs sm:px-6">
          <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2">
              {/* Prominent Back to Dashboard Button */}
              <Link
                href={ROUTES.ADMIN.DASHBOARD}
                className="inline-flex items-center gap-1.5 rounded bg-[#3979D5] px-3 py-1 text-xs font-bold text-white shadow-xs transition hover:bg-[#2D67BC]"
                title="Return to the Admin Dashboard main screen"
              >
                <ArrowLeft className="h-3.5 w-3.5" />
                <span>Back to Dashboard</span>
              </Link>

              {/* Secondary Previous History Button */}
              <button
                type="button"
                onClick={() => router.back()}
                className="inline-flex items-center gap-1 rounded border border-white/20 px-2.5 py-1 text-[11px] font-medium text-slate-300 transition hover:bg-white/10 hover:text-white"
                title="Go back to previously visited page"
              >
                <span>&larr; Previous</span>
              </button>

              {/* Breadcrumb Path */}
              <nav aria-label="Breadcrumb" className="hidden md:flex items-center gap-1.5 text-slate-400 pl-2">
                <Link
                  href={ROUTES.ADMIN.DASHBOARD}
                  className="hover:text-white transition"
                >
                  Dashboard
                </Link>
                <ChevronRight className="h-3 w-3 text-slate-500" />
                <span className="font-semibold text-white">
                  {activeModule?.label ?? "Section"}
                </span>
              </nav>
            </div>

            <div className="flex items-center gap-2 text-[11px] text-slate-400">
              <span className="hidden sm:inline">Active Module:</span>
              <span className="rounded bg-white/10 px-2 py-0.5 font-medium text-[#3979D5]">
                {activeModule?.label ?? "Admin Workspace"}
              </span>
            </div>
          </div>
        </div>
      )}
    </header>
  );
}
