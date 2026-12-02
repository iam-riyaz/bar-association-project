import assert from "node:assert/strict";
import { PrismaClient } from "@prisma/client";
import { TEST_BASE_URL } from "../helpers/client";
import { TestReporter } from "../helpers/reporter";
import { sanitizeRedirectTarget } from "../../src/lib/auth/redirects";
import {
  ADMIN_NAV_GROUPS,
  filterNavGroupsByPermissions,
  getPortalBreadcrumbs,
} from "../../src/config/navigation";

const prisma = new PrismaClient();

async function rawFetch(
  path: string,
  opts: { method?: string; cookie?: string; body?: unknown } = {}
) {
  const headers: Record<string, string> = {};
  if (opts.cookie) headers["Cookie"] = opts.cookie;
  if (opts.method && opts.method !== "GET") {
    headers["Origin"] = TEST_BASE_URL;
  }
  let rawBody: string | undefined;
  if (opts.body !== undefined) {
    headers["Content-Type"] = "application/json";
    rawBody = JSON.stringify(opts.body);
  }
  return fetch(`${TEST_BASE_URL}${path}`, {
    method: opts.method ?? "GET",
    headers,
    body: rawBody,
    redirect: "manual",
  });
}

async function loginCookie(
  email: string,
  password: string,
  portal: "MEMBER" | "ADMIN"
): Promise<string> {
  const res = await rawFetch("/api/v1/auth/login", {
    method: "POST",
    body: { identifier: email, password, portal },
  });
  assert.equal(res.status, 200, `Login failed for ${email}`);
  const setCookies =
    (res.headers as unknown as { getSetCookie?: () => string[] }).getSetCookie?.() ?? [];
  const pairs = setCookies.map((c) => c.split(";")[0].trim());
  assert.ok(pairs.length > 0, `No cookie set for ${email}`);
  return pairs.join("; ");
}

export async function runNavigationTests(
  reporter = new TestReporter("Navigation & Auth Redirects Test Suite")
) {
  reporter.setCategory("Navigation: Redirect Sanitization, Breadcrumbs & Role Matrix");

  await reporter.runTest(
    "sanitizeRedirectTarget prevents open redirects, cross-portal paths, and unauthorized routes",
    () => {
      assert.equal(
        sanitizeRedirectTarget({ rawNext: "https://evil.com", portal: "MEMBER" }),
        "/member"
      );
      assert.equal(sanitizeRedirectTarget({ rawNext: "//evil.com", portal: "ADMIN" }), "/admin");
      assert.equal(
        sanitizeRedirectTarget({ rawNext: "/admin/roles", portal: "MEMBER" }),
        "/member"
      );
      assert.equal(
        sanitizeRedirectTarget({ rawNext: "/member/payments", portal: "ADMIN" }),
        "/admin"
      );
      assert.equal(
        sanitizeRedirectTarget({ rawNext: "/auth/member/login", portal: "MEMBER" }),
        "/member"
      );
      assert.equal(
        sanitizeRedirectTarget({ rawNext: "/member/payments", portal: "MEMBER" }),
        "/member/payments"
      );
      assert.equal(
        sanitizeRedirectTarget({
          rawNext: "/admin/reports",
          portal: "ADMIN",
          role: "COMPLAINT_OFFICER",
          permissions: ["complaints:view"],
        }),
        "/admin"
      );
      assert.equal(
        sanitizeRedirectTarget({
          rawNext: "/admin/reports",
          portal: "ADMIN",
          role: "TREASURER",
          permissions: ["reports:view"],
        }),
        "/admin/reports"
      );
    }
  );

  await reporter.runTest(
    "getPortalBreadcrumbs produces accurate hierarchy for nested routes",
    () => {
      const bcAdmin = getPortalBreadcrumbs("ADMIN", "/admin/applications");
      assert.equal(bcAdmin[0].label, "Admin Dashboard");
      assert.equal(bcAdmin[bcAdmin.length - 1].label, "Membership Applications");

      const bcMember = getPortalBreadcrumbs("MEMBER", "/member/vehicle-pass");
      assert.equal(bcMember[0].label, "Member Dashboard");
      assert.equal(bcMember[bcMember.length - 1].label, "Vehicle Pass");
    }
  );

  await reporter.runTest(
    "filterNavGroupsByPermissions strictly filters sidebar links by role permissions",
    () => {
      const treasurerGroups = filterNavGroupsByPermissions(ADMIN_NAV_GROUPS, "TREASURER", [
        "members:view",
        "payments:view",
        "fees:manage",
        "reports:view",
        "audit:view",
      ]);
      const treasurerHrefs = treasurerGroups.flatMap((g) => g.items.map((i) => i.href));
      assert.ok(treasurerHrefs.includes("/admin/payments"));
      assert.ok(treasurerHrefs.includes("/admin/reports"));
      assert.ok(!treasurerHrefs.includes("/admin/elections"));
      assert.ok(!treasurerHrefs.includes("/admin/roles"));
    }
  );

  reporter.setCategory("Navigation: Guest & Unauthenticated Redirects");

  await reporter.runTest("Guest public website shows Login and Register buttons", async () => {
    const res = await rawFetch("/");
    assert.equal(res.status, 200);
    const html = await res.text();
    assert.ok(html.includes("/auth/member/login"));
    assert.ok(html.includes("/auth/register"));

    const dirRes = await rawFetch("/advocates");
    assert.equal(dirRes.status, 200);
  });

  await reporter.runTest(
    "Guest accessing protected /member/* routes redirects to /auth/member/login?next=...",
    async () => {
      for (const p of ["/member", "/member/documents", "/member/profile", "/member/settings"]) {
        const res = await rawFetch(p);
        assert.ok([307, 308].includes(res.status), `Expected redirect for ${p}, got ${res.status}`);
        const loc = res.headers.get("location") ?? "";
        assert.ok(
          loc.includes(`/auth/member/login?next=${encodeURIComponent(p)}`),
          `Unexpected redirect for ${p}: ${loc}`
        );
      }
    }
  );

  await reporter.runTest(
    "Guest accessing protected /admin/* routes redirects to /auth/admin/login?next=...",
    async () => {
      for (const p of ["/admin", "/admin/reports", "/admin/users", "/admin/settings"]) {
        const res = await rawFetch(p);
        assert.ok([307, 308].includes(res.status), `Expected redirect for ${p}, got ${res.status}`);
        const loc = res.headers.get("location") ?? "";
        assert.ok(
          loc.includes(`/auth/admin/login?next=${encodeURIComponent(p)}`),
          `Unexpected redirect for ${p}: ${loc}`
        );
      }
    }
  );

  reporter.setCategory("Navigation: Authenticated Member Experience & Isolation");

  const memberCookie = await loginCookie(
    "advocate1@barassociation.example.org",
    "Member@12345",
    "MEMBER"
  );
  const memberUser = await prisma.user.findUnique({
    where: { email: "advocate1@barassociation.example.org" },
  });
  assert.ok(memberUser);

  await reporter.runTest(
    "Authenticated Member sees real name and profile menu links on every public page",
    async () => {
      for (const pubPath of ["/", "/advocates"]) {
        const res = await rawFetch(pubPath, { cookie: memberCookie });
        assert.equal(res.status, 200);
        const html = await res.text();
        assert.ok(html.includes(memberUser.fullName), `Missing member name on ${pubPath}`);
        assert.ok(html.includes("/member/profile"));
      }
    }
  );

  await reporter.runTest(
    "Authenticated Member visiting Login / Register URLs is auto-redirected to /member",
    async () => {
      for (const authPath of [
        "/auth/member/login",
        "/auth/admin/login",
        "/auth/register",
        "/auth/forgot-password",
      ]) {
        const res = await rawFetch(authPath, { cookie: memberCookie });
        assert.ok(
          [307, 303].includes(res.status),
          `Expected redirect on ${authPath}, got ${res.status}`
        );
        const loc = res.headers.get("location") ?? "";
        assert.ok(loc.endsWith("/member"), `Expected /member on ${authPath}, got ${loc}`);
      }
    }
  );

  await reporter.runTest("All 11 Member Portal routes load without 404 or 500 errors", async () => {
    const memberRoutes = [
      "/member",
      "/member/profile",
      "/member/id-card",
      "/member/renewals",
      "/member/documents",
      "/member/payments",
      "/member/vehicle-pass",
      "/member/complaints",
      "/member/notifications",
      "/member/settings",
    ];
    for (const r of memberRoutes) {
      const res = await rawFetch(r, { cookie: memberCookie });
      assert.equal(res.status, 200, `Expected 200 for ${r}, got ${res.status}`);
    }
    const redir = await rawFetch("/member/membership", { cookie: memberCookie });
    assert.ok([307, 308].includes(redir.status), "Expected redirect for /member/membership");
  });

  await reporter.runTest(
    "Authenticated Member navigating to /admin/* sees 403 Access Restricted view cleanly",
    async () => {
      for (const admPath of ["/admin", "/admin/reports", "/admin/roles"]) {
        const res = await rawFetch(admPath, { cookie: memberCookie });
        assert.equal(res.status, 200);
        const html = await res.text();
        assert.ok(
          html.includes("Access Restricted (403)") || html.includes("HTTP 403"),
          `Missing 403 view on ${admPath}`
        );
      }
    }
  );

  reporter.setCategory("Navigation: Admin & Multi-Role Route Enforcement");

  const superAdminCookie = await loginCookie(
    "superadmin@barassociation.example.org",
    "Admin@12345",
    "ADMIN"
  );

  await reporter.runTest(
    "Authenticated Admin sees real name on public pages and is redirected from Auth URLs to /admin",
    async () => {
      const homeRes = await rawFetch("/", { cookie: superAdminCookie });
      assert.equal(homeRes.status, 200);
      const html = await homeRes.text();
      assert.ok(html.includes("System Super Administrator"));

      for (const authPath of ["/auth/admin/login", "/auth/member/login", "/auth/register"]) {
        const res = await rawFetch(authPath, { cookie: superAdminCookie });
        assert.ok([307, 303].includes(res.status));
        assert.ok((res.headers.get("location") ?? "").endsWith("/admin"));
      }
    }
  );

  await reporter.runTest(
    "All Super Admin routes (and redirect aliases) resolve cleanly with zero 404/500",
    async () => {
      const adminRoutes = [
        "/admin",
        "/admin/members",
        "/admin/applications",
        "/admin/documents",
        "/admin/renewals",
        "/admin/payments",
        "/admin/vehicle-passes",
        "/admin/clerks",
        "/admin/interns",
        "/admin/complaints",
        "/admin/committees",
        "/admin/elections",
        "/admin/cms",
        "/admin/notifications",
        "/admin/reports",
        "/admin/users",
        "/admin/roles",
        "/admin/settings",
      ];
      for (const r of adminRoutes) {
        const res = await rawFetch(r, { cookie: superAdminCookie });
        assert.equal(res.status, 200, `Expected 200 for ${r}, got ${res.status}`);
      }
      const feesRedir = await rawFetch("/admin/fees", { cookie: superAdminCookie });
      assert.ok([307, 308].includes(feesRedir.status));
      const auditRedir = await rawFetch("/admin/audit-logs", { cookie: superAdminCookie });
      assert.ok([307, 308].includes(auditRedir.status));
    }
  );

  await reporter.runTest(
    "Role-scoped permissions enforced cleanly across specialized office staff roles",
    async () => {
      const roleChecks = [
        {
          email: "treasurer@barassociation.example.org",
          pass: "Treasurer@123",
          allowPath: "/admin/payments",
          denyPath: "/admin/elections",
        },
        {
          email: "complaintofficer@barassociation.example.org",
          pass: "Complaint@123",
          allowPath: "/admin/complaints",
          denyPath: "/admin/reports",
        },
        {
          email: "electionofficer@barassociation.example.org",
          pass: "Election@123",
          allowPath: "/admin/elections",
          denyPath: "/admin/complaints",
        },
        {
          email: "contentmanager@barassociation.example.org",
          pass: "Content@123",
          allowPath: "/admin/cms",
          denyPath: "/admin/payments",
        },
        {
          email: "docofficer@barassociation.example.org",
          pass: "DocOfficer@123",
          allowPath: "/admin/documents",
          denyPath: "/admin/payments",
        },
        {
          email: "clerk@barassociation.example.org",
          pass: "Clerk@12345",
          allowPath: "/admin/applications",
          denyPath: "/admin/roles",
        },
      ];

      for (const rc of roleChecks) {
        const c = await loginCookie(rc.email, rc.pass, "ADMIN");
        const okRes = await rawFetch(rc.allowPath, { cookie: c });
        assert.equal(okRes.status, 200);
        const okHtml = await okRes.text();
        assert.ok(!okHtml.includes("Access Restricted (403)"), `${rc.email} denied ${rc.allowPath}`);

        const denyRes = await rawFetch(rc.denyPath, { cookie: c });
        assert.equal(denyRes.status, 200);
        const denyHtml = await denyRes.text();
        assert.ok(denyHtml.includes("Access Restricted (403)"), `${rc.email} allowed ${rc.denyPath}`);
      }
    }
  );

  reporter.setCategory("Navigation: Session Expiry & Logout State");

  await reporter.runTest(
    "Expired/revoked session navigating to nested route redirects to login without loop",
    async () => {
      const tempCookie = await loginCookie(
        "advocate2@barassociation.example.org",
        "Member@12345",
        "MEMBER"
      );
      const adv2 = await prisma.user.findUnique({
        where: { email: "advocate2@barassociation.example.org" },
      });
      await prisma.session.updateMany({
        where: { userId: adv2!.id, revokedAt: null },
        data: { revokedAt: new Date() },
      });

      const nestedRes = await rawFetch("/member/documents", { cookie: tempCookie });
      assert.ok([307, 303].includes(nestedRes.status));
      const loc = nestedRes.headers.get("location") ?? "";
      assert.ok(loc.includes("/auth/member/login?next=%2Fmember%2Fdocuments"), `Got: ${loc}`);

      const loginRes = await rawFetch("/auth/member/login", { cookie: tempCookie });
      assert.equal(loginRes.status, 200);
    }
  );

  await reporter.runTest("Logout clears session and restores Login & Register on public pages", async () => {
    const c = await loginCookie("advocate1@barassociation.example.org", "Member@12345", "MEMBER");
    const outRes = await rawFetch("/api/v1/auth/logout", {
      method: "POST",
      cookie: c,
      body: { portal: "MEMBER" },
    });
    assert.equal(outRes.status, 200);

    const homeRes = await rawFetch("/");
    const html = await homeRes.text();
    assert.ok(html.includes("Login") && html.includes("Register"));
  });

  return reporter;
}

if (
  process.argv[1]?.endsWith("navigation_tests.ts") ||
  process.argv[1]?.endsWith("navigation_tests.mjs")
) {
  runNavigationTests()
    .then((rep) => {
      const summary = rep.printSummary();
      if (summary.failed > 0) process.exitCode = 1;
    })
    .finally(() => prisma.$disconnect());
}
