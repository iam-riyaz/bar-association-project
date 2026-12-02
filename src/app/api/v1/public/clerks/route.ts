import { randomBytes } from "crypto";
import { z } from "zod";
import { apiSuccess, AppError, handleApiError } from "@/lib/api/response";
import { getRequestClientMeta } from "@/lib/api/pagination";
import { enforceRateLimit } from "@/lib/api/rate-limit";
import { recordAuditLog } from "@/lib/auth/session";
import { prisma } from "@/lib/db/prisma";

const clerkSchema = z.object({
  fullName: z.string().trim().min(2).max(120),
  mobile: z.string().trim().min(10).max(15),
  email: z.string().trim().email().optional(),
  address: z.string().trim().min(5).max(500),
  supervisingMembershipNumber: z.string().trim().min(3).max(50),
});

export async function GET(request: Request) {
  try {
    const { searchParams } = new URL(request.url);
    const applicationNumber = searchParams.get("applicationNumber")?.trim().toUpperCase();
    if (!applicationNumber) {
      throw new AppError("MISSING_APPLICATION_NUMBER", "applicationNumber is required.", 400);
    }

    const clerk = await prisma.clerkRegistration.findFirst({
      where: { applicationNumber, deletedAt: null },
      select: {
        applicationNumber: true,
        registrationNumber: true,
        fullName: true,
        status: true,
        validUntil: true,
        remarks: true,
        supervisingMember: { select: { membershipNumber: true, fullName: true } },
      },
    });
    if (!clerk) throw new AppError("NOT_FOUND", "Clerk application not found.", 404);
    return apiSuccess(clerk);
  } catch (error) {
    return handleApiError(error);
  }
}

export async function POST(request: Request) {
  try {
    const { ipAddress, userAgent } = getRequestClientMeta(request);
    enforceRateLimit(`public:clerks:${ipAddress}`, 10, 60_000);

    const data = clerkSchema.parse(await request.json());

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

    const applicationNumber = `CLK-APP-${new Date().getFullYear()}-${randomBytes(3).toString("hex").toUpperCase()}`;
    const clerk = await prisma.clerkRegistration.create({
      data: {
        applicationNumber,
        fullName: data.fullName,
        mobile: data.mobile,
        email: data.email?.toLowerCase() ?? null,
        address: data.address,
        supervisingMemberId: advocate.id,
        status: "PENDING",
      },
    });

    await recordAuditLog({
      action: "CLERK_APPLICATION_SUBMITTED",
      entityType: "ClerkRegistration",
      entityId: clerk.id,
      ipAddress,
      userAgent,
      details: { applicationNumber, supervisingMembershipNo: advocate.membershipNumber },
    });

    return apiSuccess(clerk, 201);
  } catch (error) {
    return handleApiError(error);
  }
}
