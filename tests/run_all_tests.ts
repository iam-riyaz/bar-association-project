import { PrismaClient } from "@prisma/client";
import { TestReporter } from "./helpers/reporter";
import { runUnitTests } from "./01_unit/unit_tests";
import { runDatabaseTests } from "./02_database/database_tests";
import { runAuthTests } from "./03_auth/auth_tests";
import { runRbacTests } from "./04_roles_and_permissions/rbac_tests";
import { runApplicationWorkflowTests } from "./05_membership_application/application_workflow_tests";
import { runDocumentWorkflowTests } from "./06_documents/document_workflow_tests";
import { runPaymentWorkflowTests } from "./07_payments/payment_workflow_tests";
import { runRenewalWorkflowTests } from "./08_renewals/renewal_workflow_tests";
import { runComplaintWorkflowTests } from "./09_complaints/complaint_workflow_tests";
import { runApiIntegrationTests } from "./11_api_integration/api_integration_tests";
import { runE2EJourneys } from "./10_e2e/e2e_critical_journeys";
import { runNavigationTests } from "./12_navigation/navigation_tests";

const prisma = new PrismaClient();

export async function runCompleteAutomatedTestSuite() {
  const masterReporter = new TestReporter("Bar Association Management System — Comprehensive Test Suite");

  console.log("\n" + "=".repeat(85));
  console.log("   BAR ASSOCIATION MANAGEMENT SYSTEM — MASTER AUTOMATED TEST RUNNER   ");
  console.log("=".repeat(85) + "\n");

  try {
    console.log(">> 1. Executing Unit Test Suite (Auth, Cryptography, RBAC, Calculations & Validation)...");
    await runUnitTests(masterReporter);

    console.log("\n>> 2. Executing Database Test Suite (Prisma Models, Constraints, Soft-Deletes & Indexes)...");
    await runDatabaseTests(masterReporter);

    console.log("\n>> 3. Executing Authentication Test Suite (Login, Sessions, Portal Isolation, Password Reset)...");
    await runAuthTests(masterReporter);

    console.log("\n>> 4. Executing Role & Permission Matrix Test Suite (RBAC Enforcement, Role Isolation, IDOR)...");
    await runRbacTests(masterReporter);

    console.log("\n>> 5. Executing Membership Application & Scrutiny Workflow Test Suite...");
    await runApplicationWorkflowTests(masterReporter);

    console.log("\n>> 6. Executing Document Management, Upload & Streaming Test Suite...");
    await runDocumentWorkflowTests(masterReporter);

    console.log("\n>> 7. Executing Payment Gateway & Financial Workflow Test Suite (Razorpay Sandbox, Receipts)...");
    await runPaymentWorkflowTests(masterReporter);

    console.log("\n>> 8. Executing Membership Renewal Lifecycle Test Suite...");
    await runRenewalWorkflowTests(masterReporter);

    console.log("\n>> 9. Executing Grievance & Complaint Lifecycle Test Suite...");
    await runComplaintWorkflowTests(masterReporter);

    console.log("\n>> 10. Executing API Integration & External Gateway Test Suite (Public, CMS, Services)...");
    await runApiIntegrationTests(masterReporter);

    console.log("\n>> 11. Executing End-to-End Critical User Journeys (Onboarding, Renewal, Grievance, Audit)...");
    await runE2EJourneys(masterReporter);

    console.log("\n>> 12. Executing Navigation Consistency, Auth Redirects & Role-Aware Navigation Suite...");
    await runNavigationTests(masterReporter);

  } catch (fatalError) {
    console.error("\n[FATAL ERROR IN TEST EXECUTION RUNNER]", fatalError);
  } finally {
    await prisma.$disconnect();
  }

  const summary = masterReporter.printSummary();

  if (summary.failed > 0) {
    process.exitCode = 1;
  } else {
    process.exitCode = 0;
  }

  return summary;
}

if (process.argv[1]?.endsWith("run_all_tests.ts") || process.argv[1]?.endsWith("run_all_tests.mjs")) {
  runCompleteAutomatedTestSuite();
}
