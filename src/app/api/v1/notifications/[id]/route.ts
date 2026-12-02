import { apiSuccess, AppError, handleApiError } from "@/lib/api/response";
import { requireAuth } from "@/lib/auth/session";
import { prisma } from "@/lib/db/prisma";

export async function PATCH(
  _request: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const session = await requireAuth();
    const { id } = await context.params;

    const notif = await prisma.notification.findUnique({
      where: { id },
    });

    if (!notif) throw new AppError("NOT_FOUND", "Notification not found.", 404);
    if (notif.userId !== session.userId) {
      throw new AppError("FORBIDDEN", "You are not authorized to modify this notification.", 403);
    }

    const updated = await prisma.notification.update({
      where: { id },
      data: { readAt: new Date(), deliveryStatus: "READ" },
    });

    return apiSuccess(updated, 200);
  } catch (error) {
    return handleApiError(error);
  }
}

export async function DELETE(
  _request: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const session = await requireAuth();
    const { id } = await context.params;

    const notif = await prisma.notification.findUnique({
      where: { id },
    });

    if (!notif) throw new AppError("NOT_FOUND", "Notification not found.", 404);
    if (notif.userId !== session.userId) {
      throw new AppError("FORBIDDEN", "You are not authorized to delete this notification.", 403);
    }

    await prisma.notification.delete({
      where: { id },
    });

    return apiSuccess({ deleted: true }, 200);
  } catch (error) {
    return handleApiError(error);
  }
}
