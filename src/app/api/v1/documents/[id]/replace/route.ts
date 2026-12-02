import { apiSuccess, AppError, handleApiError } from "@/lib/api/response";
import { getRequestClientMeta } from "@/lib/api/pagination";
import { PERMISSIONS } from "@/lib/auth/permissions";
import { hasPermission, recordAuditLog, requireAuth } from "@/lib/auth/session";
import { prisma } from "@/lib/db/prisma";
import { generateStorageKey, storageService, ALLOWED_UPLOAD_MIME_TYPES, MAX_UPLOAD_SIZE_BYTES } from "@/lib/storage/local";

export async function POST(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const session = await requireAuth();
    const { ipAddress, userAgent } = getRequestClientMeta(request);
    const { id } = await context.params;

    const previousDoc = await prisma.memberDocument.findFirst({
      where: { id, deletedAt: null },
      include: {
        member: { select: { id: true, userId: true } },
      },
    });

    if (!previousDoc) {
      throw new AppError("DOCUMENT_NOT_FOUND", "Document not found.", 404);
    }

    const isOwner = Boolean(session.memberId && previousDoc.memberId === session.memberId);
    const isUploader = Boolean(previousDoc.uploaderId && previousDoc.uploaderId === session.userId);
    const isStaff =
      hasPermission(session, PERMISSIONS.DOCUMENTS_VERIFY) ||
      hasPermission(session, PERMISSIONS.MEMBERS_EDIT) ||
      session.role === "SUPER_ADMIN" ||
      session.role === "ADMIN";

    if (!isOwner && !isUploader && !isStaff) {
      throw new AppError("FORBIDDEN", "You do not have permission to replace this document.", 403);
    }

    const formData = await request.formData();
    const file = formData.get("file");
    const expiresAtInput = formData.get("expiresAt")?.toString().trim();
    const customTitle = formData.get("title")?.toString().trim();

    if (!(file instanceof File)) {
      throw new AppError("FILE_REQUIRED", "A replacement file must be uploaded in the 'file' form field.", 400);
    }

    if (!ALLOWED_UPLOAD_MIME_TYPES.has(file.type)) {
      throw new AppError(
        "INVALID_FILE_TYPE",
        "Only PDF (.pdf), JPEG (.jpg, .jpeg), PNG (.png), and WebP (.webp) files are permitted.",
        400
      );
    }

    if (file.size === 0 || file.size > MAX_UPLOAD_SIZE_BYTES) {
      throw new AppError("INVALID_FILE_SIZE", "File must be non-empty and less than 5 MB.", 400);
    }

    let parsedExpiresAt: Date | null = null;
    if (expiresAtInput) {
      const parsed = new Date(expiresAtInput);
      if (!isNaN(parsed.getTime())) {
        parsedExpiresAt = parsed;
      }
    } else if (previousDoc.expiresAt) {
      parsedExpiresAt = previousDoc.expiresAt;
    }

    const buffer = Buffer.from(await file.arrayBuffer());
    const storageKey = generateStorageKey("member-documents", file.name, file.type);

    const stored = await storageService.upload({
      key: storageKey,
      contentType: file.type,
      body: buffer,
      visibility: "private",
    });

    const newDoc = await prisma.$transaction(async (tx) => {
      // Mark previous version as not latest
      await tx.memberDocument.update({
        where: { id: previousDoc.id },
        data: { isLatest: false },
      });

      return tx.memberDocument.create({
        data: {
          memberId: previousDoc.memberId,
          applicationId: previousDoc.applicationId,
          vehiclePassId: previousDoc.vehiclePassId,
          clerkId: previousDoc.clerkId,
          internId: previousDoc.internId,
          title: customTitle || previousDoc.title,
          documentType: previousDoc.documentType,
          fileName: file.name,
          storageKey: stored.key,
          mimeType: stored.contentType,
          sizeBytes: stored.sizeBytes,
          isPrivate: true,
          version: previousDoc.version + 1,
          parentDocumentId: previousDoc.id,
          isLatest: true,
          expiresAt: parsedExpiresAt,
          verificationStatus: "PENDING",
          rejectionReason: null,
          verificationNotes: null,
          uploaderId: session.userId,
        },
        include: {
          member: { select: { id: true, fullName: true, membershipNumber: true } },
          previousVersion: { select: { id: true, version: true, fileName: true, verificationStatus: true } },
        },
      });
    });

    await recordAuditLog({
      actorId: session.userId,
      action: "DOCUMENT_REPLACED",
      entityType: "MemberDocument",
      entityId: newDoc.id,
      ipAddress,
      userAgent,
      details: {
        documentType: newDoc.documentType,
        fileName: newDoc.fileName,
        version: newDoc.version,
        previousDocumentId: previousDoc.id,
        sizeBytes: newDoc.sizeBytes,
      },
    });

    return apiSuccess(newDoc, 201);
  } catch (error) {
    return handleApiError(error);
  }
}
