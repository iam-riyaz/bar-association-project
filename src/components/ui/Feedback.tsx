import type { ReactNode } from "react";
import { AlertCircle, CheckCircle2, Info, AlertTriangle } from "lucide-react";
import { cn } from "@/lib/utils";

type AlertTone = "success" | "warning" | "error" | "info";

const ALERT_STYLES: Record<AlertTone, string> = {
  success: "border-[#BBE2D3] bg-[#EAF6F1] text-[#16845B]",
  warning: "border-[#EED4A2] bg-[#FDF5E6] text-[#9A6816]",
  error: "border-[#EFC2C2] bg-[#FCEEEE] text-[#C44747]",
  info: "border-[#C5D9F5] bg-[#EAF1FC] text-[#2B62B3]",
};

const ALERT_ICONS = {
  success: CheckCircle2,
  warning: AlertTriangle,
  error: AlertCircle,
  info: Info,
} as const;

export function Alert({
  tone = "info",
  children,
  className,
}: {
  tone?: AlertTone;
  children: ReactNode;
  className?: string;
}) {
  const Icon = ALERT_ICONS[tone];
  return (
    <div
      role={tone === "error" ? "alert" : "status"}
      className={cn(
        "flex items-start gap-2.5 rounded-lg border px-3.5 py-2.5 text-xs font-medium leading-5",
        ALERT_STYLES[tone],
        className
      )}
    >
      <Icon className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
      <div className="min-w-0 flex-1">{children}</div>
    </div>
  );
}

export function EmptyState({
  icon,
  title,
  description,
  action,
  className,
}: {
  icon?: ReactNode;
  title: string;
  description?: string;
  action?: ReactNode;
  className?: string;
}) {
  return (
    <div
      className={cn(
        "flex flex-col items-center justify-center rounded-xl border border-dashed border-[#E2E7EE] bg-white px-6 py-10 text-center",
        className
      )}
    >
      {icon ? (
        <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-[#F3F5F8] text-[#697586]">
          {icon}
        </div>
      ) : null}
      <p className="mt-3 text-sm font-semibold text-[#202631]">{title}</p>
      {description ? (
        <p className="mt-1 max-w-md text-xs leading-5 text-[#697586]">{description}</p>
      ) : null}
      {action ? <div className="mt-4">{action}</div> : null}
    </div>
  );
}

export function Skeleton({ className }: { className?: string }) {
  return <div className={cn("animate-pulse rounded-md bg-[#E2E7EE]/70", className)} />;
}
