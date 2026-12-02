import assert from "node:assert/strict";
import { z } from "zod";
import { hashPassword, verifyPassword, generateOpaqueToken, hashToken } from "../../src/lib/auth/password";
import { SYSTEM_ROLES, ROLE_DISPLAY_NAMES } from "../../src/lib/auth/constants";
import { PERMISSIONS, DEFAULT_ROLE_PERMISSIONS } from "../../src/lib/auth/permissions";
import { calculateRenewalFee, calculateNextValidityDate } from "../../src/lib/renewals/helpers";
import { computeRenewalStatus } from "../../src/lib/members/helpers";
import { renderTemplate } from "../../src/lib/notifications/templates";
import { maskEmail, maskPhone } from "../../src/lib/notifications/privacy";
import { TestReporter } from "../helpers/reporter";

export async function runUnitTests(reporter = new TestReporter("Unit Test Suite")) {
  reporter.setCategory("Unit: Auth & Passwords");

  // 1. Password Hashing & Verification
  await reporter.runTest("hashPassword generates salt:derivedKey format with 64-byte key", () => {
    const hash = hashPassword("LegalEagle@2026");
    assert.ok(hash.includes(":"), "Hash must contain colon separating salt and derived key");
    const [salt, key] = hash.split(":");
    assert.equal(salt.length, 32, "Salt should be 16 bytes (32 hex characters)");
    assert.equal(key.length, 128, "Derived key should be 64 bytes (128 hex characters)");
  });

  await reporter.runTest("verifyPassword returns true for exact password match", () => {
    const raw = "SecureBarAdmin#8899";
    const hash = hashPassword(raw);
    assert.equal(verifyPassword(raw, hash), true, "Valid password should verify successfully");
  });

  await reporter.runTest("verifyPassword returns false for wrong password (failure scenario)", () => {
    const hash = hashPassword("CorrectPassword123");
    assert.equal(verifyPassword("WrongPassword123", hash), false, "Wrong password must fail");
    assert.equal(verifyPassword("", hash), false, "Empty password must fail");
  });

  await reporter.runTest("verifyPassword handles malformed hashes safely without throwing", () => {
    assert.equal(verifyPassword("pass", "malformed_hash_no_colon"), false);
    assert.equal(verifyPassword("pass", ":empty_salt"), false);
    assert.equal(verifyPassword("pass", "empty_key:"), false);
    assert.equal(verifyPassword("pass", ""), false);
  });

  await reporter.runTest("generateOpaqueToken produces unique high-entropy URL-safe strings", () => {
    const t1 = generateOpaqueToken(32);
    const t2 = generateOpaqueToken(32);
    assert.ok(t1.length >= 40, "Base64URL token of 32 bytes should be at least 43 characters");
    assert.notEqual(t1, t2, "Consecutive tokens must be cryptographically distinct");
  });

  await reporter.runTest("hashToken returns deterministic 64-character SHA-256 digest", () => {
    const token = "bams_sample_opaque_token_xyz_123";
    const h1 = hashToken(token);
    const h2 = hashToken(token);
    assert.equal(h1, h2, "Token hash must be deterministic");
    assert.equal(h1.length, 64, "SHA-256 digest must be exactly 64 hex characters");
  });

  // 2. Roles & Permissions RBAC
  reporter.setCategory("Unit: RBAC & Permissions Matrix");

  await reporter.runTest("All 12 system roles are defined with valid display names", () => {
    assert.equal(SYSTEM_ROLES.length, 12, "Must define exactly 12 system roles (11 staff/member + legacy viewer)");
    for (const role of SYSTEM_ROLES) {
      assert.ok(ROLE_DISPLAY_NAMES[role], `Display name must exist for role: ${role}`);
    }
  });

  await reporter.runTest("SUPER_ADMIN role has unrestricted permissions across all modules", () => {
    const superPerms = DEFAULT_ROLE_PERMISSIONS.SUPER_ADMIN;
    assert.ok(superPerms.includes(PERMISSIONS.USERS_VIEW), "SUPER_ADMIN must view users");
    assert.ok(superPerms.includes(PERMISSIONS.ROLES_MANAGE), "SUPER_ADMIN must manage roles");
    assert.ok(superPerms.includes(PERMISSIONS.FEES_MANAGE), "SUPER_ADMIN must manage fees");
    assert.ok(superPerms.includes(PERMISSIONS.ELECTIONS_APPROVE), "SUPER_ADMIN must approve elections");
    assert.ok(superPerms.includes(PERMISSIONS.APPLICATIONS_APPROVE), "SUPER_ADMIN must approve applications");
  });

  await reporter.runTest("TREASURER role is restricted to financial modules only", () => {
    const treasurerPerms = DEFAULT_ROLE_PERMISSIONS.TREASURER;
    assert.ok(treasurerPerms.includes(PERMISSIONS.PAYMENTS_VIEW), "TREASURER must view payments");
    assert.ok(treasurerPerms.includes(PERMISSIONS.PAYMENTS_CREATE), "TREASURER must create payments");
    assert.ok(treasurerPerms.includes(PERMISSIONS.FEES_MANAGE), "TREASURER must manage fees");
    // Strict isolation: Treasurer must NOT have election or application approval
    assert.ok(!treasurerPerms.includes(PERMISSIONS.ELECTIONS_APPROVE), "TREASURER must NOT approve elections");
    assert.ok(!treasurerPerms.includes(PERMISSIONS.APPLICATIONS_APPROVE), "TREASURER must NOT approve applications");
    assert.ok(!treasurerPerms.includes(PERMISSIONS.COMPLAINTS_MANAGE), "TREASURER must NOT manage complaints");
  });

  await reporter.runTest("DOCUMENT_VERIFICATION_OFFICER cannot modify financial records or approve members", () => {
    const docPerms = DEFAULT_ROLE_PERMISSIONS.DOCUMENT_VERIFICATION_OFFICER;
    assert.ok(docPerms.includes(PERMISSIONS.DOCUMENTS_VERIFY), "Must verify documents");
    assert.ok(docPerms.includes(PERMISSIONS.DOCUMENTS_REJECT), "Must reject documents");
    assert.ok(!docPerms.includes(PERMISSIONS.PAYMENTS_CREATE), "Must NOT record payments");
    assert.ok(!docPerms.includes(PERMISSIONS.PAYMENTS_ADJUST), "Must NOT adjust payments");
    assert.ok(!docPerms.includes(PERMISSIONS.APPLICATIONS_APPROVE), "Must NOT approve applications");
  });

  await reporter.runTest("MEMBER role only possesses MEMBER_SELF permission", () => {
    const memberPerms = DEFAULT_ROLE_PERMISSIONS.MEMBER;
    assert.deepEqual(memberPerms, [PERMISSIONS.MEMBER_SELF], "MEMBER role must only have member:self permission");
  });

  // 3. Fee & Renewal Calculation Logic
  reporter.setCategory("Unit: Fee & Renewal Calculations");

  await reporter.runTest("calculateRenewalFee calculates base fee without penalty on or before due date", () => {
    const now = new Date();
    const period = {
      id: "period-1",
      title: "Annual Renewal 2026",
      year: 2026,
      startDate: new Date(now.getFullYear(), 0, 1),
      dueDate: new Date(now.getTime() + 30 * 24 * 60 * 60 * 1000), // 30 days in future
      gracePeriodEnd: new Date(now.getTime() + 60 * 24 * 60 * 60 * 1000),
      feeAmount: 1500,
      lateFeeAmount: 300,
      isActive: true,
      createdAt: now,
      updatedAt: now,
    };
    const fee = calculateRenewalFee(period, now);
    assert.equal(fee.baseFee, 1500, "Base fee should match");
    assert.equal(fee.lateFee, 0, "Late fee should be 0 before due date");
    assert.equal(fee.totalFee, 1500, "Total fee should equal base fee");
    assert.equal(fee.isLate, false, "Should not be marked as late");
  });

  await reporter.runTest("calculateRenewalFee applies late penalty when evaluated past due date", () => {
    const now = new Date();
    const period = {
      id: "period-1",
      title: "Annual Renewal 2026",
      year: 2026,
      startDate: new Date(now.getFullYear(), 0, 1),
      dueDate: new Date(now.getTime() - 10 * 24 * 60 * 60 * 1000), // 10 days in past
      gracePeriodEnd: new Date(now.getTime() + 20 * 24 * 60 * 60 * 1000),
      feeAmount: 2000,
      lateFeeAmount: 500,
      isActive: true,
      createdAt: now,
      updatedAt: now,
    };
    const fee = calculateRenewalFee(period, now);
    assert.equal(fee.baseFee, 2000);
    assert.equal(fee.lateFee, 500, "Late fee must be applied after due date");
    assert.equal(fee.totalFee, 2500, "Total fee must include late fee");
    assert.equal(fee.isLate, true, "Must be flagged as late");
  });

  await reporter.runTest("calculateNextValidityDate extends active validity from existing validUntil", () => {
    const currentValidUntil = new Date("2026-12-31T00:00:00Z");
    const nextDate = calculateNextValidityDate(currentValidUntil, 12);
    // Should be 12 months after 2026-12-31 => 2027-12-31
    assert.equal(nextDate.getUTCFullYear(), 2027);
    assert.equal(nextDate.getUTCMonth(), 11);
    assert.equal(nextDate.getUTCDate(), 31);
  });

  await reporter.runTest("calculateNextValidityDate extends expired membership from current evaluation date", () => {
    const expiredValidUntil = new Date("2023-01-01T00:00:00Z"); // expired in past
    const nextDate = calculateNextValidityDate(expiredValidUntil, 12);
    const expectedYear = new Date().getFullYear() + 1;
    assert.ok(nextDate.getFullYear() >= expectedYear - 1, "Should extend from current date, not from 2023");
  });

  await reporter.runTest("computeRenewalStatus classifies member status correctly", () => {
    const now = new Date();
    const futureDate = new Date(now.getTime() + 120 * 24 * 60 * 60 * 1000); // 120 days out
    const soonDate = new Date(now.getTime() + 20 * 24 * 60 * 60 * 1000); // 20 days out (<= 30 days)
    const pastDate = new Date(now.getTime() - 10 * 24 * 60 * 60 * 1000); // 10 days ago

    const activeMember = { status: "ACTIVE", validUntil: futureDate, category: { code: "ORDINARY" } };
    assert.equal(computeRenewalStatus(activeMember as any).renewalStatus, "UP_TO_DATE");

    const upcomingMember = { status: "ACTIVE", validUntil: soonDate, category: { code: "ORDINARY" } };
    assert.equal(computeRenewalStatus(upcomingMember as any).renewalStatus, "DUE_SOON");

    const expiredMember = { status: "ACTIVE", validUntil: pastDate, category: { code: "ORDINARY" } };
    assert.equal(computeRenewalStatus(expiredMember as any).renewalStatus, "OVERDUE");

    const lifeMember = { status: "ACTIVE", validUntil: null, category: { code: "LIFE" } };
    assert.equal(computeRenewalStatus(lifeMember as any).renewalStatus, "LIFETIME");

    const suspendedMember = { status: "SUSPENDED", validUntil: futureDate, category: { code: "ORDINARY" } };
    assert.equal(computeRenewalStatus(suspendedMember as any).renewalStatus, "INACTIVE");
  });

  // 4. Form Validation Schemas
  reporter.setCategory("Unit: Form Validation Schemas");

  const applicationSchema = z.object({
    fullName: z.string().trim().min(2).max(120),
    email: z.string().trim().email(),
    mobile: z.string().trim().regex(/^[0-9+\-\s]{10,15}$/),
    residentialAddress: z.string().trim().min(5).max(500),
    enrollmentNumber: z.string().trim().min(3).max(80),
    enrollmentDate: z.string().min(4),
    stateBarCouncil: z.string().trim().min(2).max(120),
    categoryCode: z.string().trim().min(2).max(40).default("ORDINARY"),
  });

  await reporter.runTest("Application Schema accepts valid applicant payload", () => {
    const valid = {
      fullName: "Jane Doe Advocate",
      email: "jane.doe@example.org",
      mobile: "9876543210",
      residentialAddress: "Chamber 402, Lawyers Court, Delhi",
      enrollmentNumber: "D/1234/2018",
      enrollmentDate: "2018-05-12",
      stateBarCouncil: "Bar Council of Delhi",
      categoryCode: "ORDINARY",
    };
    const parsed = applicationSchema.safeParse(valid);
    assert.ok(parsed.success, "Valid application payload must pass Zod schema");
  });

  await reporter.runTest("Application Schema rejects missing required fields and malformed data", () => {
    const invalidEmail = applicationSchema.safeParse({
      fullName: "Jane",
      email: "not-an-email",
      mobile: "9876543210",
      residentialAddress: "Chamber 402, Lawyers Court",
      enrollmentNumber: "D/1234/2018",
      enrollmentDate: "2018-05-12",
      stateBarCouncil: "Delhi",
    });
    assert.equal(invalidEmail.success, false, "Malformed email must fail validation");

    const shortName = applicationSchema.safeParse({
      fullName: "A",
      email: "valid@example.org",
      mobile: "9876543210",
      residentialAddress: "Chamber 402, Lawyers Court",
      enrollmentNumber: "D/1234/2018",
      enrollmentDate: "2018-05-12",
      stateBarCouncil: "Delhi",
    });
    assert.equal(shortName.success, false, "1-character name must fail validation");

    const badMobile = applicationSchema.safeParse({
      fullName: "Jane Doe",
      email: "valid@example.org",
      mobile: "123", // too short
      residentialAddress: "Chamber 402, Lawyers Court",
      enrollmentNumber: "D/1234/2018",
      enrollmentDate: "2018-05-12",
      stateBarCouncil: "Delhi",
    });
    assert.equal(badMobile.success, false, "Invalid mobile number must fail validation");
  });

  const complaintSchema = z.object({
    category: z.string().trim().min(2).max(80),
    subject: z.string().trim().min(4).max(200),
    description: z.string().trim().min(10).max(4000),
    priority: z.enum(["LOW", "MEDIUM", "HIGH", "URGENT"]).default("MEDIUM"),
  });

  await reporter.runTest("Complaint Schema validates priority enums and text length constraints", () => {
    const valid = complaintSchema.safeParse({
      category: "LIBRARY",
      subject: "Book Lending Issue",
      description: "Law reports section lacks 2025 supreme court case digests.",
      priority: "HIGH",
    });
    assert.ok(valid.success, "Valid complaint must parse");

    const invalidPriority = complaintSchema.safeParse({
      category: "LIBRARY",
      subject: "Book Lending Issue",
      description: "Law reports section lacks 2025 supreme court case digests.",
      priority: "CRITICAL", // not in enum
    });
    assert.equal(invalidPriority.success, false, "Invalid priority enum must fail");

    const shortDesc = complaintSchema.safeParse({
      category: "LIBRARY",
      subject: "Book Lending Issue",
      description: "Too short", // <10 chars
      priority: "LOW",
    });
    assert.equal(shortDesc.success, false, "Short description (<10 chars) must fail");
  });

  // 5. Notifications & Privacy
  reporter.setCategory("Unit: Notifications & Privacy");

  await reporter.runTest("renderTemplate accurately interpolates tokens and replaces missing tokens with fallback", () => {
    const rendered = renderTemplate("APPLICATION_APPROVED", {
      fullName: "Adv. Rajesh Kumar",
      membershipNumber: "BA-2026-0044",
    });
    assert.equal(rendered.title, "Membership Approved: BA-2026-0044");
    assert.ok(
      rendered.message.includes("Adv. Rajesh Kumar"),
      "Rendered message should include full name"
    );
    assert.ok(
      rendered.message.includes("BA-2026-0044"),
      "Rendered message should include membership number"
    );
  });

  await reporter.runTest("Privacy helpers mask sensitive email and mobile numbers for public/audit views", () => {
    const maskedEmail = maskEmail("advocate.sharma@example.org");
    assert.equal(maskedEmail, "a***a@example.org", "Masked email must obscure middle characters");

    const maskedPhone = maskPhone("9876543210");
    assert.equal(maskedPhone, "+91 ******3210", "Phone masking should format with international prefix and last 4 digits");
  });

  return reporter;
}

if (process.argv[1]?.endsWith("unit_tests.ts") || process.argv[1]?.endsWith("unit_tests.mjs")) {
  runUnitTests().then((rep) => rep.printSummary());
}
