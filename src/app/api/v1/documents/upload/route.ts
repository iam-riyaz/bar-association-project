import { apiSuccess, AppError, handleApiError } from "@/lib/api/response";
import { getRequestClientMeta } from "@/lib/api/pagination";
import { enforceRateLimit } from "@/lib/api/rate-limit";
import { PERMISSIONS } from "@/lib/auth/permissions";
import { hasPermission, recordAuditLog, requireAuth } from "@/lib/auth/session";
import { prisma } from "@/lib/db/prisma";
import { generateStorageKey, storageService, ALLOWED_UPLOAD_MIME_TYPES, MAX_UPLOAD_SIZE_BYTES } from "@/lib/storage/local";
import { getDocumentCategoryLabel } from "@/lib/documents/constants";

export async function POST(request: Request) {
  try {
    const session = await requireAuth();
    const { ipAddress, userAgent } = getRequestClientMeta(request);
    enforceRateLimit(`documents:upload:${session.userId}`, 30, 60_000);
    const formData = await request.formData();

    const file = formData.get("file");
    const documentType = String(formData.get("documentType") ?? "OTHER").trim().toUpperCase();
    const customTitle = formData.get("title")?.toString().trim();
    const memberIdInput = formData.get("memberId")?.toString().trim();
    const applicationIdInput = formData.get("applicationId")?.toString().trim();
    const vehiclePassIdInput = formData.get("vehiclePassId")?.toString().trim();
    const clerkIdInput = formData.get("clerkId")?.toString().trim();
    const internIdInput = formData.get("internId")?.toString().trim();
    const expiresAtInput = formData.get("expiresAt")?.toString().trim();

    if (!(file instanceof File)) {
      throw new AppError("FILE_REQUIRED", "A file must be uploaded in the 'file' form field.", 400);
    }

    if (!ALLOWED_UPLOAD_MIME_TYPES.has(file.type)) {
      throw new AppError(
        "INVALID_FILE_TYPE",
        "Only PDF (.pdf), JPEG (.jpg, .jpeg), PNG (.png), and WebP (.webp) files are permitted.",
        400
      );
    }

    if (file.size === 0 || file.size > MAX_UPLOAD_SIZE_BYTES) {
      throw new AppError(
        "INVALID_FILE_SIZE",
        "File must be non-empty and less than 5 MB.",
        400
      );
    }

    const isAdmin =
      hasPermission(session, PERMISSIONS.DOCUMENTS_VERIFY) ||
      hasPermission(session, PERMISSIONS.MEMBERS_EDIT);
    const targetMemberId = isAdmin && memberIdInput ? memberIdInput : session.memberId;

    if (!targetMemberId && !applicationIdInput && !vehiclePassIdInput && !clerkIdInput && !internIdInput) {
      throw new AppError(
        "OWNER_REQUIRED",
        "Specify a memberId, applicationId, vehiclePassId, clerkId, or internId.",
        400
      );
    }

    let parsedExpiresAt: Date | null = null;
    if (expiresAtInput) {
      const parsed = new Date(expiresAtInput);
      if (!isNaN(parsed.getTime())) {
        parsedExpiresAt = parsed;
      }
    }

    const buffer = Buffer.from(await file.arrayBuffer());
    const storageKey = generateStorageKey("member-documents", file.name, file.type);

    const stored = await storageService.upload({
      key: storageKey,
      contentType: file.type,
      body: buffer,
      visibility: "private",
    });

    // Check for existing active version to increment version and link parent
    const existing = await prisma.memberDocument.findFirst({
      where: {
        deletedAt: null,
        isLatest: true,
        documentType,
        ...(targetMemberId ? { memberId: targetMemberId } : {}),
        ...(applicationIdInput ? { applicationId: applicationIdInput } : {}),
        ...(vehiclePassIdInput ? { vehiclePassId: vehiclePassIdInput } : {}),
        ...(clerkIdInput ? { clerkId: clerkIdInput } : {}),
        ...(internIdInput ? { internId: internIdInput } : {}),
      },
      orderBy: { version: "desc" },
    });

    const version = existing ? existing.version + 1 : 1;
    const parentDocumentId = existing?.id ?? null;

    const defaultTitle = getDocumentCategoryLabel(documentType);
    const title = customTitle || defaultTitle;

    const doc = await prisma.$transaction(async (tx) => {
      if (existing) {
        await tx.memberDocument.update({
          where: { id: existing.id },
          data: { isLatest: false },
        });
      }

      return tx.memberDocument.create({
        data: {
          memberId: targetMemberId ?? null,
          applicationId: applicationIdInput ?? null,
          vehiclePassId: vehiclePassIdInput ?? null,
          clerkId: clerkIdInput ?? null,
          internId: internIdInput ?? null,
          title,
          documentType,
          fileName: file.name,
          storageKey: stored.key,
          mimeType: stored.contentType,
          sizeBytes: stored.sizeBytes,
          isPrivate: true,
          version,
          parentDocumentId,
          isLatest: true,
          expiresAt: parsedExpiresAt,
          verificationStatus: "PENDING",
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
      action: version > 1 ? "DOCUMENT_REPLACED" : "DOCUMENT_UPLOADED",
      entityType: "MemberDocument",
      entityId: doc.id,
      ipAddress,
      userAgent,
      details: {
        documentType,
        fileName: doc.fileName,
        sizeBytes: doc.sizeBytes,
        version,
        parentDocumentId,
        expiresAt: parsedExpiresAt?.toISOString() ?? null,
      },
    });

    return apiSuccess(doc, 201);
  } catch (error) {
    return handleApiError(error);
  }
}
