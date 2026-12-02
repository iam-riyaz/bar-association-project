import {
  forwardRef,
  type InputHTMLAttributes,
  type LabelHTMLAttributes,
  type SelectHTMLAttributes,
  type TextareaHTMLAttributes,
} from "react";
import { cn } from "@/lib/utils";

const baseFieldClass =
  "w-full rounded-lg border border-[#E2E7EE] bg-white text-sm text-[#202631] placeholder:text-[#697586]/75 transition-colors focus:border-[#3979D5] focus:outline-none focus:ring-3 focus:ring-[#3979D5]/15 disabled:cursor-not-allowed disabled:bg-[#F3F5F8] disabled:text-[#697586]";

export const FormLabel = forwardRef<HTMLLabelElement, LabelHTMLAttributes<HTMLLabelElement>>(
  ({ className, ...props }, ref) => (
    <label
      ref={ref}
      className={cn(
        "block text-[11px] font-semibold tracking-wider text-[#697586] uppercase",
        className
      )}
      {...props}
    />
  )
);
FormLabel.displayName = "FormLabel";

export const Input = forwardRef<HTMLInputElement, InputHTMLAttributes<HTMLInputElement>>(
  ({ className, ...props }, ref) => (
    <input ref={ref} className={cn(baseFieldClass, "h-10 px-3", className)} {...props} />
  )
);
Input.displayName = "Input";

export const Select = forwardRef<HTMLSelectElement, SelectHTMLAttributes<HTMLSelectElement>>(
  ({ className, ...props }, ref) => (
    <select ref={ref} className={cn(baseFieldClass, "h-10 px-3", className)} {...props} />
  )
);
Select.displayName = "Select";

export const Textarea = forwardRef<
  HTMLTextAreaElement,
  TextareaHTMLAttributes<HTMLTextAreaElement>
>(({ className, ...props }, ref) => (
  <textarea ref={ref} className={cn(baseFieldClass, "p-3 leading-5", className)} {...props} />
));
Textarea.displayName = "Textarea";
