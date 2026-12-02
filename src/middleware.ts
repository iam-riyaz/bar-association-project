import { NextResponse, type NextRequest } from "next/server";
import { AUTH_COOKIES } from "@/lib/auth/constants";
import { ROUTES } from "@/config/routes";

const NOINDEX_PREFIXES = ["/admin", "/member", "/auth", "/api"];
const STATE_CHANGING_METHODS = new Set(["POST", "PUT", "PATCH", "DELETE"]);
const CSRF_EXEMPT_PREFIXES = ["/api/v1/webhooks/"];

/**
 * Global request middleware:
 * - Attaches per-request correlation ID (`X-Request-Id`) for audit and diagnostics.
 * - Enforces CSRF Origin verification on state-changing API endpoints.
 * - Enforces edge fast-redirects for unauthenticated requests to protected portals.
 * - Forwards `x-pathname` header for accurate server-side `?next=` redirects.
 * - Injects defense-in-depth HTTP security headers (CSP, HSTS, frame options, nosniff).
 * - Prevents search engine indexing on private portals, auth entry points, and API routes.
 */
export function middleware(request: NextRequest) {
  const { pathname, search } = request.nextUrl;
  const method = request.method.toUpperCase();

  // 1. CSRF Protection for state-changing browser API calls
  if (
    pathname.startsWith("/api/") &&
    STATE_CHANGING_METHODS.has(method) &&
    !CSRF_EXEMPT_PREFIXES.some((prefix) => pathname.startsWith(prefix))
  ) {
    const origin = request.headers.get("origin");
    const host = request.headers.get("host");

    if (origin && host) {
      try {
        const originHost = new URL(origin).host;
        if (originHost !== host) {
          return NextResponse.json(
            {
              success: false,
              error: {
                code: "CSRF_ORIGIN_MISMATCH",
                message: "Cross-site request forgery protection: Origin does not match target host.",
              },
            },
            { status: 403 }
          );
        }
      } catch {
        return NextResponse.json(
          {
            success: false,
            error: {
              code: "CSRF_INVALID_ORIGIN",
              message: "Malformed origin header provided.",
            },
          },
          { status: 403 }
        );
      }
    }
  }

  // 2. Fast edge-level cookie gate for protected portals (authoritative DB check still runs in SSR)
  const hasMemberCookie = Boolean(request.cookies.get(AUTH_COOKIES.MEMBER_SESSION)?.value);
  const hasAdminCookie = Boolean(request.cookies.get(AUTH_COOKIES.ADMIN_SESSION)?.value);
  const fullTarget = `${pathname}${search}`;

  if (
    (pathname === ROUTES.MEMBER.DASHBOARD || pathname.startsWith(`${ROUTES.MEMBER.DASHBOARD}/`)) &&
    !hasMemberCookie
  ) {
    const loginUrl = new URL(ROUTES.AUTH.MEMBER_LOGIN, request.url);
    loginUrl.searchParams.set("next", fullTarget);
    return NextResponse.redirect(loginUrl);
  }

  if (
    (pathname === ROUTES.ADMIN.DASHBOARD || pathname.startsWith(`${ROUTES.ADMIN.DASHBOARD}/`)) &&
    !hasAdminCookie &&
    !hasMemberCookie
  ) {
    const loginUrl = new URL(ROUTES.AUTH.ADMIN_LOGIN, request.url);
    loginUrl.searchParams.set("next", fullTarget);
    return NextResponse.redirect(loginUrl);
  }

  const requestHeaders = new Headers(request.headers);
  requestHeaders.set("x-pathname", fullTarget);

  const response = NextResponse.next({
    request: {
      headers: requestHeaders,
    },
  });
  const requestId = request.headers.get("x-request-id") ?? crypto.randomUUID();

  // 2. Correlation and diagnostic headers
  response.headers.set("X-Request-Id", requestId);

  // 3. Prevent search indexing on private routes
  if (NOINDEX_PREFIXES.some((prefix) => pathname.startsWith(prefix))) {
    response.headers.set("X-Robots-Tag", "noindex, nofollow");
  }

  // 4. Defense-in-depth HTTP Security Headers
  response.headers.set("X-Content-Type-Options", "nosniff");
  response.headers.set("X-Frame-Options", "SAMEORIGIN");
  response.headers.set("X-XSS-Protection", "1; mode=block");
  response.headers.set("Referrer-Policy", "strict-origin-when-cross-origin");
  response.headers.set(
    "Permissions-Policy",
    "camera=(), microphone=(), geolocation=(), browsing-topics=()"
  );

  const csp = [
    "default-src 'self'",
    "script-src 'self' 'unsafe-inline' 'unsafe-eval' https://checkout.razorpay.com",
    "style-src 'self' 'unsafe-inline'",
    "img-src 'self' data: blob: https:",
    "font-src 'self' data:",
    "connect-src 'self' https://api.razorpay.com https://lumberjack.razorpay.com",
    "frame-src 'self' https://api.razorpay.com",
    "object-src 'none'",
    "base-uri 'self'",
    "form-action 'self'",
    "frame-ancestors 'self'",
  ].join("; ");
  response.headers.set("Content-Security-Policy", csp);

  // HSTS in production or HTTPS
  const proto = request.headers.get("x-forwarded-proto") || request.nextUrl.protocol;
  if (process.env.NODE_ENV === "production" || proto === "https:") {
    response.headers.set(
      "Strict-Transport-Security",
      "max-age=63072000; includeSubDomains; preload"
    );
  }

  return response;
}

export const config = {
  matcher: ["/((?!_next/static|_next/image|favicon.ico).*)"],
};
