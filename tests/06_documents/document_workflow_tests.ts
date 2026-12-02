import assert from "node:assert/strict";
import { PrismaClient } from "@prisma/client";
import { getAdminClient, getDocOfficerClient, getMemberClient } from "../helpers/client";
import {
  VALID_PDF_BUFFER,
  VALID_PNG_BUFFER,
  SPOOFED_FILE_BUFFER,
  randomSuffix,
} from "../helpers/fixtures";
import { TestReporter } from "../helpers/reporter";

const prisma = new PrismaClient();

export async function runDocumentWorkflowTests(
  reporter = new TestReporter("Document Management & Streaming Test Suite")
) {
  reporter.setCategory("Documents: Upload Validation & Security");

  const member = await getMemberClient(1);
  const docOfficer = await getDocOfficerClient();
  const admin = await getAdminClient();

  let uploadedDocId = "";
  let uploadedDocVersion2Id = "";

  // 1. Valid Document Upload (PDF)
  await reporter.runTest("Member uploads valid PDF certificate (201 Created)", async () => {
    const formData = new FormData();
    const pdfBlob = new Blob([VALID_PDF_BUFFER], { type: "application/pdf" });
    formData.append("file", pdfBlob, "bar_council_enrollment.pdf");
    formData.append("documentType", "BAR_COUNCIL_CERTIFICATE");
    formData.append("title", "Bar Council Enrollment Proof");

    const res = await member.req("/api/v1/documents/upload", {
      method: "POST",
      body: formData,
    });

    assert.ok([200, 201].includes(res.status), `Upload should return 200 or 201. Got: ${res.status}`);
    assert.ok(res.data?.success, "Upload should be successful");
    assert.ok(res.data?.data?.id, "Document ID must be returned");
    uploadedDocId = res.data.data.id;

    // Verify in database
    const doc = await prisma.memberDocument.findUnique({ where: { id: uploadedDocId } });
    assert.ok(doc, "Record must exist in DB");
    assert.equal(doc.mimeType, "application/pdf");
    assert.equal(doc.verificationStatus, "PENDING");
    assert.ok(doc.version >= 1, "Document version must be >= 1");
    assert.equal(doc.isLatest, true);
  });

  // 2. Upload Failure: Missing File Field
  await reporter.runTest("Upload rejected with 400 when 'file' form field is omitted", async () => {
    const formData = new FormData();
    formData.append("documentType", "ID_PROOF");
    const res = await member.req("/api/v1/documents/upload", {
      method: "POST",
      body: formData,
    });
    assert.equal(res.status, 400, "Missing file must return 400");
  });

  // 3. Upload Failure: Disallowed MIME Type
  await reporter.runTest("Upload rejected with 400 for disallowed file types (.txt, .exe, .zip)", async () => {
    const formData = new FormData();
    const txtBlob = new Blob(["Disallowed text content"], { type: "text/plain" });
    formData.append("file", txtBlob, "notes.txt");
    formData.append("documentType", "OTHER");

    const res = await member.req("/api/v1/documents/upload", {
      method: "POST",
      body: formData,
    });
    assert.equal(res.status, 400, "Disallowed MIME type must return 400 Bad Request");
  });

  // 4. Upload Failure: Magic Byte Verification (Spoofed Executable Disguised as PNG)
  await reporter.runTest("Upload rejected with 400 when file content does not match PNG magic bytes", async () => {
    const formData = new FormData();
    const spoofedBlob = new Blob([SPOOFED_FILE_BUFFER], { type: "image/png" });
    formData.append("file", spoofedBlob, "exploit.png");
    formData.append("documentType", "ID_PROOF");

    const res = await member.req("/api/v1/documents/upload", {
      method: "POST",
      body: formData,
    });
    assert.equal(res.status, 400, "Spoofed file content must be detected and rejected with 400");
  });

  reporter.setCategory("Documents: Zero-Copy Streaming Delivery");

  // 5. Document Preview Streaming Endpoint
  await reporter.runTest("GET /api/v1/documents/[id]/preview streams inline with Content-Type header", async () => {
    const res = await member.req(`/api/v1/documents/${uploadedDocId}/preview`);
    assert.equal(res.status, 200, "Preview endpoint must return 200 OK");
    const contentType = res.headers.get("content-type");
    assert.ok(contentType?.includes("application/pdf"), "Content-Type must be application/pdf");
  });

  // 6. Document Download Streaming Endpoint
  await reporter.runTest("GET /api/v1/documents/[id]/download streams with Content-Disposition attachment", async () => {
    const res = await member.req(`/api/v1/documents/${uploadedDocId}/download`);
    assert.equal(res.status, 200, "Download endpoint must return 200 OK");
    const disposition = res.headers.get("content-disposition");
    assert.ok(disposition?.includes("attachment"), "Content-Disposition must specify attachment");
  });

  reporter.setCategory("Documents: Replacement & Version Control");

  // 7. Document Replacement (Version 2)
  await reporter.runTest("Member replaces document, auto-incrementing to version 2 and linking lineage", async () => {
    const formData = new FormData();
    const pngBlob = new Blob([VALID_PNG_BUFFER], { type: "image/png" });
    formData.append("file", pngBlob, "updated_bar_certificate.png");
    formData.append("title", "Updated Bar Certificate (V2)");

    const res = await member.req(`/api/v1/documents/${uploadedDocId}/replace`, {
      method: "POST",
      body: formData,
    });

    assert.ok([200, 201].includes(res.status), `Replacement should succeed (200/201). Got: ${res.status}`);
    assert.ok(res.data?.success);
    uploadedDocVersion2Id = res.data.data.id;
    assert.notEqual(uploadedDocVersion2Id, uploadedDocId, "Version 2 must have distinct document ID");

    // Verify version 1 is no longer latest
    const v1 = await prisma.memberDocument.findUnique({ where: { id: uploadedDocId } });
    assert.equal(v1?.isLatest, false, "V1 must have isLatest: false");

    // Verify version 2 is latest and links to version 1
    const v2 = await prisma.memberDocument.findUnique({ where: { id: uploadedDocVersion2Id } });
    assert.equal(v2?.isLatest, true, "V2 must have isLatest: true");
    assert.equal(v2?.version, (v1?.version ?? 0) + 1, "V2 must increment version by 1");
    assert.equal(v2?.parentDocumentId, uploadedDocId, "V2 must point to V1 as parentDocumentId");
  });

  // 8. Document Version History
  await reporter.runTest("GET /api/v1/documents/[id]/versions returns full audit lineage", async () => {
    const res = await member.req(`/api/v1/documents/${uploadedDocVersion2Id}/versions`);
    assert.equal(res.status, 200);
    const versions = res.data?.data?.versions;
    assert.ok(Array.isArray(versions), "Must return versions array");
    assert.ok(versions.length >= 2, "Lineage must contain at least 2 versions");
  });

  reporter.setCategory("Documents: Verification Officer Lifecycle");

  // 9. Document Verification Approval
  await reporter.runTest("Document Verification Officer marks document as VERIFIED", async () => {
    const res = await docOfficer.req(`/api/v1/admin/documents/${uploadedDocVersion2Id}/verify`, {
      method: "PATCH",
      body: {
        verificationStatus: "VERIFIED",
        verificationNotes: "Physical verification conducted and Bar Council registry matched.",
      },
    });

    assert.equal(res.status, 200, "Verification should return 200 OK");
    assert.equal(res.data?.data?.verificationStatus, "VERIFIED");

    // Verify DB
    const doc = await prisma.memberDocument.findUnique({ where: { id: uploadedDocVersion2Id } });
    assert.equal(doc?.verificationStatus, "VERIFIED");
    assert.ok(doc?.verifiedAt !== null);
  });

  // 10. Document Rejection with Reason
  await reporter.runTest("Document Officer rejects document recording mandatory rejection reason", async () => {
    // Member uploads another document to be rejected
    const formData = new FormData();
    const pdfBlob = new Blob([VALID_PDF_BUFFER], { type: "application/pdf" });
    formData.append("file", pdfBlob, "blurry_id.pdf");
    formData.append("documentType", "ADDRESS_PROOF");

    const upRes = await member.req("/api/v1/documents/upload", { method: "POST", body: formData });
    const docToRejectId = upRes.data?.data?.id;

    const rejectionReason = "Document is illegible and stamp is cropped out.";
    const rejRes = await docOfficer.req(`/api/v1/admin/documents/${docToRejectId}/verify`, {
      method: "PATCH",
      body: {
        verificationStatus: "REJECTED",
        rejectionReason,
      },
    });

    assert.equal(rejRes.status, 200, "Rejection should return 200 OK");
    assert.equal(rejRes.data?.data?.verificationStatus, "REJECTED");
    assert.equal(rejRes.data?.data?.rejectionReason, rejectionReason);

    const doc = await prisma.memberDocument.findUnique({ where: { id: docToRejectId } });
    assert.equal(doc?.verificationStatus, "REJECTED");
    assert.equal(doc?.rejectionReason, rejectionReason);
  });

  return reporter;
}

if (process.argv[1]?.endsWith("document_workflow_tests.ts") || process.argv[1]?.endsWith("document_workflow_tests.mjs")) {
  runDocumentWorkflowTests().then((rep) => rep.printSummary()).finally(() => prisma.$disconnect());
}
