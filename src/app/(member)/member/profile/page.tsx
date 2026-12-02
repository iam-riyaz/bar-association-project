import { notFound } from "next/navigation";
import { ROUTES } from "@/config/routes";
import { requireMemberPageSession } from "@/lib/auth/page-guard";
import { prisma } from "@/lib/db/prisma";
import { SectionHeader } from "@/components/ui";
import {
  MemberProfileClient,
  type MemberProfileViewData,
} from "@/components/member/MemberProfileClient";

export const dynamic = "force-dynamic";

export default async function MemberProfilePage() {
  const session = await requireMemberPageSession(ROUTES.MEMBER.PROFILE);

  const member = await prisma.member.findUnique({
    where: { id: session.memberId },
    include: {
      category: { select: { code: true, name: true, durationMonths: true } },
      idCards: { where: { status: "ACTIVE" }, orderBy: { issuedAt: "desc" }, take: 1 },
      histories: {
        orderBy: { effectiveFrom: "desc" },
        take: 10,
        include: { category: { select: { name: true } } },
      },
    },
  });

  if (!member) {
    notFound();
  }

  const initialProfile: MemberProfileViewData = {
    id: member.id,
    membershipNumber: member.membershipNumber,
    enrollmentNumber: member.enrollmentNumber,
    enrollmentDate: member.enrollmentDate.toISOString(),
    stateBarCouncil: member.stateBarCouncil,
    copNumber: member.copNumber,
    fullName: member.fullName,
    email: member.email,
    mobile: member.mobile,
    residentialAddress: member.residentialAddress ?? "",
    chamberAddress: member.chamberAddress,
    showInPublicDirectory: member.showInPublicDirectory,
    status: member.status,
    joinedAt: member.joinedAt.toISOString(),
    validUntil: member.validUntil ? member.validUntil.toISOString() : null,
    category: member.category,
    activeCardNumber: member.idCards[0]?.cardNumber ?? null,
    histories: member.histories.map((h) => ({
      id: h.id,
      categoryName: h.category.name,
      status: h.newStatus,
      effectiveFrom: h.effectiveFrom.toISOString(),
      effectiveUntil: h.effectiveUntil ? h.effectiveUntil.toISOString() : null,
      remarks: h.reason,
    })),
  };

  return (
    <main className="mx-auto max-w-5xl space-y-6 px-4 py-8 sm:px-6">
      <SectionHeader
        eyebrow="Advocate Registry Profile"
        title="My Profile & Membership Details"
      />

      <MemberProfileClient initialProfile={initialProfile} />
    </main>
  );
}
