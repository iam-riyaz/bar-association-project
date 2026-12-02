import { apiSuccess, AppError, handleApiError } from "@/lib/api/response";
import { getRequestClientMeta } from "@/lib/api/pagination";
import { enforceRateLimit } from "@/lib/api/rate-limit";
import { prisma } from "@/lib/db/prisma";

export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  try {
    const { ipAddress } = getRequestClientMeta(request);
    enforceRateLimit(`public:verify:${ipAddress}`, 30, 60_000);

    const { searchParams } = new URL(request.url);
    const type = (searchParams.get("type") ?? "member").toLowerCase();
    const token = searchParams.get("token")?.trim();
    const number = searchParams.get("number")?.trim();

    if (!token && !number) {
      throw new AppError(
        "MISSING_IDENTIFIER",
        "Provide either a QR verification token or a registration/membership number.",
        400
      );
    }

    if (type === "member") {
      if (token) {
        const card = await prisma.membershipIdCard.findUnique({
          where: { verificationToken: token },
          include: {
            member: {
              select: {
                membershipNumber: true,
                fullName: true,
                enrollmentNumber: true,
                photoUrl: true,
                status: true,
                validUntil: true,
                deletedAt: true,
                category: { select: { name: true } },
              },
            },
          },
        });

        if (!card || card.member.deletedAt) {
          return apiSuccess({ verified: false, type: "member", status: "NOT_FOUND", record: null });
        }

        const isCardExpired = card.validUntil ? card.validUntil < new Date() : false;
        const effectiveStatus =
          card.status === "REVOKED"
            ? "REVOKED"
            : card.member.status !== "ACTIVE"
              ? card.member.status
              : isCardExpired
                ? "EXPIRED"
                : "ACTIVE";

        return apiSuccess({
          verified: effectiveStatus === "ACTIVE",
          type: "member",
          status: effectiveStatus,
          record: {
            cardNumber: card.cardNumber,
            membershipNumber: card.member.membershipNumber,
            fullName: card.member.fullName,
            enrollmentNumber: card.member.enrollmentNumber,
            category: card.member.category.name,
            photoUrl: card.member.photoUrl,
            validUntil: card.validUntil,
          },
        });
      }

      const member = await prisma.member.findFirst({
        where: { membershipNumber: number!.toUpperCase(), deletedAt: null },
        select: {
          membershipNumber: true,
          fullName: true,
          enrollmentNumber: true,
          photoUrl: true,
          status: true,
          validUntil: true,
          category: { select: { name: true } },
        },
      });

      if (!member) {
        return apiSuccess({ verified: false, type: "member", status: "NOT_FOUND", record: null });
      }

      const effectiveStatus =
        member.status === "ACTIVE" && member.validUntil && member.validUntil < new Date()
          ? "EXPIRED"
          : member.status;

      return apiSuccess({
        verified: effectiveStatus === "ACTIVE",
        type: "member",
        status: effectiveStatus,
        record: {
          membershipNumber: member.membershipNumber,
          fullName: member.fullName,
          enrollmentNumber: member.enrollmentNumber,
          category: member.category.name,
          photoUrl: member.photoUrl,
          validUntil: member.validUntil,
        },
      });
    }

    if (type === "vehicle") {
      const pass = await prisma.vehiclePass.findFirst({
        where: {
          deletedAt: null,
          ...(token ? { verificationToken: token } : { passNumber: number!.toUpperCase() }),
        },
        include: {
          member: { select: { membershipNumber: true, fullName: true, status: true } },
        },
      });

      if (!pass) {
        return apiSuccess({ verified: false, type: "vehicle", status: "NOT_FOUND", record: null });
      }

      const isExpired = pass.validUntil ? pass.validUntil < new Date() : false;
      const effectiveStatus =
        pass.status === "APPROVED" && isExpired ? "EXPIRED" : pass.status;

      return apiSuccess({
        verified: effectiveStatus === "APPROVED" && pass.member.status === "ACTIVE",
        type: "vehicle",
        status: effectiveStatus,
        record: {
          passNumber: pass.passNumber,
          vehicleRegNumber: pass.vehicleRegNumber,
          vehicleType: pass.vehicleType,
          passCategory: pass.passCategory,
          advocateName: pass.member.fullName,
          membershipNumber: pass.member.membershipNumber,
          validUntil: pass.validUntil,
        },
      });
    }

    if (type === "clerk") {
      const clerk = await prisma.clerkRegistration.findFirst({
        where: {
          deletedAt: null,
          ...(token ? { verificationToken: token } : { registrationNumber: number!.toUpperCase() }),
        },
        include: {
          supervisingMember: { select: { membershipNumber: true, fullName: true } },
        },
      });

      if (!clerk) {
        return apiSuccess({ verified: false, type: "clerk", status: "NOT_FOUND", record: null });
      }

      const isExpired = clerk.validUntil ? clerk.validUntil < new Date() : false;
      const effectiveStatus = clerk.status === "APPROVED" && isExpired ? "EXPIRED" : clerk.status;

      return apiSuccess({
        verified: effectiveStatus === "APPROVED",
        type: "clerk",
        status: effectiveStatus,
        record: {
          registrationNumber: clerk.registrationNumber,
          fullName: clerk.fullName,
          supervisingAdvocate: clerk.supervisingMember.fullName,
          supervisingMembershipNo: clerk.supervisingMember.membershipNumber,
          validUntil: clerk.validUntil,
        },
      });
    }

    if (type === "intern") {
      const intern = await prisma.internRegistration.findFirst({
        where: {
          deletedAt: null,
          ...(token ? { verificationToken: token } : { registrationNumber: number!.toUpperCase() }),
        },
        include: {
          supervisingMember: { select: { membershipNumber: true, fullName: true } },
        },
      });

      if (!intern) {
        return apiSuccess({ verified: false, type: "intern", status: "NOT_FOUND", record: null });
      }

      const isExpired = intern.internshipEnd < new Date();
      const effectiveStatus = intern.status === "APPROVED" && isExpired ? "EXPIRED" : intern.status;

      return apiSuccess({
        verified: effectiveStatus === "APPROVED",
        type: "intern",
        status: effectiveStatus,
        record: {
          registrationNumber: intern.registrationNumber,
          fullName: intern.fullName,
          collegeName: intern.collegeName,
          supervisingAdvocate: intern.supervisingMember.fullName,
          supervisingMembershipNo: intern.supervisingMember.membershipNumber,
          internshipEnd: intern.internshipEnd,
        },
      });
    }

    throw new AppError("INVALID_VERIFICATION_TYPE", "Unsupported verification type.", 400);
  } catch (error) {
    return handleApiError(error);
  }
}
