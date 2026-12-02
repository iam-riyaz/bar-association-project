import assert from "node:assert/strict";
import { PrismaClient } from "@prisma/client";
import { getMemberClient, getPublicClient, getTreasurerClient } from "../helpers/client";
import {
  computeSandboxPaymentSignature,
  computeSandboxWebhookSignature,
  randomSuffix,
} from "../helpers/fixtures";
import { TestReporter } from "../helpers/reporter";

const prisma = new PrismaClient();

export async function runPaymentWorkflowTests(
  reporter = new TestReporter("Payment Gateway & Financial Workflow Test Suite")
) {
  reporter.setCategory("Payments: Sandbox Order & Signature Verification");

  const member = await getMemberClient(1);
  const treasurer = await getTreasurerClient();
  const pub = getPublicClient();

  let sandboxOrderId = "";
  let sandboxPaymentDbId = "";
  let verifiedReceiptId = "";

  // 1. Online Order Creation
  await reporter.runTest("Member generates Razorpay sandbox payment order for renewal fee", async () => {
    const res = await member.req("/api/v1/member/payments/order", {
      method: "POST",
      body: {
        feeCategoryCode: "RENEWAL",
        remarks: "Annual membership renewal fee payment test",
      },
    });

    assert.ok([200, 201].includes(res.status), `Payment order creation should return 200 or 201. Got: ${res.status}`);
    assert.ok(res.data?.success);
    const orderData = res.data.data;
    const pmt = orderData.payment || orderData;
    assert.ok(pmt.gatewayOrderId, "Order must contain gatewayOrderId");
    sandboxOrderId = pmt.gatewayOrderId;
    sandboxPaymentDbId = pmt.id;

    // Verify in database: status is INITIATED or PENDING
    const payment = await prisma.payment.findUnique({ where: { id: sandboxPaymentDbId } });
    assert.ok(payment);
    assert.ok(["INITIATED", "PENDING"].includes(payment.status));
  });

  // 2. Valid Sandbox Signature Verification
  await reporter.runTest("Payment verifies successfully with authentic HMAC-SHA256 signature and issues receipt", async () => {
    const validPaymentId = `pay_sandbox_${randomSuffix()}`;
    const validSignature = computeSandboxPaymentSignature(sandboxOrderId, validPaymentId);

    const res = await member.req("/api/v1/member/payments/verify", {
      method: "POST",
      body: {
        gatewayOrderId: sandboxOrderId,
        gatewayPaymentId: validPaymentId,
        gatewaySignature: validSignature,
      },
    });

    assert.equal(res.status, 200, "Valid signature verification must return 200 OK");
    assert.equal(res.data?.data?.payment?.status, "CAPTURED");
    assert.ok(res.data?.data?.receipt?.receiptNumber, "Must issue receipt with receiptNumber");
    verifiedReceiptId = res.data.data.receipt.id;

    // Verify in DB
    const payment = await prisma.payment.findUnique({ where: { id: sandboxPaymentDbId } });
    assert.equal(payment?.status, "CAPTURED");
    assert.equal(payment?.gatewayPaymentId, validPaymentId);
    assert.ok(payment?.paidAt !== null);
  });

  // 3. Signature Tampering Failure Scenario (on a separate payment order)
  await reporter.runTest("Signature verification fails with 400 when tampered signature provided", async () => {
    // Create a new order to test tampering
    const orderRes = await member.req("/api/v1/member/payments/order", {
      method: "POST",
      body: { feeCategoryCode: "RENEWAL" },
    });
    assert.ok([200, 201].includes(orderRes.status));
    const tamperedOrderId = orderRes.data.data.payment?.gatewayOrderId || orderRes.data.data.gatewayOrderId;

    const fakePaymentId = `pay_fake_${randomSuffix()}`;
    const badSignature = "tampered_fake_signature_hex_digest_1234567890abcdef";

    const res = await member.req("/api/v1/member/payments/verify", {
      method: "POST",
      body: {
        gatewayOrderId: tamperedOrderId,
        gatewayPaymentId: fakePaymentId,
        gatewaySignature: badSignature,
      },
    });

    assert.equal(res.status, 400, "Tampered payment signature must be rejected with 400");
  });

  // 4. Idempotent Payment Verification
  await reporter.runTest("Re-verifying captured payment returns existing receipt without duplicate creation", async () => {
    const payment = await prisma.payment.findUnique({ where: { id: sandboxPaymentDbId } });
    const res = await member.req("/api/v1/member/payments/verify", {
      method: "POST",
      body: {
        gatewayOrderId: sandboxOrderId,
        gatewayPaymentId: payment!.gatewayPaymentId!,
        gatewaySignature: payment!.gatewaySignature!,
      },
    });

    assert.equal(res.status, 200);
    assert.equal(res.data?.data?.idempotent, true, "Must flag response as idempotent");
    assert.equal(res.data?.data?.receipt?.id, verifiedReceiptId, "Must return the identical receipt ID");
  });

  reporter.setCategory("Payments: Webhooks & Signature Verification");

  // 5. Webhook Rejection with Forged Signature
  await reporter.runTest("POST /api/v1/webhooks/razorpay rejects untrusted webhook with 401", async () => {
    const fakePayload = JSON.stringify({ event: "payment.captured" });
    const res = await pub.req("/api/v1/webhooks/razorpay", {
      method: "POST",
      rawBody: fakePayload,
      headers: {
        "x-razorpay-signature": "forged_unauthorized_signature",
        "Content-Type": "application/json",
      },
    });
    assert.equal(res.status, 401, "Forged webhook signature must be rejected with 401");
  });

  // 6. Webhook Acceptance with Legitimate Signature
  await reporter.runTest("POST /api/v1/webhooks/razorpay accepts properly signed webhook payload", async () => {
    // Generate a fresh payment order
    const orderRes = await member.req("/api/v1/member/payments/order", {
      method: "POST",
      body: { feeCategoryCode: "RENEWAL" },
    });
    assert.ok([200, 201].includes(orderRes.status));
    const orderId = orderRes.data.data.payment?.gatewayOrderId || orderRes.data.data.gatewayOrderId;
    const webhookPaymentId = `pay_wh_${randomSuffix()}`;

    const webhookBody = JSON.stringify({
      event: "payment.captured",
      payload: {
        payment: {
          entity: {
            id: webhookPaymentId,
            order_id: orderId,
            status: "captured",
          },
        },
      },
    });

    const validSignature = computeSandboxWebhookSignature(webhookBody);
    const res = await pub.req("/api/v1/webhooks/razorpay", {
      method: "POST",
      rawBody: webhookBody,
      headers: {
        "x-razorpay-signature": validSignature,
        "Content-Type": "application/json",
      },
    });

    assert.equal(res.status, 200, "Valid webhook signature must return 200 OK");
  });

  reporter.setCategory("Payments: Manual Ledger & Receipt Generation");

  let manualReceiptId = "";
  let manualPaymentId = "";

  // 7. Manual Payment by Treasurer
  await reporter.runTest("Treasurer records manual cash payment and generates sequential receipt", async () => {
    // Find active member
    const m = await prisma.member.findFirst({ where: { status: "ACTIVE", deletedAt: null } });
    assert.ok(m, "Active member must exist");

    const suffix = randomSuffix();
    const res = await treasurer.req("/api/v1/admin/payments", {
      method: "POST",
      body: {
        memberId: m.id,
        feeCategoryCode: "VEHICLE_PASS",
        amount: 500,
        paymentMode: "CASH",
        referenceNumber: `CASH-REC-${suffix}`,
        remarks: "Annual sticker four-wheeler pass fee",
      },
    });

    assert.ok([200, 201].includes(res.status), `Manual payment should return 200 or 201. Got: ${res.status}`);
    assert.equal(res.data?.data?.payment?.status, "CAPTURED");
    assert.equal(res.data?.data?.payment?.paymentMode, "CASH");
    assert.ok(res.data?.data?.receipt?.receiptNumber);
    manualReceiptId = res.data.data.receipt.id;
    manualPaymentId = res.data.data.payment.id;
  });

  // 8. Receipt Detail Verification
  await reporter.runTest("GET /api/v1/receipts/[id] delivers complete financial snapshot", async () => {
    const res = await treasurer.req(`/api/v1/receipts/${manualReceiptId}`);
    assert.equal(res.status, 200);
    assert.ok(
      res.data?.data?.receiptNumber?.startsWith("RCP/"),
      `Receipt number must start with RCP/. Got: ${res.data?.data?.receiptNumber}`
    );
    assert.equal(Number(res.data.data.amount), 500);
    assert.equal(res.data.data.payment?.feeCategory?.code, "VEHICLE_PASS");
  });

  reporter.setCategory("Payments: Financial Adjustments & Refunds");

  // 9. Payment Refund / Adjustment
  await reporter.runTest("Treasurer processes partial refund/adjustment with audit justification", async () => {
    const res = await treasurer.req(`/api/v1/admin/payments/${manualPaymentId}/adjustments`, {
      method: "POST",
      body: {
        type: "REFUND",
        amount: 200,
        reason: "Vehicle pass cancelled before issuance due to advocate transfer.",
      },
    });

    assert.ok([200, 201].includes(res.status), `Refund adjustment must return 200 or 201. Got: ${res.status}`);
    assert.equal(res.data?.data?.adjustment?.type, "REFUND");
    assert.equal(Number(res.data?.data?.adjustment?.amount), 200);

    // Verify DB adjustment record
    const adj = await prisma.paymentAdjustment.findFirst({ where: { paymentId: manualPaymentId } });
    assert.ok(adj);
    assert.equal(adj.type, "REFUND");
  });

  return reporter;
}

if (process.argv[1]?.endsWith("payment_workflow_tests.ts") || process.argv[1]?.endsWith("payment_workflow_tests.mjs")) {
  runPaymentWorkflowTests().then((rep) => rep.printSummary()).finally(() => prisma.$disconnect());
}
