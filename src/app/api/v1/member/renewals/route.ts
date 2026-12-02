import { apiSuccess, AppError, handleApiError } from "@/lib/api/response";
import { getRequestClientMeta } from "@/lib/api/pagination";
import { requireAuth } from "@/lib/auth/session";
import { prisma } from "@/lib/db/prisma";
import { computeRenewalStatus } from "@/lib/members/helpers";
import { calculateNextValidityDate, calculateRenewalFee, generateNextRenewalNumber } from "@/lib/renewals/helpers";
import { recordAuditLog } from "@/lib/auth/session";

export async function GET() {
  try {
    const session = await requireAuth("MEMBER");
    if (!session.memberId) {
      throw new AppError("MEMBER_NOT_FOUND", "No active advocate member record found.", 404);
    }

    const member = await prisma.member.findUnique({
      where: { id: session.memberId },
      include: {
        category: true,
        idCards: { where: { status: "ACTIVE" }, take: 1 },
      },
    });

    if (!member) {
      throw new AppError("MEMBER_NOT_FOUND", "Advocate member profile not found.", 404);
    }

    const { renewalStatus, daysUntilExpiry } = computeRenewalStatus(member);
    const currentYear = new Date().getFullYear();

    // Fetch active renewal period
    const activePeriod = await prisma.renewalPeriod.findFirst({
      where: { isActive: true },
      orderBy: { year: "desc" },
    });

    const feeBreakdown = activePeriod
      ? calculateRenewalFee(activePeriod)
      : {
          baseFee: 1200,
          lateFee: 0,
          totalFee: 1200,
          isLate: false,
          dueDate: new Date(`${currentYear}-03-31T23:59:59Z`),
          gracePeriodEnd: null,
        };

    // Check for any currently active or pending renewal submission
    const pendingRenewal = await prisma.membershipRenewal.findFirst({
      where: {
        memberId: member.id,
        deletedAt: null,
        status: { in: ["PENDING", "UNDER_REVIEW", "PAYMENT_PENDING"] },
      },
      include: {
        payment: { include: { receipt: true } },
        documents: true,
      },
      orderBy: { createdAt: "desc" },
    });

    // Fetch past renewal history
    const pastRenewals = await prisma.membershipRenewal.findMany({
      where: {
        memberId: member.id,
        deletedAt: null,
      },
      include: {
        payment: { include: { receipt: true } },
        reviewedBy: { select: { fullName: true } },
      },
      orderBy: { createdAt: "desc" },
      take: 10,
    });

    return apiSuccess({
      member: {
        id: member.id,
        fullName: member.fullName,
        membershipNumber: member.membershipNumber,
        category: member.category.name,
        categoryCode: member.category.code,
        status: member.status,
        validUntil: member.validUntil,
        renewalStatus,
        daysUntilExpiry,
        isLifetime: member.category.code === "LIFE" || !member.validUntil,
      },
      activePeriod: activePeriod
        ? {
            id: activePeriod.id,
            title: activePeriod.title,
            year: activePeriod.year,
            dueDate: activePeriod.dueDate,
            gracePeriodEnd: activePeriod.gracePeriodEnd,
            feeAmount: Number(activePeriod.feeAmount),
            lateFeeAmount: Number(activePeriod.lateFeeAmount),
          }
        : null,
      feeBreakdown,
      pendingRenewal,
      pastRenewals,
    });
  } catch (error) {
    return handleApiError(error);
  }
}

export async function POST(request: Request) {
  try {
    const session = await requireAuth("MEMBER");
    if (!session.memberId) {
      throw new AppError("MEMBER_NOT_FOUND", "No active advocate member record found.", 404);
    }
    const { ipAddress, userAgent } = getRequestClientMeta(request);

    const member = await prisma.member.findUnique({
      where: { id: session.memberId },
      include: { category: true },
    });

    if (!member) {
      throw new AppError("MEMBER_NOT_FOUND", "Advocate member profile not found.", 404);
    }

    if (member.category.code === "LIFE") {
      throw new AppError(
        "LIFETIME_MEMBER",
        "Life Members are exempt from annual membership renewals and have permanent validity.",
        400
      );
    }

    // Check if an existing renewal is already pending review
    const existingPending = await prisma.membershipRenewal.findFirst({
      where: {
        memberId: member.id,
        deletedAt: null,
        status: { in: ["PENDING", "UNDER_REVIEW", "PAYMENT_PENDING"] },
      },
    });

    if (existingPending) {
      throw new AppError(
        "RENEWAL_ALREADY_PENDING",
        `You already have a pending renewal application (${existingPending.renewalNumber}) currently under review.`,
        409
      );
    }

    const body = await request.json().catch(() => ({}));
    const declarationSigned = Boolean(body.declarationSigned ?? true);
    const chamberOrOffice = body.chamberOrOffice?.toString().trim() || member.chamberAddress || null;
    const contactMobile = body.contactMobile?.toString().trim() || member.mobile;
    const contactEmail = body.contactEmail?.toString().trim() || member.email;
    const activePracticeProof = body.activePracticeProof?.toString().trim() || null;
    const documentId = body.documentId?.toString().trim();

    // Fetch active renewal period
    const activePeriod = await prisma.renewalPeriod.findFirst({
      where: { isActive: true },
      orderBy: { year: "desc" },
    });

    const currentYear = activePeriod?.year ?? new Date().getFullYear();
    const feeInfo = activePeriod
      ? calculateRenewalFee(activePeriod)
      : { baseFee: 1200, lateFee: 0, totalFee: 1200 };

    const renewalNumber = await generateNextRenewalNumber(currentYear);
    const requestedValidUntil = calculateNextValidityDate(member.validUntil, member.category.durationMonths ?? 12);

    const renewal = await prisma.$transaction(async (tx) => {
      const created = await tx.membershipRenewal.create({
        data: {
          renewalNumber,
          memberId: member.id,
          periodId: activePeriod?.id ?? null,
          renewalYear: currentYear,
          currentValidUntil: member.validUntil,
          requestedValidUntil,
          status: "PENDING",
          declarationSigned,
          chamberOrOffice,
          contactMobile,
          contactEmail,
          activePracticeProof,
          amount: feeInfo.baseFee,
          lateFee: feeInfo.lateFee,
        },
      });

      // If member attached an existing uploaded renewal document, link it
      if (documentId) {
        await tx.memberDocument.update({
          where: { id: documentId },
          data: { renewalId: created.id },
        });
      }

      return created;
    });

    // Create in-app notification to member
    await prisma.notification.create({
      data: {
        userId: session.userId,
        templateCode: "RENEWAL_SUBMITTED",
        title: `Renewal Application Submitted: ${renewal.renewalNumber}`,
        message: `Your membership renewal application for ${currentYear} has been submitted. Outstanding fee: INR ${Number(renewal.amount) + Number(renewal.lateFee)}. Please proceed to fee payment.`,
        channel: "IN_APP",
        deliveryStatus: "DELIVERED",
      },
    });

    await recordAuditLog({
      actorId: session.userId,
      action: "MEMBERSHIP_RENEWAL_SUBMITTED",
      entityType: "MembershipRenewal",
      entityId: renewal.id,
      ipAddress,
      userAgent,
      details: {
        renewalNumber: renewal.renewalNumber,
        year: renewal.renewalYear,
        totalAmount: Number(renewal.amount) + Number(renewal.lateFee),
      },
    });

    return apiSuccess(renewal, 201);
  } catch (error) {
    return handleApiError(error);
  }
}
