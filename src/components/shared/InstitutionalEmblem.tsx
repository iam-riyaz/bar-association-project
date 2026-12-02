import { cn } from "@/lib/utils";

interface InstitutionalEmblemProps {
  className?: string;
  variant?: "on-dark" | "on-light" | "gold-on-navy" | "navy-on-light";
}

/**
 * Architectural institutional crest with crisp Scales of Justice rendered in
 * the Charcoal & Electric Blue design system.
 */
export function InstitutionalEmblem({
  className,
  variant = "on-dark",
}: InstitutionalEmblemProps) {
  const isDarkSurface = variant === "on-dark" || variant === "gold-on-navy";
  const ringStroke = isDarkSurface ? "#3979D5" : "#202631";
  const innerFill = isDarkSurface ? "#202631" : "#FFFFFF";
  const glyphStroke = isDarkSurface ? "#FFFFFF" : "#202631";
  const accentFill = "#3979D5";

  return (
    <svg
      viewBox="0 0 64 64"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={cn("h-11 w-11 shrink-0", className)}
      aria-hidden="true"
    >
      <circle cx="32" cy="32" r="30" fill={innerFill} stroke={ringStroke} strokeWidth="2" />
      <circle
        cx="32"
        cy="32"
        r="25.5"
        stroke={isDarkSurface ? "#39485B" : "#E2E7EE"}
        strokeWidth="1"
      />
      {/* Central Pillar */}
      <line x1="32" y1="15" x2="32" y2="47" stroke={glyphStroke} strokeWidth="2.2" strokeLinecap="round" />
      <circle cx="32" cy="14" r="2.2" fill={accentFill} />
      {/* Base Pedestal */}
      <path d="M22 47H42" stroke={glyphStroke} strokeWidth="2.2" strokeLinecap="round" />
      <path d="M25 50H39" stroke={glyphStroke} strokeWidth="1.8" strokeLinecap="round" />
      {/* Balance Beam */}
      <path d="M17 22H47" stroke={glyphStroke} strokeWidth="2" strokeLinecap="round" />
      {/* Left Scale Pan */}
      <path d="M19 22L14.5 34H23.5L19 22Z" stroke={glyphStroke} strokeWidth="1.4" strokeLinejoin="round" />
      <path d="M13.5 34C13.5 36.8 16 38.5 19 38.5C22 38.5 24.5 36.8 24.5 34H13.5Z" fill={accentFill} />
      {/* Right Scale Pan */}
      <path d="M45 22L40.5 34H49.5L45 22Z" stroke={glyphStroke} strokeWidth="1.4" strokeLinejoin="round" />
      <path d="M39.5 34C39.5 36.8 42 38.5 45 38.5C48 38.5 50.5 36.8 50.5 34H39.5Z" fill={accentFill} />
    </svg>
  );
}
