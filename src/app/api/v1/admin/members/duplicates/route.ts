import { apiSuccess, handleApiError } from "@/lib/api/response";
import { PERMISSIONS } from "@/lib/auth/permissions";
import { requirePermission } from "@/lib/auth/session";
import { prisma } from "@/lib/db/prisma";

function normalizeName(input: string): string {
  return input.toLowerCase().replace(/[^a-z0-9]/g, "");
}

function normalizePhone(input: string): string {
  return input.replace(/\D/g, "").slice(-10);
}

/**
 * Duplicate Member Detection Scanner:
 * Identifies potential duplicate members by normalized name, last-10-digit mobile,
 * normalized enrollment number, and pending applications overlapping existing members.
 */
export async function GET() {
  try {
    await requirePermission(PERMISSIONS.MEMBERS_VIEW);

    const [members, pendingApps] = await Promise.all([
      prisma.member.findMany({
        select: {
          id: true,
          membershipNumber: true,
          fullName: true,
          email: true,
          mobile: true,
          enrollmentNumber: true,
          status: true,
          deletedAt: true,
        },
        orderBy: { createdAt: "asc" },
      }),
      prisma.membershipApplication.findMany({
        where: {
          deletedAt: null,
          status: { in: ["PENDING", "UNDER_REVIEW", "CORRECTION_REQUESTED"] },
        },
        select: {
          id: true,
          applicationNumber: true,
          fullName: true,
          email: true,
          mobile: true,
          enrollmentNumber: true,
        },
      }),
    ]);

    const byName = new Map<string, typeof members>();
    const byPhone = new Map<string, typeof members>();
    const byEnrollment = new Map<string, typeof members>();

    for (const m of members) {
      const nameKey = normalizeName(m.fullName);
      const phoneKey = normalizePhone(m.mobile);
      const enrollKey = normalizeName(m.enrollmentNumber);

      byName.set(nameKey, [...(byName.get(nameKey) ?? []), m]);
      if (phoneKey.length === 10) {
        byPhone.set(phoneKey, [...(byPhone.get(phoneKey) ?? []), m]);
      }
      byEnrollment.set(enrollKey, [...(byEnrollment.get(enrollKey) ?? []), m]);
    }

    const memberDuplicateGroups: {
      reason: string;
      matchKey: string;
      records: { id: string; membershipNumber: string; fullName: string; email: string; mobile: string; status: string; isDeactivated: boolean }[];
    }[] = [];

    const seenPairKeys = new Set<string>();

    const collectGroups = (map: Map<string, typeof members>, reason: string) => {
      for (const [key, list] of map.entries()) {
        if (list.length < 2) continue;
        const signature = list.map((x) => x.id).sort().join("|");
        if (seenPairKeys.has(`${reason}:${signature}`)) continue;
        seenPairKeys.add(`${reason}:${signature}`);
        memberDuplicateGroups.push({
          reason,
          matchKey: key,
          records: list.map((x) => ({
            id: x.id,
            membershipNumber: x.membershipNumber,
            fullName: x.fullName,
            email: x.email,
            mobile: x.mobile,
            status: x.status,
            isDeactivated: Boolean(x.deletedAt),
          })),
        });
      }
    };

    collectGroups(byEnrollment, "Normalized Enrollment Number Match");
    collectGroups(byPhone, "10-Digit Mobile Number Match");
    collectGroups(byName, "Normalized Full Name Match");

    const applicationOverlaps: {
      applicationNumber: string;
      applicantName: string;
      matchedMembershipNumber: string;
      matchedField: string;
    }[] = [];

    for (const app of pendingApps) {
      const appEnroll = normalizeName(app.enrollmentNumber);
      const appPhone = normalizePhone(app.mobile);
      const matched = members.find(
        (m) =>
          m.email.toLowerCase() === app.email.toLowerCase() ||
          normalizeName(m.enrollmentNumber) === appEnroll ||
          normalizePhone(m.mobile) === appPhone
      );
      if (matched) {
        const matchedField =
          matched.email.toLowerCase() === app.email.toLowerCase()
            ? "Email"
            : normalizeName(matched.enrollmentNumber) === appEnroll
              ? "Enrollment Number"
              : "Mobile Number";
        applicationOverlaps.push({
          applicationNumber: app.applicationNumber,
          applicantName: app.fullName,
          matchedMembershipNumber: matched.membershipNumber,
          matchedField,
        });
      }
    }

    return apiSuccess({
      scannedMembersCount: members.length,
      scannedPendingApplicationsCount: pendingApps.length,
      duplicateGroupsCount: memberDuplicateGroups.length,
      applicationOverlapsCount: applicationOverlaps.length,
      memberDuplicateGroups,
      applicationOverlaps,
    });
  } catch (error) {
    return handleApiError(error);
  }
}
