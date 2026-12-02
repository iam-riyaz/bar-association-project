import { NextResponse } from "next/server";
import { AppError, handleApiError } from "@/lib/api/response";
import { PERMISSIONS } from "@/lib/auth/permissions";
import { hasPermission, requireAuth } from "@/lib/auth/session";
import { prisma } from "@/lib/db/prisma";
import { storageService } from "@/lib/storage/local";

export async function GET(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const session = await requireAuth();
    const { id } = await context.params;
    const { searchParams } = new URL(request.url);
    const isPreview = searchParams.get("preview") === "true";

    const doc = await prisma.memberDocument.findFirst({
      where: { id, deletedAt: null },
      include: {
        member: { select: { id: true, userId: true } },
        clerk: { select: { supervisingMemberId: true } },
        intern: { select: { supervisingMemberId: true } },
        vehiclePass: { select: { memberId: true } },
      },
    });

    if (!doc) throw new AppError("DOCUMENT_NOT_FOUND", "Document not found.", 404);

    const isMemberOwner = Boolean(session.memberId && doc.memberId === session.memberId);
    const isUserUploader = Boolean(doc.uploaderId && doc.uploaderId === session.userId);
    const isSupervisingClerk = Boolean(session.memberId && doc.clerk?.supervisingMemberId === session.memberId);
    const isSupervisingIntern = Boolean(session.memberId && doc.intern?.supervisingMemberId === session.memberId);
    const isVehicleOwner = Boolean(session.memberId && doc.vehiclePass?.memberId === session.memberId);

    const isOwner = isMemberOwner || isUserUploader || isSupervisingClerk || isSupervisingIntern || isVehicleOwner;

    const isAuthorizedStaff =
      hasPermission(session, PERMISSIONS.DOCUMENTS_VIEW) ||
      hasPermission(session, PERMISSIONS.DOCUMENTS_VERIFY) ||
      session.role === "SUPER_ADMIN" ||
      session.role === "ADMIN";

    if (!isOwner && !isAuthorizedStaff) {
      throw new AppError("FORBIDDEN", "You do not have permission to access this private document.", 403);
    }

    const { stream, sizeBytes } = await storageService.getStream(
      doc.storageKey,
      doc.isPrivate ? "private" : "public"
    );
    const dispositionType = isPreview ? "inline" : "attachment";

    return new NextResponse(stream as unknown as BodyInit, {
      status: 200,
      headers: {
        "Content-Type": doc.mimeType,
        "Content-Disposition": `${dispositionType}; filename="${doc.fileName.replace(/"/g, "")}"`,
        "Content-Length": String(sizeBytes),
        "Cache-Control": "private, no-store",
        "X-Content-Type-Options": "nosniff",
      },
    });
  } catch (error) {
    return handleApiError(error);
  }
}
