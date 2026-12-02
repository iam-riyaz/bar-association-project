import { canAccessAdminPath } from "@/config/navigation";
import { ROUTES } from "@/config/routes";

/**
 * Validates and resolves a post-login or already-authenticated redirect path.
 * Strictly rejects external URLs, protocol-relative URLs, and cross-portal paths.
 * If the user lacks permission for a requested admin route, falls back to their dashboard.
 */
export function sanitizeRedirectTarget(params: {
  rawNext?: string | null;
  portal: "MEMBER" | "ADMIN";
  role?: string;
  permissions?: string[];
}): string {
  const { rawNext, portal, role, permissions } = params;
  const fallback = portal === "ADMIN" ? ROUTES.ADMIN.DASHBOARD : ROUTES.MEMBER.DASHBOARD;

  if (!rawNext || typeof rawNext !== "string") {
    return fallback;
  }

  const trimmed = rawNext.trim();
  // Block external URLs, protocol-relative URLs, backslashes, or auth loops
  if (
    !trimmed.startsWith("/") ||
    trimmed.startsWith("//") ||
    trimmed.startsWith("/\\") ||
    trimmed.includes("://") ||
    trimmed.startsWith("/auth")
  ) {
    return fallback;
  }

  if (portal === "MEMBER") {
    // Member can redirect to /member/* or public pages (/) or (/advocates)
    if (trimmed.startsWith(ROUTES.MEMBER.DASHBOARD)) {
      return trimmed;
    }
    if (trimmed === ROUTES.PUBLIC.HOME || trimmed.startsWith(ROUTES.PUBLIC.ADVOCATES)) {
      return trimmed;
    }
    return fallback;
  }

  // ADMIN portal: enforce /admin/* prefix (or public routes) and permission check
  if (trimmed.startsWith(ROUTES.ADMIN.DASHBOARD)) {
    if (role && permissions) {
      return canAccessAdminPath(trimmed, role, permissions) ? trimmed : fallback;
    }
    return trimmed;
  }

  if (trimmed === ROUTES.PUBLIC.HOME || trimmed.startsWith(ROUTES.PUBLIC.ADVOCATES)) {
    return trimmed;
  }

  return fallback;
}
