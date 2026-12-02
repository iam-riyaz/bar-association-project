import { SectionHeader } from "@/components/ui";
import { ROUTES } from "@/config/routes";
import { requireMemberPageSession } from "@/lib/auth/page-guard";
import { prisma } from "@/lib/db/prisma";
import { computeDocumentExpiryStatus, DOCUMENT_CATEGORIES, getDocumentCategoryLabel } from "@/lib/documents/constants";
import { MemberDocumentsClient } from "@/components/member/MemberDocumentsClient";

export const dynamic = "force-dynamic";

export default async function MemberDocumentsPage() {
  const session = await requireMemberPageSession(ROUTES.MEMBER.DOCUMENTS);

  const documents = await prisma.memberDocument.findMany({
    where: {
      memberId: session.memberId,
      deletedAt: null,
    },
    include: {
      verifiedBy: { select: { id: true, fullName: true } },
    },
    orderBy: [{ createdAt: "desc" }, { version: "desc" }],
  });

  const enriched = documents.map((doc) => {
    const expiryInfo = computeDocumentExpiryStatus(doc.expiresAt);
    return {
      ...doc,
      categoryLabel: getDocumentCategoryLabel(doc.documentType),
      expiryInfo,
    };
  });

  const latestDocuments = enriched.filter((d) => d.isLatest);
  const archivedDocuments = enriched.filter((d) => !d.isLatest);

  const categoryStatus = DOCUMENT_CATEGORIES.map((cat) => {
    const doc = latestDocuments.find((d) => d.documentType === cat.code);
    return {
      categoryCode: cat.code,
      categoryLabel: cat.label,
      description: cat.description,
      hasExpiry: cat.hasExpiry,
      document: doc ?? null,
      isUploaded: Boolean(doc),
      status: (doc?.verificationStatus ?? "NOT_UPLOADED") as "PENDING" | "VERIFIED" | "REJECTED" | "NOT_UPLOADED",
    };
  });

  const initialData = {
    totalDocuments: enriched.length,
    latestCount: latestDocuments.length,
    verifiedCount: latestDocuments.filter((d) => d.verificationStatus === "VERIFIED").length,
    pendingCount: latestDocuments.filter((d) => d.verificationStatus === "PENDING").length,
    rejectedCount: latestDocuments.filter((d) => d.verificationStatus === "REJECTED").length,
    expiringCount: latestDocuments.filter(
      (d) => d.expiryInfo.status === "EXPIRING_SOON" || d.expiryInfo.status === "EXPIRED"
    ).length,
    categories: categoryStatus,
    allDocuments: enriched,
    archivedVersions: archivedDocuments,
  };

  return (
    <main className="mx-auto max-w-6xl space-y-6 px-4 py-8 sm:px-6 lg:px-8">
      <SectionHeader
        eyebrow="Credential Vault"
        title="Document Verification & Credentials"
      />

      <MemberDocumentsClient initialData={initialData} />
    </main>
  );
}
