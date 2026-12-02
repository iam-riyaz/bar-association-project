-- CreateEnum
CREATE TYPE "RenewalApplicationStatus" AS ENUM ('PENDING', 'UNDER_REVIEW', 'PAYMENT_PENDING', 'APPROVED', 'REJECTED');

-- AlterTable
ALTER TABLE "member_documents" ADD COLUMN     "clerkId" TEXT,
ADD COLUMN     "expiresAt" TIMESTAMP(3),
ADD COLUMN     "internId" TEXT,
ADD COLUMN     "isLatest" BOOLEAN NOT NULL DEFAULT true,
ADD COLUMN     "parentDocumentId" TEXT,
ADD COLUMN     "rejectionReason" TEXT,
ADD COLUMN     "renewalId" TEXT,
ADD COLUMN     "title" TEXT,
ADD COLUMN     "uploaderId" TEXT,
ADD COLUMN     "vehiclePassId" TEXT,
ADD COLUMN     "version" INTEGER NOT NULL DEFAULT 1;

-- CreateTable
CREATE TABLE "renewal_periods" (
    "id" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "year" INTEGER NOT NULL,
    "startDate" TIMESTAMP(3) NOT NULL,
    "dueDate" TIMESTAMP(3) NOT NULL,
    "gracePeriodEnd" TIMESTAMP(3),
    "feeAmount" DECIMAL(12,2) NOT NULL,
    "lateFeeAmount" DECIMAL(12,2) NOT NULL DEFAULT 0,
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "description" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "renewal_periods_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "membership_renewals" (
    "id" TEXT NOT NULL,
    "renewalNumber" TEXT NOT NULL,
    "memberId" TEXT NOT NULL,
    "periodId" TEXT,
    "renewalYear" INTEGER NOT NULL,
    "currentValidUntil" TIMESTAMP(3),
    "requestedValidUntil" TIMESTAMP(3),
    "status" "RenewalApplicationStatus" NOT NULL DEFAULT 'PENDING',
    "declarationSigned" BOOLEAN NOT NULL DEFAULT true,
    "activePracticeProof" TEXT,
    "chamberOrOffice" TEXT,
    "contactMobile" TEXT,
    "contactEmail" TEXT,
    "amount" DECIMAL(12,2) NOT NULL,
    "lateFee" DECIMAL(12,2) NOT NULL DEFAULT 0,
    "rejectionReason" TEXT,
    "reviewRemarks" TEXT,
    "reviewedById" TEXT,
    "reviewedAt" TIMESTAMP(3),
    "paymentId" TEXT,
    "deletedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "membership_renewals_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "notification_preferences" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "emailAlerts" BOOLEAN NOT NULL DEFAULT true,
    "smsAlerts" BOOLEAN NOT NULL DEFAULT true,
    "whatsappAlerts" BOOLEAN NOT NULL DEFAULT false,
    "inAppAlerts" BOOLEAN NOT NULL DEFAULT true,
    "renewalReminders" BOOLEAN NOT NULL DEFAULT true,
    "paymentReceipts" BOOLEAN NOT NULL DEFAULT true,
    "circularNotices" BOOLEAN NOT NULL DEFAULT true,
    "caseHearings" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "notification_preferences_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "notification_templates" (
    "id" TEXT NOT NULL,
    "code" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "category" TEXT NOT NULL DEFAULT 'GENERAL',
    "description" TEXT,
    "subject" TEXT NOT NULL,
    "body" TEXT NOT NULL,
    "smsText" TEXT,
    "whatsappTemplate" TEXT,
    "defaultChannel" "NotificationChannel" NOT NULL DEFAULT 'IN_APP',
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "notification_templates_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "renewal_periods_year_key" ON "renewal_periods"("year");

-- CreateIndex
CREATE UNIQUE INDEX "membership_renewals_renewalNumber_key" ON "membership_renewals"("renewalNumber");

-- CreateIndex
CREATE UNIQUE INDEX "membership_renewals_paymentId_key" ON "membership_renewals"("paymentId");

-- CreateIndex
CREATE INDEX "membership_renewals_memberId_idx" ON "membership_renewals"("memberId");

-- CreateIndex
CREATE INDEX "membership_renewals_status_idx" ON "membership_renewals"("status");

-- CreateIndex
CREATE INDEX "membership_renewals_renewalYear_idx" ON "membership_renewals"("renewalYear");

-- CreateIndex
CREATE INDEX "membership_renewals_periodId_idx" ON "membership_renewals"("periodId");

-- CreateIndex
CREATE INDEX "membership_renewals_status_deletedAt_idx" ON "membership_renewals"("status", "deletedAt");

-- CreateIndex
CREATE INDEX "membership_renewals_deletedAt_createdAt_idx" ON "membership_renewals"("deletedAt", "createdAt");

-- CreateIndex
CREATE UNIQUE INDEX "notification_preferences_userId_key" ON "notification_preferences"("userId");

-- CreateIndex
CREATE UNIQUE INDEX "notification_templates_code_key" ON "notification_templates"("code");

-- CreateIndex
CREATE INDEX "notification_templates_category_isActive_idx" ON "notification_templates"("category", "isActive");

-- CreateIndex
CREATE INDEX "clerk_registrations_fullName_idx" ON "clerk_registrations"("fullName");

-- CreateIndex
CREATE INDEX "clerk_registrations_mobile_idx" ON "clerk_registrations"("mobile");

-- CreateIndex
CREATE INDEX "clerk_registrations_deletedAt_createdAt_idx" ON "clerk_registrations"("deletedAt", "createdAt");

-- CreateIndex
CREATE INDEX "clerk_registrations_validUntil_status_idx" ON "clerk_registrations"("validUntil", "status");

-- CreateIndex
CREATE INDEX "committee_sessions_deletedAt_createdAt_idx" ON "committee_sessions"("deletedAt", "createdAt");

-- CreateIndex
CREATE INDEX "committee_sessions_startDate_endDate_idx" ON "committee_sessions"("startDate", "endDate");

-- CreateIndex
CREATE INDEX "complaints_complaintNumber_idx" ON "complaints"("complaintNumber");

-- CreateIndex
CREATE INDEX "complaints_category_status_idx" ON "complaints"("category", "status");

-- CreateIndex
CREATE INDEX "complaints_deletedAt_createdAt_idx" ON "complaints"("deletedAt", "createdAt");

-- CreateIndex
CREATE INDEX "complaints_resolvedAt_idx" ON "complaints"("resolvedAt");

-- CreateIndex
CREATE INDEX "complaints_status_priority_deletedAt_idx" ON "complaints"("status", "priority", "deletedAt");

-- CreateIndex
CREATE INDEX "elections_deletedAt_createdAt_idx" ON "elections"("deletedAt", "createdAt");

-- CreateIndex
CREATE INDEX "elections_pollingDate_status_idx" ON "elections"("pollingDate", "status");

-- CreateIndex
CREATE INDEX "intern_registrations_fullName_idx" ON "intern_registrations"("fullName");

-- CreateIndex
CREATE INDEX "intern_registrations_collegeName_idx" ON "intern_registrations"("collegeName");

-- CreateIndex
CREATE INDEX "intern_registrations_deletedAt_createdAt_idx" ON "intern_registrations"("deletedAt", "createdAt");

-- CreateIndex
CREATE INDEX "intern_registrations_internshipStart_internshipEnd_idx" ON "intern_registrations"("internshipStart", "internshipEnd");

-- CreateIndex
CREATE INDEX "member_documents_renewalId_idx" ON "member_documents"("renewalId");

-- CreateIndex
CREATE INDEX "member_documents_vehiclePassId_idx" ON "member_documents"("vehiclePassId");

-- CreateIndex
CREATE INDEX "member_documents_clerkId_idx" ON "member_documents"("clerkId");

-- CreateIndex
CREATE INDEX "member_documents_internId_idx" ON "member_documents"("internId");

-- CreateIndex
CREATE INDEX "member_documents_documentType_idx" ON "member_documents"("documentType");

-- CreateIndex
CREATE INDEX "member_documents_isLatest_idx" ON "member_documents"("isLatest");

-- CreateIndex
CREATE INDEX "member_documents_expiresAt_idx" ON "member_documents"("expiresAt");

-- CreateIndex
CREATE INDEX "member_documents_parentDocumentId_idx" ON "member_documents"("parentDocumentId");

-- CreateIndex
CREATE INDEX "member_documents_verificationStatus_createdAt_idx" ON "member_documents"("verificationStatus", "createdAt");

-- CreateIndex
CREATE INDEX "member_documents_documentType_verificationStatus_idx" ON "member_documents"("documentType", "verificationStatus");

-- CreateIndex
CREATE INDEX "member_documents_deletedAt_createdAt_idx" ON "member_documents"("deletedAt", "createdAt");

-- CreateIndex
CREATE INDEX "member_documents_memberId_isLatest_deletedAt_idx" ON "member_documents"("memberId", "isLatest", "deletedAt");

-- CreateIndex
CREATE INDEX "members_membershipNumber_idx" ON "members"("membershipNumber");

-- CreateIndex
CREATE INDEX "members_enrollmentNumber_idx" ON "members"("enrollmentNumber");

-- CreateIndex
CREATE INDEX "members_email_idx" ON "members"("email");

-- CreateIndex
CREATE INDEX "members_mobile_idx" ON "members"("mobile");

-- CreateIndex
CREATE INDEX "members_status_deletedAt_idx" ON "members"("status", "deletedAt");

-- CreateIndex
CREATE INDEX "members_deletedAt_createdAt_idx" ON "members"("deletedAt", "createdAt");

-- CreateIndex
CREATE INDEX "members_validUntil_idx" ON "members"("validUntil");

-- CreateIndex
CREATE INDEX "members_showInPublicDirectory_status_deletedAt_idx" ON "members"("showInPublicDirectory", "status", "deletedAt");

-- CreateIndex
CREATE INDEX "members_status_deletedAt_validUntil_idx" ON "members"("status", "deletedAt", "validUntil");

-- CreateIndex
CREATE INDEX "membership_applications_applicationNumber_idx" ON "membership_applications"("applicationNumber");

-- CreateIndex
CREATE INDEX "membership_applications_fullName_idx" ON "membership_applications"("fullName");

-- CreateIndex
CREATE INDEX "membership_applications_status_deletedAt_idx" ON "membership_applications"("status", "deletedAt");

-- CreateIndex
CREATE INDEX "membership_applications_deletedAt_createdAt_idx" ON "membership_applications"("deletedAt", "createdAt");

-- CreateIndex
CREATE INDEX "membership_applications_categoryId_status_idx" ON "membership_applications"("categoryId", "status");

-- CreateIndex
CREATE INDEX "news_createdAt_idx" ON "news"("createdAt");

-- CreateIndex
CREATE INDEX "news_deletedAt_status_idx" ON "news"("deletedAt", "status");

-- CreateIndex
CREATE INDEX "notices_createdAt_idx" ON "notices"("createdAt");

-- CreateIndex
CREATE INDEX "notices_noticeType_status_idx" ON "notices"("noticeType", "status");

-- CreateIndex
CREATE INDEX "notices_deletedAt_status_idx" ON "notices"("deletedAt", "status");

-- CreateIndex
CREATE INDEX "payments_status_createdAt_idx" ON "payments"("status", "createdAt");

-- CreateIndex
CREATE INDEX "payments_status_paidAt_idx" ON "payments"("status", "paidAt");

-- CreateIndex
CREATE INDEX "payments_feeCategoryId_status_paidAt_idx" ON "payments"("feeCategoryId", "status", "paidAt");

-- CreateIndex
CREATE INDEX "payments_paymentMode_status_idx" ON "payments"("paymentMode", "status");

-- CreateIndex
CREATE INDEX "payments_createdAt_idx" ON "payments"("createdAt");

-- CreateIndex
CREATE INDEX "payments_referenceNumber_idx" ON "payments"("referenceNumber");

-- CreateIndex
CREATE INDEX "payments_gatewayPaymentId_idx" ON "payments"("gatewayPaymentId");

-- CreateIndex
CREATE INDEX "receipts_receiptNumber_idx" ON "receipts"("receiptNumber");

-- CreateIndex
CREATE INDEX "receipts_createdAt_idx" ON "receipts"("createdAt");

-- CreateIndex
CREATE INDEX "receipts_memberId_issuedAt_idx" ON "receipts"("memberId", "issuedAt");

-- CreateIndex
CREATE INDEX "vehicle_passes_passNumber_idx" ON "vehicle_passes"("passNumber");

-- CreateIndex
CREATE INDEX "vehicle_passes_vehicleType_status_idx" ON "vehicle_passes"("vehicleType", "status");

-- CreateIndex
CREATE INDEX "vehicle_passes_deletedAt_createdAt_idx" ON "vehicle_passes"("deletedAt", "createdAt");

-- CreateIndex
CREATE INDEX "vehicle_passes_validFrom_validUntil_idx" ON "vehicle_passes"("validFrom", "validUntil");

-- AddForeignKey
ALTER TABLE "membership_renewals" ADD CONSTRAINT "membership_renewals_memberId_fkey" FOREIGN KEY ("memberId") REFERENCES "members"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "membership_renewals" ADD CONSTRAINT "membership_renewals_periodId_fkey" FOREIGN KEY ("periodId") REFERENCES "renewal_periods"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "membership_renewals" ADD CONSTRAINT "membership_renewals_reviewedById_fkey" FOREIGN KEY ("reviewedById") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "membership_renewals" ADD CONSTRAINT "membership_renewals_paymentId_fkey" FOREIGN KEY ("paymentId") REFERENCES "payments"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "member_documents" ADD CONSTRAINT "member_documents_renewalId_fkey" FOREIGN KEY ("renewalId") REFERENCES "membership_renewals"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "member_documents" ADD CONSTRAINT "member_documents_vehiclePassId_fkey" FOREIGN KEY ("vehiclePassId") REFERENCES "vehicle_passes"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "member_documents" ADD CONSTRAINT "member_documents_clerkId_fkey" FOREIGN KEY ("clerkId") REFERENCES "clerk_registrations"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "member_documents" ADD CONSTRAINT "member_documents_internId_fkey" FOREIGN KEY ("internId") REFERENCES "intern_registrations"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "member_documents" ADD CONSTRAINT "member_documents_uploaderId_fkey" FOREIGN KEY ("uploaderId") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "member_documents" ADD CONSTRAINT "member_documents_parentDocumentId_fkey" FOREIGN KEY ("parentDocumentId") REFERENCES "member_documents"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "notification_preferences" ADD CONSTRAINT "notification_preferences_userId_fkey" FOREIGN KEY ("userId") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

