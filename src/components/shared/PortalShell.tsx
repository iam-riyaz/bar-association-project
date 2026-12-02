"use client";

import { useEffect, useMemo, useState, type ReactNode } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { ExternalLink, Menu, X } from "lucide-react";
import {
  ADMIN_NAV_GROUPS,
  filterNavGroupsByPermissions,
  MEMBER_NAV_GROUPS,
} from "@/config/navigation";
import { ROUTES } from "@/config/routes";
import { ROLE_DISPLAY_NAMES, type SystemRole } from "@/lib/auth/constants";
import type { NavUserContext } from "@/lib/auth/page-guard";
import { InstitutionalEmblem } from "./InstitutionalEmblem";
import { NavIcon } from "./NavIcon";
import { PortalBreadcrumbs } from "./PortalBreadcrumbs";
import { UserAccountMenu } from "./UserAccountMenu";

interface PortalShellProps {
  portal: "MEMBER" | "ADMIN";
  user: NavUserContext | null;
  children: ReactNode;
}

export function PortalShell({ portal, user, children }: PortalShellProps) {
  const pathname = usePathname();
  const [sidebarOpen, setSidebarOpen] = useState(false);

  const navGroups = useMemo(() => {
    if (!user) return [];
    const baseGroups = portal === "ADMIN" ? ADMIN_NAV_GROUPS : MEMBER_NAV_GROUPS;
    return filterNavGroupsByPermissions(baseGroups, user.role, user.permissions);
  }, [portal, user]);

  useEffect(() => {
    setSidebarOpen(false);
  }, [pathname]);

  useEffect(() => {
    if (!sidebarOpen) return;
    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") {
        setSidebarOpen(false);
      }
    }
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [sidebarOpen]);

  const homeHref = portal === "ADMIN" ? ROUTES.ADMIN.DASHBOARD : ROUTES.MEMBER.DASHBOARD;
  const roleLabel = user
    ? ROLE_DISPLAY_NAMES[user.role as SystemRole] ?? user.role.replace(/_/g, " ")
    : portal === "ADMIN"
    ? "Admin Console"
    : "Advocate Portal";

  const isLinkActive = (href: string, matchPaths?: string[]) => {
    const cleanHref = href.split("#")[0];
    if (cleanHref === homeHref) {
      return pathname === homeHref || pathname === `${homeHref}/`;
    }
    if (pathname === cleanHref || pathname.startsWith(`${cleanHref}/`)) {
      return true;
    }
    if (matchPaths) {
      return matchPaths.some(
        (mp) => mp !== homeHref && (pathname === mp || pathname.startsWith(`${mp}/`))
      );
    }
    return false;
  };

  const sidebarContent = (
    <div className="flex h-full flex-col justify-between py-4">
      <nav aria-label={`${portal === "ADMIN" ? "Admin" : "Member"} sidebar navigation`} className="space-y-5 px-3">
        {navGroups.map((group) => (
          <div key={group.id}>
            <p className="px-3 text-[10px] font-semibold tracking-wider text-[#697586] uppercase">
              {group.label}
            </p>
            <ul className="mt-1.5 space-y-0.5">
              {group.items.map((item) => {
                const active = isLinkActive(item.href, item.matchPaths);
                const showUnreadBadge =
                  portal === "MEMBER" &&
                  item.id === "member-notifications" &&
                  user &&
                  user.unreadNotifications > 0;
                return (
                  <li key={item.id}>
                    <Link
                      href={item.href}
                      onClick={() => setSidebarOpen(false)}
                      aria-current={active ? "page" : undefined}
                      className={`flex items-center justify-between gap-2 rounded-lg px-3 py-2 text-xs font-medium transition-colors duration-150 ${
                        active
                          ? "bg-[#EAF1FC] font-semibold text-[#3979D5] shadow-[inset_2px_0_0_#3979D5]"
                          : "text-[#202631] hover:bg-[#EAF1FC]/60 hover:text-[#3979D5]"
                      }`}
                    >
                      <span className="flex min-w-0 items-center gap-2.5">
                        <NavIcon
                          name={item.icon}
                          className={`h-4 w-4 shrink-0 ${active ? "text-[#3979D5]" : "text-[#697586]"}`}
                        />
                        <span className="truncate">{item.label}</span>
                      </span>
                      {showUnreadBadge ? (
                        <span
                          className={`rounded-full px-1.5 py-0.5 text-[10px] font-semibold bams-tabular ${
                            active
                              ? "bg-[#3979D5] text-white"
                              : "bg-[#202631] text-white"
                          }`}
                        >
                          {user.unreadNotifications}
                        </span>
                      ) : null}
                    </Link>
                  </li>
                );
              })}
            </ul>
          </div>
        ))}
      </nav>

      <div className="mt-6 border-t border-[#E2E7EE] px-4 pt-4">
        <Link
          href={ROUTES.PUBLIC.HOME}
          className="flex items-center justify-center gap-1.5 rounded-lg border border-[#E2E7EE] bg-white px-3 py-2 text-xs font-medium text-[#202631] transition hover:border-[#3979D5]/40 hover:bg-[#EAF1FC]"
        >
          <ExternalLink className="h-3.5 w-3.5 text-[#3979D5]" aria-hidden="true" />
          <span>Public Website</span>
        </Link>
      </div>
    </div>
  );

  return (
    <div className="flex min-h-screen w-full max-w-full flex-col overflow-x-clip bg-[#F3F5F8]">
      {/* Charcoal Enterprise Header */}
      <header className="sticky top-0 z-40 border-b border-[#39485B]/70 bg-[#202631] text-white">
        <div className="mx-auto flex h-14 max-w-full items-center justify-between gap-3 px-4 sm:px-6">
          <div className="flex min-w-0 items-center gap-3">
            {user ? (
              <button
                type="button"
                onClick={() => setSidebarOpen((v) => !v)}
                aria-expanded={sidebarOpen}
                aria-controls="portal-mobile-sidebar"
                aria-label={sidebarOpen ? "Close sidebar menu" : "Open sidebar menu"}
                className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-white/15 text-white transition hover:bg-[#39485B] lg:hidden"
              >
                {sidebarOpen ? <X className="h-4 w-4" /> : <Menu className="h-4 w-4" />}
              </button>
            ) : null}

            <Link
              href={homeHref}
              className="flex min-w-0 items-center gap-2.5 transition hover:opacity-95"
            >
              <InstitutionalEmblem variant="on-dark" className="h-8 w-8 shrink-0" />
              <div className="min-w-0">
                <p className="truncate text-sm font-semibold tracking-tight text-white">
                  Bar Association
                </p>
                <p className="truncate text-[10px] font-medium tracking-wider text-slate-300 uppercase">
                  {portal === "ADMIN"
                    ? `Admin Console · ${roleLabel}`
                    : `Advocate Portal${user?.membershipNumber ? ` · ${user.membershipNumber}` : ""}`}
                </p>
              </div>
            </Link>
          </div>

          <div className="flex items-center gap-2.5">
            <Link
              href={ROUTES.PUBLIC.HOME}
              className="hidden h-9 items-center gap-1.5 rounded-lg border border-white/15 px-3 text-xs font-medium text-slate-200 transition hover:bg-[#39485B] hover:text-white sm:inline-flex"
            >
              <ExternalLink className="h-3.5 w-3.5 text-[#3979D5]" aria-hidden="true" />
              <span>Public Site</span>
            </Link>

            <UserAccountMenu user={user} />
          </div>
        </div>

        {/* Contextual Breadcrumbs & Back-to-Dashboard Bar */}
        {user ? <PortalBreadcrumbs portal={portal} /> : null}
      </header>

      <div className="flex flex-1">
        {/* Desktop Persistent Sidebar */}
        {user ? (
          <aside className="hidden w-64 shrink-0 border-r border-[#E2E7EE] bg-white lg:block">
            <div className="sticky top-24 max-h-[calc(100vh-6rem)] overflow-y-auto">
              {sidebarContent}
            </div>
          </aside>
        ) : null}

        {/* Mobile Slide-Over Sidebar */}
        {user && sidebarOpen ? (
          <div className="fixed inset-0 z-50 flex lg:hidden">
            <div
              className="fixed inset-0 bg-[#202631]/60 backdrop-blur-[2px]"
              onClick={() => setSidebarOpen(false)}
              aria-hidden="true"
            />
            <aside
              id="portal-mobile-sidebar"
              className="relative z-10 flex w-72 max-w-[85vw] flex-col overflow-y-auto border-r border-[#E2E7EE] bg-white shadow-2xl"
            >
              <div className="flex h-14 items-center justify-between border-b border-[#39485B]/40 bg-[#202631] px-4 text-white">
                <span className="text-sm font-semibold tracking-tight">
                  {portal === "ADMIN" ? "Admin Navigation" : "Member Navigation"}
                </span>
                <button
                  type="button"
                  onClick={() => setSidebarOpen(false)}
                  aria-label="Close sidebar"
                  className="rounded-lg p-1.5 text-slate-200 hover:bg-[#39485B] hover:text-white"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
              {sidebarContent}
            </aside>
          </div>
        ) : null}

        {/* Main Workspace Content */}
        <div className="min-w-0 flex-1">{children}</div>
      </div>
    </div>
  );
}
