import { apiSuccess, AppError, handleApiError } from "@/lib/api/response";
import { PERMISSIONS } from "@/lib/auth/permissions";
import { hasPermission, requireAuth } from "@/lib/auth/session";
import { prisma } from "@/lib/db/prisma";
import { computeDocumentExpiryStatus, getDocumentCategoryLabel } from "@/lib/documents/constants";

export async function GET(
  _request: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const session = await requireAuth();
    const { id } = await context.params;

    const currentDoc = await prisma.memberDocument.findFirst({
      where: { id, deletedAt: null },
    });

    if (!currentDoc) {
      throw new AppError("DOCUMENT_NOT_FOUND", "Document not found.", 404);
    }

    const isOwner = Boolean(session.memberId && currentDoc.memberId === session.memberId);
    const isUploader = Boolean(currentDoc.uploaderId && currentDoc.uploaderId === session.userId);
    const isAuthorized =
      isOwner ||
      isUploader ||
      hasPermission(session, PERMISSIONS.DOCUMENTS_VIEW) ||
      session.role === "SUPER_ADMIN" ||
      session.role === "ADMIN";

    if (!isAuthorized) {
      throw new AppError("FORBIDDEN", "You do not have permission to view document version history.", 403);
    }

    // Find all documents sharing the same entity and documentType
    const versions = await prisma.memberDocument.findMany({
      where: {
        deletedAt: null,
        documentType: currentDoc.documentType,
        ...(currentDoc.memberId ? { memberId: currentDoc.memberId } : {}),
        ...(currentDoc.applicationId ? { applicationId: currentDoc.applicationId } : {}),
        ...(currentDoc.vehiclePassId ? { vehiclePassId: currentDoc.vehiclePassId } : {}),
        ...(currentDoc.clerkId ? { clerkId: currentDoc.clerkId } : {}),
        ...(currentDoc.internId ? { internId: currentDoc.internId } : {}),
      },
      include: {
        verifiedBy: { select: { id: true, fullName: true, email: true } },
        uploader: { select: { id: true, fullName: true, email: true } },
      },
      orderBy: { version: "desc" },
    });

    const enriched = versions.map((v) => ({
      ...v,
      categoryLabel: getDocumentCategoryLabel(v.documentType),
      expiryInfo: computeDocumentExpiryStatus(v.expiresAt),
      isCurrentTarget: v.id === currentDoc.id,
    }));

    return apiSuccess({
      documentId: currentDoc.id,
      documentType: currentDoc.documentType,
      categoryLabel: getDocumentCategoryLabel(currentDoc.documentType),
      totalVersions: versions.length,
      versions: enriched,
    });
  } catch (error) {
    return handleApiError(error);
  }
}
