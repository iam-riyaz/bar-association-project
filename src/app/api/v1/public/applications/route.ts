import { randomBytes } from "crypto";
import { z } from "zod";
import { apiSuccess, AppError, handleApiError } from "@/lib/api/response";
import { getRequestClientMeta } from "@/lib/api/pagination";
import { enforceRateLimit } from "@/lib/api/rate-limit";
import { recordAuditLog } from "@/lib/auth/session";
import { prisma } from "@/lib/db/prisma";

const createApplicationSchema = z.object({
  fullName: z.string().trim().min(2).max(120),
  fatherOrSpouseName: z.string().trim().max(120).optional(),
  dateOfBirth: z.string().optional(),
  email: z.string().trim().email(),
  mobile: z.string().trim().regex(/^[0-9+\-\s]{10,15}$/, "Enter a valid mobile number"),
  residentialAddress: z.string().trim().min(5).max(500),
  chamberAddress: z.string().trim().max(500).optional(),
  enrollmentNumber: z.string().trim().min(3).max(80),
  enrollmentDate: z.string().min(4),
  stateBarCouncil: z.string().trim().min(2).max(120),
  copNumber: z.string().trim().max(80).optional(),
  categoryCode: z.string().trim().min(2).max(40).default("ORDINARY"),
});

export async function GET(request: Request) {
  try {
    const { ipAddress } = getRequestClientMeta(request);
    enforceRateLimit(`public:applications:track:${ipAddress}`, 20, 60_000);

    const { searchParams } = new URL(request.url);
    const applicationNumber = searchParams.get("applicationNumber")?.trim().toUpperCase();
    const email = searchParams.get("email")?.trim().toLowerCase();

    if (!applicationNumber || !email) {
      throw new AppError(
        "MISSING_TRACKING_FIELDS",
        "Both applicationNumber and email are required to track application status.",
        400
      );
    }

    const app = await prisma.membershipApplication.findFirst({
      where: { applicationNumber, email, deletedAt: null },
      select: {
        applicationNumber: true,
        fullName: true,
        status: true,
        reviewRemarks: true,
        correctionNotes: true,
        createdAt: true,
        updatedAt: true,
        category: { select: { name: true } },
        approvedMember: { select: { membershipNumber: true } },
      },
    });

    if (!app) {
      throw new AppError("APPLICATION_NOT_FOUND", "No matching membership application found.", 404);
    }

    return apiSuccess(app);
  } catch (error) {
    return handleApiError(error);
  }
}

export async function POST(request: Request) {
  try {
    const { ipAddress, userAgent } = getRequestClientMeta(request);
    enforceRateLimit(`public:applications:create:${ipAddress}`, 10, 60_000);

    const data = createApplicationSchema.parse(await request.json());
    const email = data.email.toLowerCase();
    const enrollmentNumber = data.enrollmentNumber.toUpperCase();
    const copNumber = data.copNumber?.trim().toUpperCase() || null;

    const category = await prisma.membershipCategory.findFirst({
      where: { code: data.categoryCode.toUpperCase(), isActive: true },
    });
    if (!category) {
      throw new AppError("INVALID_CATEGORY", `Membership category "${data.categoryCode}" is not active.`, 400);
    }

    // Duplicate detection across existing members and non-rejected pending applications
    const [existingMember, existingApp] = await Promise.all([
      prisma.member.findFirst({
        where: {
          deletedAt: null,
          OR: [
            { email },
            { mobile: data.mobile },
            { enrollmentNumber },
            ...(copNumber ? [{ copNumber }] : []),
          ],
        },
        select: { id: true, membershipNumber: true },
      }),
      prisma.membershipApplication.findFirst({
        where: {
          deletedAt: null,
          status: { in: ["PENDING", "UNDER_REVIEW", "CORRECTION_REQUESTED"] },
          OR: [{ email }, { mobile: data.mobile }, { enrollmentNumber }],
        },
        select: { id: true, applicationNumber: true },
      }),
    ]);

    if (existingMember) {
      throw new AppError(
        "DUPLICATE_MEMBER",
        "An advocate record with this email, mobile, enrollment number, or COP number already exists.",
        409
      );
    }
    if (existingApp) {
      throw new AppError(
        "DUPLICATE_APPLICATION",
        `An active application (${existingApp.applicationNumber}) already exists for these credentials.`,
        409
      );
    }

    const year = new Date().getFullYear();
    const applicationNumber = `APP-${year}-${randomBytes(3).toString("hex").toUpperCase()}`;

    const application = await prisma.membershipApplication.create({
      data: {
        applicationNumber,
        fullName: data.fullName,
        fatherOrSpouseName: data.fatherOrSpouseName ?? null,
        dateOfBirth: data.dateOfBirth ? new Date(data.dateOfBirth) : null,
        email,
        mobile: data.mobile,
        residentialAddress: data.residentialAddress,
        chamberAddress: data.chamberAddress ?? null,
        enrollmentNumber,
        enrollmentDate: new Date(data.enrollmentDate),
        stateBarCouncil: data.stateBarCouncil,
        copNumber,
        categoryId: category.id,
        status: "PENDING",
      },
      select: {
        id: true,
        applicationNumber: true,
        fullName: true,
        email: true,
        status: true,
        createdAt: true,
      },
    });

    // Trigger automatic notification for secretariat & membership clerks
    const clerks = await prisma.user.findMany({
      where: {
        deletedAt: null,
        status: "ACTIVE",
        role: { code: { in: ["SUPER_ADMIN", "ADMIN", "MEMBERSHIP_CLERK"] } },
      },
      select: { id: true },
    });

    for (const clerk of clerks) {
      await prisma.notification.create({
        data: {
          userId: clerk.id,
          channel: "IN_APP",
          templateCode: "NEW_APPLICATION_SUBMITTED",
          title: `New Membership Application: ${applicationNumber}`,
          message: `Advocate ${data.fullName} has submitted membership application ${applicationNumber} (Enrollment: ${enrollmentNumber}). Scrutiny required.`,
          dedupeKey: `new-app-${application.id}:${clerk.id}`,
        },
      });
    }

    await recordAuditLog({
      action: "MEMBERSHIP_APPLICATION_SUBMITTED",
      entityType: "MembershipApplication",
      entityId: application.id,
      ipAddress,
      userAgent,
      details: { applicationNumber, enrollmentNumber },
    });

    return apiSuccess(application, 201);
  } catch (error) {
    return handleApiError(error);
  }
}
