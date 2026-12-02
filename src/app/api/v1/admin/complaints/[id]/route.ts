import { z } from "zod";
import { apiSuccess, AppError, handleApiError } from "@/lib/api/response";
import { getRequestClientMeta } from "@/lib/api/pagination";
import { PERMISSIONS } from "@/lib/auth/permissions";
import { recordAuditLog, requirePermission } from "@/lib/auth/session";
import { prisma } from "@/lib/db/prisma";

const updateComplaintSchema = z.object({
  status: z
    .enum(["SUBMITTED", "UNDER_REVIEW", "ASSIGNED", "IN_PROGRESS", "RESOLVED", "REJECTED", "CLOSED"])
    .optional(),
  assignToUserId: z.string().min(1).optional(),
  internalNotes: z.string().trim().max(2000).optional(),
  officialResponse: z.string().trim().max(2000).optional(),
  resolutionSummary: z.string().trim().max(2000).optional(),
});

export async function GET(
  _request: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    await requirePermission(PERMISSIONS.COMPLAINTS_VIEW);
    const { id } = await context.params;
    const complaint = await prisma.complaint.findFirst({
      where: { id, deletedAt: null },
      include: {
        member: { select: { id: true, membershipNumber: true, fullName: true } },
        assignments: {
          orderBy: { createdAt: "desc" },
          include: {
            assignedTo: { select: { id: true, fullName: true } },
            assignedBy: { select: { id: true, fullName: true } },
          },
        },
      },
    });
    if (!complaint) throw new AppError("COMPLAINT_NOT_FOUND", "Complaint not found.", 404);
    return apiSuccess(complaint);
  } catch (error) {
    return handleApiError(error);
  }
}

export async function PATCH(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const actor = await requirePermission(PERMISSIONS.COMPLAINTS_MANAGE);
    const { ipAddress, userAgent } = getRequestClientMeta(request);
    const { id } = await context.params;
    const data = updateComplaintSchema.parse(await request.json());

    const existing = await prisma.complaint.findFirst({
      where: { id, deletedAt: null },
      include: { member: { select: { userId: true } } },
    });
    if (!existing) throw new AppError("COMPLAINT_NOT_FOUND", "Complaint not found.", 404);

    const updated = await prisma.$transaction(async (tx) => {
      if (data.assignToUserId) {
        await tx.complaintAssignment.updateMany({
          where: { complaintId: id, isActive: true },
          data: { isActive: false },
        });
        await tx.complaintAssignment.create({
          data: {
            complaintId: id,
            assignedToId: data.assignToUserId,
            assignedById: actor.userId,
            internalNotes: data.internalNotes ?? null,
            isActive: true,
          },
        });
      }

      const nextStatus = data.status ?? (data.assignToUserId ? "ASSIGNED" : existing.status);
      const complaint = await tx.complaint.update({
        where: { id },
        data: {
          status: nextStatus,
          ...(data.officialResponse !== undefined ? { officialResponse: data.officialResponse } : {}),
          ...(data.resolutionSummary !== undefined
            ? { resolutionSummary: data.resolutionSummary }
            : {}),
          resolvedAt: nextStatus === "RESOLVED" ? new Date() : existing.resolvedAt,
        },
        include: { assignments: { where: { isActive: true } } },
      });

      if (existing.member.userId && nextStatus !== existing.status) {
        await tx.notification.create({
          data: {
            userId: existing.member.userId,
            channel: "IN_APP",
            templateCode: "COMPLAINT_STATUS_UPDATED",
            title: `Complaint ${existing.complaintNumber} Updated`,
            message: `Your complaint status has been updated to ${nextStatus}.`,
          },
        });
      }

      return complaint;
    });

    await recordAuditLog({
      actorId: actor.userId,
      action: "COMPLAINT_UPDATED",
      entityType: "Complaint",
      entityId: id,
      ipAddress,
      userAgent,
      details: { status: updated.status, assignToUserId: data.assignToUserId ?? null },
    });

    return apiSuccess(updated);
  } catch (error) {
    return handleApiError(error);
  }
}
