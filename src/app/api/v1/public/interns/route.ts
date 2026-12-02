import { randomBytes } from "crypto";
import { z } from "zod";
import { apiSuccess, AppError, handleApiError } from "@/lib/api/response";
import { getRequestClientMeta } from "@/lib/api/pagination";
import { enforceRateLimit } from "@/lib/api/rate-limit";
import { recordAuditLog } from "@/lib/auth/session";
import { prisma } from "@/lib/db/prisma";

const internSchema = z.object({
  fullName: z.string().trim().min(2).max(120),
  collegeName: z.string().trim().min(2).max(200),
  courseName: z.string().trim().min(2).max(100),
  academicYear: z.string().trim().min(1).max(40),
  mobile: z.string().trim().min(10).max(15),
  email: z.string().trim().email(),
  internshipStart: z.string().min(4),
  internshipEnd: z.string().min(4),
  supervisingMembershipNumber: z.string().trim().min(3).max(50),
});

export async function GET(request: Request) {
  try {
    const { searchParams } = new URL(request.url);
    const applicationNumber = searchParams.get("applicationNumber")?.trim().toUpperCase();
    if (!applicationNumber) {
      throw new AppError("MISSING_APPLICATION_NUMBER", "applicationNumber is required.", 400);
    }

    const intern = await prisma.internRegistration.findFirst({
      where: { applicationNumber, deletedAt: null },
      select: {
        applicationNumber: true,
        registrationNumber: true,
        fullName: true,
        collegeName: true,
        status: true,
        internshipStart: true,
        internshipEnd: true,
        remarks: true,
        supervisingMember: { select: { membershipNumber: true, fullName: true } },
      },
    });
    if (!intern) throw new AppError("NOT_FOUND", "Intern application not found.", 404);
    return apiSuccess(intern);
  } catch (error) {
    return handleApiError(error);
  }
}

export async function POST(request: Request) {
  try {
    const { ipAddress, userAgent } = getRequestClientMeta(request);
    enforceRateLimit(`public:interns:${ipAddress}`, 10, 60_000);

    const data = internSchema.parse(await request.json());

    const advocate = await prisma.member.findFirst({
      where: {
        membershipNumber: data.supervisingMembershipNumber.toUpperCase(),
        status: "ACTIVE",
        deletedAt: null,
      },
    });
    if (!advocate) {
      throw new AppError(
        "INVALID_SUPERVISING_ADVOCATE",
        "Supervising advocate membership number must belong to an active member.",
        400
      );
    }

    const applicationNumber = `INT-APP-${new Date().getFullYear()}-${randomBytes(3).toString("hex").toUpperCase()}`;
    const intern = await prisma.internRegistration.create({
      data: {
        applicationNumber,
        fullName: data.fullName,
        collegeName: data.collegeName,
        courseName: data.courseName,
        academicYear: data.academicYear,
        mobile: data.mobile,
        email: data.email.toLowerCase(),
        internshipStart: new Date(data.internshipStart),
        internshipEnd: new Date(data.internshipEnd),
        supervisingMemberId: advocate.id,
        status: "PENDING",
      },
    });

    await recordAuditLog({
      action: "INTERN_APPLICATION_SUBMITTED",
      entityType: "InternRegistration",
      entityId: intern.id,
      ipAddress,
      userAgent,
      details: { applicationNumber, supervisingMembershipNo: advocate.membershipNumber },
    });

    return apiSuccess(intern, 201);
  } catch (error) {
    return handleApiError(error);
  }
}
