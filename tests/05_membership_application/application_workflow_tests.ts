import assert from "node:assert/strict";
import { PrismaClient } from "@prisma/client";
import { getAdminClient, getPublicClient } from "../helpers/client";
import {
  generateTestApplicationPayload,
  generateInvalidApplicationPayload,
  randomSuffix,
} from "../helpers/fixtures";
import { TestReporter } from "../helpers/reporter";

const prisma = new PrismaClient();

export async function runApplicationWorkflowTests(
  reporter = new TestReporter("Application & Approval Workflow Test Suite")
) {
  reporter.setCategory("Applications: Submission & Public Tracking");

  const pub = getPublicClient();
  const admin = await getAdminClient();

  let submittedAppNumber = "";
  let submittedAppEmail = "";
  let submittedAppId = "";

  // 1. Valid Application Submission
  await reporter.runTest("Public candidate successfully submits membership application (201)", async () => {
    const payload = generateTestApplicationPayload();
    submittedAppEmail = payload.email;

    const res = await pub.req("/api/v1/public/applications", {
      method: "POST",
      body: payload,
    });

    assert.equal(res.status, 201, "Valid application should return 201 Created");
    assert.ok(res.data?.success, "Response should indicate success");
    assert.ok(res.data?.data?.applicationNumber, "Must generate application number");
    submittedAppNumber = res.data.data.applicationNumber;

    // Verify record in database
    const dbRecord = await prisma.membershipApplication.findFirst({
      where: { applicationNumber: submittedAppNumber },
    });
    assert.ok(dbRecord, "Record must exist in database");
    assert.equal(dbRecord.status, "PENDING", "Initial application status must be PENDING");
    submittedAppId = dbRecord.id;
  });

  // 2. Public Tracking Endpoint
  await reporter.runTest("Public candidate can track application status using applicationNumber and email", async () => {
    const res = await pub.req(
      `/api/v1/public/applications?applicationNumber=${submittedAppNumber}&email=${encodeURIComponent(
        submittedAppEmail
      )}`
    );
    assert.equal(res.status, 200, "Tracking query must return 200 OK");
    assert.equal(res.data?.data?.applicationNumber, submittedAppNumber);
    assert.equal(res.data?.data?.status, "PENDING");
  });

  // 3. Form Validation Failure Scenario
  await reporter.runTest("Application submission fails with 400 when invalid/missing fields provided", async () => {
    const badPayload = generateInvalidApplicationPayload();
    const res = await pub.req("/api/v1/public/applications", {
      method: "POST",
      body: badPayload,
    });
    assert.equal(res.status, 400, "Invalid payload must return 400 Bad Request");
  });

  // 4. Duplicate Application Prevention Scenario
  await reporter.runTest("Duplicate application with identical email or enrollment number is rejected", async () => {
    const duplicatePayload = generateTestApplicationPayload();
    duplicatePayload.email = submittedAppEmail; // duplicate email!

    const res = await pub.req("/api/v1/public/applications", {
      method: "POST",
      body: duplicatePayload,
    });
    assert.ok([400, 409].includes(res.status), `Duplicate email must be rejected with 400/409. Got: ${res.status}`);
  });

  reporter.setCategory("Applications: Admin Review & Scrutiny");

  // 5. Admin applications list
  await reporter.runTest("Admin can query pending applications with pagination and filters", async () => {
    const res = await admin.req("/api/v1/admin/applications?status=PENDING");
    assert.equal(res.status, 200);
    const items = Array.isArray(res.data?.data) ? res.data.data : res.data?.data?.items;
    assert.ok(Array.isArray(items), "Must return items array");
    const found = items.some((app: any) => app.id === submittedAppId);
    assert.ok(found, "Newly submitted application must be listed in admin pending queue");
  });

  reporter.setCategory("Applications: Approval Lifecycle & Member Provisioning");

  // 6. Approval Lifecycle
  await reporter.runTest("Admin approves application, provisioning User, Member, ID Card & History records", async () => {
    const approveRes = await admin.req(`/api/v1/admin/applications/${submittedAppId}`, {
      method: "PATCH",
      body: {
        status: "APPROVED",
        reviewRemarks: "Documents verified against Bar Council records. Approved.",
      },
    });

    assert.equal(approveRes.status, 200, "Application approval must return 200 OK");
    assert.equal(approveRes.data?.data?.application?.status, "APPROVED");
    assert.ok(approveRes.data?.data?.member, "Approved response must include newly provisioned member");
    assert.ok(approveRes.data?.data?.idCard, "Approved response must include newly generated ID Card");

    const memberId = approveRes.data.data.member.id;

    // Verify in database:
    // a. Application status is APPROVED
    const appDb = await prisma.membershipApplication.findUnique({ where: { id: submittedAppId } });
    assert.equal(appDb?.status, "APPROVED");
    assert.equal(appDb?.approvedMemberId, memberId);

    // b. Member record created and active
    const memberDb = await prisma.member.findUnique({ where: { id: memberId } });
    assert.ok(memberDb);
    assert.equal(memberDb.status, "ACTIVE");
    assert.ok(memberDb.membershipNumber.startsWith("BA-"), "Membership number must follow BA-YYYY-XXXX format");

    // c. User account exists and email matches
    const userDb = await prisma.user.findUnique({ where: { id: memberDb.userId! } });
    assert.ok(userDb);
    assert.equal(userDb.email.toLowerCase(), submittedAppEmail.toLowerCase());

    // d. Membership History record created
    const historyDb = await prisma.membershipHistory.findFirst({ where: { memberId } });
    assert.ok(historyDb, "Membership history must be logged");
    assert.equal(historyDb.newStatus, "ACTIVE");

    // e. Digital ID Card created with token
    const idCardDb = await prisma.membershipIdCard.findFirst({ where: { memberId } });
    assert.ok(idCardDb, "Digital ID card must be issued");
    assert.equal(idCardDb.status, "ACTIVE");
    assert.ok(idCardDb.verificationToken, "ID Card must have verification token");
  });

  // 7. Idempotent Re-approval Prevention
  await reporter.runTest("Attempting to re-approve an already approved application is rejected with 409", async () => {
    const res = await admin.req(`/api/v1/admin/applications/${submittedAppId}`, {
      method: "PATCH",
      body: { status: "APPROVED" },
    });
    assert.equal(res.status, 409, "Re-approval must be rejected with 409 Conflict");
  });

  reporter.setCategory("Applications: Rejection Lifecycle");

  // 8. Rejection Lifecycle
  await reporter.runTest("Admin rejects candidate application recording mandatory rejection reason", async () => {
    // Submit another candidate application to be rejected
    const rejectCandidatePayload = generateTestApplicationPayload();
    const submitRes = await pub.req("/api/v1/public/applications", {
      method: "POST",
      body: rejectCandidatePayload,
    });
    assert.equal(submitRes.status, 201);
    const rejectAppId = submitRes.data?.data?.id;

    // Admin rejects application
    const rejectRemarks = "Bar Council enrollment certificate unverified / blur image.";
    const rejectRes = await admin.req(`/api/v1/admin/applications/${rejectAppId}`, {
      method: "PATCH",
      body: {
        status: "REJECTED",
        reviewRemarks: rejectRemarks,
      },
    });

    assert.equal(rejectRes.status, 200, "Rejection should return 200 OK");
    assert.equal(rejectRes.data?.data?.application?.status, "REJECTED");
    assert.equal(rejectRes.data?.data?.application?.reviewRemarks, rejectRemarks);

    // Verify in database: no Member record created
    const rejectedApp = await prisma.membershipApplication.findUnique({ where: { id: rejectAppId } });
    assert.equal(rejectedApp?.status, "REJECTED");
    assert.equal(rejectedApp?.approvedMemberId, null, "No member should be created for rejected application");

    const candidateUser = await prisma.user.findUnique({ where: { email: rejectCandidatePayload.email } });
    assert.equal(candidateUser, null, "No login user account should be provisioned for rejected application");
  });

  return reporter;
}

if (process.argv[1]?.endsWith("application_workflow_tests.ts") || process.argv[1]?.endsWith("application_workflow_tests.mjs")) {
  runApplicationWorkflowTests().then((rep) => rep.printSummary()).finally(() => prisma.$disconnect());
}
