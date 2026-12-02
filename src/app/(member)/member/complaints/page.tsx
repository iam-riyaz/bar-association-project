import { ROUTES } from "@/config/routes";
import { requireMemberPageSession } from "@/lib/auth/page-guard";
import { prisma } from "@/lib/db/prisma";
import { SectionHeader } from "@/components/ui";
import {
  MemberComplaintsClient,
  type MemberComplaintItem,
} from "@/components/member/MemberComplaintsClient";

export const dynamic = "force-dynamic";

export default async function MemberComplaintsPage() {
  const session = await requireMemberPageSession(ROUTES.MEMBER.COMPLAINTS);

  const rawComplaints = await prisma.complaint.findMany({
    where: { memberId: session.memberId, deletedAt: null },
    orderBy: { createdAt: "desc" },
  });

  const initialComplaints: MemberComplaintItem[] = rawComplaints.map((c) => ({
    id: c.id,
    complaintNumber: c.complaintNumber,
    category: c.category,
    subject: c.subject,
    description: c.description,
    priority: c.priority,
    status: c.status,
    officialResponse: c.officialResponse,
    resolutionSummary: c.resolutionSummary,
    createdAt: c.createdAt.toISOString(),
    resolvedAt: c.resolvedAt ? c.resolvedAt.toISOString() : null,
  }));

  return (
    <main className="mx-auto max-w-5xl space-y-6 px-4 py-8 sm:px-6">
      <SectionHeader
        eyebrow="Grievance Redressal Cell"
        title="Confidential Complaints & Resolution Tracking"
      />

      <MemberComplaintsClient initialComplaints={initialComplaints} />
    </main>
  );
}
