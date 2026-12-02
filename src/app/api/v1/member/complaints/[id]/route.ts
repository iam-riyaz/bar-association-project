import { apiSuccess, AppError, handleApiError } from "@/lib/api/response";
import { requireMemberAuth } from "@/lib/auth/session";
import { prisma } from "@/lib/db/prisma";

export async function GET(
  _request: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const session = await requireMemberAuth();
    const { id } = await context.params;

    // Strict member-to-member isolation & never expose staff internalNotes
    const complaint = await prisma.complaint.findFirst({
      where: { id, memberId: session.memberId, deletedAt: null },
      select: {
        id: true,
        complaintNumber: true,
        category: true,
        subject: true,
        description: true,
        priority: true,
        status: true,
        officialResponse: true,
        resolutionSummary: true,
        resolvedAt: true,
        createdAt: true,
        updatedAt: true,
      },
    });

    if (!complaint) throw new AppError("COMPLAINT_NOT_FOUND", "Complaint not found.", 404);
    return apiSuccess(complaint);
  } catch (error) {
    return handleApiError(error);
  }
}
