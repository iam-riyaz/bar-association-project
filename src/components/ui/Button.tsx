import type { ButtonHTMLAttributes, ReactNode } from "react";
import { cva, type VariantProps } from "class-variance-authority";
import { Loader2 } from "lucide-react";
import { cn } from "@/lib/utils";

export const buttonVariants = cva(
  "inline-flex items-center justify-center gap-2 whitespace-nowrap rounded-lg font-medium transition-colors duration-150 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#3979D5] disabled:pointer-events-none disabled:opacity-55 cursor-pointer select-none",
  {
    variants: {
      variant: {
        primary: "bg-[#3979D5] text-white hover:bg-[#2D67BC] shadow-2xs",
        charcoal: "bg-[#202631] text-white hover:bg-[#39485B] shadow-2xs",
        secondary:
          "border border-[#E2E7EE] bg-white text-[#202631] hover:border-[#3979D5]/40 hover:bg-[#EAF1FC]",
        tertiary: "text-[#697586] hover:bg-[#EAF1FC] hover:text-[#202631]",
        destructive: "bg-[#C44747] text-white hover:bg-[#a93838] shadow-2xs",
        destructiveOutline:
          "border border-[#C44747]/30 bg-white text-[#C44747] hover:bg-[#FCEEEE]",
      },
      size: {
        sm: "h-8 px-3 text-xs",
        md: "h-9 px-4 text-xs sm:text-sm",
        lg: "h-10 px-5 text-sm",
        icon: "h-9 w-9 p-0",
        iconSm: "h-8 w-8 p-0",
      },
    },
    defaultVariants: {
      variant: "primary",
      size: "md",
    },
  }
);

export interface ButtonProps
  extends ButtonHTMLAttributes<HTMLButtonElement>,
    VariantProps<typeof buttonVariants> {
  loading?: boolean;
  leftIcon?: ReactNode;
  rightIcon?: ReactNode;
}

export function Button({
  className,
  variant,
  size,
  loading = false,
  disabled,
  leftIcon,
  rightIcon,
  children,
  type = "button",
  ...props
}: ButtonProps) {
  return (
    <button
      type={type}
      disabled={disabled || loading}
      className={cn(buttonVariants({ variant, size }), className)}
      {...props}
    >
      {loading ? (
        <Loader2 className="h-3.5 w-3.5 animate-spin shrink-0" aria-hidden="true" />
      ) : (
        leftIcon
      )}
      {children}
      {!loading ? rightIcon : null}
    </button>
  );
}
