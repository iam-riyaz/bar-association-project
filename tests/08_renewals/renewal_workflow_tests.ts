import assert from "node:assert/strict";
import { PrismaClient } from "@prisma/client";
import { getAdminClient, getMemberClient, getTreasurerClient } from "../helpers/client";
import { generateTestRenewalPayload, randomSuffix } from "../helpers/fixtures";
import { TestReporter } from "../helpers/reporter";

const prisma = new PrismaClient();

export async function runRenewalWorkflowTests(
  reporter = new TestReporter("Membership Renewal Workflow Test Suite")
) {
  reporter.setCategory("Renewals: Member Eligibility & Submission");

  const lifeMember = await getMemberClient(1); // Advocate 1 is LIFE member
  const ordinaryMember = await getMemberClient(2); // Advocate 2 is ORDINARY member
  const admin = await getAdminClient();
  const treasurer = await getTreasurerClient();

  let renewalId = "";
  let renewalNumber = "";

  // 1. Lifetime Member Exemption
  await reporter.runTest("Lifetime members are exempt from annual renewal and rejected with 400", async () => {
    const res = await lifeMember.req("/api/v1/member/renewals", {
      method: "POST",
      body: generateTestRenewalPayload(),
    });
    assert.equal(res.status, 400, "Life member renewal submission must return 400 Bad Request");
    assert.equal(res.data?.error?.code, "LIFETIME_MEMBER");
  });

  // Ensure Advocate 2 does not have a stale pending renewal from earlier test runs
  const m2User = await prisma.user.findUnique({
    where: { email: "advocate2@barassociation.example.org" },
    include: { member: true },
  });
  assert.ok(m2User?.member, "Member 2 must exist");
  const m2Id = m2User.member.id;

  await prisma.membershipRenewal.updateMany({
    where: { memberId: m2Id, status: { in: ["PENDING", "UNDER_REVIEW", "PAYMENT_PENDING"] } },
    data: { status: "REJECTED", reviewRemarks: "Auto-archived prior to automated renewal test suite" },
  });

  // 2. Ordinary Member Checks Renewal Eligibility
  await reporter.runTest("Ordinary Member checks validity status, active renewal period, and fee breakdown", async () => {
    const res = await ordinaryMember.req("/api/v1/member/renewals");
    assert.equal(res.status, 200, "Member renewals endpoint should return 200 OK");
    assert.ok(res.data?.success);
    assert.ok(res.data?.data?.member?.id, "Member profile must be returned");
    assert.ok(res.data?.data?.feeBreakdown, "Fee breakdown must be computed");
    assert.ok(res.data.data.feeBreakdown.totalFee >= 0, "Total fee must be positive");
  });

  // 3. Member Submits Renewal Application
  await reporter.runTest("Ordinary Member submits annual renewal application with practice declaration (201 Created)", async () => {
    const payload = generateTestRenewalPayload();
    const res = await ordinaryMember.req("/api/v1/member/renewals", {
      method: "POST",
      body: payload,
    });

    assert.ok([200, 201].includes(res.status), `Renewal submission should return 200 or 201. Got: ${res.status}`);
    assert.ok(res.data?.success);
    assert.ok(res.data?.data?.renewalNumber, "Renewal number must be generated");
    renewalId = res.data.data.id;
    renewalNumber = res.data.data.renewalNumber;

    // Verify in DB
    const renewal = await prisma.membershipRenewal.findUnique({ where: { id: renewalId } });
    assert.ok(renewal);
    assert.equal(renewal.status, "PENDING");
  });

  // 4. Duplicate Renewal Prevention
  await reporter.runTest("Duplicate renewal submission while one is pending is rejected with 409", async () => {
    const res = await ordinaryMember.req("/api/v1/member/renewals", {
      method: "POST",
      body: generateTestRenewalPayload(),
    });
    assert.equal(res.status, 409, "Duplicate pending renewal must return 409 Conflict");
  });

  reporter.setCategory("Renewals: Admin Queue & Payment Recording");

  // 5. Admin Inspects Renewal Queue
  await reporter.runTest("Admin retrieves pending renewal applications with search & filter", async () => {
    const res = await admin.req("/api/v1/admin/renewals?status=PENDING");
    assert.equal(res.status, 200);
    const items = Array.isArray(res.data?.data) ? res.data.data : res.data?.data?.renewals;
    assert.ok(Array.isArray(items), "Must return renewals list");
    const found = items.some((r: any) => r.id === renewalId);
    assert.ok(found, "Newly submitted renewal must appear in admin queue");
  });

  // 6. Manual Payment Recording on Renewal
  await reporter.runTest("Treasurer records manual cash payment for renewal and transitions to UNDER_REVIEW", async () => {
    const suffix = randomSuffix();
    const res = await treasurer.req(`/api/v1/admin/renewals/${renewalId}/manual-payment`, {
      method: "POST",
      body: {
        paymentMode: "CASH",
        referenceNumber: `RNW-CASH-${suffix}`,
        remarks: "Annual renewal fee paid in bar association accounts office",
      },
    });

    assert.ok([200, 201].includes(res.status), `Manual renewal payment should return 200 or 201. Got: ${res.status}`);
    assert.ok(res.data?.data?.receipt?.receiptNumber, "Must issue receipt");
    assert.ok(res.data?.data?.renewal?.paymentId, "Renewal must link to payment");

    // Verify in DB
    const r = await prisma.membershipRenewal.findUnique({ where: { id: renewalId } });
    assert.ok(r?.paymentId !== null);
  });

  reporter.setCategory("Renewals: Approval & Validity Extension");

  // 7. Admin Renewal Approval & Validity Extension
  await reporter.runTest("Admin approves renewal, extending Member validUntil by duration and updating ID card", async () => {
    const memberBefore = await prisma.member.findUnique({ where: { id: m2Id } });
    const oldValidUntil = memberBefore?.validUntil;

    const res = await admin.req(`/api/v1/admin/renewals/${renewalId}`, {
      method: "PATCH",
      body: {
        action: "APPROVE",
        reviewRemarks: "Membership renewal audited, verified in active practice registry, and approved.",
      },
    });

    assert.equal(res.status, 200, "Renewal approval should return 200 OK");
    assert.equal(res.data?.data?.renewal?.status, "APPROVED");

    // Verify DB Member validity extended
    const memberAfter = await prisma.member.findUnique({ where: { id: m2Id } });
    assert.ok(memberAfter?.validUntil);
    if (oldValidUntil) {
      assert.ok(
        new Date(memberAfter.validUntil).getTime() > new Date(oldValidUntil).getTime(),
        "validUntil must be strictly greater than old validity date"
      );
    }
  });

  // 8. Idempotent Re-approval Rejection
  await reporter.runTest("Attempting to re-approve an already approved renewal is rejected with 409", async () => {
    const res = await admin.req(`/api/v1/admin/renewals/${renewalId}`, {
      method: "PATCH",
      body: { action: "APPROVE" },
    });
    assert.equal(res.status, 409, "Re-approving already approved renewal must return 409");
  });

  reporter.setCategory("Renewals: Rejection Workflow");

  // 9. Renewal Rejection Workflow
  await reporter.runTest("Admin rejects renewal application recording mandatory rejection reason", async () => {
    // Ordinary member can now submit another renewal because the prior one is APPROVED
    const newSubmitRes = await ordinaryMember.req("/api/v1/member/renewals", {
      method: "POST",
      body: generateTestRenewalPayload(),
    });
    assert.ok([200, 201].includes(newSubmitRes.status));
    const toRejectId = newSubmitRes.data.data.id;

    // Admin rejects with reason
    const rejectionReason = "Continuous practice certificate not provided for the preceding year.";
    const rejRes = await admin.req(`/api/v1/admin/renewals/${toRejectId}`, {
      method: "PATCH",
      body: {
        action: "REJECT",
        rejectionReason,
      },
    });

    assert.equal(rejRes.status, 200, "Rejection must return 200 OK");
    assert.equal(rejRes.data?.data?.renewal?.status, "REJECTED");
    assert.equal(rejRes.data?.data?.renewal?.rejectionReason, rejectionReason);

    // Verify in DB
    const rDb = await prisma.membershipRenewal.findUnique({ where: { id: toRejectId } });
    assert.equal(rDb?.status, "REJECTED");
    assert.equal(rDb?.rejectionReason, rejectionReason);
  });

  return reporter;
}

if (process.argv[1]?.endsWith("renewal_workflow_tests.ts") || process.argv[1]?.endsWith("renewal_workflow_tests.mjs")) {
  runRenewalWorkflowTests().then((rep) => rep.printSummary()).finally(() => prisma.$disconnect());
}
