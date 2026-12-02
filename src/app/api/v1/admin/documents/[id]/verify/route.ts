import { z } from "zod";
import { apiSuccess, AppError, handleApiError } from "@/lib/api/response";
import { getRequestClientMeta } from "@/lib/api/pagination";
import { PERMISSIONS } from "@/lib/auth/permissions";
import { recordAuditLog, requirePermission } from "@/lib/auth/session";
import { prisma } from "@/lib/db/prisma";
import { getDocumentCategoryLabel } from "@/lib/documents/constants";

const verifyDocSchema = z
  .object({
    verificationStatus: z.enum(["VERIFIED", "REJECTED"]),
    verificationNotes: z.string().trim().max(1000).optional(),
    rejectionReason: z.string().trim().max(1000).optional(),
  })
  .superRefine((data, ctx) => {
    if (data.verificationStatus === "REJECTED") {
      const reason = data.rejectionReason || data.verificationNotes;
      if (!reason || reason.length < 5) {
        ctx.addIssue({
          code: "custom",
          path: ["rejectionReason"],
          message: "A meaningful rejection reason (at least 5 characters) is required when rejecting a document.",
        });
      }
    }
  });

export async function PATCH(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const { ipAddress, userAgent } = getRequestClientMeta(request);
    const { id } = await context.params;
    const body = await request.json();
    const data = verifyDocSchema.parse(body);

    const actor = await requirePermission(
      data.verificationStatus === "VERIFIED"
        ? PERMISSIONS.DOCUMENTS_VERIFY
        : PERMISSIONS.DOCUMENTS_REJECT
    );

    const doc = await prisma.memberDocument.findFirst({
      where: { id, deletedAt: null },
      include: {
        member: { select: { id: true, userId: true, fullName: true } },
      },
    });

    if (!doc) throw new AppError("DOCUMENT_NOT_FOUND", "Document not found.", 404);

    const effectiveRejectionReason =
      data.verificationStatus === "REJECTED"
        ? data.rejectionReason || data.verificationNotes || null
        : null;

    const updated = await prisma.memberDocument.update({
      where: { id },
      data: {
        verificationStatus: data.verificationStatus,
        verificationNotes: data.verificationNotes ?? effectiveRejectionReason,
        rejectionReason: effectiveRejectionReason,
        verifiedById: actor.userId,
        verifiedAt: new Date(),
      },
      include: {
        member: { select: { id: true, fullName: true, membershipNumber: true } },
        verifiedBy: { select: { id: true, fullName: true, email: true } },
      },
    });

    // Notify member if associated with a user account
    const targetUserId = doc.member?.userId ?? doc.uploaderId;
    if (targetUserId) {
      const categoryLabel = getDocumentCategoryLabel(doc.documentType);
      const isApproved = data.verificationStatus === "VERIFIED";
      await prisma.notification.create({
        data: {
          userId: targetUserId,
          templateCode: isApproved ? "DOC_APPROVED" : "DOC_REJECTED",
          title: isApproved
            ? `Document Approved: ${categoryLabel}`
            : `Document Rejected: ${categoryLabel}`,
          message: isApproved
            ? `Your ${categoryLabel} (${doc.fileName}) has been verified and approved.`
            : `Your ${categoryLabel} (${doc.fileName}) was rejected. Reason: ${effectiveRejectionReason}. Please upload a replacement document.`,
          channel: "IN_APP",
          deliveryStatus: "DELIVERED",
        },
      });
    }

    await recordAuditLog({
      actorId: actor.userId,
      action: `DOCUMENT_${data.verificationStatus}`,
      entityType: "MemberDocument",
      entityId: id,
      ipAddress,
      userAgent,
      details: {
        verificationStatus: data.verificationStatus,
        rejectionReason: effectiveRejectionReason,
        verificationNotes: data.verificationNotes ?? null,
        documentType: doc.documentType,
        fileName: doc.fileName,
      },
    });

    return apiSuccess(updated);
  } catch (error) {
    return handleApiError(error);
  }
}
