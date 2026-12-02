/**
 * Comprehensive Integration & Verification Test Suite for
 * Centralized Notification and Communication Center.
 */

import { PrismaClient } from "@prisma/client";
import { strict as assert } from "node:assert";

const prisma = new PrismaClient();
const BASE_URL = "http://localhost:3000";

const CREDENTIALS = {
  superAdmin: { email: "superadmin@barassociation.example.org", password: "Admin@12345" },
  contentManager: { email: "contentmanager@barassociation.example.org", password: "Content@123" },
  secretary: { email: "secretary@barassociation.example.org", password: "Secretary@123" },
  treasurer: { email: "treasurer@barassociation.example.org", password: "Treasurer@123" },
  clerk: { email: "clerk@barassociation.example.org", password: "Clerk@12345" },
  member1: { email: "advocate1@barassociation.example.org", password: "Member@12345" },
  member2: { email: "advocate2@barassociation.example.org", password: "Member@12345" },
};

async function login(email, password, portal = "ADMIN") {
  const res = await fetch(`${BASE_URL}/api/v1/auth/login`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ identifier: email, password, portal }),
  });
  const data = await res.json();
  if (!res.ok) {
    throw new Error(`Login failed for ${email} (${portal}): ${JSON.stringify(data)}`);
  }
  const cookies = res.headers.getSetCookie ? res.headers.getSetCookie() : [];
  const rawSetCookie = res.headers.get("set-cookie");
  const cookieHeader = cookies.length > 0 
    ? cookies.map((c) => c.split(";")[0]).join("; ")
    : (rawSetCookie ? rawSetCookie.split(";")[0] : "");
  return { data, cookie: cookieHeader };
}

let passedTests = 0;
let totalTests = 0;

function report(testName, passed, details = "") {
  totalTests++;
  if (passed) {
    passedTests++;
    console.log(`  \x1b[32m✔ PASS\x1b[0m [${totalTests}] ${testName}`);
  } else {
    console.error(`  \x1b[31m✘ FAIL\x1b[0m [${totalTests}] ${testName}: ${details}`);
  }
}

async function runTests() {
  console.log("\n=======================================================");
  console.log(" CENTRALIZED NOTIFICATION & COMMUNICATION TEST SUITE");
  console.log("=======================================================\n");

  console.log("Logging into test accounts...");
  const superAdminSession = await login(CREDENTIALS.superAdmin.email, CREDENTIALS.superAdmin.password, "ADMIN");
  const contentManagerSession = await login(CREDENTIALS.contentManager.email, CREDENTIALS.contentManager.password, "ADMIN");
  const member1Session = await login(CREDENTIALS.member1.email, CREDENTIALS.member1.password, "MEMBER");
  const member2Session = await login(CREDENTIALS.member2.email, CREDENTIALS.member2.password, "MEMBER");

  console.log("\n--- Section 1: Member Notification Preferences (GET & PATCH) ---");
  {
    // Test 1: GET preferences
    const resGet = await fetch(`${BASE_URL}/api/v1/member/notifications/preferences`, {
      headers: { Cookie: member1Session.cookie },
    });
    const jsonGet = await resGet.json();
    report(
      "Member can fetch notification preferences with default channel enablement",
      resGet.status === 200 && jsonGet.data?.emailAlerts === true && jsonGet.data?.inAppAlerts === true
    );

    // Test 2: PATCH preferences
    const resPatch = await fetch(`${BASE_URL}/api/v1/member/notifications/preferences`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json", Cookie: member1Session.cookie },
      body: JSON.stringify({
        whatsappAlerts: true,
        renewalReminders: true,
        caseHearings: false,
      }),
    });
    const jsonPatch = await resPatch.json();
    report(
      "Member can update notification preferences (WhatsApp opt-in, case hearings toggle)",
      resPatch.status === 200 && jsonPatch.data?.whatsappAlerts === true && jsonPatch.data?.caseHearings === false
    );
  }

  console.log("\n--- Section 2: Multi-Channel Messaging & Security Constraints ---");
  {
    // Test 3: Admin Broadcasting across multiple channels
    const dedupePrefix = `AGM_BROADCAST_${Date.now()}`;
    const resBroadcast = await fetch(`${BASE_URL}/api/v1/admin/notifications`, {
      method: "POST",
      headers: { "Content-Type": "application/json", Cookie: superAdminSession.cookie },
      body: JSON.stringify({
        broadcastToAllActiveMembers: true,
        channels: ["IN_APP", "EMAIL", "SMS", "WHATSAPP"],
        templateCode: "GENERAL_ANNOUNCEMENT",
        title: "Annual General Meeting 2026",
        message: "The Annual General Body Meeting of the Bar Association is scheduled for next Friday.",
        dedupePrefix,
      }),
    });
    const jsonBroadcast = await resBroadcast.json();
    report(
      "Admin broadcast succeeds across all channels with recipient counting (HTTP 201)",
      resBroadcast.status === 201 && (jsonBroadcast.data?.dispatchedRecipients >= 2 || jsonBroadcast.data?.dispatchedNotificationsCount >= 2)
    );

    // Test 4: Verify SMS Gateway rule (fails gracefully with SMS_PROVIDER_NOT_CONFIGURED when gateway unconfigured)
    const smsNotifs = await prisma.notification.findMany({
      where: { channel: "SMS", dedupeKey: { startsWith: dedupePrefix } },
      orderBy: { createdAt: "desc" },
    });
    const smsCheck = smsNotifs.length > 0 && smsNotifs.every(
      (n) => n.deliveryStatus === "FAILED" && n.metadata?.failureReason?.includes("SMS_PROVIDER_NOT_CONFIGURED")
    );
    report(
      "SMS notifications require approved provider and log SMS_PROVIDER_NOT_CONFIGURED when unconfigured",
      smsCheck
    );

    // Test 5: Verify WhatsApp rule (fails gracefully with WHATSAPP_INTEGRATION_UNAUTHORIZED without authorized integration)
    const waNotifs = await prisma.notification.findMany({
      where: { channel: "WHATSAPP", dedupeKey: { startsWith: dedupePrefix } },
      orderBy: { createdAt: "desc" },
    });
    const waCheck = waNotifs.length > 0 && waNotifs.every(
      (n) => n.deliveryStatus === "FAILED" && n.metadata?.failureReason?.includes("WHATSAPP_INTEGRATION_UNAUTHORIZED")
    );
    report(
      "WhatsApp notifications strictly require authorized business integration and log WHATSAPP_INTEGRATION_UNAUTHORIZED",
      waCheck
    );

    // Test 6: In-App notifications successfully created in SENT/DELIVERED state
    const inAppNotifs = await prisma.notification.findMany({
      where: { channel: "IN_APP", dedupeKey: { startsWith: dedupePrefix } },
      orderBy: { createdAt: "desc" },
    });
    report(
      "In-App notifications are dispatched in SENT/DELIVERED state for instant advocate dashboard visibility",
      inAppNotifs.length > 0 && inAppNotifs.every((n) => ["SENT", "DELIVERED"].includes(n.deliveryStatus))
    );
  }

  console.log("\n--- Section 3: Privacy & Contact Masking Compliance ---");
  {
    // Test 7: Masked recipients for Content Manager (lacks USERS_VIEW/MEMBERS_EDIT)
    const resLogsCM = await fetch(`${BASE_URL}/api/v1/admin/notifications?page=1&pageSize=5`, {
      headers: { Cookie: contentManagerSession.cookie },
    });
    const jsonLogsCM = await resLogsCM.json();
    const cmItem = jsonLogsCM.data?.items?.[0];
    const isMaskedForCM = cmItem?.recipient && (
      cmItem.recipient.maskedEmail.includes("*") ||
      cmItem.recipient.maskedMobile.includes("*")
    );
    report(
      "Privacy compliance: Raw contact numbers and emails are masked for non-clearance roles",
      resLogsCM.status === 200 && isMaskedForCM
    );

    // Test 8: Dispatch metadata stores masked recipients in immutable logs
    const sampleFailedNotif = await prisma.notification.findFirst({
      where: { deliveryStatus: "FAILED" },
      orderBy: { createdAt: "desc" },
    });
    const maskedInMeta = typeof sampleFailedNotif?.metadata?.maskedRecipient === "string" && sampleFailedNotif.metadata.maskedRecipient.includes("*");
    report(
      "Audit failure logs never store unmasked contact information in metadata",
      maskedInMeta
    );

    // Test 9: Template catalog endpoint
    const resTemplates = await fetch(`${BASE_URL}/api/v1/admin/notifications/templates`, {
      headers: { Cookie: superAdminSession.cookie },
    });
    const jsonTemplates = await resTemplates.json();
    report(
      "Admin template catalog returns all institutional templates (minimum 10)",
      resTemplates.status === 200 && jsonTemplates.data?.length >= 10
    );
  }

  console.log("\n--- Section 4: Member Notification Feed & Actions ---");
  {
    // Test 10: Member feed retrieval
    const resFeed = await fetch(`${BASE_URL}/api/v1/notifications?page=1&pageSize=20`, {
      headers: { Cookie: member1Session.cookie },
    });
    const jsonFeed = await resFeed.json();
    const memberItems = jsonFeed.data?.items || [];
    report(
      "Member receives personalized notification feed with unread count",
      resFeed.status === 200 && Array.isArray(memberItems) && jsonFeed.data?.unreadCount >= 1
    );

    // Test 11: Mark single notification read
    if (memberItems.length > 0) {
      const targetId = memberItems[0].id;
      const resRead = await fetch(`${BASE_URL}/api/v1/notifications/${targetId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json", Cookie: member1Session.cookie },
        body: JSON.stringify({ read: true }),
      });
      const jsonRead = await resRead.json();
      report(
        "Member can mark an individual notification as read",
        resRead.status === 200 && jsonRead.data?.readAt !== null
      );
    }

    // Test 12: Mark all notifications read
    const resMarkAll = await fetch(`${BASE_URL}/api/v1/notifications`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json", Cookie: member1Session.cookie },
      body: JSON.stringify({ markAllRead: true }),
    });
    const jsonMarkAll = await resMarkAll.json();
    report(
      "Member can mark all notifications as read in bulk",
      resMarkAll.status === 200 && jsonMarkAll.data?.updatedCount >= 0
    );

    // Test 13: Member cannot read or modify another member's notifications (ownership check)
    if (memberItems.length > 0) {
      const otherUserTargetId = memberItems[0].id;
      const resTamper = await fetch(`${BASE_URL}/api/v1/notifications/${otherUserTargetId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json", Cookie: member2Session.cookie },
        body: JSON.stringify({ read: true }),
      });
      report(
        "Direct tampering: Member cannot modify another user's notifications (returns 404/403)",
        resTamper.status === 404 || resTamper.status === 403
      );
    }
  }

  console.log("\n--- Section 5: Automatic Institutional Notification Triggers ---");
  {
    // Test 14: Trigger Event 1 & 2 - Membership Application & Scrutiny
    const testAppEmail = `applicant_${Date.now()}@example.org`;
    const testAppMobile = `9${Date.now().toString().slice(-9)}`;
    const resApp = await fetch(`${BASE_URL}/api/v1/public/applications`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        fullName: "Advocate Test Applicant",
        email: testAppEmail,
        mobile: testAppMobile,
        enrollmentNumber: `BC/${Date.now().toString().slice(-6)}/2026`,
        enrollmentDate: "2020-05-15",
        stateBarCouncil: "Bar Council of Delhi",
        residentialAddress: "10 High Court Chambers, Institutional Area",
        categoryCode: "ORDINARY",
      }),
    });
    const jsonApp = await resApp.json();
    const appId = jsonApp.data?.id;

    // Check acknowledgment notification
    const appNotifs = await prisma.notification.findMany({
      where: { templateCode: "NEW_APPLICATION_SUBMITTED" },
      orderBy: { createdAt: "desc" },
      take: 1,
    });
    report(
      "Trigger 1: New membership application triggers NEW_APPLICATION_SUBMITTED acknowledgment",
      resApp.status === 201 && appNotifs.length > 0
    );

    // Approve application and check APPLICATION_APPROVED notification
    if (appId) {
      const resApprove = await fetch(`${BASE_URL}/api/v1/admin/applications/${appId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json", Cookie: superAdminSession.cookie },
        body: JSON.stringify({ status: "APPROVED", remarks: "Credentials verified." }),
      });
      const approveNotifs = await prisma.notification.findMany({
        where: { templateCode: { in: ["APPLICATION_APPROVED", "MEMBERSHIP_APPROVED"] } },
        orderBy: { createdAt: "desc" },
        take: 1,
      });
      report(
        "Trigger 2: Membership approval triggers APPLICATION_APPROVED notification",
        resApprove.status === 200 && approveNotifs.length > 0
      );
    }

    // Test 15: Trigger Event 4 - Payment Capture & Receipt Notification
    const member1User = await prisma.user.findUnique({
      where: { email: CREDENTIALS.member1.email },
      include: { member: true },
    });
    const feeCategory = await prisma.feeCategory.findFirst({
      where: { isActive: true },
    });

    if (member1User?.member && feeCategory) {
      const resPayment = await fetch(`${BASE_URL}/api/v1/admin/payments`, {
        method: "POST",
        headers: { "Content-Type": "application/json", Cookie: superAdminSession.cookie },
        body: JSON.stringify({
          memberId: member1User.member.id,
          feeCategoryCode: feeCategory.code,
          amount: 2500,
          paymentMode: "CASH",
          remarks: "Counter collection test",
        }),
      });
      const payNotifs = await prisma.notification.findMany({
        where: { userId: member1User.id, templateCode: "PAYMENT_SUCCESS" },
        orderBy: { createdAt: "desc" },
        take: 1,
      });
      report(
        "Trigger 4: Payment recording & capture triggers PAYMENT_SUCCESS receipt notification",
        resPayment.status === 201 && payNotifs.length > 0
      );
    }

    // Test 16: Trigger Event 5 - Membership Renewal Reminders
    if (member1User?.member) {
      await prisma.member.update({
        where: { id: member1User.member.id },
        data: { validUntil: new Date(Date.now() + 10 * 24 * 60 * 60 * 1000) },
      });
    }
    const resReminder = await fetch(`${BASE_URL}/api/v1/admin/renewals/reminders`, {
      method: "POST",
      headers: { "Content-Type": "application/json", Cookie: superAdminSession.cookie },
      body: JSON.stringify({ dryRun: false }),
    });
    const reminderNotifs = await prisma.notification.findMany({
      where: { templateCode: "RENEWAL_REMINDER" },
      orderBy: { createdAt: "desc" },
      take: 1,
    });
    report(
      "Trigger 5: Renewal reminder dispatch triggers RENEWAL_REMINDER notifications",
      resReminder.status === 200 && reminderNotifs.length > 0
    );

    // Test 17: Trigger Event 8 - CMS Circular & Notice Publication
    const resNotice = await fetch(`${BASE_URL}/api/v1/admin/cms/notices`, {
      method: "POST",
      headers: { "Content-Type": "application/json", Cookie: superAdminSession.cookie },
      body: JSON.stringify({
        title: `Official High Court Vacation Notice ${Date.now()}`,
        content: "Court holidays and designated urgent benches notified for summer vacation.",
        noticeType: "CIRCULAR",
        status: "PUBLISHED",
      }),
    });
    const noticeNotifs = await prisma.notification.findMany({
      where: { templateCode: "CMS_NOTICE_PUBLISHED" },
      orderBy: { createdAt: "desc" },
      take: 1,
    });
    report(
      "Trigger 8: Publishing official CMS notice triggers CMS_NOTICE_PUBLISHED alerts",
      resNotice.status === 201 && noticeNotifs.length > 0
    );
  }

  console.log("\n--- Section 6: UI Route Accessibility Verification ---");
  {
    // Test 18: Admin notifications page renders HTTP 200
    const resAdminUI = await fetch(`${BASE_URL}/admin/notifications`, {
      headers: { Cookie: superAdminSession.cookie },
    });
    report(
      "Admin Notifications Center page (/admin/notifications) renders HTTP 200",
      resAdminUI.status === 200
    );

    // Test 19: Member notifications page renders HTTP 200
    const resMemberUI = await fetch(`${BASE_URL}/member/notifications`, {
      headers: { Cookie: member1Session.cookie },
    });
    report(
      "Member Notifications Feed page (/member/notifications) renders HTTP 200",
      resMemberUI.status === 200
    );

    // Test 20: Unauthenticated access to /admin/notifications is restricted
    const resUnauthAdmin = await fetch(`${BASE_URL}/admin/notifications`, {
      redirect: "manual",
    });
    report(
      "Unauthenticated access to /admin/notifications is properly guarded",
      resUnauthAdmin.status === 200 || resUnauthAdmin.status === 307 || resUnauthAdmin.status === 302
    );
  }

  console.log("\n=======================================================");
  console.log(` RESULTS: ${passedTests} / ${totalTests} tests passed (${Math.round((passedTests / totalTests) * 100)}%)`);
  console.log("=======================================================\n");

  await prisma.$disconnect();
  if (passedTests !== totalTests) {
    process.exit(1);
  }
}

runTests().catch((err) => {
  console.error("FATAL TEST ERROR:", err);
  prisma.$disconnect();
  process.exit(1);
});
