import assert from "node:assert/strict";
import { PrismaClient } from "@prisma/client";
import {
  CookieClient,
  getAdminClient,
  getDocOfficerClient,
  getComplaintOfficerClient,
  getMemberClient,
  getPublicClient,
  getTreasurerClient,
} from "../helpers/client";
import {
  generateTestApplicationPayload,
  generateTestComplaintPayload,
  generateTestRenewalPayload,
  computeSandboxPaymentSignature,
  VALID_PDF_BUFFER,
  randomSuffix,
} from "../helpers/fixtures";
import { TestReporter } from "../helpers/reporter";

const prisma = new PrismaClient();

export async function runE2EJourneys(
  reporter = new TestReporter("Critical User Journeys E2E Suite")
) {
  // =========================================================================
  // JOURNEY 1: Full Candidate Admission & Onboarding Lifecycle
  // =========================================================================
  reporter.setCategory("E2E Journey 1: Advocate Onboarding");

  const pub = getPublicClient();
  const admin = await getAdminClient();
  const docOfficer = await getDocOfficerClient();
  const suffix1 = randomSuffix();
  const candidatePassword = "InitialPassword@2026";

  let journey1AppId = "";
  let journey1AppNumber = "";
  let journey1Email = "";
  let journey1MemberId = "";

  await reporter.runTest("[Journey 1] Step 1: Candidate submits public admission application", async () => {
    const payload = generateTestApplicationPayload(suffix1);
    journey1Email = payload.email;

    const res = await pub.req("/api/v1/public/applications", {
      method: "POST",
      body: payload,
    });

    assert.equal(res.status, 201, "Application submission must return 201 Created");
    journey1AppId = res.data.data.id;
    journey1AppNumber = res.data.data.applicationNumber;
    assert.ok(journey1AppId);
    assert.ok(journey1AppNumber);
  });

  await reporter.runTest("[Journey 1] Step 2: Document Officer verifies uploaded enrollment certificate", async () => {
    // Simulate candidate uploading document attached to application
    const formData = new FormData();
    formData.append("file", new Blob([VALID_PDF_BUFFER], { type: "application/pdf" }), "bar_council_cert.pdf");
    formData.append("documentType", "BAR_COUNCIL_CERTIFICATE");
    formData.append("applicationId", journey1AppId);

    const uploadRes = await admin.req("/api/v1/documents/upload", {
      method: "POST",
      body: formData,
    });
    assert.ok([200, 201].includes(uploadRes.status));
    const docId = uploadRes.data.data.id;

    // Doc Officer verifies certificate
    const verifyRes = await docOfficer.req(`/api/v1/admin/documents/${docId}/verify`, {
      method: "PATCH",
      body: {
        verificationStatus: "VERIFIED",
        verificationNotes: "Bar Council enrollment verified in official gazette.",
      },
    });
    assert.equal(verifyRes.status, 200);
    assert.equal(verifyRes.data?.data?.verificationStatus, "VERIFIED");
  });

  await reporter.runTest("[Journey 1] Step 3: Admin approves application and provisions active Member account", async () => {
    const approveRes = await admin.req(`/api/v1/admin/applications/${journey1AppId}`, {
      method: "PATCH",
      body: {
        status: "APPROVED",
        reviewRemarks: "Candidate documents verified; eligible for full membership.",
        initialPassword: candidatePassword,
      },
    });

    assert.equal(approveRes.status, 200);
    assert.equal(approveRes.data?.data?.application?.status, "APPROVED");
    journey1MemberId = approveRes.data?.data?.member?.id;
    assert.ok(journey1MemberId, "Provisioned member ID must be present");
  });

  await reporter.runTest("[Journey 1] Step 4: Newly approved Advocate logs into Member Portal and views ID card", async () => {
    const advocateClient = new CookieClient();
    const loginRes = await advocateClient.login(journey1Email, candidatePassword, "MEMBER");
    assert.equal(loginRes.status, 200, "New member must log in with initial credentials");

    // Advocate checks profile
    const profileRes = await advocateClient.req("/api/v1/member/profile");
    assert.equal(profileRes.status, 200);
    const profileData = profileRes.data?.data?.profile || profileRes.data?.data?.member;
    assert.equal(profileData?.email?.toLowerCase(), journey1Email.toLowerCase());
    assert.equal(profileData?.status, "ACTIVE");

    // Advocate checks digital ID Card
    const idCardRes = await advocateClient.req("/api/v1/member/id-card");
    assert.equal(idCardRes.status, 200);
    const cardNum = idCardRes.data?.data?.cardNumber || idCardRes.data?.data?.idCard?.cardNumber;
    assert.ok(cardNum, "Must have an active digital ID Card");
  });

  // =========================================================================
  // JOURNEY 2: Membership Renewal & Financial Lifecycle
  // =========================================================================
  reporter.setCategory("E2E Journey 2: Renewal & Finance");

  const ordinaryAdvocate = await getMemberClient(2);
  let journey2RenewalId = "";
  let journey2OrderId = "";
  let journey2PaymentId = "";

  await reporter.runTest("[Journey 2] Step 1: Member inspects renewal fee and submits renewal application", async () => {
    // Clear any pending renewal for Member 2
    const m2User = await prisma.user.findUnique({
      where: { email: "advocate2@barassociation.example.org" },
      include: { member: true },
    });
    await prisma.membershipRenewal.updateMany({
      where: { memberId: m2User!.member!.id, status: { in: ["PENDING", "UNDER_REVIEW", "PAYMENT_PENDING"] } },
      data: { status: "REJECTED", reviewRemarks: "Pre-E2E reset" },
    });

    const submitRes = await ordinaryAdvocate.req("/api/v1/member/renewals", {
      method: "POST",
      body: generateTestRenewalPayload(),
    });
    assert.ok([200, 201].includes(submitRes.status));
    journey2RenewalId = submitRes.data.data.id;
    assert.ok(journey2RenewalId);
  });

  await reporter.runTest("[Journey 2] Step 2: Member creates Razorpay sandbox order for renewal", async () => {
    const orderRes = await ordinaryAdvocate.req("/api/v1/member/payments/order", {
      method: "POST",
      body: {
        feeCategoryCode: "RENEWAL",
        remarks: "Annual subscription renewal payment",
      },
    });
    assert.ok([200, 201].includes(orderRes.status));
    const pmt = orderRes.data.data.payment || orderRes.data.data;
    journey2OrderId = pmt.gatewayOrderId;
    assert.ok(journey2OrderId);
  });

  await reporter.runTest("[Journey 2] Step 3: Member verifies sandbox payment with valid HMAC signature", async () => {
    journey2PaymentId = `pay_e2e_${randomSuffix()}`;
    const signature = computeSandboxPaymentSignature(journey2OrderId, journey2PaymentId);

    const verifyRes = await ordinaryAdvocate.req("/api/v1/member/payments/verify", {
      method: "POST",
      body: {
        gatewayOrderId: journey2OrderId,
        gatewayPaymentId: journey2PaymentId,
        gatewaySignature: signature,
      },
    });
    assert.equal(verifyRes.status, 200);
    assert.equal(verifyRes.data?.data?.payment?.status, "CAPTURED");
    assert.ok(verifyRes.data?.data?.receipt?.receiptNumber);
  });

  await reporter.runTest("[Journey 2] Step 4: Admin approves renewal and extends validity", async () => {
    const approveRes = await admin.req(`/api/v1/admin/renewals/${journey2RenewalId}`, {
      method: "PATCH",
      body: {
        action: "APPROVE",
        reviewRemarks: "Annual renewal fee verified and subscription extended.",
      },
    });
    assert.equal(approveRes.status, 200);
    assert.equal(approveRes.data?.data?.renewal?.status, "APPROVED");
  });

  // =========================================================================
  // JOURNEY 3: Grievance Filing, Investigation & Resolution Lifecycle
  // =========================================================================
  reporter.setCategory("E2E Journey 3: Grievance & Resolution");

  const complaintOfficer = await getComplaintOfficerClient();
  let journey3ComplaintId = "";

  await reporter.runTest("[Journey 3] Step 1: Advocate files formal grievance regarding court chamber allotment", async () => {
    const res = await ordinaryAdvocate.req("/api/v1/member/complaints", {
      method: "POST",
      body: {
        category: "CHAMBER_ALLOTMENT",
        subject: "Rooftop Chamber Water Seepage",
        description: "Rainwater leakage during monsoon season in Chamber Row D, High Court annex.",
        priority: "HIGH",
      },
    });
    assert.equal(res.status, 201);
    journey3ComplaintId = res.data.data.id;
    assert.ok(journey3ComplaintId);
  });

  await reporter.runTest("[Journey 3] Step 2: Complaint Officer triages grievance and sets status to IN_PROGRESS", async () => {
    const patchRes = await complaintOfficer.req(`/api/v1/admin/complaints/${journey3ComplaintId}`, {
      method: "PATCH",
      body: {
        status: "IN_PROGRESS",
        internalNotes: "Maintenance contractor dispatched to inspect waterproofing on roof.",
      },
    });
    assert.equal(patchRes.status, 200);
    const cData = patchRes.data?.data?.complaint || patchRes.data?.data;
    assert.equal(cData?.status, "IN_PROGRESS");
  });

  await reporter.runTest("[Journey 3] Step 3: Complaint Officer resolves grievance with official resolution summary", async () => {
    const res = await complaintOfficer.req(`/api/v1/admin/complaints/${journey3ComplaintId}`, {
      method: "PATCH",
      body: {
        status: "RESOLVED",
        resolutionSummary: "Waterproofing membrane and drainage seal replaced by public works wing.",
        officialResponse: "Chamber Row D waterproofing has been completed and verified leak-free.",
      },
    });
    assert.equal(res.status, 200);
    const cData = res.data?.data?.complaint || res.data?.data;
    assert.equal(cData?.status, "RESOLVED");
  });

  await reporter.runTest("[Journey 3] Step 4: Advocate verifies resolution in their portal", async () => {
    const checkRes = await ordinaryAdvocate.req(`/api/v1/member/complaints/${journey3ComplaintId}`);
    assert.equal(checkRes.status, 200);
    assert.equal(checkRes.data?.data?.status, "RESOLVED");
    assert.ok(checkRes.data?.data?.officialResponse);
  });

  // =========================================================================
  // JOURNEY 4: Financial Auditing, Collections & Multi-Format Reporting
  // =========================================================================
  reporter.setCategory("E2E Journey 4: Financial Audit & Reports");

  const treasurer = await getTreasurerClient();

  await reporter.runTest("[Journey 4] Step 1: Treasurer inspects financial collections overview & daily metrics", async () => {
    const res = await treasurer.req("/api/v1/admin/payments");
    assert.equal(res.status, 200);
    assert.ok(res.data?.data?.metrics, "Metrics must be calculated");
    assert.ok(res.data.data.metrics.totalCollection >= 0);
  });

  await reporter.runTest("[Journey 4] Step 2: Admin generates analytical membership reports in JSON", async () => {
    const res = await admin.req("/api/v1/admin/reports?type=members_total");
    assert.equal(res.status, 200);
    assert.ok(res.data?.data?.columns, "Columns definition must exist");
    assert.ok(Array.isArray(res.data?.data?.rows), "Rows array must exist");
  });

  await reporter.runTest("[Journey 4] Step 3: Admin exports payment collections report as CSV", async () => {
    const res = await admin.req("/api/v1/admin/reports?type=payments&format=csv");
    assert.equal(res.status, 200);
    const ct = res.headers.get("content-type");
    assert.ok(ct?.includes("text/csv"), "Must return text/csv content type");
    assert.ok(typeof res.data === "string", "CSV response should be text");
    assert.ok(
      res.data.includes("Receipt No.") || res.data.includes("HIGH COURT BAR ASSOCIATION"),
      "CSV must have official header metadata and columns"
    );
  });

  await reporter.runTest("[Journey 4] Step 4: Admin exports complaints resolution audit report as Excel (.xlsx)", async () => {
    const res = await admin.req("/api/v1/admin/reports?type=complaints&format=excel");
    assert.equal(res.status, 200);
    const ct = res.headers.get("content-type");
    assert.ok(
      ct?.includes("spreadsheetml") || ct?.includes("octet-stream"),
      "Must return excel content type"
    );
  });

  await reporter.runTest("[Journey 4] Step 5: Admin exports membership status report as PDF", async () => {
    const res = await admin.req("/api/v1/admin/reports?type=members_status&format=pdf");
    assert.equal(res.status, 200);
    const ct = res.headers.get("content-type");
    assert.ok(ct?.includes("application/pdf"), "Must return application/pdf");
  });

  return reporter;
}

if (process.argv[1]?.endsWith("e2e_critical_journeys.ts") || process.argv[1]?.endsWith("e2e_critical_journeys.mjs")) {
  runE2EJourneys().then((rep) => rep.printSummary()).finally(() => prisma.$disconnect());
}
