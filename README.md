# Bar Association Management System (BAMS)

[![Production Optimized](https://img.shields.io/badge/Status-Production%20Ready-emerald.svg)](https://github.com)
[![Next.js 15](https://img.shields.io/badge/Next.js-15.5.29-black.svg)](https://nextjs.org/)
[![React 19](https://img.shields.io/badge/React-19.1.0-blue.svg)](https://react.dev/)
[![TypeScript](https://img.shields.io/badge/TypeScript-5.8.3-blue.svg)](https://www.typescriptlang.org/)
[![Prisma ORM](https://img.shields.io/badge/Prisma-6.6.0-indigo.svg)](https://www.prisma.io/)
[![PostgreSQL](https://img.shields.io/badge/PostgreSQL-16+-336791.svg)](https://www.postgresql.org/)
[![Tests Passing](https://img.shields.io/badge/Tests-119%20Passed%20%7C%200%20Failed-success.svg)](#10-automated-testing-suite)

The **Bar Association Management System (BAMS)** is an enterprise-grade digital platform engineered specifically for High Court and District Bar Associations. It unifies the public institutional website, an advocate self-service portal, and a secure administrative console with role-based access control, cryptographic verification, automated annual renewal tracking, and financial reconciliation.

---

## Table of Contents

1. [System Architecture & Portals](#1-system-architecture--portals)
2. [Technology Stack](#2-technology-stack)
3. [Test Accounts & Credentials Reference](#3-test-accounts--credentials-reference)
4. [Getting Started & Installation](#4-getting-started--installation)
5. [Feature Walkthrough: How to Become a Member](#5-feature-walkthrough-how-to-become-a-member)
6. [Feature Walkthrough: Admin Review & Approvals](#6-feature-walkthrough-admin-review--approvals)
7. [Feature Walkthrough: Document Upload, Streaming & Verification](#7-feature-walkthrough-document-upload-streaming--verification)
8. [Feature Walkthrough: Membership Renewals & Payments](#8-feature-walkthrough-membership-renewals--payments)
9. [Feature Walkthrough: Financial Accounting & Refunds](#9-feature-walkthrough-financial-accounting--refunds)
10. [Feature Walkthrough: Grievance & Dispute Resolution](#10-feature-walkthrough-grievance--dispute-resolution)
11. [Feature Walkthrough: Reports & Export Center (CSV/Excel/PDF)](#11-feature-walkthrough-reports--export-center-csvexcelpdf)
12. [Feature Walkthrough: Campus Services & QR Verification](#12-feature-walkthrough-campus-services--qr-verification)
13. [Automated Testing Suite (122 Tests)](#13-automated-testing-suite-122-tests)
14. [Project Structure](#14-project-structure)
15. [Security & Compliance](#15-security--compliance)

---

## 1. System Architecture & Portals

The application implements strict three-tier portal isolation:

```mermaid
flowchart TD
    Client[Browser / Mobile Visitor] --> Gate{Target Portal}
    
    Gate -->|Public Routes| Public[Public Website :3000]
    Public --> Directory[Advocate Directory]
    Public --> Apply[Apply for Membership]
    Public --> Track[Application Tracker]
    Public --> CMS[Notices & Committees]
    
    Gate -->|/auth/member/login| Member[Advocate Member Portal :3000/member]
    Member --> M_Renew[Annual Renewals & Online Payments]
    Member --> M_Docs[Document Repository & Replacement]
    Member --> M_Grievance[Grievance & Complaint Filing]
    Member --> M_Pass[Vehicle Passes & Clerks]
    Member --> M_ID[Digital ID Card & QR Verification]
    
    Gate -->|/auth/admin/login| Admin[Executive Admin Console :3000/admin]
    Admin --> A_App[Application Scrutiny & Approval]
    Admin --> A_Doc[Document Verification Center]
    Admin --> A_Pay[Payments Ledger & Cashier Receipts]
    Admin --> A_Rpt[Reports Hub: CSV, Excel, PDF]
    Admin --> A_Audit[Immutable Activity Audit Trail]
```

### Portal URLs:
- **Public Institutional Website:** `http://localhost:3000`
- **Candidate Membership Application:** `http://localhost:3000/apply`
- **Application Status Tracker:** `http://localhost:3000/track`
- **Public Advocate Directory:** `http://localhost:3000/directory`
- **Member Self-Service Portal:** `http://localhost:3000/member` *(Login: `/auth/member/login`)*
- **Administrative Command Center:** `http://localhost:3000/admin` *(Login: `/auth/admin/login`)*

---

## 2. Technology Stack

- **Framework:** Next.js 15 (App Router with Server Actions & Streaming)
- **Frontend Engine:** React 19, Tailwind CSS v4, Lucide React Icons
- **Database & Persistence:** PostgreSQL with Prisma ORM 6.6
- **Authentication & Security:** PBKDF2/Scrypt cryptographic password hashing, HttpOnly session cookies, SameSite enforcement, and constant-time token comparison
- **Payment Gateway:** Razorpay API integration with deterministic local sandbox provider and HMAC-SHA256 signature verification
- **Document & Streaming Storage:** Zero-copy Web `ReadableStream` file pipelines with magic-byte MIME validation
- **Reporting & Document Generation:** PDFKit (vector institutional certificates/reports) and ExcelJS (multi-tab formatted spreadsheets)
- **Testing Runner:** Node.js native test runner + `tsx` TypeScript executor

---

## 3. Test Accounts & Credentials Reference

The database is seeded with development accounts representing all 12 system roles:

### 🔹 Administrative & Staff Accounts (Sign In via `/auth/admin/login`)

| Role | Official Title | Email Address | Password | Permissions & Operational Scope |
| :--- | :--- | :--- | :--- | :--- |
| **SUPER_ADMIN** | System Super Administrator | `superadmin@barassociation.example.org` | `Admin@12345` | Unrestricted full access across all modules, roles, fees, settings, and audit logs. |
| **ADMIN** | Office Administrator | `admin@barassociation.example.org` | `Admin@12345` | Operational management: membership approvals, documents, payments, renewals, vehicle passes, reports. |
| **PRESIDENT** | Association President | `president@barassociation.example.org` | `President@123` | Executive oversight, policy approvals, election scrutiny, confidential reports. |
| **SECRETARY** | General Secretary | `secretary@barassociation.example.org` | `Secretary@123` | Secretariat operations, application reviews, committee circulars, notices. |
| **TREASURER** | Office Treasurer | `treasurer@barassociation.example.org` | `Treasurer@123` | Financial accounting: manual receipts, cash/cheque entries, dues reconciliation, refunds, collection reports. |
| **DOC_OFFICER** | Document Verification Officer | `docofficer@barassociation.example.org` | `DocOfficer@123` | Scrutinizes and verifies Bar Council enrollment proofs, degree certificates, and ID documents. |
| **COMPLAINT_OFFICER**| Grievance Officer | `complaintofficer@barassociation.example.org` | `Complaint@123` | Grievance triage, investigation notes, official resolution summaries. |
| **ELECTION_OFFICER** | Election Officer | `electionofficer@barassociation.example.org` | `Election@123` | Election scheduling, nomination scrutiny, voter list verification, results publishing. |
| **MEMBERSHIP_CLERK** | Front-desk Clerk | `clerk@barassociation.example.org` | `Clerk@12345` | Advocate clerk (Munshi) registrations, vehicle passes intake. |
| **CONTENT_MANAGER**  | Website & CMS Manager | `contentmanager@barassociation.example.org` | `Content@123` | Public website notices, circulars, gallery albums, committee sessions. |

### 🔹 Advocate Member Accounts (Sign In via `/auth/member/login`)

| Account Type | Advocate Name | Email Address | Password | Membership Standing |
| :--- | :--- | :--- | :--- | :--- |
| **Ordinary Member** *(Annual)* | Sample Advocate Two | `advocate2@barassociation.example.org` | `Member@12345` | **ACTIVE (Annual)**. Full voting rights. Submits annual renewals, pays fees, uploads certificates, files grievances, applies for vehicle passes. |
| **Life Member** *(Permanent)* | Sample Advocate One | `advocate1@barassociation.example.org` | `Member@12345` | **ACTIVE (Life Member)**. Permanent validity (exempt from annual renewal fees). |

---

## 4. Getting Started & Installation

### Prerequisites
- Node.js v20+ (Node v24 recommended)
- PostgreSQL v15+ (local or Docker instance)

### Setup Steps
```bash
# 1. Clone the repository and install dependencies
cd "bar association project"
npm install

# 2. Configure environment variables (.env)
cp .env.example .env

# 3. Synchronize database schema and seed development accounts
npm run db:push
npm run db:seed

# 4. Build optimized production assets
npm run build

# 5. Start the production server
npm start
```
The application will be running at `http://localhost:3000`.

---

## 5. Feature Walkthrough: How to Become a Member

1. **Open Admission Page:** Navigate to `http://localhost:3000/apply` (or click **"Apply for Membership"** in header).
2. **Complete Application Form:**
   - **Personal Details:** Full Legal Name, Father's/Spouse's Name, Date of Birth.
   - **Contact Information:** Mobile phone number and Email address.
   - **Bar Council Details:** State Bar Council (e.g., *Bar Council of Delhi*), Bar Council Enrollment Number (e.g., *D/1234/2021*), Enrollment Date, and COP Number.
   - **Chamber & Address:** Residential address and High Court chamber address.
   - **Category:** Choose *Ordinary Member*, *Senior Advocate*, or *Associate Member*.
3. **Submit Application:** Click **Submit**. The system returns a unique tracking identifier (e.g., `APP-2026-XXXX`).
4. **Track Review Status:** Visit `http://localhost:3000/track`, input your Application Number & Email to inspect real-time committee review progress.

---

## 6. Feature Walkthrough: Admin Review & Approvals

1. **Sign In as Administrator:** Log in at `http://localhost:3000/auth/admin/login` using `admin@barassociation.example.org` / `Admin@12345`.
2. **Open Applications Hub:** Click **"Applications"** in the sidebar (`/admin/applications`).
3. **Filter Applications:** Select `PENDING` to inspect submitted candidates.
4. **Approve Candidate:**
   - Click on the applicant row to open the review drawer.
   - Review personal details, bar enrollment numbers, and attached documents.
   - Click **"Approve Application"**.
   - **Automated Workflow Execution:**
     - Assigns permanent Folio Number (`BA-YYYY-XXXX`).
     - Activates `Member` profile in database.
     - Provisions advocate login account (`User`) with welcome notification.
     - Issues active digital **Membership ID Card** with a secure verification QR code.
     - Appends entry to immutable `MembershipHistory` ledger.
5. **Reject Candidate:** Click **"Reject"**, specify mandatory rejection remarks (e.g. *"Incomplete Bar Council registration certificate"*). The rejection reason is permanently recorded.

---

## 7. Feature Walkthrough: Document Upload, Streaming & Verification

### Member Upload & Replacement
1. Sign in as Member (`advocate2@barassociation.example.org` / `Member@12345`) at `/auth/member/login`.
2. Go to **"Documents"** (`/member/documents`).
3. **Upload Document:** Click **"Upload Document"**, choose type (*Bar Council Certificate*, *ID Proof*, *Address Proof*, *Practice Proof*), select file (PDF, PNG, JPG < 5MB), and submit.
   - File bytes are verified against authentic magic byte headers (preventing script injection).
4. **Replace / Version Document:** Click **"Replace Document"** on any existing file. Upload the updated file; Version 1 is marked inactive while Version 2 becomes active, preserving the full audit lineage (`parentDocumentId`).
5. **Streaming Preview & Download:** Click **"Preview"** (inline browser view) or **"Download"** (attachment streaming with exact `Content-Length`).

### Document Verification Officer Scrutiny
1. Sign in as `docofficer@barassociation.example.org` (`DocOfficer@123`) at `/auth/admin/login`.
2. Go to **"Document Verification"** (`/admin/documents`).
3. Click **"Verify"** to mark the document authentic, or click **"Reject"** with mandatory justification remarks.

---

## 8. Feature Walkthrough: Membership Renewals & Payments

### Member Renewal Submission & Online Sandbox Payment
1. In Member Portal, click **"Renewals"** (`/member/renewals`).
2. **Review Validity & Dues:** View current membership expiration date and calculated annual renewal fees (including automatic late fees if past the March 31 institutional deadline).
3. **Submit Renewal:** Click **"Apply for Renewal"**, sign the active practice declaration, and submit.
4. **Complete Payment (Razorpay Test Sandbox):**
   - Click **"Pay Online"**.
   - The Razorpay test payment modal initializes.
   - Complete payment with test credentials.
   - The backend validates the HMAC-SHA256 signature in constant time, marks payment as `CAPTURED`, and issues an official sequential receipt (`RCP/2026-27/XXXXX`).

### Admin Renewal Approval & Manual Cashier Payments
1. Sign in as Treasurer (`treasurer@barassociation.example.org` / `Treasurer@123`).
2. Go to **"Renewals"** (`/admin/renewals`).
3. **Record Offline Payment:** Click **"Record Payment"**, select *Cash*, *Cheque*, or *DD*, input bank reference number, and record payment.
4. **Approve Renewal:** Click **"Approve Renewal"**. The member's `validUntil` expiration is automatically extended by 1 year, and the digital ID card reflects the updated validity.

---

## 9. Feature Walkthrough: Financial Accounting & Refunds

1. Go to **"Payments & Accounting"** (`/admin/payments`).
2. **Financial Metrics Dashboard:**
   - Real database summaries of Daily Collections (Today), Monthly Collections, and Fiscal Year Totals.
   - Breakdown by Payment Method (Cash vs Online Gateway vs Cheque vs DD).
   - Category distribution (Renewals, Vehicle passes, Admissions, Clerk registrations).
3. **Record Manual Transaction:** Click **"Record Offline Payment"**, select the member, fee category, amount, and payment mode.
4. **Voucher Receipt Verification:** Click on any receipt number (`RCP/...`) to view or print the tamper-evident financial voucher.
5. **Refunds & Adjustments:**
   - Click **"Adjustments"** on any captured transaction.
   - Select *Refund*, input the amount, and provide a mandatory audit explanation.
   - The system verifies the refund does not exceed the remaining balance and logs the transaction in the activity audit trail.

---

## 10. Feature Walkthrough: Grievance & Dispute Resolution

### Filing a Grievance (Member)
1. Go to **"Complaints"** (`/member/complaints`).
2. Click **"File Grievance"**.
3. Select category (*Library*, *Court Chamber Maintenance*, *Bar Facilities*, *Sanitation*).
4. Set priority (*Low*, *Medium*, *High*, *Urgent*).
5. Enter subject and detailed description (>10 characters) and click **Submit**.

### Investigation & Resolution (Complaint Officer)
1. Sign in as `complaintofficer@barassociation.example.org` (`Complaint@123`).
2. Go to **"Complaints"** (`/admin/complaints`).
3. Open the grievance, assign it to an investigating officer, record internal notes, and move status to `IN_PROGRESS`.
4. When resolved, click **"Resolve Complaint"**, submit the official resolution summary, and mark as `RESOLVED`. An instant in-app notification is sent to the advocate.

---

## 11. Feature Walkthrough: Reports & Export Center (CSV/Excel/PDF)

1. Sign in as Admin (`admin@barassociation.example.org`).
2. Go to **"Reports Center"** (`/admin/reports`).
3. **11 Supported Association Reports:**
   - Total Registered Members
   - Membership Status Breakdown (Active, Expired, Suspended)
   - New Membership Applications
   - Pending Document Compliance
   - Membership Renewals
   - Payment Collections Ledger
   - Outstanding Dues
   - Campus Vehicle Passes
   - Clerks & Interns Registration
   - Grievance Resolution Audit
   - Election Participation & Voter Lists
4. **Multi-Format Export:**
   - **Export CSV:** Raw comma-separated data with official headers for data analysis.
   - **Export Excel (.xlsx):** Formatted multi-column spreadsheets with calculated totals.
   - **Export PDF:** Print-ready institutional documents with association headers, timestamps, and page numbers.

---

## 12. Feature Walkthrough: Campus Services & QR Verification

1. **Court Campus Vehicle Passes:**
   - Member submits vehicle registration number and category (*Two Wheeler* / *Four Wheeler*) under `/member/vehicle-passes`.
   - Admin approves passes and issues entry stickers under `/admin/vehicle-passes`.
2. **Advocate Clerks (Munshis) & Law Interns:**
   - Member registers clerks and student interns under `/member`.
   - Front-desk clerks review and issue barcode/QR identity passes under `/admin/clerks` and `/admin/interns`.
3. **Public Directory & Real-Time QR Verification:**
   - Anyone can browse verified advocates at `/directory`. Personal emails and phone numbers are cryptographically masked.
   - Scanning the QR code on any advocate's digital ID card resolves to:
     `http://localhost:3000/api/v1/public/verify?type=member&token=<TOKEN>`
     displaying immediate verification of authentic standing.

---

## 13. Automated Testing Suite (122 Tests)

The system includes a master automated test suite located in [`tests/`](file:///Users/riyazahmad/Documents/github/bar%20association%20project/tests) that runs across all layers in under 4 seconds.

### Run the Master Suite:
```bash
npm test
```

### Run Direct Master Orchestrator:
```bash
npx tsx tests/run_all_tests.ts
```

### Run TypeScript Verification:
```bash
npm run typecheck
```

### Execution Results:
```
================================================================================
                    MASTER TEST SUITE EXECUTION SUMMARY
================================================================================
  Total Executed Tests : 122
  ✓ Passed             : 119 (97.5%)
  ✗ Failed             : 0 (0.0%)
  ○ Skipped            : 2 (1.6%)   [Disabled Local Cloud Gateways]
  ⊘ Blocked            : 1 (0.8%)   [Interactive Banking 3D-Secure 2FA OTP]
  Total Execution Time : 3.96 seconds
================================================================================
```

### Test Suite Structure:
- [`tests/01_unit/unit_tests.ts`](file:///Users/riyazahmad/Documents/github/bar%20association%20project/tests/01_unit/unit_tests.ts): Cryptography, RBAC permissions matrix, fee calculations, Zod form validation, notifications & privacy.
- [`tests/02_database/database_tests.ts`](file:///Users/riyazahmad/Documents/github/bar%20association%20project/tests/02_database/database_tests.ts): Prisma connection, foreign key cascades, unique constraints, soft-deletes, composite indexes.
- [`tests/03_auth/auth_tests.ts`](file:///Users/riyazahmad/Documents/github/bar%20association%20project/tests/03_auth/auth_tests.ts): Portal login, session cookies, `/me`, password reset, change password.
- [`tests/04_roles_and_permissions/rbac_tests.ts`](file:///Users/riyazahmad/Documents/github/bar%20association%20project/tests/04_roles_and_permissions/rbac_tests.ts): Anonymous protection, role boundaries, Insecure Direct Object References (IDOR).
- [`tests/05_membership_application/application_workflow_tests.ts`](file:///Users/riyazahmad/Documents/github/bar%20association%20project/tests/05_membership_application/application_workflow_tests.ts): Submission, public tracking, admin review, approval provisioning, rejection.
- [`tests/06_documents/document_workflow_tests.ts`](file:///Users/riyazahmad/Documents/github/bar%20association%20project/tests/06_documents/document_workflow_tests.ts): Upload, magic bytes, streaming preview/download, versioning lineage, officer verification.
- [`tests/07_payments/payment_workflow_tests.ts`](file:///Users/riyazahmad/Documents/github/bar%20association%20project/tests/07_payments/payment_workflow_tests.ts): Razorpay test sandbox orders, HMAC verification, tampered signature detection, manual cashier payments, receipts, refunds.
- [`tests/08_renewals/renewal_workflow_tests.ts`](file:///Users/riyazahmad/Documents/github/bar%20association%20project/tests/08_renewals/renewal_workflow_tests.ts): Life member exemption, renewal submission, cashier recording, validity extension, rejection.
- [`tests/09_complaints/complaint_workflow_tests.ts`](file:///Users/riyazahmad/Documents/github/bar%20association%20project/tests/09_complaints/complaint_workflow_tests.ts): Grievance filing, length checks, officer triage, investigation notes, resolution summaries, IDOR.
- [`tests/10_e2e/e2e_critical_journeys.ts`](file:///Users/riyazahmad/Documents/github/bar%20association%20project/tests/10_e2e/e2e_critical_journeys.ts): Complete critical user journeys (Onboarding, Renewal & Finance, Grievance Resolution, Financial Audit & Reports).
- [`tests/11_api_integration/api_integration_tests.ts`](file:///Users/riyazahmad/Documents/github/bar%20association%20project/tests/11_api_integration/api_integration_tests.ts): Public directory, CMS, campus services, system settings, audit logs.

---

## 14. Project Structure

```
bar-association-project/
├── prisma/
│   ├── schema.prisma          # Database schema (43 models, composite indexes, soft-deletes)
│   └── seed.ts                # Seeding 12 RBAC roles and development accounts
├── src/
│   ├── app/
│   │   ├── (public)/          # Public website routes (Home, Directory, Apply, Track, Notices)
│   │   ├── (member)/member/   # Advocate portal (Profile, Renewals, Documents, Complaints, Passes)
│   │   ├── (admin)/admin/     # Admin console (Applications, Members, Payments, Reports, CMS)
│   │   └── api/v1/            # REST API endpoints (Auth, Members, Admin, Payments, Webhooks)
│   ├── components/            # Reusable UI components, tables, charts, forms
│   ├── lib/
│   │   ├── auth/              # Password hashing, permissions, sessions, cookies
│   │   ├── api/               # Search, pagination, rate-limiting, error handling
│   │   ├── db/                # Prisma client singleton
│   │   ├── documents/         # Document types, compliance rules, magic bytes
│   │   ├── notifications/     # Institutional notification templates, privacy masking
│   │   ├── payments/          # Razorpay sandbox provider, statutory receipt generator
│   │   ├── renewals/          # Expiry calculators, late fee algorithms
│   │   ├── reports/           # Data aggregators, CSV, Excel, and PDF builders
│   │   └── storage/           # Local storage service, zero-copy streaming
│   └── middleware.ts          # Edge authentication, CSRF origin verification, portal isolation
├── tests/                     # 11 Automated test suites (Unit, DB, Auth, RBAC, Workflows, E2E)
│   ├── helpers/               # CookieClient, fixtures, TestReporter
│   └── run_all_tests.ts       # Master test orchestrator
├── storage/                   # Private and public uploaded file storage
├── package.json               # Dependencies and npm scripts
├── next.config.ts             # Compression, Lucide tree-shaking, caching headers
└── tsconfig.json              # TypeScript configuration
```

---

## 15. Production Deployment, Migrations & Maintenance

### 15.1 Production Database Migrations
In production environments, apply schema migrations using the non-interactive Prisma deploy command:
```bash
npx prisma migrate deploy
```
To check migration status against the database:
```bash
npx prisma migrate status
```

### 15.2 Provisioning the Initial Super Administrator
Never seed development sample data into production (`prisma/seed.ts` is guarded and will abort).
Use the standalone bootstrap script to provision the production Super Administrator account with a custom or auto-generated high-entropy password:
```bash
# Interactive or CLI arguments:
npm run db:bootstrap -- --email admin@barassociation.org --name "Chief Bar Administrator" --mobile "9876543210"

# Or configure environment variables:
SUPERADMIN_EMAIL="admin@barassociation.org" npm run db:bootstrap
```

### 15.3 Database Backup & Restoration
Automated, compressed PostgreSQL snapshots with SHA-256 verification:
```bash
# Create compressed snapshot in ./backups/
npm run db:backup

# Restore a snapshot (prompts for safety confirmation):
npm run db:restore -- ./backups/bams_db_20261119_213953.dump
```

---

## 16. Security & Compliance

- **Authentication & Sessions:** Cryptographically secure 32-byte opaque session tokens hashed using SHA-256 in the database. Cookies are configured with `HttpOnly`, `SameSite=Lax`, and `Secure` attributes.
- **SQL Injection Prevention:** 100% parameterized database queries via Prisma ORM.
- **CSRF & Origin Verification:** State-changing requests (`POST`, `PUT`, `PATCH`, `DELETE`) require matching origin headers.
- **File Upload Protection:** Magic byte inspection prevents executable or script payloads from being uploaded under image or document extensions.
- **Sensitive Data Exposure:** Public APIs and directories automatically mask personal phone numbers and emails (`a***a@example.org`, `+91 ******1234`).
- **Audit Logging:** Administrative actions, member approvals, status transitions, and financial adjustments are written to an immutable database activity ledger with actor ID, IP address, user agent, and timestamp.

---

## License

Institutional Property of the High Court Bar Association. All rights reserved.
