import { createHmac } from "crypto";

export function randomSuffix(): string {
  return `${Date.now().toString().slice(-6)}${Math.floor(Math.random() * 1000)}`;
}

export function generateTestApplicationPayload(suffix = randomSuffix()) {
  return {
    fullName: `Advocate Candidate ${suffix}`,
    fatherOrSpouseName: `Father Candidate ${suffix}`,
    dateOfBirth: "1990-05-15",
    email: `candidate.${suffix}@testbarassociation.org`,
    mobile: `98${Math.floor(10000000 + Math.random() * 90000000)}`,
    residentialAddress: `Plot ${suffix}, Test Legal Enclave, High Court Road`,
    chamberAddress: `Chamber ${suffix}, High Court Annex`,
    enrollmentNumber: `BC/DEL/${suffix}/2020`,
    enrollmentDate: "2020-08-20",
    stateBarCouncil: "Bar Council of Delhi",
    copNumber: `COP-DEL-${suffix}`,
    categoryCode: "ORDINARY",
  };
}

export function generateInvalidApplicationPayload() {
  return {
    fullName: "", // invalid: too short
    email: "not-an-email", // invalid email
    mobile: "123", // invalid mobile format
    residentialAddress: "abc", // too short
    enrollmentNumber: "",
    enrollmentDate: "",
    stateBarCouncil: "",
    categoryCode: "NON_EXISTENT_CAT",
  };
}

export function generateTestComplaintPayload(suffix = randomSuffix()) {
  return {
    category: "FACILITY_ACCESS",
    subject: `Library Internet Grievance ${suffix}`,
    description: `High Court Library Wi-Fi connection times out frequently during court recess hours (${suffix}).`,
    priority: "MEDIUM",
  };
}

export function generateTestRenewalPayload(suffix = randomSuffix()) {
  return {
    declarationSigned: true,
    chamberOrOffice: `Chamber ${suffix}, Bar Association Building`,
    contactMobile: `98${Math.floor(10000000 + Math.random() * 90000000)}`,
    contactEmail: `renewal.${suffix}@testbarassociation.org`,
    activePracticeProof: `Practicing advocate before Supreme Court / High Court (${suffix})`,
  };
}

export function generateTestVehiclePassPayload(suffix = randomSuffix()) {
  return {
    vehicleType: "FOUR_WHEELER",
    vehicleRegNumber: `DL-01-AB-${suffix.slice(-4)}`,
    ownerName: `Advocate Owner ${suffix}`,
    passCategory: "STANDARD",
  };
}

// Payment Sandbox Helpers
const DEFAULT_KEY_SECRET = process.env.RAZORPAY_KEY_SECRET || "dev_razorpay_test_secret";
const DEFAULT_WEBHOOK_SECRET = process.env.RAZORPAY_WEBHOOK_SECRET || "dev_razorpay_webhook_secret";

export function computeSandboxPaymentSignature(orderId: string, paymentId: string, secret = DEFAULT_KEY_SECRET): string {
  return createHmac("sha256", secret)
    .update(`${orderId}|${paymentId}`)
    .digest("hex");
}

export function computeSandboxWebhookSignature(payloadString: string, secret = DEFAULT_WEBHOOK_SECRET): string {
  return createHmac("sha256", secret)
    .update(payloadString)
    .digest("hex");
}

// Mock Binary Buffers
// Valid 1x1 Transparent PNG (67 bytes)
export const VALID_PNG_BUFFER = Buffer.from([
  0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, // PNG Signature
  0x00, 0x00, 0x00, 0x0d, 0x49, 0x48, 0x44, 0x52, // IHDR chunk
  0x00, 0x00, 0x00, 0x01, 0x00, 0x00, 0x00, 0x01,
  0x08, 0x06, 0x00, 0x00, 0x00, 0x1f, 0x15, 0xc4, 0x89,
  0x00, 0x00, 0x00, 0x0a, 0x49, 0x44, 0x41, 0x54, // IDAT chunk
  0x78, 0x9c, 0x63, 0x00, 0x01, 0x00, 0x00, 0x05, 0x00, 0x01, 0x0d, 0x0a, 0x2d, 0xb4,
  0x00, 0x00, 0x00, 0x00, 0x49, 0x45, 0x4e, 0x44, 0xae, 0x42, 0x60, 0x82 // IEND chunk
]);

// Valid Minimal PDF Buffer
export const VALID_PDF_BUFFER = Buffer.from(
  "%PDF-1.4\n1 0 obj<</Type/Catalog/Pages 2 0 R>>endobj\n2 0 obj<</Type/Pages/Kids[3 0 R]/Count 1>>endobj\n3 0 obj<</Type/Page/MediaBox[0 0 3 3]>>endobj\nxref\n0 4\n0000000000 65535 f\n0000000009 00000 n\n0000000052 00000 n\n0000000101 00000 n\ntrailer<</Size 4/Root 1 0 R>>\nstartxref\n149\n%%EOF\n"
);

// Malicious / Spoofed File Buffer (Executable or Script disguised as PNG)
export const SPOOFED_FILE_BUFFER = Buffer.from(
  "<script>alert('XSS Exploit in File Upload')</script>\n<?php echo 'vulnerability'; ?>"
);
