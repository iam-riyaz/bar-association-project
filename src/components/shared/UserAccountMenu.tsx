"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  Bell,
  ChevronDown,
  CreditCard,
  ExternalLink,
  LayoutDashboard,
  LogOut,
  Settings,
  Shield,
  ShieldCheck,
  User,
  UserPlus,
} from "lucide-react";
import { ROUTES } from "@/config/routes";
import { ROLE_DISPLAY_NAMES, type SystemRole } from "@/lib/auth/constants";
import type { NavUserContext } from "@/lib/auth/page-guard";
import { PERMISSIONS } from "@/lib/auth/permissions";

interface UserAccountMenuProps {
  user: NavUserContext | null;
  onNavigate?: () => void;
  compactMobile?: boolean;
}

function getInitials(fullName: string): string {
  const parts = fullName.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return "U";
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
}

function isSafeAvatarUrl(url: string | null | undefined): boolean {
  if (!url) return false;
  return url.startsWith("/") || url.startsWith("https://");
}

export function UserAccountMenu({
  user,
  onNavigate,
  compactMobile = false,
}: UserAccountMenuProps) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [loggingOut, setLoggingOut] = useState(false);
  const menuRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    function handleOutside(event: MouseEvent) {
      if (menuRef.current && !menuRef.current.contains(event.target as Node)) {
        setOpen(false);
      }
    }
    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") {
        setOpen(false);
      }
    }
    document.addEventListener("mousedown", handleOutside);
    window.addEventListener("keydown", handleKeyDown);
    return () => {
      document.removeEventListener("mousedown", handleOutside);
      window.removeEventListener("keydown", handleKeyDown);
    };
  }, [open]);

  async function handleLogout() {
    if (!user) return;
    setLoggingOut(true);
    try {
      await fetch("/api/v1/auth/logout", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ portal: user.portalType }),
      });
      setOpen(false);
      onNavigate?.();
      window.dispatchEvent(new Event("bams:auth-changed"));
      router.push(ROUTES.PUBLIC.HOME);
      router.refresh();
    } finally {
      setLoggingOut(false);
    }
  }

  if (!user) {
    return (
      <div className={compactMobile ? "flex flex-col gap-2" : "flex items-center gap-2"}>
        <Link
          href={ROUTES.AUTH.MEMBER_LOGIN}
          onClick={onNavigate}
          className="inline-flex h-9 items-center justify-center gap-1.5 rounded-lg border border-white/20 bg-[#39485B]/70 px-3.5 text-xs font-medium text-white transition hover:bg-[#39485B]"
        >
          <User className="h-3.5 w-3.5 text-[#EAF1FC]" aria-hidden="true" />
          <span>Login</span>
        </Link>
        <Link
          href={ROUTES.AUTH.REGISTER}
          onClick={onNavigate}
          className="inline-flex h-9 items-center justify-center gap-1.5 rounded-lg bg-[#3979D5] px-3.5 text-xs font-semibold text-white shadow-2xs transition hover:bg-[#2D67BC]"
        >
          <UserPlus className="h-3.5 w-3.5" aria-hidden="true" />
          <span>Register</span>
        </Link>
      </div>
    );
  }

  const initials = getInitials(user.fullName);
  const roleLabel =
    ROLE_DISPLAY_NAMES[user.role as SystemRole] ?? user.role.replace(/_/g, " ");
  const hasPhoto = isSafeAvatarUrl(user.photoUrl);

  const hasPerm = (code: string) =>
    user.role === "SUPER_ADMIN" || user.permissions.includes(code);

  const memberLinks = [
    { label: "My Dashboard", href: ROUTES.MEMBER.DASHBOARD, icon: LayoutDashboard },
    { label: "My Profile", href: ROUTES.MEMBER.PROFILE, icon: User },
    {
      label: "Membership Details",
      href: `${ROUTES.MEMBER.PROFILE}#membership-details`,
      icon: ShieldCheck,
    },
    { label: "Payment History", href: ROUTES.MEMBER.PAYMENTS, icon: CreditCard },
    {
      label: "Notifications",
      href: ROUTES.MEMBER.NOTIFICATIONS,
      icon: Bell,
      badge: user.unreadNotifications > 0 ? user.unreadNotifications : undefined,
    },
  ];

  const adminLinks = [
    { label: "My Dashboard", href: ROUTES.ADMIN.DASHBOARD, icon: LayoutDashboard },
    ...(hasPerm(PERMISSIONS.MEMBERS_VIEW)
      ? [{ label: "Member Management", href: ROUTES.ADMIN.MEMBERS, icon: User }]
      : []),
    ...(hasPerm(PERMISSIONS.REPORTS_VIEW)
      ? [{ label: "Reports & Exports", href: ROUTES.ADMIN.REPORTS, icon: Shield }]
      : []),
    ...(hasPerm(PERMISSIONS.NOTIFICATIONS_SEND)
      ? [{ label: "Communications", href: ROUTES.ADMIN.NOTIFICATIONS, icon: Bell }]
      : []),
    ...(hasPerm(PERMISSIONS.SETTINGS_MANAGE) || hasPerm(PERMISSIONS.AUDIT_VIEW)
      ? [{ label: "System Settings", href: ROUTES.ADMIN.SETTINGS, icon: Settings }]
      : []),
    { label: "Public Website", href: ROUTES.PUBLIC.HOME, icon: ExternalLink },
  ];

  const menuLinks = user.portalType === "ADMIN" ? adminLinks : memberLinks;

  if (compactMobile) {
    return (
      <div className="space-y-3 rounded-xl border border-white/10 bg-[#2A3240] p-3.5 text-white">
        <div className="flex items-center gap-3 border-b border-white/10 pb-3">
          {hasPhoto ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img
              src={user.photoUrl!}
              alt={user.fullName}
              className="h-9 w-9 rounded-full border border-[#3979D5] object-cover"
            />
          ) : (
            <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-[#3979D5] text-xs font-semibold text-white">
              {initials}
            </span>
          )}
          <div className="min-w-0">
            <p className="truncate text-sm font-semibold text-white">{user.fullName}</p>
            <p className="truncate text-[11px] text-slate-300">
              {user.membershipNumber ? `${user.membershipNumber} · ${roleLabel}` : roleLabel}
            </p>
          </div>
        </div>
        <div className="flex flex-col space-y-1">
          {menuLinks.map((item) => {
            const Icon = item.icon;
            return (
              <Link
                key={item.href}
                href={item.href}
                onClick={onNavigate}
                className="flex items-center justify-between rounded-lg px-2.5 py-2 text-xs font-medium text-slate-100 transition hover:bg-[#39485B]"
              >
                <span className="flex items-center gap-2">
                  <Icon className="h-3.5 w-3.5 text-[#3979D5]" aria-hidden="true" />
                  <span>{item.label}</span>
                </span>
                {"badge" in item && item.badge ? (
                  <span className="rounded-full bg-[#3979D5] px-1.5 py-0.5 text-[10px] font-semibold text-white bams-tabular">
                    {item.badge}
                  </span>
                ) : null}
              </Link>
            );
          })}
          <button
            type="button"
            onClick={handleLogout}
            disabled={loggingOut}
            className="mt-1 flex w-full items-center gap-2 rounded-lg border border-white/10 bg-white/5 px-2.5 py-2 text-xs font-medium text-rose-200 transition hover:bg-[#C44747]/30 disabled:opacity-60"
          >
            <LogOut className="h-3.5 w-3.5" aria-hidden="true" />
            <span>{loggingOut ? "Signing out..." : "Logout"}</span>
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="relative" ref={menuRef}>
      <button
        type="button"
        onClick={() => setOpen((prev) => !prev)}
        aria-expanded={open}
        aria-haspopup="menu"
        className="inline-flex h-9 items-center gap-2 rounded-lg border border-white/15 bg-[#2A3240] px-2.5 text-left text-xs text-white transition hover:border-[#3979D5]/70 hover:bg-[#39485B]"
      >
        {hasPhoto ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src={user.photoUrl!}
            alt={user.fullName}
            className="h-6 w-6 rounded-full border border-[#3979D5] object-cover"
          />
        ) : (
          <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-[#3979D5] text-[11px] font-semibold text-white">
            {initials}
          </span>
        )}
        <span className="hidden max-w-[160px] truncate font-medium sm:inline">
          {user.fullName}
        </span>
        {user.unreadNotifications > 0 ? (
          <span
            aria-label={`${user.unreadNotifications} unread notifications`}
            className="rounded-full bg-[#3979D5] px-1.5 py-0.5 text-[10px] font-semibold text-white bams-tabular"
          >
            {user.unreadNotifications}
          </span>
        ) : null}
        <ChevronDown
          className={`h-3.5 w-3.5 text-slate-300 transition-transform duration-150 ${open ? "rotate-180" : ""}`}
          aria-hidden="true"
        />
      </button>

      {open ? (
        <div
          role="menu"
          className="absolute right-0 z-50 mt-2 w-64 overflow-hidden rounded-xl border border-[#E2E7EE] bg-white text-[#202631] shadow-xl"
        >
          <div className="border-b border-[#E2E7EE] bg-[#F8FAFC] px-4 py-3">
            <p className="truncate text-sm font-semibold text-[#202631]">{user.fullName}</p>
            <p className="truncate text-[11px] text-[#697586]">{user.email}</p>
            <div className="mt-2 flex flex-wrap items-center gap-1.5">
              <span className="rounded-full bg-[#202631] px-2 py-0.5 text-[10px] font-semibold text-white">
                {roleLabel}
              </span>
              {user.membershipNumber ? (
                <span className="rounded-full border border-[#E2E7EE] bg-white px-2 py-0.5 font-mono text-[10px] font-medium text-[#202631]">
                  {user.membershipNumber}
                </span>
              ) : null}
            </div>
          </div>

          <div className="py-1.5">
            {menuLinks.map((item) => {
              const Icon = item.icon;
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  role="menuitem"
                  onClick={() => {
                    setOpen(false);
                    onNavigate?.();
                  }}
                  className="flex items-center justify-between px-4 py-2 text-xs font-medium text-[#202631] transition hover:bg-[#EAF1FC] hover:text-[#3979D5]"
                >
                  <span className="flex items-center gap-2.5">
                    <Icon className="h-3.5 w-3.5 text-[#697586]" aria-hidden="true" />
                    <span>{item.label}</span>
                  </span>
                  {"badge" in item && item.badge ? (
                    <span className="rounded-full bg-[#EAF1FC] px-2 py-0.5 text-[10px] font-semibold text-[#3979D5] bams-tabular">
                      {item.badge}
                    </span>
                  ) : null}
                </Link>
              );
            })}
          </div>

          <div className="border-t border-[#E2E7EE] p-1.5">
            <button
              type="button"
              role="menuitem"
              onClick={handleLogout}
              disabled={loggingOut}
              className="flex w-full items-center gap-2.5 rounded-lg px-3 py-2 text-xs font-medium text-[#C44747] transition hover:bg-[#FCEEEE] disabled:opacity-60"
            >
              <LogOut className="h-3.5 w-3.5" aria-hidden="true" />
              <span>{loggingOut ? "Signing out..." : "Logout"}</span>
            </button>
          </div>
        </div>
      ) : null}
    </div>
  );
}
