import assert from "node:assert/strict";
import { PrismaClient } from "@prisma/client";
import {
  getAdminClient,
  getMemberClient,
  getPublicClient,
  getSuperAdminClient,
} from "../helpers/client";
import { generateTestVehiclePassPayload, randomSuffix } from "../helpers/fixtures";
import { TestReporter } from "../helpers/reporter";

const prisma = new PrismaClient();

export async function runApiIntegrationTests(
  reporter = new TestReporter("API Integration Test Suite")
) {
  const pub = getPublicClient();
  const member = await getMemberClient(2);
  const admin = await getAdminClient();
  const superAdmin = await getSuperAdminClient();

  // 1. Public Advocate Directory API
  reporter.setCategory("API: Public Endpoints");

  await reporter.runTest("GET /api/v1/public/advocates returns sanitized directory with pagination", async () => {
    const res = await pub.req("/api/v1/public/advocates?page=1&pageSize=5");
    assert.equal(res.status, 200);
    assert.ok(res.data?.success);
    const items = res.data?.data?.items || res.data?.data;
    assert.ok(Array.isArray(items), "Must return advocates array");
    // Privacy check: Ensure sensitive fields are never exposed publicly
    if (items.length > 0) {
      assert.equal(items[0].passwordHash, undefined, "passwordHash must never be exposed in public API");
      assert.equal(items[0].email, undefined, "Personal email must not be exposed in public directory");
      assert.equal(items[0].mobile, undefined, "Personal mobile must not be exposed in public directory");
    }
  });

  await reporter.runTest("GET /api/v1/public/cms returns active notices, circulars and events", async () => {
    const res = await pub.req("/api/v1/public/cms");
    assert.equal(res.status, 200);
    assert.ok(res.data?.success);
  });

  await reporter.runTest("GET /api/v1/public/verify validates official digital membership tokens", async () => {
    // Find an active ID card token
    const card = await prisma.membershipIdCard.findFirst({
      where: { status: "ACTIVE" },
      select: { verificationToken: true },
    });

    if (card?.verificationToken) {
      const res = await pub.req(`/api/v1/public/verify?type=member&token=${card.verificationToken}`);
      assert.equal(res.status, 200);
      assert.equal(res.data?.data?.verified, true, "Valid token must report verified: true");
    }

    // Invalid token failure scenario
    const badRes = await pub.req("/api/v1/public/verify?type=member&token=invalid_unregistered_token_999");
    assert.equal(badRes.status, 200);
    assert.equal(badRes.data?.data?.verified, false, "Invalid token must report verified: false");
  });

  // 2. Campus Services APIs (Vehicle Passes, Clerks, Interns)
  reporter.setCategory("API: Campus Services");

  let vehiclePassId = "";

  await reporter.runTest("Member applies for vehicle pass via POST /api/v1/member/vehicle-passes", async () => {
    const payload = generateTestVehiclePassPayload();
    const res = await member.req("/api/v1/member/vehicle-passes", {
      method: "POST",
      body: payload,
    });
    assert.ok([200, 201].includes(res.status));
    vehiclePassId = res.data?.data?.id;
    assert.ok(vehiclePassId);
  });

  await reporter.runTest("Admin approves vehicle pass via PATCH /api/v1/admin/vehicle-passes/[id]", async () => {
    if (!vehiclePassId) return;
    const res = await admin.req(`/api/v1/admin/vehicle-passes/${vehiclePassId}`, {
      method: "PATCH",
      body: {
        status: "APPROVED",
        reviewRemarks: "Vehicle registration certificate verified.",
      },
    });
    assert.equal(res.status, 200);
  });

  // 3. Elections & Nominations Management
  reporter.setCategory("API: Elections Management");

  await reporter.runTest("Admin retrieves scheduled elections list via /api/v1/admin/elections", async () => {
    const res = await admin.req("/api/v1/admin/elections");
    assert.equal(res.status, 200);
    assert.ok(Array.isArray(res.data?.data) || Array.isArray(res.data?.data?.elections));
  });

  // 4. System Settings & Audit Logs
  reporter.setCategory("API: Governance & Audit Logs");

  await reporter.runTest("Super Admin accesses immutable system audit log ledger with filters", async () => {
    const res = await superAdmin.req("/api/v1/admin/audit-logs?take=10");
    assert.equal(res.status, 200);
    const logs = res.data?.data?.logs || res.data?.data?.items || res.data?.data;
    assert.ok(Array.isArray(logs), "Must return audit logs array");
  });

  await reporter.runTest("Super Admin queries global system settings via /api/v1/admin/settings", async () => {
    const res = await superAdmin.req("/api/v1/admin/settings");
    assert.equal(res.status, 200);
  });

  // 5. Explicitly Skipped and Blocked Test Scenarios
  reporter.setCategory("External Integrations & Hardware Gates");

  await reporter.runTest(
    "WhatsApp Business Cloud API direct message dispatch (External Integration)",
    async () => {},
    {
      skipReason:
        "External WhatsApp Cloud API credentials not configured in local environment; simulated via in-app fallback channel.",
    }
  );

  await reporter.runTest(
    "SMS Telecom Gateway DLT template delivery (External Integration)",
    async () => {},
    {
      skipReason:
        "DLT-approved telecom provider credentials (SMS_PROVIDER=console) in local development mode.",
    }
  );

  await reporter.runTest(
    "Production Banking Card 3D-Secure 2FA OTP Challenge (Interactive Hardware Gate)",
    async () => {},
    {
      blockedReason:
        "Production credit/debit card 3D-Secure 2FA verification requires external cardholder biometric/SMS OTP approval; automated suite safely diverts to Razorpay Sandbox HMAC verification.",
    }
  );

  return reporter;
}

if (process.argv[1]?.endsWith("api_integration_tests.ts") || process.argv[1]?.endsWith("api_integration_tests.mjs")) {
  runApiIntegrationTests().then((rep) => rep.printSummary()).finally(() => prisma.$disconnect());
}
