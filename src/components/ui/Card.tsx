import type { HTMLAttributes, ReactNode } from "react";
import { cn } from "@/lib/utils";

export function Card({ className, ...props }: HTMLAttributes<HTMLDivElement>) {
  return (
    <div
      className={cn(
        "rounded-xl border border-[#E2E7EE] bg-white shadow-[0_1px_2px_rgba(32,38,49,0.04)]",
        className
      )}
      {...props}
    />
  );
}

export function CardHeader({ className, ...props }: HTMLAttributes<HTMLDivElement>) {
  return (
    <div
      className={cn("flex flex-wrap items-center justify-between gap-3 border-b border-[#E2E7EE] px-5 py-4", className)}
      {...props}
    />
  );
}

export function CardTitle({ className, ...props }: HTMLAttributes<HTMLHeadingElement>) {
  return (
    <h2
      className={cn("text-base font-semibold tracking-tight text-[#202631]", className)}
      {...props}
    />
  );
}

export function CardDescription({ className, ...props }: HTMLAttributes<HTMLParagraphElement>) {
  return <p className={cn("text-xs leading-5 text-[#697586]", className)} {...props} />;
}

export function CardContent({ className, ...props }: HTMLAttributes<HTMLDivElement>) {
  return <div className={cn("p-5", className)} {...props} />;
}

export interface StatStripItem {
  label: string;
  value: string | number;
  sublabel?: string;
  tone?: "default" | "success" | "warning" | "error" | "info";
}

export function StatStrip({ items, className }: { items: StatStripItem[]; className?: string }) {
  const toneText: Record<NonNullable<StatStripItem["tone"]>, string> = {
    default: "text-[#202631]",
    success: "text-[#16845B]",
    warning: "text-[#C58A28]",
    error: "text-[#C44747]",
    info: "text-[#3979D5]",
  };

  return (
    <div
      className={cn(
        "grid grid-cols-1 divide-y divide-[#E2E7EE] overflow-hidden rounded-xl border border-[#E2E7EE] bg-white sm:grid-cols-2 sm:divide-x sm:divide-y-0 lg:grid-cols-4",
        className
      )}
    >
      {items.map((item) => (
        <div key={item.label} className="px-5 py-4">
          <p className="text-[11px] font-semibold tracking-wider text-[#697586] uppercase">
            {item.label}
          </p>
          <p
            className={cn(
              "mt-1 text-xl font-semibold tracking-tight bams-tabular",
              toneText[item.tone ?? "default"]
            )}
          >
            {item.value}
          </p>
          {item.sublabel ? (
            <p className="mt-1 text-xs text-[#697586]">{item.sublabel}</p>
          ) : null}
        </div>
      ))}
    </div>
  );
}

export function SectionHeader({
  eyebrow,
  title,
  description,
  actions,
  className,
}: {
  eyebrow?: string;
  title: string;
  description?: string;
  actions?: ReactNode;
  className?: string;
}) {
  return (
    <div
      className={cn(
        "flex flex-wrap items-center justify-between gap-4 rounded-xl border border-[#E2E7EE] bg-white px-5 py-4 shadow-[0_1px_2px_rgba(32,38,49,0.04)]",
        className
      )}
    >
      <div>
        {eyebrow ? (
          <p className="text-[11px] font-semibold tracking-wider text-[#3979D5] uppercase">
            {eyebrow}
          </p>
        ) : null}
        <h1 className="mt-0.5 text-lg font-semibold tracking-tight text-[#202631] sm:text-xl">
          {title}
        </h1>
        {description ? <p className="mt-0.5 text-xs text-[#697586]">{description}</p> : null}
      </div>
      {actions ? <div className="flex flex-wrap items-center gap-2">{actions}</div> : null}
    </div>
  );
}
