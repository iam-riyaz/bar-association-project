"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { ArrowLeft, ChevronRight } from "lucide-react";
import { getPortalBreadcrumbs } from "@/config/navigation";
import { ROUTES } from "@/config/routes";

interface PortalBreadcrumbsProps {
  portal: "MEMBER" | "ADMIN";
}

export function PortalBreadcrumbs({ portal }: PortalBreadcrumbsProps) {
  const pathname = usePathname();
  const router = useRouter();

  const rootHref = portal === "ADMIN" ? ROUTES.ADMIN.DASHBOARD : ROUTES.MEMBER.DASHBOARD;
  const isSubpage = pathname !== rootHref && pathname !== `${rootHref}/`;
  const segments = getPortalBreadcrumbs(portal, pathname);

  if (!isSubpage) {
    return null;
  }

  return (
    <div className="border-b border-[#E2E7EE] bg-white px-4 py-2 sm:px-6">
      <div className="mx-auto flex max-w-full flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2">
          <Link
            href={rootHref}
            className="inline-flex items-center gap-1.5 rounded-lg bg-[#202631] px-3 py-1.5 text-xs font-medium text-white transition hover:bg-[#39485B]"
          >
            <ArrowLeft className="h-3.5 w-3.5 text-[#3979D5]" aria-hidden="true" />
            <span>Back to Dashboard</span>
          </Link>

          <button
            type="button"
            onClick={() => router.back()}
            className="inline-flex items-center gap-1 rounded-lg border border-[#E2E7EE] bg-white px-2.5 py-1.5 text-xs font-medium text-[#697586] transition hover:bg-[#EAF1FC] hover:text-[#202631]"
            title="Go back to previous page"
          >
            <span>&larr; Previous</span>
          </button>
        </div>

        <nav aria-label="Breadcrumb" className="flex flex-wrap items-center gap-1.5 text-xs text-[#697586]">
          {segments.map((seg, idx) => {
            const isLast = idx === segments.length - 1;
            return (
              <span key={`${seg.label}-${idx}`} className="inline-flex items-center gap-1.5">
                {idx > 0 ? <ChevronRight className="h-3.5 w-3.5 text-[#697586]/60" aria-hidden="true" /> : null}
                {seg.href && !isLast ? (
                  <Link href={seg.href} className="font-medium text-[#3979D5] hover:underline">
                    {seg.label}
                  </Link>
                ) : (
                  <span
                    aria-current={isLast ? "page" : undefined}
                    className={isLast ? "font-semibold text-[#202631]" : "font-medium"}
                  >
                    {seg.label}
                  </span>
                )}
              </span>
            );
          })}
        </nav>
      </div>
    </div>
  );
}
