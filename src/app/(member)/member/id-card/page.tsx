import { ROUTES } from "@/config/routes";
import { requireMemberPageSession } from "@/lib/auth/page-guard";
import { prisma } from "@/lib/db/prisma";
import { getServerEnv } from "@/lib/env";
import { SectionHeader } from "@/components/ui";
import {
  MemberIdCardClient,
  type MemberIdCardViewData,
} from "@/components/member/MemberIdCardClient";

export const dynamic = "force-dynamic";

export default async function MemberIdCardPage() {
  const session = await requireMemberPageSession(ROUTES.MEMBER.ID_CARD);
  const env = getServerEnv();

  const card = await prisma.membershipIdCard.findFirst({
    where: { memberId: session.memberId, status: "ACTIVE" },
    orderBy: { issuedAt: "desc" },
    include: {
      member: {
        select: {
          fullName: true,
          membershipNumber: true,
          enrollmentNumber: true,
          status: true,
          category: { select: { name: true } },
        },
      },
    },
  });

  const data: MemberIdCardViewData = card
    ? {
        hasCard: true,
        card: {
          id: card.id,
          cardNumber: card.cardNumber,
          status: card.status,
          issuedAt: card.issuedAt.toISOString(),
          validUntil: card.validUntil ? card.validUntil.toISOString() : null,
          qrVerificationUrl: `${env.NEXT_PUBLIC_APP_URL}/api/v1/public/verify?type=member&token=${card.verificationToken}`,
          fullName: card.member.fullName,
          membershipNumber: card.member.membershipNumber,
          enrollmentNumber: card.member.enrollmentNumber,
          categoryName: card.member.category.name,
          memberStatus: card.member.status,
        },
      }
    : { hasCard: false };

  return (
    <main className="mx-auto max-w-5xl space-y-6 px-4 py-8 sm:px-6">
      <SectionHeader eyebrow="QR Credential" title="Digital Membership ID Card" />

      <MemberIdCardClient data={data} />
    </main>
  );
}
