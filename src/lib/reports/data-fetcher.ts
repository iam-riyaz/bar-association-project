import {
  Prisma,
  MemberStatus,
  ApplicationStatus,
  DocumentVerificationStatus,
  PaymentStatus,
  PaymentMode,
  PassStatus,
  VehicleType,
  RegistrationStatus,
  ComplaintStatus,
  ComplaintPriority,
  ElectionStatus,
} from "@prisma/client";
import { prisma } from "@/lib/db/prisma";
import { computeRenewalStatus } from "@/lib/members/helpers";
import { computeDocumentExpiryStatus, getDocumentCategoryLabel } from "@/lib/documents/constants";
import type { ReportColumn, ReportFilterParams, ReportMetadata, ReportResult, ReportType } from "./types";

export interface ActorInfo {
  userId: string;
  fullName: string;
  email: string;
  role: string;
}

export async function generateReportData(
  type: ReportType,
  filters: ReportFilterParams,
  actor: ActorInfo
): Promise<ReportResult> {
  const generatedAt = new Date().toISOString();
  const appliedFilters: Record<string, string> = {};

  if (filters.startDate) appliedFilters["Start Date"] = filters.startDate;
  if (filters.endDate) appliedFilters["End Date"] = filters.endDate;
  if (filters.status && filters.status !== "ALL") appliedFilters["Status"] = filters.status;
  if (filters.category && filters.category !== "ALL") appliedFilters["Category"] = filters.category;
  if (filters.type && filters.type !== "ALL") appliedFilters["Type"] = filters.type;
  if (filters.paymentMode && filters.paymentMode !== "ALL") appliedFilters["Payment Mode"] = filters.paymentMode;
  if (filters.priority && filters.priority !== "ALL") appliedFilters["Priority"] = filters.priority;
  if (filters.sessionYear && filters.sessionYear !== "ALL") appliedFilters["Session Year"] = filters.sessionYear;

  // Build Date Range Filter
  let dateRangeFilter: Prisma.DateTimeFilter | undefined;
  if (filters.startDate || filters.endDate) {
    dateRangeFilter = {};
    if (filters.startDate) {
      const s = new Date(filters.startDate);
      s.setHours(0, 0, 0, 0);
      dateRangeFilter.gte = s;
    }
    if (filters.endDate) {
      const e = new Date(filters.endDate);
      e.setHours(23, 59, 59, 999);
      dateRangeFilter.lte = e;
    }
  }

  // 1. Total Registered Members
  if (type === "members_total") {
    const where: Prisma.MemberWhereInput = {
      deletedAt: null,
      ...(filters.status && filters.status !== "ALL" ? { status: filters.status as MemberStatus } : {}),
      ...(filters.category && filters.category !== "ALL" ? { category: { code: filters.category } } : {}),
      ...(dateRangeFilter ? { joinedAt: dateRangeFilter } : {}),
    };

    if (filters.q) {
      where.OR = [
        { fullName: { contains: filters.q, mode: "insensitive" } },
        { membershipNumber: { contains: filters.q, mode: "insensitive" } },
        { enrollmentNumber: { contains: filters.q, mode: "insensitive" } },
      ];
    }

    const members = await prisma.member.findMany({
      where,
      include: { category: true },
      orderBy: { membershipNumber: "asc" },
    });

    const columns: ReportColumn[] = [
      { key: "membershipNumber", header: "Membership No.", width: 16 },
      { key: "enrollmentNumber", header: "Enrollment No.", width: 18 },
      { key: "fullName", header: "Advocate Full Name", width: 26 },
      { key: "email", header: "Email Address", width: 24 },
      { key: "mobile", header: "Mobile", width: 14 },
      { key: "category", header: "Category", width: 14 },
      { key: "joinedAt", header: "Joined Date", width: 14 },
      { key: "stateBarCouncil", header: "State Bar Council", width: 20 },
      { key: "status", header: "Status", width: 12 },
      { key: "validUntil", header: "Valid Until", width: 14 },
    ];

    const rows = members.map((m) => ({
      membershipNumber: m.membershipNumber,
      enrollmentNumber: m.enrollmentNumber,
      fullName: m.fullName,
      email: m.email,
      mobile: m.mobile,
      category: m.category.name,
      joinedAt: m.joinedAt ? m.joinedAt.toISOString().slice(0, 10) : "",
      stateBarCouncil: m.stateBarCouncil,
      status: m.status,
      validUntil: m.validUntil ? m.validUntil.toISOString().slice(0, 10) : "Lifetime",
    }));

    const activeCount = members.filter((m) => m.status === "ACTIVE").length;
    const expiredCount = members.filter((m) => m.status === "EXPIRED").length;

    const metadata: ReportMetadata = {
      reportType: type,
      title: "Total Registered Advocates & Member Census Report",
      description: "Official roster of advocates registered with the Bar Association including category distributions and state bar enrollments.",
      generatedAt,
      generatedBy: actor.fullName,
      role: actor.role,
      appliedFilters,
      totalRecords: members.length,
      summaryMetrics: {
        "Total Members": members.length,
        "Active Advocates": activeCount,
        "Expired / Suspended": expiredCount,
      },
    };

    return {
      metadata,
      columns,
      rows,
      totalsRow: {
        membershipNumber: `TOTAL: ${members.length}`,
        enrollmentNumber: "",
        fullName: `Active: ${activeCount}`,
        email: `Expired: ${expiredCount}`,
        mobile: "",
        category: "",
        joinedAt: "",
        stateBarCouncil: "",
        status: "",
        validUntil: "",
      },
    };
  }

  // 2. Active, Suspended, and Expired Memberships
  if (type === "members_status") {
    const where: Prisma.MemberWhereInput = {
      deletedAt: null,
      ...(filters.status && filters.status !== "ALL" ? { status: filters.status as MemberStatus } : {}),
      ...(filters.category && filters.category !== "ALL" ? { category: { code: filters.category } } : {}),
      ...(dateRangeFilter ? { validUntil: dateRangeFilter } : {}),
    };

    const members = await prisma.member.findMany({
      where,
      include: { category: true },
      orderBy: [{ status: "asc" }, { validUntil: "asc" }],
    });

    const columns: ReportColumn[] = [
      { key: "membershipNumber", header: "Membership No.", width: 16 },
      { key: "fullName", header: "Advocate Name", width: 26 },
      { key: "enrollmentNumber", header: "Enrollment No.", width: 18 },
      { key: "category", header: "Category", width: 14 },
      { key: "status", header: "Status", width: 12 },
      { key: "validUntil", header: "Valid Until", width: 14 },
      { key: "renewalStatus", header: "Renewal State", width: 16 },
      { key: "daysUntilExpiry", header: "Days Left / Overdue", width: 18, align: "right", isNumeric: true },
    ];

    const rows = members.map((m) => {
      const ren = computeRenewalStatus(m);
      return {
        membershipNumber: m.membershipNumber,
        fullName: m.fullName,
        enrollmentNumber: m.enrollmentNumber,
        category: m.category.name,
        status: m.status,
        validUntil: m.validUntil ? m.validUntil.toISOString().slice(0, 10) : "Lifetime",
        renewalStatus: ren.renewalStatus,
        daysUntilExpiry: ren.daysUntilExpiry !== null ? ren.daysUntilExpiry : "N/A",
      };
    });

    const activeCount = members.filter((m) => m.status === "ACTIVE").length;
    const suspendedCount = members.filter((m) => m.status === "SUSPENDED").length;
    const expiredCount = members.filter((m) => m.status === "EXPIRED").length;

    const metadata: ReportMetadata = {
      reportType: type,
      title: "Membership Status & Validity Distribution Audit",
      description: "Breakdown of active, suspended, expired, and overdue bar memberships with validity timelines.",
      generatedAt,
      generatedBy: actor.fullName,
      role: actor.role,
      appliedFilters,
      totalRecords: members.length,
      summaryMetrics: {
        "Total Count": members.length,
        "Active": activeCount,
        "Suspended": suspendedCount,
        "Expired / Overdue": expiredCount,
      },
    };

    return {
      metadata,
      columns,
      rows,
      totalsRow: {
        membershipNumber: `TOTAL: ${members.length}`,
        fullName: `Active: ${activeCount}`,
        enrollmentNumber: `Suspended: ${suspendedCount}`,
        category: `Expired: ${expiredCount}`,
        status: "",
        validUntil: "",
        renewalStatus: "",
        daysUntilExpiry: "",
      },
    };
  }

  // 3. New Membership Applications
  if (type === "applications") {
    const where: Prisma.MembershipApplicationWhereInput = {
      deletedAt: null,
      ...(filters.status && filters.status !== "ALL" ? { status: filters.status as ApplicationStatus } : {}),
      ...(filters.category && filters.category !== "ALL" ? { category: { code: filters.category } } : {}),
      ...(dateRangeFilter ? { createdAt: dateRangeFilter } : {}),
    };

    const apps = await prisma.membershipApplication.findMany({
      where,
      include: { category: true },
      orderBy: { createdAt: "desc" },
    });

    const columns: ReportColumn[] = [
      { key: "applicationNumber", header: "Application No.", width: 18 },
      { key: "fullName", header: "Applicant Full Name", width: 26 },
      { key: "enrollmentNumber", header: "Enrollment No.", width: 18 },
      { key: "stateBarCouncil", header: "State Bar Council", width: 20 },
      { key: "category", header: "Fee Category", width: 14 },
      { key: "mobile", header: "Mobile", width: 14 },
      { key: "email", header: "Email Address", width: 24 },
      { key: "submissionDate", header: "Submitted On", width: 14 },
      { key: "status", header: "Scrutiny Status", width: 14 },
      { key: "copNumber", header: "COP Number", width: 16 },
    ];

    const rows = apps.map((a) => ({
      applicationNumber: a.applicationNumber,
      fullName: a.fullName,
      enrollmentNumber: a.enrollmentNumber,
      stateBarCouncil: a.stateBarCouncil,
      category: a.category.name,
      mobile: a.mobile,
      email: a.email,
      submissionDate: a.createdAt.toISOString().slice(0, 10),
      status: a.status,
      copNumber: a.copNumber ?? "Pending",
    }));

    const pendingCount = apps.filter((a) => a.status === "PENDING" || a.status === "UNDER_REVIEW").length;
    const approvedCount = apps.filter((a) => a.status === "APPROVED").length;
    const rejectedCount = apps.filter((a) => a.status === "REJECTED").length;

    const metadata: ReportMetadata = {
      reportType: type,
      title: "New Membership Applications & Scrutiny Pipeline Report",
      description: "Log of advocate applications submitted, under scrutiny, approved, or rejected by the Enrollment Committee.",
      generatedAt,
      generatedBy: actor.fullName,
      role: actor.role,
      appliedFilters,
      totalRecords: apps.length,
      summaryMetrics: {
        "Total Submissions": apps.length,
        "Pending Review": pendingCount,
        "Approved": approvedCount,
        "Rejected": rejectedCount,
      },
    };

    return {
      metadata,
      columns,
      rows,
      totalsRow: {
        applicationNumber: `TOTAL: ${apps.length}`,
        fullName: `Pending: ${pendingCount}`,
        enrollmentNumber: `Approved: ${approvedCount}`,
        stateBarCouncil: `Rejected: ${rejectedCount}`,
        category: "",
        mobile: "",
        email: "",
        submissionDate: "",
        status: "",
        copNumber: "",
      },
    };
  }

  // 4. Pending Document Verification
  if (type === "documents_pending") {
    const where: Prisma.MemberDocumentWhereInput = {
      deletedAt: null,
      isLatest: true,
      ...(filters.status && filters.status !== "ALL" ? { verificationStatus: filters.status as DocumentVerificationStatus } : {}),
      ...(filters.type && filters.type !== "ALL" ? { documentType: filters.type } : {}),
      ...(dateRangeFilter ? { createdAt: dateRangeFilter } : {}),
    };

    const docs = await prisma.memberDocument.findMany({
      where,
      include: {
        member: { select: { fullName: true, membershipNumber: true } },
        application: { select: { fullName: true, applicationNumber: true } },
      },
      orderBy: { createdAt: "desc" },
    });

    const columns: ReportColumn[] = [
      { key: "identifier", header: "Member / App No.", width: 18 },
      { key: "ownerName", header: "Advocate / Applicant", width: 26 },
      { key: "documentCategory", header: "Document Category", width: 22 },
      { key: "fileName", header: "File Name", width: 24 },
      { key: "uploadedAt", header: "Uploaded Date", width: 14 },
      { key: "verificationStatus", header: "Verification Status", width: 18 },
      { key: "expiryDate", header: "Expires On", width: 14 },
      { key: "expiryStatus", header: "Compliance State", width: 16 },
    ];

    const rows = docs.map((d) => {
      const exp = computeDocumentExpiryStatus(d.expiresAt);
      return {
        identifier: d.member?.membershipNumber ?? d.application?.applicationNumber ?? "N/A",
        ownerName: d.member?.fullName ?? d.application?.fullName ?? "Unknown",
        documentCategory: getDocumentCategoryLabel(d.documentType),
        fileName: d.fileName,
        uploadedAt: d.createdAt.toISOString().slice(0, 10),
        verificationStatus: d.verificationStatus,
        expiryDate: d.expiresAt ? d.expiresAt.toISOString().slice(0, 10) : "No Expiry",
        expiryStatus: exp.status,
      };
    });

    const pendingCount = docs.filter((d) => d.verificationStatus === "PENDING").length;
    const verifiedCount = docs.filter((d) => d.verificationStatus === "VERIFIED").length;
    const rejectedCount = docs.filter((d) => d.verificationStatus === "REJECTED").length;

    const metadata: ReportMetadata = {
      reportType: type,
      title: "Document Verification Queue & Certificate Compliance Report",
      description: "Inventory of certificates of practice, enrollment proofs, identity documents, and verification queue.",
      generatedAt,
      generatedBy: actor.fullName,
      role: actor.role,
      appliedFilters,
      totalRecords: docs.length,
      summaryMetrics: {
        "Total Documents": docs.length,
        "Pending Verification": pendingCount,
        "Verified Documents": verifiedCount,
        "Rejected": rejectedCount,
      },
    };

    return {
      metadata,
      columns,
      rows,
      totalsRow: {
        identifier: `TOTAL: ${docs.length}`,
        ownerName: `Pending: ${pendingCount}`,
        documentCategory: `Verified: ${verifiedCount}`,
        fileName: `Rejected: ${rejectedCount}`,
        uploadedAt: "",
        verificationStatus: "",
        expiryDate: "",
        expiryStatus: "",
      },
    };
  }

  // 5. Membership Renewals
  if (type === "renewals") {
    const where: Prisma.MemberWhereInput = {
      deletedAt: null,
      ...(filters.category && filters.category !== "ALL" ? { category: { code: filters.category } } : {}),
      ...(dateRangeFilter ? { validUntil: dateRangeFilter } : {}),
    };

    const members = await prisma.member.findMany({
      where,
      include: {
        category: true,
        payments: {
          where: { feeCategory: { code: "ANNUAL_RENEWAL" }, status: "CAPTURED" },
          orderBy: { paidAt: "desc" },
          take: 1,
        },
      },
      orderBy: { validUntil: "asc" },
    });

    const columns: ReportColumn[] = [
      { key: "membershipNumber", header: "Membership No.", width: 16 },
      { key: "fullName", header: "Advocate Name", width: 26 },
      { key: "category", header: "Category", width: 14 },
      { key: "validUntil", header: "Valid Until", width: 14 },
      { key: "renewalStatus", header: "Renewal State", width: 16 },
      { key: "daysLeft", header: "Days Left / Overdue", width: 18, align: "right", isNumeric: true },
      { key: "lastRenewalDate", header: "Last Renewed On", width: 16 },
      { key: "lastFeePaid", header: "Last Renewal Fee (INR)", width: 20, align: "right", isNumeric: true },
    ];

    const rows = members.map((m) => {
      const ren = computeRenewalStatus(m);
      const lastPayment = m.payments[0];
      return {
        membershipNumber: m.membershipNumber,
        fullName: m.fullName,
        category: m.category.name,
        validUntil: m.validUntil ? m.validUntil.toISOString().slice(0, 10) : "Lifetime",
        renewalStatus: ren.renewalStatus,
        daysLeft: ren.daysUntilExpiry !== null ? ren.daysUntilExpiry : "N/A",
        lastRenewalDate: lastPayment?.paidAt ? lastPayment.paidAt.toISOString().slice(0, 10) : "None",
        lastFeePaid: lastPayment ? Number(lastPayment.amount).toFixed(2) : "0.00",
      };
    });

    const upToDate = members.filter((m) => computeRenewalStatus(m).renewalStatus === "UP_TO_DATE").length;
    const dueSoon = members.filter((m) => computeRenewalStatus(m).renewalStatus === "DUE_SOON").length;
    const overdue = members.filter((m) => computeRenewalStatus(m).renewalStatus === "OVERDUE").length;

    const metadata: ReportMetadata = {
      reportType: type,
      title: "Annual Membership Renewals & Expiry Tracking Report",
      description: "Detailed compliance report on membership validity, upcoming expirations, and renewal subscriptions.",
      generatedAt,
      generatedBy: actor.fullName,
      role: actor.role,
      appliedFilters,
      totalRecords: members.length,
      summaryMetrics: {
        "Total Assessed": members.length,
        "Up-To-Date": upToDate,
        "Due Soon (30d)": dueSoon,
        "Overdue Renewals": overdue,
      },
    };

    return {
      metadata,
      columns,
      rows,
      totalsRow: {
        membershipNumber: `TOTAL: ${members.length}`,
        fullName: `Up-to-date: ${upToDate}`,
        category: `Due Soon: ${dueSoon}`,
        validUntil: `Overdue: ${overdue}`,
        renewalStatus: "",
        daysLeft: "",
        lastRenewalDate: "",
        lastFeePaid: "",
      },
    };
  }

  // 6. Payment Collections
  if (type === "payments") {
    const where: Prisma.PaymentWhereInput = {
      ...(filters.status && filters.status !== "ALL" ? { status: filters.status as PaymentStatus } : {}),
      ...(filters.category && filters.category !== "ALL" ? { feeCategory: { code: filters.category } } : {}),
      ...(filters.paymentMode && filters.paymentMode !== "ALL"
        ? { paymentMode: (filters.paymentMode === "DEMAND_DRAFT" ? PaymentMode.DD : (filters.paymentMode as PaymentMode)) }
        : {}),
      ...(dateRangeFilter ? { paidAt: dateRangeFilter } : {}),
      ...(filters.minAmount !== undefined || filters.maxAmount !== undefined
        ? {
            amount: {
              ...(filters.minAmount !== undefined ? { gte: filters.minAmount } : {}),
              ...(filters.maxAmount !== undefined ? { lte: filters.maxAmount } : {}),
            },
          }
        : {}),
    };

    const payments = await prisma.payment.findMany({
      where,
      include: {
        member: { select: { fullName: true, membershipNumber: true, enrollmentNumber: true } },
        feeCategory: { select: { code: true, name: true } },
        receipt: { select: { receiptNumber: true, issuedAt: true } },
        adjustments: true,
        recordedBy: { select: { fullName: true } },
      },
      orderBy: { createdAt: "desc" },
    });

    const columns: ReportColumn[] = [
      { key: "receiptNumber", header: "Receipt No.", width: 16 },
      { key: "paidAt", header: "Payment Date", width: 14 },
      { key: "memberName", header: "Advocate Name", width: 24 },
      { key: "membershipNumber", header: "Membership No.", width: 16 },
      { key: "feeCategory", header: "Fee Category", width: 18 },
      { key: "paymentMode", header: "Mode", width: 12 },
      { key: "referenceNumber", header: "Reference / UTR", width: 18 },
      { key: "grossAmount", header: "Gross (INR)", width: 14, align: "right", isNumeric: true },
      { key: "refundAmount", header: "Refunded (INR)", width: 14, align: "right", isNumeric: true },
      { key: "netAmount", header: "Net Amount (INR)", width: 16, align: "right", isNumeric: true },
      { key: "status", header: "Status", width: 12 },
      { key: "cashier", header: "Cashier / System", width: 18 },
    ];

    let totalGross = 0;
    let totalRefunds = 0;
    let totalNet = 0;

    const rows = payments.map((p) => {
      const gross = Number(p.amount);
      const refund = p.adjustments
        .filter((a) => a.type === "REFUND")
        .reduce((sum, a) => sum + Number(a.amount), 0);
      const net = Math.max(0, gross - refund);

      totalGross += gross;
      totalRefunds += refund;
      totalNet += net;

      return {
        receiptNumber: p.receipt?.receiptNumber ?? "N/A",
        paidAt: p.paidAt ? p.paidAt.toISOString().slice(0, 10) : p.createdAt.toISOString().slice(0, 10),
        memberName: p.member.fullName,
        membershipNumber: p.member.membershipNumber,
        feeCategory: p.feeCategory.name,
        paymentMode: p.paymentMode,
        referenceNumber: p.referenceNumber ?? p.gatewayPaymentId ?? "N/A",
        grossAmount: gross.toFixed(2),
        refundAmount: refund.toFixed(2),
        netAmount: net.toFixed(2),
        status: p.status,
        cashier: p.recordedBy?.fullName ?? "Online Gateway",
      };
    });

    const metadata: ReportMetadata = {
      reportType: type,
      title: "Financial Collections & Cashier Revenue Ledger Report",
      description: "Official audited accounting ledger of all membership dues, vehicle sticker charges, and association revenues.",
      generatedAt,
      generatedBy: actor.fullName,
      role: actor.role,
      appliedFilters,
      totalRecords: payments.length,
      summaryMetrics: {
        "Total Transactions": payments.length,
        "Gross Collection": `INR ${totalGross.toFixed(2)}`,
        "Total Refunded": `INR ${totalRefunds.toFixed(2)}`,
        "Net Realized": `INR ${totalNet.toFixed(2)}`,
      },
    };

    return {
      metadata,
      columns,
      rows,
      totalsRow: {
        receiptNumber: `TOTAL (${payments.length})`,
        paidAt: "",
        memberName: "",
        membershipNumber: "",
        feeCategory: "",
        paymentMode: "",
        referenceNumber: "TOTALS:",
        grossAmount: totalGross.toFixed(2),
        refundAmount: totalRefunds.toFixed(2),
        netAmount: totalNet.toFixed(2),
        status: "",
        cashier: "",
      },
    };
  }

  // 7. Outstanding Dues
  if (type === "outstanding_dues") {
    const now = new Date();
    const overdueMembers = await prisma.member.findMany({
      where: {
        deletedAt: null,
        OR: [
          { status: "EXPIRED" },
          { status: "ACTIVE", validUntil: { lt: now } },
        ],
        ...(filters.category && filters.category !== "ALL" ? { category: { code: filters.category } } : {}),
      },
      include: { category: true },
      orderBy: { validUntil: "asc" },
    });

    const columns: ReportColumn[] = [
      { key: "membershipNumber", header: "Membership No.", width: 16 },
      { key: "fullName", header: "Advocate Name", width: 26 },
      { key: "mobile", header: "Contact Mobile", width: 14 },
      { key: "category", header: "Category", width: 14 },
      { key: "validUntil", header: "Expired Since", width: 14 },
      { key: "daysOverdue", header: "Days Overdue", width: 14, align: "right", isNumeric: true },
      { key: "standardFee", header: "Standard Fee (INR)", width: 18, align: "right", isNumeric: true },
      { key: "latePenalty", header: "Late Surcharge (INR)", width: 18, align: "right", isNumeric: true },
      { key: "totalDue", header: "Total Arrears Due (INR)", width: 20, align: "right", isNumeric: true },
    ];

    let grandTotalDue = 0;
    const standardAnnualFee = 2500;
    const latePenaltyFee = 500;

    const rows = overdueMembers.map((m) => {
      const expiry = m.validUntil ? new Date(m.validUntil) : now;
      const daysOverdue = Math.max(1, Math.ceil((now.getTime() - expiry.getTime()) / (24 * 60 * 60 * 1000)));
      const penalty = daysOverdue > 30 ? latePenaltyFee : 0;
      const due = standardAnnualFee + penalty;
      grandTotalDue += due;

      return {
        membershipNumber: m.membershipNumber,
        fullName: m.fullName,
        mobile: m.mobile,
        category: m.category.name,
        validUntil: m.validUntil ? m.validUntil.toISOString().slice(0, 10) : "Expired",
        daysOverdue,
        standardFee: standardAnnualFee.toFixed(2),
        latePenalty: penalty.toFixed(2),
        totalDue: due.toFixed(2),
      };
    });

    const metadata: ReportMetadata = {
      reportType: type,
      title: "Outstanding Membership Dues & Arrears Defaulters Report",
      description: "List of advocates with overdue membership renewal validity, calculated renewal arrears, and late penalty charges.",
      generatedAt,
      generatedBy: actor.fullName,
      role: actor.role,
      appliedFilters,
      totalRecords: overdueMembers.length,
      summaryMetrics: {
        "Defaulters Count": overdueMembers.length,
        "Total Arrears Due": `INR ${grandTotalDue.toFixed(2)}`,
        "Base Subscription Dues": `INR ${(overdueMembers.length * standardAnnualFee).toFixed(2)}`,
      },
    };

    return {
      metadata,
      columns,
      rows,
      totalsRow: {
        membershipNumber: `TOTAL: ${overdueMembers.length}`,
        fullName: "GRAND TOTAL ARREARS:",
        mobile: "",
        category: "",
        validUntil: "",
        daysOverdue: "",
        standardFee: (overdueMembers.length * standardAnnualFee).toFixed(2),
        latePenalty: (grandTotalDue - overdueMembers.length * standardAnnualFee).toFixed(2),
        totalDue: grandTotalDue.toFixed(2),
      },
    };
  }

  // 8. Vehicle Passes
  if (type === "vehicle_passes") {
    const where: Prisma.VehiclePassWhereInput = {
      deletedAt: null,
      ...(filters.status && filters.status !== "ALL" ? { status: filters.status as PassStatus } : {}),
      ...(filters.type && filters.type !== "ALL" ? { vehicleType: filters.type as VehicleType } : {}),
      ...(dateRangeFilter ? { createdAt: dateRangeFilter } : {}),
    };

    const passes = await prisma.vehiclePass.findMany({
      where,
      include: { member: { select: { fullName: true, membershipNumber: true } } },
      orderBy: { createdAt: "desc" },
    });

    const columns: ReportColumn[] = [
      { key: "passNumber", header: "Pass Number", width: 16 },
      { key: "vehicleRegNumber", header: "Vehicle Reg No.", width: 16 },
      { key: "vehicleType", header: "Vehicle Type", width: 14 },
      { key: "ownerName", header: "Owner Name", width: 22 },
      { key: "memberName", header: "Advocate Member", width: 24 },
      { key: "membershipNumber", header: "Membership No.", width: 16 },
      { key: "validFrom", header: "Valid From", width: 14 },
      { key: "validUntil", header: "Valid Until", width: 14 },
      { key: "status", header: "Status", width: 12 },
    ];

    const rows = passes.map((p) => ({
      passNumber: p.passNumber ?? "Pending",
      vehicleRegNumber: p.vehicleRegNumber,
      vehicleType: p.vehicleType === "TWO_WHEELER" ? "2-Wheeler" : "4-Wheeler",
      ownerName: p.ownerName,
      memberName: p.member.fullName,
      membershipNumber: p.member.membershipNumber,
      validFrom: p.validFrom ? p.validFrom.toISOString().slice(0, 10) : "N/A",
      validUntil: p.validUntil ? p.validUntil.toISOString().slice(0, 10) : "N/A",
      status: p.status,
    }));

    const activeCount = passes.filter((p) => p.status === "APPROVED").length;
    const twoWheelers = passes.filter((p) => p.vehicleType === "TWO_WHEELER").length;
    const fourWheelers = passes.filter((p) => p.vehicleType === "FOUR_WHEELER").length;

    const metadata: ReportMetadata = {
      reportType: type,
      title: "Court Campus Vehicle Passes & Parking Decals Roster",
      description: "Audit register of issued vehicle decals, registered number plates, and parking security access.",
      generatedAt,
      generatedBy: actor.fullName,
      role: actor.role,
      appliedFilters,
      totalRecords: passes.length,
      summaryMetrics: {
        "Total Passes": passes.length,
        "Active Decals": activeCount,
        "Four Wheelers": fourWheelers,
        "Two Wheelers": twoWheelers,
      },
    };

    return {
      metadata,
      columns,
      rows,
      totalsRow: {
        passNumber: `TOTAL: ${passes.length}`,
        vehicleRegNumber: `Active: ${activeCount}`,
        vehicleType: `4-Wh: ${fourWheelers} | 2-Wh: ${twoWheelers}`,
        ownerName: "",
        memberName: "",
        membershipNumber: "",
        validFrom: "",
        validUntil: "",
        status: "",
      },
    };
  }

  // 9. Clerk and Intern Registrations
  if (type === "clerks_interns") {
    const [clerks, interns] = await Promise.all([
      prisma.clerkRegistration.findMany({
        where: {
          deletedAt: null,
          ...(filters.status && filters.status !== "ALL" ? { status: filters.status as RegistrationStatus } : {}),
          ...(dateRangeFilter ? { createdAt: dateRangeFilter } : {}),
        },
        include: { supervisingMember: { select: { fullName: true, membershipNumber: true } } },
        orderBy: { createdAt: "desc" },
      }),
      prisma.internRegistration.findMany({
        where: {
          deletedAt: null,
          ...(filters.status && filters.status !== "ALL" ? { status: filters.status as RegistrationStatus } : {}),
          ...(dateRangeFilter ? { createdAt: dateRangeFilter } : {}),
        },
        include: { supervisingMember: { select: { fullName: true, membershipNumber: true } } },
        orderBy: { createdAt: "desc" },
      }),
    ]);

    const filterType = (filters.type || "ALL").toUpperCase();
    const rows: Record<string, unknown>[] = [];

    if (filterType === "ALL" || filterType === "CLERK") {
      clerks.forEach((c) => {
        rows.push({
          recordType: "Clerk (Munshi)",
          identifier: c.registrationNumber ?? c.applicationNumber,
          fullName: c.fullName,
          mobile: c.mobile,
          affiliation: "Advocate Staff",
          supervisingAdvocate: c.supervisingMember.fullName,
          advocateMembershipNo: c.supervisingMember.membershipNumber,
          termValidity: c.validUntil ? c.validUntil.toISOString().slice(0, 10) : "Pending",
          status: c.status,
        });
      });
    }

    if (filterType === "ALL" || filterType === "INTERN") {
      interns.forEach((i) => {
        rows.push({
          recordType: "Legal Intern",
          identifier: i.registrationNumber ?? i.applicationNumber,
          fullName: i.fullName,
          mobile: i.mobile,
          affiliation: `${i.collegeName} (${i.courseName})`,
          supervisingAdvocate: i.supervisingMember.fullName,
          advocateMembershipNo: i.supervisingMember.membershipNumber,
          termValidity: `${i.internshipStart.toISOString().slice(0, 10)} to ${i.internshipEnd.toISOString().slice(0, 10)}`,
          status: i.status,
        });
      });
    }

    const columns: ReportColumn[] = [
      { key: "recordType", header: "Category Type", width: 16 },
      { key: "identifier", header: "Reg / App No.", width: 16 },
      { key: "fullName", header: "Full Name", width: 24 },
      { key: "mobile", header: "Mobile", width: 14 },
      { key: "affiliation", header: "Affiliation / College", width: 24 },
      { key: "supervisingAdvocate", header: "Supervising Advocate", width: 24 },
      { key: "advocateMembershipNo", header: "Advocate Bar No.", width: 16 },
      { key: "termValidity", header: "Validity / Term", width: 22 },
      { key: "status", header: "Status", width: 12 },
    ];

    const metadata: ReportMetadata = {
      reportType: type,
      title: "Advocate Clerks & Legal Interns Registry Report",
      description: "Official record of approved advocate court clerks (Munshis) and attached law student interns.",
      generatedAt,
      generatedBy: actor.fullName,
      role: actor.role,
      appliedFilters,
      totalRecords: rows.length,
      summaryMetrics: {
        "Total Records": rows.length,
        "Total Clerks": clerks.length,
        "Total Interns": interns.length,
      },
    };

    return {
      metadata,
      columns,
      rows,
      totalsRow: {
        recordType: `TOTAL: ${rows.length}`,
        identifier: `Clerks: ${clerks.length}`,
        fullName: `Interns: ${interns.length}`,
        mobile: "",
        affiliation: "",
        supervisingAdvocate: "",
        advocateMembershipNo: "",
        termValidity: "",
        status: "",
      },
    };
  }

  // 10. Complaints and Resolution Status
  if (type === "complaints") {
    const where: Prisma.ComplaintWhereInput = {
      deletedAt: null,
      ...(filters.status && filters.status !== "ALL" ? { status: filters.status as ComplaintStatus } : {}),
      ...(filters.priority && filters.priority !== "ALL" ? { priority: filters.priority as ComplaintPriority } : {}),
      ...(filters.category && filters.category !== "ALL" ? { category: { contains: filters.category, mode: "insensitive" } } : {}),
      ...(dateRangeFilter ? { createdAt: dateRangeFilter } : {}),
    };

    const complaints = await prisma.complaint.findMany({
      where,
      include: {
        member: { select: { fullName: true, membershipNumber: true } },
        assignments: { where: { isActive: true }, include: { assignedTo: { select: { fullName: true } } } },
      },
      orderBy: { createdAt: "desc" },
    });

    const columns: ReportColumn[] = [
      { key: "complaintNumber", header: "Complaint No.", width: 16 },
      { key: "memberName", header: "Complainant Member", width: 24 },
      { key: "membershipNumber", header: "Bar No.", width: 14 },
      { key: "category", header: "Category", width: 18 },
      { key: "subject", header: "Grievance Subject", width: 28 },
      { key: "priority", header: "Priority", width: 12 },
      { key: "status", header: "Status", width: 14 },
      { key: "assignedOfficer", header: "Assigned Officer", width: 20 },
      { key: "filedDate", header: "Filed Date", width: 14 },
      { key: "resolvedDate", header: "Resolved Date", width: 14 },
    ];

    const rows = complaints.map((c) => ({
      complaintNumber: c.complaintNumber,
      memberName: c.member.fullName,
      membershipNumber: c.member.membershipNumber,
      category: c.category,
      subject: c.subject,
      priority: c.priority,
      status: c.status,
      assignedOfficer: c.assignments[0]?.assignedTo.fullName ?? "Unassigned",
      filedDate: c.createdAt.toISOString().slice(0, 10),
      resolvedDate: c.resolvedAt ? c.resolvedAt.toISOString().slice(0, 10) : "Pending",
    }));

    const openCount = complaints.filter(
      (c) =>
        c.status === "SUBMITTED" ||
        c.status === "ASSIGNED" ||
        c.status === "UNDER_REVIEW" ||
        c.status === "IN_PROGRESS"
    ).length;
    const resolvedCount = complaints.filter((c) => c.status === "RESOLVED").length;
    const dismissedCount = complaints.filter(
      (c) => c.status === "REJECTED" || c.status === "CLOSED"
    ).length;

    const metadata: ReportMetadata = {
      reportType: type,
      title: "Grievances, Complaints & Disciplinary Resolution Status Report",
      description: "Log of member grievances, ethics complaints, assigned investigation officers, and formal resolution outcomes.",
      generatedAt,
      generatedBy: actor.fullName,
      role: actor.role,
      appliedFilters,
      totalRecords: complaints.length,
      summaryMetrics: {
        "Total Complaints": complaints.length,
        "Open / Active": openCount,
        "Resolved": resolvedCount,
        "Dismissed": dismissedCount,
      },
    };

    return {
      metadata,
      columns,
      rows,
      totalsRow: {
        complaintNumber: `TOTAL: ${complaints.length}`,
        memberName: `Open: ${openCount}`,
        membershipNumber: `Resolved: ${resolvedCount}`,
        category: `Dismissed: ${dismissedCount}`,
        subject: "",
        priority: "",
        status: "",
        assignedOfficer: "",
        filedDate: "",
        resolvedDate: "",
      },
    };
  }

  // 11. Election Participation & Results
  if (type === "elections") {
    const where: Prisma.ElectionWhereInput = {
      deletedAt: null,
      ...(filters.status && filters.status !== "ALL" ? { status: filters.status as ElectionStatus } : {}),
      ...(filters.sessionYear && filters.sessionYear !== "ALL" ? { sessionYear: filters.sessionYear } : {}),
      ...(dateRangeFilter ? { pollingDate: dateRangeFilter } : {}),
    };

    const elections = await prisma.election.findMany({
      where,
      include: {
        candidates: {
          include: {
            member: { select: { fullName: true, membershipNumber: true } },
            result: true,
          },
          orderBy: { createdAt: "asc" },
        },
        _count: { select: { voterList: true, candidates: true } },
      },
      orderBy: { createdAt: "desc" },
    });

    const columns: ReportColumn[] = [
      { key: "electionTitle", header: "Election Session", width: 24 },
      { key: "sessionYear", header: "Year", width: 12 },
      { key: "position", header: "Post / Office", width: 18 },
      { key: "candidateName", header: "Candidate Name", width: 24 },
      { key: "membershipNumber", header: "Bar No.", width: 14 },
      { key: "votesReceived", header: "Votes Cast", width: 14, align: "right", isNumeric: true },
      { key: "resultStatus", header: "Result Outcome", width: 16 },
      { key: "eligibleVoters", header: "Eligible Voters", width: 14, align: "right", isNumeric: true },
      { key: "turnoutRate", header: "Turnout %", width: 14, align: "right" },
      { key: "electionStatus", header: "Election Status", width: 16 },
    ];

    const rows: Record<string, unknown>[] = [];
    let totalEligibleAcrossElections = 0;
    let totalCandidatesAcrossElections = 0;

    elections.forEach((e) => {
      const eligible = e._count.voterList;
      totalEligibleAcrossElections += eligible;
      totalCandidatesAcrossElections += e._count.candidates;

      if (e.candidates.length === 0) {
        rows.push({
          electionTitle: e.title,
          sessionYear: e.sessionYear,
          position: "All Positions",
          candidateName: "No Scrutinized Candidates",
          membershipNumber: "N/A",
          votesReceived: 0,
          resultStatus: "SCHEDULED",
          eligibleVoters: eligible,
          turnoutRate: "0.0%",
          electionStatus: e.status,
        });
      } else {
        e.candidates.forEach((c) => {
          const votes = c.result?.votesCount ?? 0;
          const statusText = c.result?.isWinner
            ? "ELECTED"
            : c.result?.publishedAt
              ? "RUNNER_UP"
              : c.isApproved
                ? "CONTESTING"
                : "PENDING_SCRUTINY";

          rows.push({
            electionTitle: e.title,
            sessionYear: e.sessionYear,
            position: c.position,
            candidateName: c.member.fullName,
            membershipNumber: c.member.membershipNumber,
            votesReceived: votes,
            resultStatus: statusText,
            eligibleVoters: eligible,
            turnoutRate: eligible > 0 ? `${((votes / eligible) * 100).toFixed(1)}%` : "0.0%",
            electionStatus: e.status,
          });
        });
      }
    });

    const metadata: ReportMetadata = {
      reportType: type,
      title: "Bar Association General Elections & Ballot Results Audit",
      description: "Official tally of voter participation, eligible electors, nominated candidates, and certified polling results.",
      generatedAt,
      generatedBy: actor.fullName,
      role: actor.role,
      appliedFilters,
      totalRecords: rows.length,
      summaryMetrics: {
        "Elections Assessed": elections.length,
        "Total Candidates": totalCandidatesAcrossElections,
        "Registered Voter Roll": totalEligibleAcrossElections,
      },
    };

    return {
      metadata,
      columns,
      rows,
      totalsRow: {
        electionTitle: `TOTAL ELECTIONS: ${elections.length}`,
        sessionYear: "",
        position: "",
        candidateName: `Candidates: ${totalCandidatesAcrossElections}`,
        membershipNumber: "",
        votesReceived: "",
        resultStatus: "",
        eligibleVoters: totalEligibleAcrossElections,
        turnoutRate: "",
        electionStatus: "",
      },
    };
  }

  throw new Error(`Unsupported report type "${type}".`);
}
