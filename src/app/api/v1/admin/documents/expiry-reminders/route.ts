import { apiSuccess, handleApiError } from "@/lib/api/response";
import { getRequestClientMeta } from "@/lib/api/pagination";
import { PERMISSIONS } from "@/lib/auth/permissions";
import { recordAuditLog, requirePermission } from "@/lib/auth/session";
import { prisma } from "@/lib/db/prisma";
import { computeDocumentExpiryStatus, getDocumentCategoryLabel } from "@/lib/documents/constants";

export async function POST(request: Request) {
  try {
    const actor = await requirePermission(PERMISSIONS.DOCUMENTS_VERIFY);
    const { ipAddress, userAgent } = getRequestClientMeta(request);

    const in30Days = new Date(Date.now() + 30 * 24 * 60 * 60 * 1000);

    const expiringDocuments = await prisma.memberDocument.findMany({
      where: {
        deletedAt: null,
        isLatest: true,
        expiresAt: { lte: in30Days },
      },
      include: {
        member: { select: { id: true, userId: true, fullName: true } },
      },
    });

    let notificationsSent = 0;
    const remindersCreated = [];

    for (const doc of expiringDocuments) {
      const targetUserId = doc.member?.userId ?? doc.uploaderId;
      if (!targetUserId) continue;

      const expiry = computeDocumentExpiryStatus(doc.expiresAt);
      const categoryLabel = getDocumentCategoryLabel(doc.documentType);

      const title =
        expiry.status === "EXPIRED"
          ? `Document Expired: ${categoryLabel}`
          : `Document Expiry Reminder: ${categoryLabel}`;

      const message =
        expiry.status === "EXPIRED"
          ? `Your ${categoryLabel} (${doc.fileName}) expired on ${doc.expiresAt ? new Date(doc.expiresAt).toLocaleDateString() : "recently"}. Please upload an updated or renewed document.`
          : `Your ${categoryLabel} (${doc.fileName}) will expire in ${expiry.daysRemaining} days (${doc.expiresAt ? new Date(doc.expiresAt).toLocaleDateString() : ""}). Please prepare renewal documents.`;

      // Deduplicate: avoid sending multiple notifications on the same day for the same document
      const recentNotif = await prisma.notification.findFirst({
        where: {
          userId: targetUserId,
          title,
          createdAt: { gte: new Date(Date.now() - 24 * 60 * 60 * 1000) },
        },
      });

      if (!recentNotif) {
        const notif = await prisma.notification.create({
          data: {
            userId: targetUserId,
            templateCode: "DOC_EXPIRY_REMINDER",
            title,
            message,
            channel: "IN_APP",
            deliveryStatus: "DELIVERED",
          },
        });
        notificationsSent += 1;
        remindersCreated.push({
          documentId: doc.id,
          memberId: doc.memberId,
          memberName: doc.member?.fullName,
          notificationId: notif.id,
          status: expiry.status,
        });
      }
    }

    await recordAuditLog({
      actorId: actor.userId,
      action: "DOCUMENT_EXPIRY_REMINDERS_SENT",
      entityType: "MemberDocument",
      entityId: "BATCH",
      ipAddress,
      userAgent,
      details: {
        totalExpiringScanned: expiringDocuments.length,
        notificationsSent,
      },
    });

    return apiSuccess({
      totalScanned: expiringDocuments.length,
      notificationsSent,
      reminders: remindersCreated,
    });
  } catch (error) {
    return handleApiError(error);
  }
}
