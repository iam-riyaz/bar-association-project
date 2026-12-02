import { ROUTES } from "@/config/routes";
import { requireMemberPageSession } from "@/lib/auth/page-guard";
import { prisma } from "@/lib/db/prisma";
import { SectionHeader } from "@/components/ui";
import {
  MemberVehiclePassClient,
  type MemberVehiclePassItem,
} from "@/components/member/MemberVehiclePassClient";

export const dynamic = "force-dynamic";

export default async function MemberVehiclePassPage() {
  const session = await requireMemberPageSession(ROUTES.MEMBER.VEHICLE_PASS);

  const rawPasses = await prisma.vehiclePass.findMany({
    where: { memberId: session.memberId, deletedAt: null },
    orderBy: { createdAt: "desc" },
  });

  const initialPasses: MemberVehiclePassItem[] = rawPasses.map((p) => ({
    id: p.id,
    passNumber: p.passNumber,
    vehicleRegNumber: p.vehicleRegNumber,
    vehicleType: p.vehicleType,
    ownerName: p.ownerName,
    passCategory: p.passCategory,
    status: p.status,
    validUntil: p.validUntil ? p.validUntil.toISOString() : null,
    createdAt: p.createdAt.toISOString(),
  }));

  return (
    <main className="mx-auto max-w-5xl space-y-6 px-4 py-8 sm:px-6">
      <SectionHeader
        eyebrow="Campus Parking & Stickers"
        title="Vehicle e-Pass Management"
      />

      <MemberVehiclePassClient
        initialPasses={initialPasses}
        defaultOwnerName={session.fullName}
      />
    </main>
  );
}
