import assert from "node:assert/strict";

const BASE_URL = process.env.TEST_BASE_URL || "http://localhost:3000";

let adminCookie = "";
let memberCookie = "";
let regularUserCookie = "";
let testMemberId = "";

async function login(email, password, portal = "ADMIN") {
  const res = await fetch(`${BASE_URL}/api/v1/auth/login`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ identifier: email, password, portal }),
  });
  const json = await res.json();
  if (!res.ok || !json.success) {
    throw new Error(`Login failed for ${email}: ${JSON.stringify(json)}`);
  }
  const cookies = res.headers.getSetCookie ? res.headers.getSetCookie() : [];
  const rawSetCookie = res.headers.get("set-cookie");
  const cookieHeader = cookies.length > 0 
    ? cookies.map((c) => c.split(";")[0]).join("; ")
    : (rawSetCookie ? rawSetCookie.split(";")[0] : "");
  if (!cookieHeader) {
    throw new Error(`Session cookie not returned for ${email}`);
  }
  return {
    cookie: cookieHeader,
    user: json.data?.user,
    member: json.data?.member,
  };
}

async function request(path, options = {}) {
  const headers = {
    "Content-Type": "application/json",
    ...(options.cookie ? { Cookie: options.cookie } : {}),
    ...(options.headers || {}),
  };
  const res = await fetch(`${BASE_URL}${path}`, {
    ...options,
    headers,
  });
  const text = await res.text();
  let json;
  try {
    json = JSON.parse(text);
  } catch {
    json = { raw: text };
  }
  return { status: res.status, headers: res.headers, json };
}

let passedTests = 0;
let totalTests = 0;

function report(name, ok, details = "") {
  totalTests++;
  if (ok) {
    passedTests++;
    console.log(`  ✓ [PASS] ${name}${details ? ` (${details})` : ""}`);
  } else {
    console.error(`  ✗ [FAIL] ${name}: ${details}`);
    throw new Error(`Test failed: ${name} -> ${details}`);
  }
}

async function runTests() {
  console.log("=== BAMS Advanced Search & Filtering Integration Test Suite ===");

  // 1. Authenticate actors
  console.log("\n[Setup] Authenticating test actors...");
  const adminAuth = await login("superadmin@barassociation.example.org", "Admin@12345", "ADMIN");
  adminCookie = adminAuth.cookie;
  report("Super Admin authentication", Boolean(adminCookie));

  // Find a member login
  const memberAuth = await login("advocate1@barassociation.example.org", "Member@12345", "MEMBER");
  memberCookie = memberAuth.cookie;
  testMemberId = memberAuth.member?.id || memberAuth.user?.memberId;
  report("Member authentication", Boolean(memberCookie), `memberId: ${testMemberId}`);

  // Module 1: Member Management
  console.log("\n--- Module 1: Member Management Search & Filtering ---");
  {
    // Retrieve sample member name to search
    const sampleRes = await request("/api/v1/admin/members?pageSize=1", { cookie: adminCookie });
    const sampleMember = sampleRes.json.data?.[0];
    const searchTerm = sampleMember ? sampleMember.fullName.split(" ")[0] : "Advocate";

    // Search by name
    const res1 = await request(`/api/v1/admin/members?q=${encodeURIComponent(searchTerm)}`, { cookie: adminCookie });
    report("Member search by name", res1.status === 200 && res1.json.data.length > 0, `query: "${searchTerm}", found ${res1.json.data?.length}`);

    // Combined filters: status & category
    const res2 = await request("/api/v1/admin/members?status=ACTIVE&category=ORDINARY", { cookie: adminCookie });
    report("Member combined filters (status=ACTIVE, category=ORDINARY)", res2.status === 200 && Array.isArray(res2.json.data));

    // Date range filter
    const res3 = await request("/api/v1/admin/members?startDate=2020-01-01&endDate=2030-12-31", { cookie: adminCookie });
    report("Member date range filter", res3.status === 200 && Array.isArray(res3.json.data));

    // Sorting
    const res4 = await request("/api/v1/admin/members?sortBy=fullName&sortOrder=asc", { cookie: adminCookie });
    report("Member sorting by fullName asc", res4.status === 200 && res4.json.meta?.total !== undefined);

    // Pagination
    const res5 = await request("/api/v1/admin/members?page=1&pageSize=5", { cookie: adminCookie });
    report("Member pagination meta", res5.status === 200 && res5.json.meta?.pageSize === 5);
  }

  // Module 2: Membership Applications
  console.log("\n--- Module 2: Membership Applications Search & Filtering ---");
  {
    // Multi-field search
    const res1 = await request("/api/v1/admin/applications?q=APP", { cookie: adminCookie });
    report("Applications search by number/keyword", res1.status === 200 && res1.json.meta?.total !== undefined);

    // Combined status filter
    const res2 = await request("/api/v1/admin/applications?status=PENDING", { cookie: adminCookie });
    report("Applications status filter (PENDING)", res2.status === 200 && res2.json.meta?.total !== undefined);

    // Date range filter
    const res3 = await request("/api/v1/admin/applications?startDate=2024-01-01&endDate=2027-12-31", { cookie: adminCookie });
    report("Applications date range filter", res3.status === 200);

    // Sorting & pagination
    const res4 = await request("/api/v1/admin/applications?sortBy=createdAt&sortOrder=desc&page=1&pageSize=5", { cookie: adminCookie });
    report("Applications sorting & pagination", res4.status === 200 && res4.json.meta?.pageSize === 5);
  }

  // Module 3: Document Verification
  console.log("\n--- Module 3: Document Verification Search & Filtering ---");
  {
    // Multi-field search
    const res1 = await request("/api/v1/admin/documents?q=pdf", { cookie: adminCookie });
    report("Documents search by keyword/filename", res1.status === 200 && res1.json.meta?.total !== undefined);

    // Combined filters
    const res2 = await request("/api/v1/admin/documents?verificationStatus=VERIFIED", { cookie: adminCookie });
    report("Documents verification status filter", res2.status === 200 && res2.json.meta?.total !== undefined);

    // Date range filter
    const res3 = await request("/api/v1/admin/documents?startDate=2024-01-01&endDate=2027-12-31", { cookie: adminCookie });
    report("Documents date range filter", res3.status === 200);

    // Sorting & Pagination
    const res4 = await request("/api/v1/admin/documents?sortBy=createdAt&sortOrder=desc&page=1&pageSize=10", { cookie: adminCookie });
    report("Documents sorting & pagination meta", res4.status === 200 && res4.json.meta?.pageSize === 10);
  }

  // Module 4: Payments
  console.log("\n--- Module 4: Financial Payments Search & Filtering ---");
  {
    // Multi-field search
    const res1 = await request("/api/v1/admin/payments?q=PAY", { cookie: adminCookie });
    report("Payments search by reference / gateway ID", res1.status === 200 && res1.json.meta?.total !== undefined);

    // Combined filters: status & paymentMode
    const res2 = await request("/api/v1/admin/payments?status=CAPTURED&paymentMode=CASH", { cookie: adminCookie });
    report("Payments combined filters (status=CAPTURED, mode=CASH)", res2.status === 200);

    // Amount range
    const res3 = await request("/api/v1/admin/payments?minAmount=100&maxAmount=50000", { cookie: adminCookie });
    report("Payments amount range filter (100 - 50000)", res3.status === 200);

    // Date range
    const res4 = await request("/api/v1/admin/payments?startDate=2024-01-01&endDate=2027-12-31", { cookie: adminCookie });
    report("Payments date range filter", res4.status === 200);

    // Sorting & pagination
    const res5 = await request("/api/v1/admin/payments?sortBy=amount&sortOrder=desc&page=1&pageSize=5", { cookie: adminCookie });
    report("Payments sort by amount desc & pagination", res5.status === 200 && res5.json.meta?.pageSize === 5);
  }

  // Module 5: Receipts
  console.log("\n--- Module 5: Receipts Search & Filtering ---");
  {
    // Admin view all receipts with search
    const res1 = await request("/api/v1/receipts?q=REC", { cookie: adminCookie });
    report("Receipts admin multi-field search", res1.status === 200 && res1.json.meta?.total !== undefined);

    // Date range & sorting
    const res2 = await request("/api/v1/receipts?startDate=2024-01-01&endDate=2027-12-31&sortBy=issuedAt&sortOrder=desc", { cookie: adminCookie });
    report("Receipts date range and sorting", res2.status === 200);

    // Member view own receipts (tenant isolation)
    const res3 = await request("/api/v1/receipts", { cookie: memberCookie });
    report("Receipts member view (tenant isolation)", res3.status === 200 && Array.isArray(res3.json.data));
    if (res3.json.data.length > 0) {
      const allBelong = res3.json.data.every((r) => r.memberId === testMemberId);
      report("Receipts member tenant check (only own receipts returned)", allBelong);
    }
  }

  // Module 6: Vehicle Passes
  console.log("\n--- Module 6: Vehicle Passes Search & Filtering ---");
  {
    // Admin search
    const res1 = await request("/api/v1/admin/vehicle-passes?q=DL", { cookie: adminCookie });
    report("Vehicle passes admin search", res1.status === 200 && res1.json.meta?.total !== undefined);

    // Combined filter: status & vehicleType
    const res2 = await request("/api/v1/admin/vehicle-passes?status=PENDING&vehicleType=FOUR_WHEELER", { cookie: adminCookie });
    report("Vehicle passes combined filters", res2.status === 200);

    // Date range & sorting
    const res3 = await request("/api/v1/admin/vehicle-passes?startDate=2024-01-01&endDate=2027-12-31&sortBy=createdAt&sortOrder=desc", { cookie: adminCookie });
    report("Vehicle passes date range and sorting", res3.status === 200);

    // Member vehicle passes endpoint
    const res4 = await request("/api/v1/member/vehicle-passes", { cookie: memberCookie });
    report("Vehicle passes member endpoint", res4.status === 200 && res4.json.meta?.total !== undefined);
  }

  // Module 7: Clerk & Intern Registrations
  console.log("\n--- Module 7: Clerk & Intern Registrations Search & Filtering ---");
  {
    // Clerks search & filter
    const resClerk = await request("/api/v1/admin/clerks?q=Ram&status=APPROVED", { cookie: adminCookie });
    report("Clerks search and status filter", resClerk.status === 200 && resClerk.json.meta?.total !== undefined);

    const resClerkSort = await request("/api/v1/admin/clerks?sortBy=createdAt&sortOrder=desc&page=1&pageSize=5", { cookie: adminCookie });
    report("Clerks sorting and pagination", resClerkSort.status === 200 && resClerkSort.json.meta?.pageSize === 5);

    // Interns search & filter
    const resIntern = await request("/api/v1/admin/interns?q=Law&status=APPROVED", { cookie: adminCookie });
    report("Interns search and status filter", resIntern.status === 200 && resIntern.json.meta?.total !== undefined);

    const resInternSort = await request("/api/v1/admin/interns?sortBy=createdAt&sortOrder=desc&page=1&pageSize=5", { cookie: adminCookie });
    report("Interns sorting and pagination", resInternSort.status === 200 && resInternSort.json.meta?.pageSize === 5);
  }

  // Module 8: Complaints
  console.log("\n--- Module 8: Grievances & Complaints Search & Filtering ---");
  {
    // Admin complaints search
    const res1 = await request("/api/v1/admin/complaints?q=CMP", { cookie: adminCookie });
    report("Complaints admin search", res1.status === 200 && res1.json.meta?.total !== undefined);

    // Combined filters: status & priority
    const res2 = await request("/api/v1/admin/complaints?status=SUBMITTED&priority=HIGH", { cookie: adminCookie });
    report("Complaints combined filters (status=SUBMITTED, priority=HIGH)", res2.status === 200);

    // Date range & sorting
    const res3 = await request("/api/v1/admin/complaints?startDate=2024-01-01&endDate=2027-12-31&sortBy=priority&sortOrder=desc", { cookie: adminCookie });
    report("Complaints date range & sorting", res3.status === 200);

    // Member complaints endpoint with tenant isolation
    const res4 = await request("/api/v1/member/complaints", { cookie: memberCookie });
    report("Complaints member tenant endpoint", res4.status === 200 && res4.json.meta?.total !== undefined);
  }

  // Module 9: Committees
  console.log("\n--- Module 9: Committees Search & Filtering ---");
  {
    // Search
    const res1 = await request("/api/v1/admin/committees?q=Governing", { cookie: adminCookie });
    report("Committees search by title / designation", res1.status === 200 && res1.json.meta?.total !== undefined);

    // Filter by sessionType & isCurrent
    const res2 = await request("/api/v1/admin/committees?sessionType=GOVERNING&isCurrent=true", { cookie: adminCookie });
    report("Committees filter (sessionType=GOVERNING, isCurrent=true)", res2.status === 200);

    // Date range & sorting & pagination
    const res3 = await request("/api/v1/admin/committees?sortBy=startDate&sortOrder=desc&page=1&pageSize=10", { cookie: adminCookie });
    report("Committees sorting & pagination meta", res3.status === 200 && res3.json.meta?.pageSize === 10);
  }

  // Module 10: Elections
  console.log("\n--- Module 10: Elections Search & Filtering ---");
  {
    // Search
    const res1 = await request("/api/v1/admin/elections?q=Annual", { cookie: adminCookie });
    report("Elections search by title", res1.status === 200 && res1.json.meta?.total !== undefined);

    // Filter by status & sessionYear
    const res2 = await request("/api/v1/admin/elections?status=SCHEDULED", { cookie: adminCookie });
    report("Elections status filter", res2.status === 200);

    // Sorting & pagination
    const res3 = await request("/api/v1/admin/elections?sortBy=createdAt&sortOrder=desc&page=1&pageSize=5", { cookie: adminCookie });
    report("Elections sorting & pagination meta", res3.status === 200 && res3.json.meta?.pageSize === 5);
  }

  // Module 11: News & Notices (CMS)
  console.log("\n--- Module 11: News and Notices Search & Filtering ---");
  {
    // News search, status filter, date range, sorting
    const resNews = await request("/api/v1/admin/cms/news?q=Bar&status=PUBLISHED&sortBy=publishedAt&sortOrder=desc", { cookie: adminCookie });
    report("News search, status filter & sorting", resNews.status === 200 && resNews.json.meta?.total !== undefined);

    // Notices search, noticeType, isPinned, sorting
    const resNotices = await request("/api/v1/admin/cms/notices?q=Notice&noticeType=NOTICE&isPinned=true&sortBy=createdAt&sortOrder=desc", { cookie: adminCookie });
    report("Notices search, noticeType, isPinned filter & sorting", resNotices.status === 200 && resNotices.json.meta?.total !== undefined);
  }

  // Module 12: RBAC Authorization & Security Verification
  console.log("\n--- Module 12: RBAC Security & Unauthorized Search Block ---");
  {
    // Unauthenticated user -> must fail (401 or 403)
    const resNoAuth = await request("/api/v1/admin/members");
    report("Unauthenticated search blocked on /api/v1/admin/members", resNoAuth.status === 401 || resNoAuth.status === 403, `HTTP ${resNoAuth.status}`);

    const resNoAuthApps = await request("/api/v1/admin/applications");
    report("Unauthenticated search blocked on /api/v1/admin/applications", resNoAuthApps.status === 401 || resNoAuthApps.status === 403, `HTTP ${resNoAuthApps.status}`);

    // Member role attempting admin search endpoint -> must be 403 Forbidden
    const resMemberAdminMembers = await request("/api/v1/admin/members", { cookie: memberCookie });
    report("Member role forbidden from admin member search", resMemberAdminMembers.status === 403, `HTTP ${resMemberAdminMembers.status}`);

    const resMemberAdminPayments = await request("/api/v1/admin/payments", { cookie: memberCookie });
    report("Member role forbidden from admin payments search", resMemberAdminPayments.status === 403, `HTTP ${resMemberAdminPayments.status}`);

    const resMemberAdminDocs = await request("/api/v1/admin/documents", { cookie: memberCookie });
    report("Member role forbidden from admin documents search", resMemberAdminDocs.status === 403, `HTTP ${resMemberAdminDocs.status}`);

    const resMemberAdminPasses = await request("/api/v1/admin/vehicle-passes", { cookie: memberCookie });
    report("Member role forbidden from admin vehicle passes search", resMemberAdminPasses.status === 403, `HTTP ${resMemberAdminPasses.status}`);

    const resMemberAdminElections = await request("/api/v1/admin/elections", { cookie: memberCookie });
    report("Member role forbidden from admin elections search", resMemberAdminElections.status === 403, `HTTP ${resMemberAdminElections.status}`);
  }

  console.log(`\n======================================================`);
  console.log(`Test Execution Finished: ${passedTests}/${totalTests} Passed (${Math.round((passedTests / totalTests) * 100)}%)`);
  console.log(`======================================================`);
}

runTests().catch((err) => {
  console.error("FATAL TEST FAILURE:", err);
  process.exit(1);
});
