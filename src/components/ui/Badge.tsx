import type { ReactNode } from "react";
import { cva, type VariantProps } from "class-variance-authority";
import { cn } from "@/lib/utils";

const badgeVariants = cva(
  "inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-[11px] font-semibold leading-4 whitespace-nowrap",
  {
    variants: {
      variant: {
        success: "bg-[#EAF6F1] text-[#16845B] ring-1 ring-[#BBE2D3]",
        warning: "bg-[#FDF5E6] text-[#9A6816] ring-1 ring-[#EED4A2]",
        error: "bg-[#FCEEEE] text-[#C44747] ring-1 ring-[#EFC2C2]",
        info: "bg-[#EAF1FC] text-[#2B62B3] ring-1 ring-[#C5D9F5]",
        charcoal: "bg-[#202631] text-white",
        neutral: "bg-[#F3F5F8] text-[#697586] ring-1 ring-[#E2E7EE]",
      },
    },
    defaultVariants: {
      variant: "neutral",
    },
  }
);

const DOT_COLORS = {
  success: "bg-[#16845B]",
  warning: "bg-[#C58A28]",
  error: "bg-[#C44747]",
  info: "bg-[#3979D5]",
  charcoal: "bg-[#3979D5]",
  neutral: "bg-[#697586]",
} as const;

export interface BadgeProps extends VariantProps<typeof badgeVariants> {
  children: ReactNode;
  className?: string;
  dot?: boolean;
}

export function Badge({
  children,
  variant = "neutral",
  className,
  dot = false,
}: BadgeProps) {
  const tone = variant ?? "neutral";
  return (
    <span className={cn(badgeVariants({ variant: tone }), className)}>
      {dot ? (
        <span className={cn("h-1.5 w-1.5 rounded-full", DOT_COLORS[tone])} aria-hidden="true" />
      ) : null}
      {children}
    </span>
  );
}

/**
 * Maps common BAMS status enums (ACTIVE, PENDING, APPROVED, REJECTED, SUSPENDED, EXPIRED, etc.)
 * to accessible semantic badge variants.
 */
export function getSemanticStatusVariant(
  status?: string | null
): "success" | "warning" | "error" | "info" | "neutral" {
  const normalized = (status ?? "").toUpperCase();
  if (
    ["ACTIVE", "APPROVED", "VERIFIED", "CAPTURED", "PAID", "RESOLVED", "DELIVERED", "PUBLISHED"].includes(
      normalized
    )
  ) {
    return "success";
  }
  if (
    ["PENDING", "UNDER_REVIEW", "IN_PROGRESS", "ASSIGNED", "EXPIRING_SOON", "PAYMENT_PENDING", "DRAFT"].includes(
      normalized
    )
  ) {
    return "warning";
  }
  if (
    ["REJECTED", "EXPIRED", "SUSPENDED", "REVOKED", "FAILED", "CANCELLED", "DISMISSED"].includes(
      normalized
    )
  ) {
    return "error";
  }
  if (["SUBMITTED", "SENT", "OPEN", "IN_TRANSIT"].includes(normalized)) {
    return "info";
  }
  return "neutral";
}
