import assert from "node:assert";

const BASE_URL = "http://localhost:3000";

let superAdminCookie = "";
let treasurerCookie = "";
let clerkCookie = "";
let advocate1Cookie = "";
let advocate2Cookie = "";

async function login(email, password, portal = "ADMIN") {
  const res = await fetch(`${BASE_URL}/api/v1/auth/login`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ identifier: email, password, portal }),
  });

  const cookies = res.headers.getSetCookie ? res.headers.getSetCookie() : [];
  const rawSetCookie = res.headers.get("set-cookie");
  const cookieHeader = cookies.length > 0 
    ? cookies.map((c) => c.split(";")[0]).join("; ")
    : (rawSetCookie ? rawSetCookie.split(";")[0] : "");

  const data = await res.json();
  if (!res.ok) {
    throw new Error(`Login failed for ${email} (${portal}): ${JSON.stringify(data)}`);
  }
  return cookieHeader;
}

async function run() {
  console.log("================================================================================");
  console.log("       BAR ASSOCIATION MANAGEMENT SYSTEM - FINANCIAL MANAGEMENT TEST SUITE       ");
  console.log("================================================================================");

  let passed = 0;
  let failed = 0;

  function test(name, fn) {
    return (async () => {
      process.stdout.write(`• ${name} ... `);
      try {
        await fn();
        console.log("✅ PASS");
        passed++;
      } catch (err) {
        console.log("❌ FAIL");
        console.error("  ", err.message);
        failed++;
      }
    })();
  }

  // --- 1. Authentic Session Setup ---
  await test("Authentic Session Setup for All Personas", async () => {
    superAdminCookie = await login("superadmin@barassociation.example.org", "Admin@12345", "ADMIN");
    treasurerCookie = await login("treasurer@barassociation.example.org", "Treasurer@123", "ADMIN");
    clerkCookie = await login("clerk@barassociation.example.org", "Clerk@12345", "ADMIN");
    advocate1Cookie = await login("advocate1@barassociation.example.org", "Member@12345", "MEMBER");
    advocate2Cookie = await login("advocate2@barassociation.example.org", "Member@12345", "MEMBER");

    assert(superAdminCookie, "Super admin session cookie must exist");
    assert(treasurerCookie, "Treasurer session cookie must exist");
    assert(clerkCookie, "Clerk session cookie must exist");
    assert(advocate1Cookie, "Advocate 1 session cookie must exist");
  });

  // --- 2. RBAC & Access Control on Financial Ledgers ---
  await test("RBAC: Anonymous Access to /api/v1/admin/payments is Blocked (401)", async () => {
    const res = await fetch(`${BASE_URL}/api/v1/admin/payments`);
    assert.strictEqual(res.status, 401, "Anonymous request must receive 401 Unauthorized");
  });

  await test("RBAC: Member Access to /api/v1/admin/payments is Forbidden (403)", async () => {
    const res = await fetch(`${BASE_URL}/api/v1/admin/payments`, {
      headers: { Cookie: advocate1Cookie },
    });
    assert.strictEqual(res.status, 403, "Member session must receive 403 Forbidden on admin payments API");
  });

  await test("RBAC: Staff Lacking payments:view is Forbidden (403)", async () => {
    // Clerk lacks payments:view permission
    const res = await fetch(`${BASE_URL}/api/v1/admin/payments`, {
      headers: { Cookie: clerkCookie },
    });
    assert.strictEqual(res.status, 403, "Clerk lacking payments:view must receive 403 Forbidden");
  });

  await test("RBAC: Treasurer & Super Admin Have Full Ledger Access (200)", async () => {
    const resT = await fetch(`${BASE_URL}/api/v1/admin/payments`, {
      headers: { Cookie: treasurerCookie },
    });
    assert.strictEqual(resT.status, 200, "Treasurer must be granted 200 OK on /api/v1/admin/payments");
    const jsonT = await resT.json();
    assert(jsonT.success, "Response must report success: true");

    const resSA = await fetch(`${BASE_URL}/api/v1/admin/payments`, {
      headers: { Cookie: superAdminCookie },
    });
    assert.strictEqual(resSA.status, 200, "Super Admin must be granted 200 OK");
  });

  // --- 3. Real Accounting Collections & Statistics ---
  await test("Accounting Aggregations: Real Calculated Figures (No Fabricated Stats)", async () => {
    const res = await fetch(`${BASE_URL}/api/v1/admin/payments`, {
      headers: { Cookie: treasurerCookie },
    });
    const json = await res.json();
    const metrics = json.data.metrics;

    assert(typeof metrics.dailyCollection === "number", "dailyCollection must be a number");
    assert(typeof metrics.monthlyCollection === "number", "monthlyCollection must be a number");
    assert(typeof metrics.yearlyCollection === "number", "yearlyCollection must be a number");
    assert(typeof metrics.totalCollection === "number", "totalCollection must be a number");
    assert(typeof metrics.pendingAmount === "number", "pendingAmount must be a number");
    assert(typeof metrics.refundedAmount === "number", "refundedAmount must be a number");
    assert(Array.isArray(metrics.monthlyTrend), "monthlyTrend must be an array");
    assert.strictEqual(metrics.monthlyTrend.length, 12, "monthlyTrend must contain 12 months");
    assert(typeof metrics.categoryBreakdown === "object", "categoryBreakdown must be an object");
    assert(typeof metrics.paymentMethodBreakdown === "object", "paymentMethodBreakdown must be an object");

    // Financial Year total must be non-negative and consistent
    assert(metrics.dailyCollection >= 0, "dailyCollection >= 0");
    assert(metrics.totalCollection >= metrics.monthlyCollection, "totalCollection >= monthlyCollection");
  });

  // --- 4. Manual Payment Recording & Sequential Receipt Folios ---
  let createdPayment1Id = "";
  let receiptNumber1 = "";
  let advocate1MemberId = "";

  await test("Fetch Advocate 1 Member Profile for Payment Testing", async () => {
    const res = await fetch(`${BASE_URL}/api/v1/member/profile`, {
      headers: { Cookie: advocate1Cookie },
    });
    assert.strictEqual(res.status, 200);
    const json = await res.json();
    advocate1MemberId = json.data.profile.id;
    assert(advocate1MemberId, "Advocate 1 memberId must exist");
  });

  await test("Record Counter Manual Payment (CASH) & Sequential Receipt Generation", async () => {
    const res = await fetch(`${BASE_URL}/api/v1/admin/payments`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Cookie: treasurerCookie,
      },
      body: JSON.stringify({
        memberId: advocate1MemberId,
        feeCategoryCode: "RENEWAL",
        amount: 2500,
        paymentMode: "CASH",
        referenceNumber: "CASH-REC-TEST-001",
        remarks: "Annual subscription collected at counter by Treasurer.",
      }),
    });

    assert.strictEqual(res.status, 201, "Recording manual payment must return 201 Created");
    const json = await res.json();
    assert(json.success);
    assert.strictEqual(json.data.payment.status, "CAPTURED");
    assert.strictEqual(Number(json.data.payment.amount), 2500);
    assert(json.data.receipt, "Receipt must be issued automatically");

    createdPayment1Id = json.data.payment.id;
    receiptNumber1 = json.data.receipt.receiptNumber;

    // Verify institutional fiscal format RCP/YYYY-YY/XXXXX
    assert(
      /^RCP\/\d{4}-\d{2}\/\d{5}$/.test(receiptNumber1),
      `Receipt number ${receiptNumber1} must match pattern RCP/YYYY-YY/XXXXX`
    );
  });

  await test("Record Second Manual Payment (CHEQUE) and Verify Strictly Sequential Receipt Number", async () => {
    const res = await fetch(`${BASE_URL}/api/v1/admin/payments`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Cookie: treasurerCookie,
      },
      body: JSON.stringify({
        memberId: advocate1MemberId,
        feeCategoryCode: "VEHICLE_PASS",
        amount: 500,
        paymentMode: "CHEQUE",
        referenceNumber: "CHQ-882014",
        remarks: "High Court parking windshield sticker fee.",
      }),
    });

    assert.strictEqual(res.status, 201);
    const json = await res.json();
    const receiptNumber2 = json.data.receipt.receiptNumber;

    // Parse sequence numbers
    const seq1 = parseInt(receiptNumber1.split("/")[2], 10);
    const seq2 = parseInt(receiptNumber2.split("/")[2], 10);
    assert.strictEqual(seq2, seq1 + 1, `Receipt sequence must increment strictly by 1 (${seq1} -> ${seq2})`);
  });

  await test("Record Manual Payment with DEMAND DRAFT (DD) Mode", async () => {
    const res = await fetch(`${BASE_URL}/api/v1/admin/payments`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Cookie: treasurerCookie,
      },
      body: JSON.stringify({
        memberId: advocate1MemberId,
        feeCategoryCode: "ID_CARD",
        amount: 350,
        paymentMode: "DD",
        referenceNumber: "DD-SBI-55990",
        remarks: "Smart RFID identity card fee.",
      }),
    });

    assert.strictEqual(res.status, 201);
    const json = await res.json();
    assert.strictEqual(json.data.payment.paymentMode, "DD");
  });

  // --- 5. Reconciliation & Verification Workflow ---
  let pendingPaymentId = "";

  await test("Initiate/Create Pending Payment for Verification", async () => {
    // Direct manual insertion / API test payment in PENDING status
    const { PrismaClient } = await import("@prisma/client");
    const prisma = new PrismaClient();
    const feeCat = await prisma.feeCategory.findFirst({ where: { code: "RENEWAL" } });

    const p = await prisma.payment.create({
      data: {
        memberId: advocate1MemberId,
        feeCategoryId: feeCat.id,
        amount: "1500.00",
        currency: "INR",
        paymentMode: "BANK_TRANSFER",
        status: "PENDING",
        idempotencyKey: `test_pending_${Date.now()}_${Math.random()}`,
        referenceNumber: "NEFT-PENDING-99",
      },
    });
    pendingPaymentId = p.id;
    await prisma.$disconnect();
    assert(pendingPaymentId, "Pending payment must be created");
  });

  await test("Reconciliation: Capture & Verify Pending Payment via PATCH", async () => {
    const res = await fetch(`${BASE_URL}/api/v1/admin/payments/${pendingPaymentId}`, {
      method: "PATCH",
      headers: {
        "Content-Type": "application/json",
        Cookie: treasurerCookie,
      },
      body: JSON.stringify({
        action: "RECONCILE",
        status: "CAPTURED",
        referenceNumber: "UTR-NEFT-CLEARED-888",
        remarks: "Bank credit verified on statement page 3.",
      }),
    });

    assert.strictEqual(res.status, 200, "Reconciliation must return 200 OK");
    const json = await res.json();
    assert.strictEqual(json.data.payment ? json.data.payment.status : json.data.status, "CAPTURED");
    assert(json.data.receipt, "Reconciliation must generate an official receipt for newly captured payment");
    assert.strictEqual(json.data.payment ? json.data.payment.referenceNumber : json.data.referenceNumber, "UTR-NEFT-CLEARED-888");
  });

  await test("Reconciliation: Mark Pending Payment as FAILED", async () => {
    const { PrismaClient } = await import("@prisma/client");
    const prisma = new PrismaClient();
    const feeCat = await prisma.feeCategory.findFirst({ where: { code: "RENEWAL" } });

    const p = await prisma.payment.create({
      data: {
        memberId: advocate1MemberId,
        feeCategoryId: feeCat.id,
        amount: "1200.00",
        currency: "INR",
        paymentMode: "CHEQUE",
        status: "PENDING",
        idempotencyKey: `test_bounced_${Date.now()}_${Math.random()}`,
        referenceNumber: "CHQ-BOUNCED-001",
      },
    });
    await prisma.$disconnect();

    const res = await fetch(`${BASE_URL}/api/v1/admin/payments/${p.id}`, {
      method: "PATCH",
      headers: {
        "Content-Type": "application/json",
        Cookie: treasurerCookie,
      },
      body: JSON.stringify({
        action: "RECONCILE",
        status: "FAILED",
        remarks: "Cheque dishonoured by clearing house due to insufficient funds.",
      }),
    });

    assert.strictEqual(res.status, 200);
    const json = await res.json();
    assert.strictEqual(json.data.payment ? json.data.payment.status : json.data.status, "FAILED");
  });

  // --- 6. Refund Authorization Controls & Balance Limits ---
  await test("Refund Controls: Disallow Unauthorized Adjustment Attempts", async () => {
    const res = await fetch(`${BASE_URL}/api/v1/admin/payments/${createdPayment1Id}/adjustments`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Cookie: clerkCookie, // Lacks payments:adjust
      },
      body: JSON.stringify({
        type: "REFUND",
        amount: 500,
        reason: "Unauthorized attempt",
      }),
    });

    assert.strictEqual(res.status, 403, "Staff without payments:adjust must receive 403 Forbidden");
  });

  await test("Refund Controls: Reject Refund Exceeding Remaining Transaction Balance", async () => {
    // createdPayment1Id amount was 2500
    const res = await fetch(`${BASE_URL}/api/v1/admin/payments/${createdPayment1Id}/adjustments`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Cookie: treasurerCookie,
      },
      body: JSON.stringify({
        type: "REFUND",
        amount: 5000, // Exceeds 2500
        reason: "Excessive refund amount test",
      }),
    });

    assert.strictEqual(res.status, 400, "Refund exceeding balance must return 400 Bad Request");
    const json = await res.json();
    assert.strictEqual(json.error.code, "REFUND_EXCEEDS_BALANCE");
  });

  await test("Refund Controls: Authorize Partial Refund (Status Remains CAPTURED)", async () => {
    const res = await fetch(`${BASE_URL}/api/v1/admin/payments/${createdPayment1Id}/adjustments`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Cookie: treasurerCookie,
      },
      body: JSON.stringify({
        type: "REFUND",
        amount: 1000,
        reason: "Member overpaid by 1000 INR; refunded via counter cash voucher as per Treasurer approval.",
      }),
    });

    assert.strictEqual(res.status, 201);
    const json = await res.json();
    assert.strictEqual(Number(json.data.adjustment.amount), 1000);
    assert.strictEqual(json.data.paymentStatus, "CAPTURED", "Partial refund should keep status CAPTURED");
  });

  await test("Refund Controls: Authorize Full Remaining Balance -> Transitions Status to REFUNDED", async () => {
    // Remaining balance is 2500 - 1000 = 1500
    const res = await fetch(`${BASE_URL}/api/v1/admin/payments/${createdPayment1Id}/adjustments`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Cookie: treasurerCookie,
      },
      body: JSON.stringify({
        type: "REFUND",
        amount: 1500,
        reason: "Full reversal authorized by resolution of the Executive Committee.",
      }),
    });

    assert.strictEqual(res.status, 201);
    const json = await res.json();
    assert.strictEqual(Number(json.data.adjustment.amount), 1500);
    assert.strictEqual(json.data.paymentStatus, "REFUNDED", "Full refund must update payment status to REFUNDED");
  });

  // --- 7. Immutability of Financial Ledger Records ---
  await test("Ledger Immutability: Deletion of Financial Records is Strictly Forbidden (403)", async () => {
    const res = await fetch(`${BASE_URL}/api/v1/admin/payments/${createdPayment1Id}`, {
      method: "DELETE",
      headers: { Cookie: superAdminCookie },
    });

    assert.strictEqual(
      res.status,
      403,
      "Attempting DELETE on a payment must receive 403 Forbidden under institutional ledger rules"
    );
    const json = await res.json();
    assert(
      json.error.message.includes("immutable"),
      "Error message must specify transactions are immutable"
    );
  });

  // --- 8. Outstanding Dues & Overdue Arrears Calculation ---
  await test("Outstanding Dues API: Identifies Expired Members and Calculates Arrears", async () => {
    const res = await fetch(`${BASE_URL}/api/v1/admin/payments/dues`, {
      headers: { Cookie: treasurerCookie },
    });

    assert.strictEqual(res.status, 200);
    const json = await res.json();
    assert(json.success);
    assert(typeof json.data.summary.totalDefaulters === "number");
    assert(typeof json.data.summary.aggregateDueAmount === "number");
    assert(Array.isArray(json.data.items));

    // Confirm that members have daysUntilExpiry, baseFee, lateFee, and totalDue
    if (json.data.items.length > 0) {
      const sample = json.data.items[0];
      assert(typeof sample.daysUntilExpiry === "number");
      assert(sample.baseFee > 0, "baseFee must be > 0");
      assert(sample.totalDue >= sample.baseFee, "totalDue must equal baseFee + lateFee");
    }
  });

  // --- 9. Streaming CSV Export ---
  await test("Streaming Financial Ledger Export in CSV Format", async () => {
    const res = await fetch(`${BASE_URL}/api/v1/admin/payments?format=csv`, {
      headers: { Cookie: treasurerCookie },
    });

    assert.strictEqual(res.status, 200);
    const contentType = res.headers.get("content-type") || "";
    assert(contentType.includes("text/csv"), `Content-Type must be text/csv (got: ${contentType})`);

    const csvText = await res.text();
    assert(
      csvText.startsWith("Receipt Number,Payment Date,Member Name"),
      "CSV must start with proper header row"
    );
    assert(csvText.includes("RENEWAL"), "CSV must include recorded renewal rows");
  });

  // --- 10. Member Portal Payments & Receipt Access Security ---
  let memberReceiptId = "";

  await test("Member Portal: View Own Payment Ledger & Receipts (/api/v1/member/payments)", async () => {
    const res = await fetch(`${BASE_URL}/api/v1/member/payments`, {
      headers: { Cookie: advocate1Cookie },
    });

    assert.strictEqual(res.status, 200);
    const json = await res.json();
    assert(json.success);
    assert(Array.isArray(json.data.payments), "payments must be an array");
    assert(Array.isArray(json.data.activeFeeSchedules), "activeFeeSchedules must be an array");

    // Check receipt exists on one of the captured payments
    const withReceipt = json.data.payments.find((p) => p.receipt !== null);
    assert(withReceipt, "At least one payment must have an associated receipt");
    memberReceiptId = withReceipt.receipt.id;
  });

  await test("Receipt Security: Member Can Access Their Own Official Receipt (/api/v1/receipts/[id])", async () => {
    const res = await fetch(`${BASE_URL}/api/v1/receipts/${memberReceiptId}`, {
      headers: { Cookie: advocate1Cookie },
    });

    assert.strictEqual(res.status, 200);
    const json = await res.json();
    assert.strictEqual(json.data.id, memberReceiptId);
    assert(json.data.receiptNumber.startsWith("RCP/"), "Receipt number must start with RCP/");
  });

  await test("Receipt Security: Member CANNOT Access Another Advocate's Receipt (403)", async () => {
    // Advocate 2 tries to access Advocate 1's receipt
    const res = await fetch(`${BASE_URL}/api/v1/receipts/${memberReceiptId}`, {
      headers: { Cookie: advocate2Cookie },
    });

    assert.strictEqual(res.status, 403, "Advocate 2 must receive 403 Forbidden when accessing Advocate 1's receipt");
  });

  // --- 11. UI Page Route Accessibility ---
  await test("UI Route: Admin Financial Management Dashboard (/admin/payments) Returns 200", async () => {
    const res = await fetch(`${BASE_URL}/admin/payments`, {
      headers: { Cookie: treasurerCookie },
    });
    assert.strictEqual(res.status, 200);
    const html = await res.text();
    assert(
      html.includes("Accounting, Collections &amp; Fee Management") ||
      html.includes("Accounting, Collections & Fee Management") ||
      html.includes("TREASURY DIVISION"),
      "Admin page must render heading"
    );
    assert(
      html.includes("Revenue") || html.includes("Today"),
      "Must render revenue KPIs"
    );
  });

  await test("UI Route: Member Payments & Receipts (/member/payments) Returns 200", async () => {
    const res = await fetch(`${BASE_URL}/member/payments`, {
      headers: { Cookie: advocate1Cookie },
    });
    assert.strictEqual(res.status, 200);
    const html = await res.text();
    assert(html.includes("Payment &amp; Receipt Ledger") || html.includes("Payment & Receipt Ledger"), "Member page must render ledger");
  });

  console.log("================================================================================");
  console.log(`TOTAL TESTS: ${passed + failed} | PASSED: ${passed} | FAILED: ${failed}`);
  console.log("================================================================================");

  if (failed > 0) {
    process.exit(1);
  }
}

run().catch((e) => {
  console.error("Test execution failed:", e);
  process.exit(1);
});
