"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { ChevronDown, Menu, X } from "lucide-react";
import { InstitutionalEmblem } from "@/components/shared/InstitutionalEmblem";
import { UserAccountMenu } from "@/components/shared/UserAccountMenu";
import { PUBLIC_NAV_ITEMS } from "@/config/navigation";
import { ROUTES } from "@/config/routes";
import type { NavUserContext } from "@/lib/auth/page-guard";

interface SiteHeaderProps {
  initialUser?: NavUserContext | null;
}

export function SiteHeader({ initialUser = null }: SiteHeaderProps) {
  const pathname = usePathname();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [openDropdown, setOpenDropdown] = useState<string | null>(null);
  const [user, setUser] = useState<NavUserContext | null>(initialUser);
  const navRef = useRef<HTMLElement>(null);

  useEffect(() => {
    setUser(initialUser ?? null);
  }, [initialUser]);

  useEffect(() => {
    function syncAuth() {
      fetch("/api/v1/auth/me")
        .then((res) => (res.ok ? res.json() : null))
        .then((data) => {
          if (data?.success && data.data?.user) {
            const u = data.data.user;
            const m = data.data.member;
            setUser({
              userId: u.userId,
              fullName: u.fullName,
              email: u.email,
              role: u.role,
              portalType: u.portalType,
              memberId: m?.id ?? null,
              membershipNumber: m?.membershipNumber ?? null,
              membershipStatus: m?.status ?? null,
              photoUrl: m?.photoUrl ?? null,
              permissions: u.permissions ?? [],
              unreadNotifications: u.unreadNotifications ?? 0,
            });
          } else {
            setUser(null);
          }
        })
        .catch(() => setUser(null));
    }

    window.addEventListener("bams:auth-changed", syncAuth);
    return () => window.removeEventListener("bams:auth-changed", syncAuth);
  }, []);

  useEffect(() => {
    setMobileMenuOpen(false);
    setOpenDropdown(null);
  }, [pathname]);

  useEffect(() => {
    function handleOutside(event: MouseEvent) {
      if (navRef.current && !navRef.current.contains(event.target as Node)) {
        setOpenDropdown(null);
      }
    }
    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") {
        setMobileMenuOpen(false);
        setOpenDropdown(null);
      }
    }
    document.addEventListener("mousedown", handleOutside);
    window.addEventListener("keydown", handleKeyDown);
    return () => {
      document.removeEventListener("mousedown", handleOutside);
      window.removeEventListener("keydown", handleKeyDown);
    };
  }, []);

  const isPathActive = (href?: string) => {
    if (!href) return false;
    if (href === ROUTES.PUBLIC.HOME) return pathname === "/";
    const base = href.split("#")[0];
    return base !== "/" && (pathname === base || pathname.startsWith(`${base}/`));
  };

  return (
    <header className="sticky top-0 z-40 border-b border-[#39485B]/60 bg-[#202631] text-white">
      <div className="mx-auto flex h-16 max-w-7xl items-center justify-between gap-4 px-4 sm:px-6">
        {/* Institutional Crest & Brand Lockup */}
        <Link href={ROUTES.PUBLIC.HOME} className="flex min-w-0 items-center gap-3">
          <InstitutionalEmblem variant="on-dark" className="h-9 w-9 sm:h-10 sm:w-10" />
          <div className="min-w-0">
            <p className="truncate text-sm font-semibold tracking-tight text-white sm:text-base">
              Bar Association
            </p>
            <p className="truncate text-[10px] font-medium tracking-wider text-slate-300 uppercase">
              District &amp; Sessions Court Portal
            </p>
          </div>
        </Link>

        {/* Desktop Primary Navigation */}
        <nav
          ref={navRef}
          aria-label="Primary navigation"
          className="hidden items-center gap-1 lg:flex"
        >
          {PUBLIC_NAV_ITEMS.map((item) => {
            if (item.children && item.children.length > 0) {
              const isOpen = openDropdown === item.id;
              return (
                <div key={item.id} className="relative">
                  <button
                    type="button"
                    onClick={() =>
                      setOpenDropdown((prev) => (prev === item.id ? null : item.id))
                    }
                    aria-expanded={isOpen}
                    aria-haspopup="menu"
                    className={`inline-flex h-9 items-center gap-1 rounded-lg px-3 text-xs font-medium transition cursor-pointer ${
                      isOpen
                        ? "bg-[#39485B] text-white"
                        : "text-slate-200 hover:bg-[#39485B]/70 hover:text-white"
                    }`}
                  >
                    <span>{item.label}</span>
                    <ChevronDown
                      className={`h-3.5 w-3.5 text-[#3979D5] transition-transform duration-150 ${
                        isOpen ? "rotate-180" : ""
                      }`}
                      aria-hidden="true"
                    />
                  </button>

                  {isOpen ? (
                    <div
                      role="menu"
                      className="absolute left-0 z-50 mt-2 w-64 overflow-hidden rounded-xl border border-[#E2E7EE] bg-white py-1.5 text-[#202631] shadow-xl"
                    >
                      {item.children.map((sub) => (
                        <Link
                          key={sub.id}
                          href={sub.href}
                          role="menuitem"
                          onClick={() => setOpenDropdown(null)}
                          className="block px-4 py-2.5 transition hover:bg-[#EAF1FC]"
                        >
                          <p className="text-xs font-semibold text-[#202631]">{sub.label}</p>
                          {sub.description ? (
                            <p className="mt-0.5 text-[11px] text-[#697586]">
                              {sub.description}
                            </p>
                          ) : null}
                        </Link>
                      ))}
                    </div>
                  ) : null}
                </div>
              );
            }

            const active = isPathActive(item.href);
            return (
              <Link
                key={item.id}
                href={item.href ?? ROUTES.PUBLIC.HOME}
                aria-current={active ? "page" : undefined}
                className={`inline-flex h-9 items-center rounded-lg px-3 text-xs font-medium transition ${
                  active
                    ? "bg-[#3979D5]/20 text-white ring-1 ring-[#3979D5]/50 font-semibold"
                    : "text-slate-200 hover:bg-[#39485B]/70 hover:text-white"
                }`}
              >
                {item.label}
              </Link>
            );
          })}
        </nav>

        {/* Desktop Authenticated User Menu OR Login / Register Buttons */}
        <div className="hidden items-center gap-2.5 lg:flex">
          <UserAccountMenu user={user} />
        </div>

        {/* Mobile Menu Trigger */}
        <button
          type="button"
          onClick={() => setMobileMenuOpen((prev) => !prev)}
          aria-expanded={mobileMenuOpen}
          aria-controls="mobile-primary-nav"
          aria-label={mobileMenuOpen ? "Close navigation menu" : "Open navigation menu"}
          className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-white/15 text-white transition hover:bg-[#39485B] lg:hidden"
        >
          {mobileMenuOpen ? (
            <X className="h-4 w-4" aria-hidden="true" />
          ) : (
            <Menu className="h-4 w-4" aria-hidden="true" />
          )}
        </button>
      </div>

      {/* Mobile Navigation Drawer */}
      {mobileMenuOpen ? (
        <div
          id="mobile-primary-nav"
          className="border-t border-[#39485B]/60 bg-[#1A2029] px-4 py-4 lg:hidden"
        >
          <div className="mb-4">
            <UserAccountMenu
              user={user}
              compactMobile
              onNavigate={() => setMobileMenuOpen(false)}
            />
          </div>

          <nav aria-label="Mobile navigation" className="flex flex-col space-y-2">
            {PUBLIC_NAV_ITEMS.map((item) =>
              item.children && item.children.length > 0 ? (
                <div key={item.id} className="rounded-xl border border-white/10 bg-[#202631] px-3 py-2.5">
                  <p className="text-[10px] font-semibold tracking-wider text-[#3979D5] uppercase">
                    {item.label}
                  </p>
                  <div className="mt-1.5 flex flex-col space-y-1">
                    {item.children.map((sub) => (
                      <Link
                        key={sub.id}
                        href={sub.href}
                        onClick={() => setMobileMenuOpen(false)}
                        className="rounded-lg px-2 py-1.5 text-xs font-medium text-slate-100 transition hover:bg-[#39485B]"
                      >
                        {sub.label}
                      </Link>
                    ))}
                  </div>
                </div>
              ) : (
                <Link
                  key={item.id}
                  href={item.href ?? ROUTES.PUBLIC.HOME}
                  onClick={() => setMobileMenuOpen(false)}
                  aria-current={isPathActive(item.href) ? "page" : undefined}
                  className={`rounded-lg px-3 py-2.5 text-xs font-medium transition ${
                    isPathActive(item.href)
                      ? "bg-[#3979D5] text-white font-semibold"
                      : "text-slate-100 hover:bg-[#39485B]"
                  }`}
                >
                  {item.label}
                </Link>
              )
            )}
          </nav>
        </div>
      ) : null}
    </header>
  );
}
