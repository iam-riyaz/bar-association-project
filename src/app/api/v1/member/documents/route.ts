import { apiSuccess, AppError, handleApiError } from "@/lib/api/response";
import { requireAuth } from "@/lib/auth/session";
import { prisma } from "@/lib/db/prisma";
import { computeDocumentExpiryStatus, DOCUMENT_CATEGORIES, getDocumentCategoryLabel } from "@/lib/documents/constants";

export async function GET() {
  try {
    const session = await requireAuth("MEMBER");

    if (!session.memberId) {
      throw new AppError("MEMBER_PROFILE_NOT_FOUND", "No active advocate member profile associated with this account.", 404);
    }

    const documents = await prisma.memberDocument.findMany({
      where: {
        memberId: session.memberId,
        deletedAt: null,
      },
      include: {
        verifiedBy: { select: { fullName: true } },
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

    // Group latest by category
    const categoryStatus = DOCUMENT_CATEGORIES.map((cat) => {
      const doc = latestDocuments.find((d) => d.documentType === cat.code);
      return {
        categoryCode: cat.code,
        categoryLabel: cat.label,
        description: cat.description,
        hasExpiry: cat.hasExpiry,
        document: doc ?? null,
        isUploaded: Boolean(doc),
        status: doc?.verificationStatus ?? "NOT_UPLOADED",
      };
    });

    return apiSuccess({
      totalDocuments: enriched.length,
      latestCount: latestDocuments.length,
      verifiedCount: latestDocuments.filter((d) => d.verificationStatus === "VERIFIED").length,
      pendingCount: latestDocuments.filter((d) => d.verificationStatus === "PENDING").length,
      rejectedCount: latestDocuments.filter((d) => d.verificationStatus === "REJECTED").length,
      expiringCount: latestDocuments.filter((d) => d.expiryInfo.status === "EXPIRING_SOON" || d.expiryInfo.status === "EXPIRED").length,
      categories: categoryStatus,
      allDocuments: enriched,
      archivedVersions: archivedDocuments,
    });
  } catch (error) {
    return handleApiError(error);
  }
}
