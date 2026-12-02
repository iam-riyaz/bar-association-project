"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { LogOut } from "lucide-react";
import { ROUTES } from "@/config/routes";

export function LogoutButton({
  portal,
  redirectTo = ROUTES.PUBLIC.HOME,
  className,
}: {
  portal: "MEMBER" | "ADMIN";
  redirectTo?: string;
  className?: string;
}) {
  const router = useRouter();
  const [loading, setLoading] = useState(false);

  async function handleLogout() {
    setLoading(true);
    try {
      await fetch("/api/v1/auth/logout", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ portal }),
      });
      window.dispatchEvent(new Event("bams:auth-changed"));
      router.push(redirectTo);
      router.refresh();
    } finally {
      setLoading(false);
    }
  }

  return (
    <button
      type="button"
      onClick={handleLogout}
      disabled={loading}
      className={
        className ??
        "inline-flex h-9 items-center gap-1.5 rounded-lg border border-[#E2E7EE] bg-white px-3.5 text-xs font-medium text-[#202631] transition hover:bg-[#EAF1FC] disabled:opacity-60"
      }
    >
      <LogOut className="h-3.5 w-3.5 text-[#697586]" aria-hidden="true" />
      <span>{loading ? "Signing out..." : "Logout"}</span>
    </button>
  );
}
