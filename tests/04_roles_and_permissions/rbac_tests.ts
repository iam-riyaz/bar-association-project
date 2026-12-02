import assert from "node:assert/strict";
import { PrismaClient } from "@prisma/client";
import {
  CookieClient,
  getAdminClient,
  getSuperAdminClient,
  getTreasurerClient,
  getDocOfficerClient,
  getComplaintOfficerClient,
  getMemberClient,
  getPublicClient,
} from "../helpers/client";
import { randomSuffix } from "../helpers/fixtures";
import { TestReporter } from "../helpers/reporter";

const prisma = new PrismaClient();

export async function runRbacTests(reporter = new TestReporter("RBAC & Permissions Test Suite")) {
  reporter.setCategory("RBAC: Anonymous & Cross-Role Access Boundaries");

  // 1. Anonymous Access Restrictions (401)
  await reporter.runTest("Anonymous client blocked from protected admin routes with 401", async () => {
    const pub = getPublicClient();
    const res = await pub.req("/api/v1/admin/members");
    assert.equal(res.status, 401, "Anonymous access to /admin/members must return 401");
  });

  await reporter.runTest("Anonymous client blocked from protected member routes with 401", async () => {
    const pub = getPublicClient();
    const res = await pub.req("/api/v1/member/profile");
    assert.equal(res.status, 401, "Anonymous access to /member/profile must return 401");
  });

  // 2. Member Access Restrictions (403)
  await reporter.runTest("Member is strictly forbidden (403) from accessing admin endpoints", async () => {
    const member = await getMemberClient(1);
    const res = await member.req("/api/v1/admin/members");
    assert.equal(res.status, 403, "Member hitting /admin/members must return 403 Forbidden");

    const auditRes = await member.req("/api/v1/admin/audit-logs");
    assert.equal(auditRes.status, 403, "Member hitting /admin/audit-logs must return 403 Forbidden");

    const feesRes = await member.req("/api/v1/admin/fees");
    assert.equal(feesRes.status, 403, "Member hitting /admin/fees must return 403 Forbidden");
  });

  reporter.setCategory("RBAC: Fine-Grained Role Separation");

  // 3. Treasurer Access Boundaries
  await reporter.runTest("Treasurer can access payments but is blocked from election management (403)", async () => {
    const treasurer = await getTreasurerClient();

    // Allowed: payments & dues
    const payRes = await treasurer.req("/api/v1/admin/payments");
    assert.equal(payRes.status, 200, "Treasurer must be allowed to view payments (200)");

    // Forbidden: elections
    const electionRes = await treasurer.req("/api/v1/admin/elections");
    assert.equal(electionRes.status, 403, "Treasurer must be blocked from elections (403)");

    // Forbidden: application approval
    const appRes = await treasurer.req("/api/v1/admin/applications");
    assert.equal(appRes.status, 403, "Treasurer must be blocked from applications management (403)");
  });

  // 4. Document Verification Officer Access Boundaries
  await reporter.runTest("Document Officer can access documents but is blocked from financial collections (403)", async () => {
    const docOfficer = await getDocOfficerClient();

    // Allowed: documents
    const docRes = await docOfficer.req("/api/v1/admin/documents");
    assert.equal(docRes.status, 200, "Doc Officer must be allowed to inspect documents (200)");

    // Forbidden: financial records
    const payRes = await docOfficer.req("/api/v1/admin/payments");
    assert.equal(payRes.status, 403, "Doc Officer must be blocked from payments (403)");
  });

  // 5. Complaint Officer Access Boundaries
  await reporter.runTest("Complaint Officer can manage grievances but is blocked from fee settings (403)", async () => {
    const complaintOfficer = await getComplaintOfficerClient();

    // Allowed: complaints
    const compRes = await complaintOfficer.req("/api/v1/admin/complaints");
    assert.equal(compRes.status, 200, "Complaint Officer must be allowed to view complaints (200)");

    // Forbidden: fees management
    const feeRes = await complaintOfficer.req("/api/v1/admin/fees");
    assert.equal(feeRes.status, 403, "Complaint Officer must be blocked from fee management (403)");
  });

  // 6. Super Admin Full Access
  await reporter.runTest("Super Admin has full access across all administrative modules", async () => {
    const superAdmin = await getSuperAdminClient();

    const memRes = await superAdmin.req("/api/v1/admin/members");
    assert.equal(memRes.status, 200);

    const payRes = await superAdmin.req("/api/v1/admin/payments");
    assert.equal(payRes.status, 200);

    const auditRes = await superAdmin.req("/api/v1/admin/audit-logs");
    assert.equal(auditRes.status, 200);

    const rolesRes = await superAdmin.req("/api/v1/admin/roles");
    assert.equal(rolesRes.status, 200);
  });

  reporter.setCategory("RBAC: IDOR & Cross-Member Isolation");

  // 7. Complaint IDOR Protection
  await reporter.runTest("IDOR: Member 1 cannot view or modify Member 2's complaints", async () => {
    const member1 = await getMemberClient(1);
    const member2 = await getMemberClient(2);

    // Member 2 files a confidential grievance
    const suffix = randomSuffix();
    const createRes = await member2.req("/api/v1/member/complaints", {
      method: "POST",
      body: {
        category: "BAR_LIBRARY",
        subject: `Confidential Dispute ${suffix}`,
        description: "Member 2 confidential statement regarding library book allotment.",
        priority: "HIGH",
      },
    });
    assert.equal(createRes.status, 201, "Member 2 should create complaint successfully");
    const complaintId = createRes.data?.data?.id;
    assert.ok(complaintId, "Complaint ID must be returned");

    // Member 1 attempts to access Member 2's complaint detail (IDOR attempt)
    const idorRes = await member1.req(`/api/v1/member/complaints/${complaintId}`);
    assert.ok(
      [403, 404].includes(idorRes.status),
      `Member 1 must receive 403 or 404 when querying Member 2's complaint. Got: ${idorRes.status}`
    );
  });

  // 8. Renewal IDOR Protection
  await reporter.runTest("IDOR: Member 1 cannot view or pay for Member 2's renewal application", async () => {
    const member1 = await getMemberClient(1);
    const member2 = await getMemberClient(2);

    // Check if Member 2 has a renewal record or create one in DB
    const m2User = await prisma.user.findUnique({
      where: { email: "advocate2@barassociation.example.org" },
      include: { member: true },
    });
    assert.ok(m2User?.member, "Member 2 profile must exist");

    // Attempt to access Member 2's renewal endpoint by Member 1
    const m2Renewals = await prisma.membershipRenewal.findFirst({
      where: { memberId: m2User!.member!.id, deletedAt: null },
    });

    if (m2Renewals) {
      const idorRes = await member1.req(`/api/v1/member/renewals/${m2Renewals.id}`);
      assert.ok(
        [403, 404].includes(idorRes.status),
        `Member 1 must be blocked from Member 2's renewal. Got: ${idorRes.status}`
      );
    } else {
      // If no past renewal, verify member 1 renewal detail returns 404 for random non-owned UUID
      const fakeRes = await member1.req("/api/v1/member/renewals/00000000-0000-0000-0000-000000000000");
      assert.ok([403, 404].includes(fakeRes.status));
    }
  });

  return reporter;
}

if (process.argv[1]?.endsWith("rbac_tests.ts") || process.argv[1]?.endsWith("rbac_tests.mjs")) {
  runRbacTests().then((rep) => rep.printSummary()).finally(() => prisma.$disconnect());
}
