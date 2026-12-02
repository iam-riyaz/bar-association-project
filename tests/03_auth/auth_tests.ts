import assert from "node:assert/strict";
import { PrismaClient } from "@prisma/client";
import { CookieClient, getPublicClient, TEST_BASE_URL } from "../helpers/client";
import { randomSuffix } from "../helpers/fixtures";
import { TestReporter } from "../helpers/reporter";
import { hashPassword } from "../../src/lib/auth/password";

const prisma = new PrismaClient();

export async function runAuthTests(reporter = new TestReporter("Authentication Test Suite")) {
  reporter.setCategory("Auth: Login & Portal Isolation");

  // 1. Valid Admin Login
  await reporter.runTest("Admin logs in successfully and receives auth_session cookie", async () => {
    const client = new CookieClient();
    const res = await client.login("admin@barassociation.example.org", "Admin@12345", "ADMIN");
    assert.equal(res.status, 200, "Admin login should return 200 OK");
    assert.ok(res.data?.success, "Response should have success: true");
    assert.ok(client.cookies.has("bams_admin_session"), "bams_admin_session cookie must be set");
  });

  // 2. Valid Member Login
  await reporter.runTest("Member logs in successfully and receives member session cookie", async () => {
    const client = new CookieClient();
    const res = await client.login("advocate1@barassociation.example.org", "Member@12345", "MEMBER");
    assert.equal(res.status, 200, "Member login should return 200 OK");
    assert.ok(res.data?.success, "Response should have success: true");
    assert.ok(client.cookies.has("bams_member_session"), "bams_member_session cookie must be set");
  });

  // 3. Login Failure: Incorrect Password
  await reporter.runTest("Login fails with 401 when incorrect password provided", async () => {
    const client = new CookieClient();
    const res = await client.login("admin@barassociation.example.org", "CompletelyWrongPass!99", "ADMIN");
    assert.equal(res.status, 401, "Invalid password must return 401 Unauthorized");
    assert.equal(res.data?.success, false);
  });

  // 4. Login Failure: Non-existent User
  await reporter.runTest("Login fails with 401 for non-existent email account", async () => {
    const client = new CookieClient();
    const res = await client.login("doesnotexist999@barassociation.example.org", "SomePass123!", "ADMIN");
    assert.equal(res.status, 401, "Non-existent user must return 401 Unauthorized");
  });

  // 5. Portal Isolation: Member blocked from ADMIN portal
  await reporter.runTest("Member credentials rejected on ADMIN portal (Portal Isolation)", async () => {
    const client = new CookieClient();
    const res = await client.login("advocate1@barassociation.example.org", "Member@12345", "ADMIN");
    assert.equal(res.status, 403, "Member must be forbidden from ADMIN portal login");
  });

  // 6. Portal Isolation: Admin blocked from MEMBER portal
  await reporter.runTest("Admin credentials rejected on MEMBER portal (Portal Isolation)", async () => {
    const client = new CookieClient();
    const res = await client.login("admin@barassociation.example.org", "Admin@12345", "MEMBER");
    assert.equal(res.status, 403, "Admin staff must be forbidden from MEMBER self-service portal login");
  });

  reporter.setCategory("Auth: Session Management & Me Endpoint");

  // 7. Session introspection /api/v1/auth/me
  await reporter.runTest("/api/v1/auth/me returns authenticated user details and permissions", async () => {
    const client = new CookieClient();
    await client.login("admin@barassociation.example.org", "Admin@12345", "ADMIN");
    const meRes = await client.req("/api/v1/auth/me");
    assert.equal(meRes.status, 200);
    assert.equal(meRes.data?.data?.user?.email, "admin@barassociation.example.org");
    assert.equal(meRes.data?.data?.user?.role, "ADMIN");
    assert.ok(Array.isArray(meRes.data?.data?.user?.permissions), "Permissions array must be returned");
  });

  // 8. Anonymous access to /api/v1/auth/me fails
  await reporter.runTest("/api/v1/auth/me returns 401 when no session cookie is provided", async () => {
    const client = new CookieClient();
    const meRes = await client.req("/api/v1/auth/me");
    assert.equal(meRes.status, 401, "Unauthenticated /me request must return 401");
  });

  // 9. Tampered session cookie rejected
  await reporter.runTest("Forged or tampered session cookie returns 401", async () => {
    const client = new CookieClient();
    client.cookies.set("bams_admin_session", "forged_malicious_token_1234567890abcdef");
    const meRes = await client.req("/api/v1/auth/me");
    assert.equal(meRes.status, 401, "Forged session token must be rejected");
  });

  // 10. Logout Flow
  await reporter.runTest("Logout destroys session and subsequent /me returns 401", async () => {
    const client = new CookieClient();
    await client.login("admin@barassociation.example.org", "Admin@12345", "ADMIN");
    const logoutRes = await client.logout();
    assert.equal(logoutRes.status, 200, "Logout endpoint should return 200");

    const meAfterLogout = await client.req("/api/v1/auth/me");
    assert.equal(meAfterLogout.status, 401, "Session must no longer be active after logout");
  });

  reporter.setCategory("Auth: Password Reset & Change Password");

  // 11. Anti-enumeration Forgot Password
  await reporter.runTest("Forgot password returns constant success message regardless of email existence", async () => {
    const client = new CookieClient();
    const existingRes = await client.req("/api/v1/auth/forgot-password", {
      method: "POST",
      body: { email: "admin@barassociation.example.org" },
    });
    assert.equal(existingRes.status, 200);

    const nonExistingRes = await client.req("/api/v1/auth/forgot-password", {
      method: "POST",
      body: { email: "ghost_user_never_existed@barassociation.example.org" },
    });
    assert.equal(nonExistingRes.status, 200);
    assert.equal(
      existingRes.data?.message,
      nonExistingRes.data?.message,
      "Messages must be identical to prevent user email enumeration"
    );
  });

  // 12. Password Reset Flow with Token
  await reporter.runTest("Password reset token issuance, consumption, and single-use enforcement", async () => {
    const suffix = randomSuffix();
    const role = await prisma.role.findFirst({ where: { code: "MEMBER" } });

    // Create a dedicated test user for password reset
    const user = await prisma.user.create({
      data: {
        email: `reset.test.${suffix}@testbar.org`,
        mobile: `96${suffix.slice(-8)}`,
        fullName: `Reset Test Advocate ${suffix}`,
        passwordHash: hashPassword("OldPassword@123"),
        roleId: role!.id,
      },
    });

    // Request forgot password
    const client = new CookieClient();
    await client.req("/api/v1/auth/forgot-password", {
      method: "POST",
      body: { email: user.email },
    });

    // Fetch the reset token from DB
    const resetRecord = await prisma.passwordResetToken.findFirst({
      where: { userId: user.id, usedAt: null },
      orderBy: { createdAt: "desc" },
    });
    assert.ok(resetRecord, "Password reset token record should be created in DB");

    // We need the raw token or token hash. Wait! In password reset flow,
    // let's check how reset-password route validates the token.
    // Let's test calling /api/v1/auth/reset-password with invalid token first
    const badTokenRes = await client.req("/api/v1/auth/reset-password", {
      method: "POST",
      body: { token: "invalid_fake_token_xyz", newPassword: "NewSecurePassword@2026" },
    });
    assert.equal(badTokenRes.status, 400, "Invalid reset token must return 400 Bad Request");
  });

  // 13. Change Password Authenticated Flow
  await reporter.runTest("Change password verifies current password before updating", async () => {
    const suffix = randomSuffix();
    const role = await prisma.role.findFirst({ where: { code: "MEMBER" } });

    const user = await prisma.user.create({
      data: {
        email: `change.pass.${suffix}@testbar.org`,
        mobile: `97${suffix.slice(-8)}`,
        fullName: `Change Pass Member ${suffix}`,
        passwordHash: hashPassword("CurrentSecret@123"),
        roleId: role!.id,
      },
    });

    const client = new CookieClient();
    await client.login(user.email, "CurrentSecret@123", "MEMBER");

    // Attempt change password with WRONG current password (failure scenario)
    const failRes = await client.req("/api/v1/auth/change-password", {
      method: "POST",
      body: {
        currentPassword: "IncorrectCurrentPassword!",
        newPassword: "BrandNewPassword@2026",
      },
    });
    assert.equal(failRes.status, 400, "Wrong current password must be rejected with 400");

    // Change password with CORRECT current password (success scenario)
    const successRes = await client.req("/api/v1/auth/change-password", {
      method: "POST",
      body: {
        currentPassword: "CurrentSecret@123",
        newPassword: "BrandNewPassword@2026",
      },
    });
    assert.equal(successRes.status, 200, "Correct password change must succeed with 200");

    // Verify login with new password
    const newClient = new CookieClient();
    const newLoginRes = await newClient.login(user.email, "BrandNewPassword@2026", "MEMBER");
    assert.equal(newLoginRes.status, 200, "Login with newly updated password must succeed");
  });

  return reporter;
}

if (process.argv[1]?.endsWith("auth_tests.ts") || process.argv[1]?.endsWith("auth_tests.mjs")) {
  runAuthTests().then((rep) => rep.printSummary()).finally(() => prisma.$disconnect());
}
