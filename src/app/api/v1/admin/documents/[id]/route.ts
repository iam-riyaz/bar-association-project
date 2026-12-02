import { apiSuccess, AppError, handleApiError } from "@/lib/api/response";
import { PERMISSIONS } from "@/lib/auth/permissions";
import { requirePermission } from "@/lib/auth/session";
import { prisma } from "@/lib/db/prisma";
import { computeDocumentExpiryStatus, getDocumentCategoryLabel } from "@/lib/documents/constants";

export async function GET(
  _request: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    await requirePermission(PERMISSIONS.DOCUMENTS_VIEW);
    const { id } = await context.params;

    const doc = await prisma.memberDocument.findFirst({
      where: { id, deletedAt: null },
      include: {
        member: {
          select: {
            id: true,
            fullName: true,
            membershipNumber: true,
            enrollmentNumber: true,
            status: true,
            email: true,
            mobile: true,
          },
        },
        application: {
          select: {
            id: true,
            applicationNumber: true,
            fullName: true,
            status: true,
          },
        },
        verifiedBy: {
          select: {
            id: true,
            fullName: true,
            email: true,
          },
        },
        uploader: {
          select: {
            id: true,
            fullName: true,
            email: true,
          },
        },
        previousVersion: {
          select: {
            id: true,
            version: true,
            fileName: true,
            verificationStatus: true,
            rejectionReason: true,
            createdAt: true,
          },
        },
        nextVersions: {
          select: {
            id: true,
            version: true,
            fileName: true,
            verificationStatus: true,
            createdAt: true,
          },
        },
      },
    });

    if (!doc) {
      throw new AppError("DOCUMENT_NOT_FOUND", "Document not found.", 404);
    }

    const auditLogs = await prisma.activityLog.findMany({
      where: {
        entityType: "MemberDocument",
        entityId: id,
      },
      include: {
        actor: { select: { fullName: true, role: { select: { name: true } } } },
      },
      orderBy: { createdAt: "desc" },
    });

    const expiryInfo = computeDocumentExpiryStatus(doc.expiresAt);

    return apiSuccess({
      ...doc,
      categoryLabel: getDocumentCategoryLabel(doc.documentType),
      expiryInfo,
      auditLogs,
    });
  } catch (error) {
    return handleApiError(error);
  }
}
