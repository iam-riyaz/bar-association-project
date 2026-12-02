import assert from "node:assert/strict";
import { PrismaClient } from "@prisma/client";
import { getComplaintOfficerClient, getMemberClient } from "../helpers/client";
import { generateTestComplaintPayload, randomSuffix } from "../helpers/fixtures";
import { TestReporter } from "../helpers/reporter";

const prisma = new PrismaClient();

export async function runComplaintWorkflowTests(
  reporter = new TestReporter("Grievance & Complaint Workflow Test Suite")
) {
  reporter.setCategory("Complaints: Member Filing & Input Validation");

  const member1 = await getMemberClient(1);
  const member2 = await getMemberClient(2);
  const complaintOfficer = await getComplaintOfficerClient();

  let complaintId = "";
  let complaintNumber = "";

  // 1. Member Files Valid Complaint
  await reporter.runTest("Member files legitimate grievance regarding library facilities (201 Created)", async () => {
    const payload = generateTestComplaintPayload();
    const res = await member1.req("/api/v1/member/complaints", {
      method: "POST",
      body: payload,
    });

    assert.equal(res.status, 201, "Complaint submission must return 201 Created");
    assert.ok(res.data?.success);
    assert.ok(res.data?.data?.complaintNumber, "Must generate complaintNumber");
    complaintId = res.data.data.id;
    complaintNumber = res.data.data.complaintNumber;

    // Verify in DB
    const dbComplaint = await prisma.complaint.findUnique({ where: { id: complaintId } });
    assert.ok(dbComplaint);
    assert.equal(dbComplaint.status, "SUBMITTED");
    assert.equal(dbComplaint.priority, "MEDIUM");
  });

  // 2. Form Validation Failure: Short Description
  await reporter.runTest("Complaint filing rejected with 400 when description is less than 10 characters", async () => {
    const badPayload = {
      category: "LIBRARY",
      subject: "Book Missing",
      description: "Short", // < 10 characters
      priority: "LOW",
    };
    const res = await member1.req("/api/v1/member/complaints", {
      method: "POST",
      body: badPayload,
    });
    assert.equal(res.status, 400, "Short description must return 400 Bad Request");
  });

  // 3. Form Validation Failure: Invalid Priority
  await reporter.runTest("Complaint filing rejected with 400 when invalid priority enum provided", async () => {
    const badPayload = {
      category: "LIBRARY",
      subject: "Book Missing Issue",
      description: "Description has plenty of characters to pass length check.",
      priority: "SUPER_CRITICAL", // invalid
    };
    const res = await member1.req("/api/v1/member/complaints", {
      method: "POST",
      body: badPayload,
    });
    assert.equal(res.status, 400, "Invalid priority must return 400 Bad Request");
  });

  // 4. Member Inspects Complaint Detail
  await reporter.runTest("Member retrieves detail of their filed complaint via /member/complaints/[id]", async () => {
    const res = await member1.req(`/api/v1/member/complaints/${complaintId}`);
    assert.equal(res.status, 200);
    assert.equal(res.data?.data?.complaintNumber, complaintNumber);
  });

  reporter.setCategory("Complaints: Admin Triage & Assignment");

  // 5. Admin Views Complaint Queue
  await reporter.runTest("Complaint Officer retrieves complaints queue with status and priority filters", async () => {
    const res = await complaintOfficer.req("/api/v1/admin/complaints?status=SUBMITTED");
    assert.equal(res.status, 200);
    const items = Array.isArray(res.data?.data) ? res.data.data : res.data?.data?.complaints;
    assert.ok(Array.isArray(items), "Must return complaints list");
    const found = items.some((c: any) => c.id === complaintId);
    assert.ok(found, "Newly filed grievance must appear in admin triage queue");
  });

  // 6. Admin Updates Status to IN_PROGRESS with Internal Notes
  await reporter.runTest("Complaint Officer marks grievance as IN_PROGRESS with internal investigation remarks", async () => {
    const internalNotes = "Library committee secretary notified; Wi-Fi router reboot scheduled.";
    const res = await complaintOfficer.req(`/api/v1/admin/complaints/${complaintId}`, {
      method: "PATCH",
      body: {
        status: "IN_PROGRESS",
        internalNotes,
      },
    });

    assert.equal(res.status, 200, "Status update should return 200 OK");
    const cData = res.data?.data?.complaint || res.data?.data;
    assert.equal(cData?.status, "IN_PROGRESS");

    // Verify in DB
    const c = await prisma.complaint.findUnique({ where: { id: complaintId } });
    assert.equal(c?.status, "IN_PROGRESS");
  });

  reporter.setCategory("Complaints: Resolution & IDOR Security");

  // 7. Admin Resolves Complaint
  await reporter.runTest("Complaint Officer formally resolves complaint providing official resolution summary", async () => {
    const resolutionSummary = "High-speed optical fiber connection installed and tested with library staff.";
    const res = await complaintOfficer.req(`/api/v1/admin/complaints/${complaintId}`, {
      method: "PATCH",
      body: {
        status: "RESOLVED",
        resolutionSummary,
        officialResponse: "The library internet connection has been upgraded to 300 Mbps dedicated fiber line.",
      },
    });

    assert.equal(res.status, 200, "Resolution should return 200 OK");
    const cData = res.data?.data?.complaint || res.data?.data;
    assert.equal(cData?.status, "RESOLVED");

    // Verify in DB
    const c = await prisma.complaint.findUnique({ where: { id: complaintId } });
    assert.equal(c?.status, "RESOLVED");
    assert.ok(c?.resolvedAt !== null);
  });

  // 8. IDOR Security Isolation
  await reporter.runTest("IDOR: Member 2 cannot inspect Member 1's resolved complaint", async () => {
    const res = await member2.req(`/api/v1/member/complaints/${complaintId}`);
    assert.ok(
      [403, 404].includes(res.status),
      `Member 2 must be blocked from Member 1's complaint. Got: ${res.status}`
    );
  });

  return reporter;
}

if (process.argv[1]?.endsWith("complaint_workflow_tests.ts") || process.argv[1]?.endsWith("complaint_workflow_tests.mjs")) {
  runComplaintWorkflowTests().then((rep) => rep.printSummary()).finally(() => prisma.$disconnect());
}
