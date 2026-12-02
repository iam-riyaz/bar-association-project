import { z } from "zod";
import { apiSuccess, AppError, handleApiError } from "@/lib/api/response";
import { buildPaginationMeta, getRequestClientMeta, parsePagination } from "@/lib/api/pagination";
import { generateOpaqueToken } from "@/lib/auth/password";
import { PERMISSIONS } from "@/lib/auth/permissions";
import { hasPermission, recordAuditLog, requirePermission } from "@/lib/auth/session";
import { prisma } from "@/lib/db/prisma";
import { buildMemberFilterWhere, computeRenewalStatus } from "@/lib/members/helpers";

const createMemberSchema = z.object({
  fullName: z.string().trim().min(2, "Full name must be at least 2 characters").max(120),
  fatherOrSpouseName: z.string().trim().max(120).optional(),
  dateOfBirth: z.string().optional(),
  email: z.string().trim().email("Enter a valid email address"),
  mobile: z
    .string()
    .trim()
    .regex(/^[0-9+\-\s]{10,15}$/, "Enter a valid 10–15 digit mobile number"),
  enrollmentNumber: z.string().trim().min(3, "Enrollment number is required").max(80),
  enrollmentDate: z.string().min(4, "Enrollment date is required"),
  stateBarCouncil: z.string().trim().min(2, "State Bar Council is required").max(120),
  copNumber: z.string().trim().max(80).optional(),
  categoryCode: z.string().trim().default("ORDINARY"),
  residentialAddress: z.string().trim().max(500).optional(),
  chamberAddress: z.string().trim().max(500).optional(),
  validUntil: z.string().optional(),
});

const ALLOWED_SORT_FIELDS = new Set([
  "createdAt",
  "fullName",
  "membershipNumber",
  "joinedAt",
  "validUntil",
]);

export async function GET(request: Request) {
  try {
    const actor = await requirePermission(PERMISSIONS.MEMBERS_VIEW);
    const { searchParams } = new URL(request.url);
    const { page, pageSize, skip, take, sortOrder } = parsePagination(searchParams, 15);
    const sortByRaw = searchParams.get("sortBy") ?? "createdAt";
    const sortBy = ALLOWED_SORT_FIELDS.has(sortByRaw) ? sortByRaw : "createdAt";

    const where = buildMemberFilterWhere(searchParams);
    const canViewFinance = hasPermission(actor, PERMISSIONS.PAYMENTS_VIEW);

    const [total, items, categories, statsRaw] = await Promise.all([
      prisma.member.count({ where }),
      prisma.member.findMany({
        where,
        skip,
        take,
        orderBy: { [sortBy]: sortOrder },
        include: {
          category: { select: { id: true, code: true, name: true, durationMonths: true } },
          idCards: {
            where: { status: "ACTIVE" },
            take: 1,
            select: { id: true, cardNumber: true, status: true },
          },
          documents: {
            where: { deletedAt: null },
            select: { verificationStatus: true },
          },
          ...(canViewFinance
            ? {
                payments: {
                  where: { status: "CAPTURED" },
                  orderBy: { paidAt: "desc" },
                  take: 1,
                  select: { amount: true, paidAt: true },
                },
              }
            : {}),
        },
      }),
      prisma.membershipCategory.findMany({
        where: { isActive: true },
        orderBy: { name: "asc" },
        select: { code: true, name: true },
      }),
      Promise.all([
        prisma.member.count({ where: { deletedAt: null } }),
        prisma.member.count({ where: { deletedAt: null, status: "ACTIVE" } }),
        prisma.member.count({ where: { deletedAt: null, status: "SUSPENDED" } }),
        prisma.member.count({
          where: {
            deletedAt: null,
            OR: [{ status: "EXPIRED" }, { status: "ACTIVE", validUntil: { lt: new Date() } }],
          },
        }),
        prisma.member.count({
          where: {
            deletedAt: null,
            status: "ACTIVE",
            validUntil: {
              gte: new Date(),
              lte: new Date(Date.now() + 30 * 24 * 60 * 60 * 1000),
            },
          },
        }),
        prisma.member.count({ where: { deletedAt: { not: null } } }),
      ]),
    ]);

    const enriched = items.map((m) => {
      const renewal = computeRenewalStatus(m);
      const totalDocs = m.documents.length;
      const verifiedDocs = m.documents.filter((d) => d.verificationStatus === "VERIFIED").length;
      const pendingDocs = m.documents.filter((d) => d.verificationStatus === "PENDING").length;
      const rejectedDocs = m.documents.filter((d) => d.verificationStatus === "REJECTED").length;
      const lastPayment =
        "payments" in m && Array.isArray(m.payments) && m.payments[0]
          ? { amount: String(m.payments[0].amount), paidAt: m.payments[0].paidAt }
          : null;

      return {
        id: m.id,
        membershipNumber: m.membershipNumber,
        enrollmentNumber: m.enrollmentNumber,
        enrollmentDate: m.enrollmentDate,
        stateBarCouncil: m.stateBarCouncil,
        copNumber: m.copNumber,
        fullName: m.fullName,
        email: m.email,
        mobile: m.mobile,
        chamberAddress: m.chamberAddress,
        status: m.status,
        joinedAt: m.joinedAt,
        validUntil: m.validUntil,
        deletedAt: m.deletedAt,
        showInPublicDirectory: m.showInPublicDirectory,
        category: m.category,
        activeIdCard: m.idCards[0] ?? null,
        renewalStatus: renewal.renewalStatus,
        daysUntilExpiry: renewal.daysUntilExpiry,
        documentSummary: { totalDocs, verifiedDocs, pendingDocs, rejectedDocs },
        lastPayment,
      };
    });

    const [allActiveCount, activeStatusCount, suspendedCount, overdueCount, dueSoonCount, deactivatedCount] =
      statsRaw;

    return apiSuccess(enriched, 200, {
      ...buildPaginationMeta(total, page, pageSize),
      categories,
      summary: {
        totalActiveRecords: allActiveCount,
        active: activeStatusCount,
        suspended: suspendedCount,
        overdue: overdueCount,
        dueSoon: dueSoonCount,
        deactivated: deactivatedCount,
      },
    });
  } catch (error) {
    return handleApiError(error);
  }
}

export async function POST(request: Request) {
  try {
    const actor = await requirePermission(PERMISSIONS.MEMBERS_CREATE);
    const { ipAddress, userAgent } = getRequestClientMeta(request);
    const data = createMemberSchema.parse(await request.json());

    const email = data.email.toLowerCase();
    const enrollmentNumber = data.enrollmentNumber.toUpperCase();
    const copNumber = data.copNumber?.trim().toUpperCase() || null;

    const category = await prisma.membershipCategory.findUnique({
      where: { code: data.categoryCode.toUpperCase() },
    });
    if (!category) throw new AppError("INVALID_CATEGORY", "Membership category not found.", 400);

    // Thorough duplicate detection across active AND soft-deleted members
    const existing = await prisma.member.findFirst({
      where: {
        OR: [
          { email },
          { mobile: data.mobile },
          { enrollmentNumber },
          ...(copNumber ? [{ copNumber }] : []),
        ],
      },
      select: {
        id: true,
        membershipNumber: true,
        email: true,
        mobile: true,
        enrollmentNumber: true,
        copNumber: true,
        deletedAt: true,
      },
    });

    if (existing) {
      const conflicts: string[] = [];
      if (existing.email === email) conflicts.push("email");
      if (existing.mobile === data.mobile) conflicts.push("mobile");
      if (existing.enrollmentNumber === enrollmentNumber) conflicts.push("enrollmentNumber");
      if (copNumber && existing.copNumber === copNumber) conflicts.push("copNumber");

      throw new AppError(
        "DUPLICATE_MEMBER",
        `Duplicate member detected (${existing.membershipNumber}${existing.deletedAt ? " - currently deactivated" : ""}) matching: ${conflicts.join(", ")}.`,
        409,
        { existingMemberId: existing.id, existingMembershipNumber: existing.membershipNumber, conflicts }
      );
    }

    const member = await prisma.$transaction(async (tx) => {
      const count = await tx.member.count();
      const membershipNumber = `BA-${new Date().getFullYear()}-${String(count + 1).padStart(4, "0")}`;
      const validUntil = data.validUntil
        ? new Date(data.validUntil)
        : category.durationMonths
          ? new Date(Date.now() + category.durationMonths * 30 * 24 * 60 * 60 * 1000)
          : null;

      const created = await tx.member.create({
        data: {
          membershipNumber,
          enrollmentNumber,
          enrollmentDate: new Date(data.enrollmentDate),
          stateBarCouncil: data.stateBarCouncil,
          copNumber,
          categoryId: category.id,
          fullName: data.fullName,
          fatherOrSpouseName: data.fatherOrSpouseName ?? null,
          dateOfBirth: data.dateOfBirth ? new Date(data.dateOfBirth) : null,
          email,
          mobile: data.mobile,
          residentialAddress: data.residentialAddress ?? null,
          chamberAddress: data.chamberAddress ?? null,
          status: "ACTIVE",
          validUntil,
        },
        include: { category: true },
      });

      await tx.membershipHistory.create({
        data: {
          memberId: created.id,
          categoryId: category.id,
          newStatus: "ACTIVE",
          effectiveUntil: validUntil,
          reason: "Direct administrative creation",
          recordedBy: actor.userId,
        },
      });

      await tx.membershipIdCard.create({
        data: {
          memberId: created.id,
          cardNumber: `ID-${membershipNumber}`,
          verificationToken: generateOpaqueToken(24),
          validUntil,
          status: "ACTIVE",
          issuedById: actor.userId,
        },
      });

      return created;
    });

    await recordAuditLog({
      actorId: actor.userId,
      action: "MEMBER_CREATED",
      entityType: "Member",
      entityId: member.id,
      ipAddress,
      userAgent,
      details: { membershipNumber: member.membershipNumber, category: category.code },
    });

    return apiSuccess(member, 201);
  } catch (error) {
    return handleApiError(error);
  }
}
