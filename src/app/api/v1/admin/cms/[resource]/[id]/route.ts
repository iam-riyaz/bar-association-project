import { z } from "zod";
import { apiSuccess, AppError, handleApiError } from "@/lib/api/response";
import { getRequestClientMeta } from "@/lib/api/pagination";
import { PERMISSIONS } from "@/lib/auth/permissions";
import { recordAuditLog, requirePermission } from "@/lib/auth/session";
import { prisma } from "@/lib/db/prisma";

const cmsStatusPatch = z.object({
  title: z.string().trim().min(3).max(200).optional(),
  summary: z.string().trim().max(500).nullable().optional(),
  content: z.string().trim().optional(),
  isPinned: z.boolean().optional(),
  status: z.enum(["DRAFT", "PUBLISHED", "UNPUBLISHED", "ARCHIVED"]).optional(),
  enquiryStatus: z.enum(["NEW", "IN_PROGRESS", "RESPONDED", "CLOSED"]).optional(),
  responseNotes: z.string().trim().max(2000).optional(),
});

export async function PATCH(
  request: Request,
  context: { params: Promise<{ resource: string; id: string }> }
) {
  try {
    const { resource, id } = await context.params;
    const key = resource.toLowerCase();
    const actor = await requirePermission(
      key === "enquiries" ? PERMISSIONS.ENQUIRIES_MANAGE : PERMISSIONS.CMS_EDIT
    );
    const { ipAddress, userAgent } = getRequestClientMeta(request);
    const data = cmsStatusPatch.parse(await request.json());

    const publishedAt = data.status === "PUBLISHED" ? new Date() : undefined;

    let updated: unknown;
    if (key === "news") {
      updated = await prisma.news.update({
        where: { id },
        data: {
          ...(data.title !== undefined ? { title: data.title } : {}),
          ...(data.summary !== undefined ? { summary: data.summary } : {}),
          ...(data.content !== undefined ? { content: data.content } : {}),
          ...(data.status !== undefined ? { status: data.status } : {}),
          ...(publishedAt ? { publishedAt } : {}),
        },
      });
    } else if (key === "notices") {
      updated = await prisma.notice.update({
        where: { id },
        data: {
          ...(data.title !== undefined ? { title: data.title } : {}),
          ...(data.summary !== undefined ? { summary: data.summary } : {}),
          ...(data.content !== undefined ? { content: data.content } : {}),
          ...(data.isPinned !== undefined ? { isPinned: data.isPinned } : {}),
          ...(data.status !== undefined ? { status: data.status } : {}),
          ...(publishedAt ? { publishedAt } : {}),
        },
      });
    } else if (key === "events") {
      updated = await prisma.event.update({
        where: { id },
        data: {
          ...(data.title !== undefined ? { title: data.title } : {}),
          ...(data.summary !== undefined ? { summary: data.summary } : {}),
          ...(data.status !== undefined ? { status: data.status } : {}),
          ...(publishedAt ? { publishedAt } : {}),
        },
      });
    } else if (key === "gallery") {
      updated = await prisma.galleryAlbum.update({
        where: { id },
        data: {
          ...(data.title !== undefined ? { title: data.title } : {}),
          ...(data.status !== undefined ? { status: data.status } : {}),
          ...(publishedAt ? { publishedAt } : {}),
        },
      });
    } else if (key === "documents") {
      updated = await prisma.document.update({
        where: { id },
        data: {
          ...(data.title !== undefined ? { title: data.title } : {}),
          ...(data.status !== undefined ? { status: data.status } : {}),
        },
      });
    } else if (key === "enquiries") {
      updated = await prisma.enquiry.update({
        where: { id },
        data: {
          ...(data.enquiryStatus !== undefined ? { status: data.enquiryStatus } : {}),
          ...(data.responseNotes !== undefined ? { responseNotes: data.responseNotes } : {}),
          respondedById: actor.userId,
          respondedAt: new Date(),
        },
      });
    } else {
      throw new AppError("INVALID_CMS_RESOURCE", `Unsupported CMS resource "${resource}".`, 404);
    }

    await recordAuditLog({
      actorId: actor.userId,
      action: `CMS_${key.toUpperCase()}_UPDATED`,
      entityType: key,
      entityId: id,
      ipAddress,
      userAgent,
    });

    return apiSuccess(updated);
  } catch (error) {
    return handleApiError(error);
  }
}

export async function DELETE(
  request: Request,
  context: { params: Promise<{ resource: string; id: string }> }
) {
  try {
    const { resource, id } = await context.params;
    const key = resource.toLowerCase();
    const actor = await requirePermission(PERMISSIONS.CMS_DELETE);
    const { ipAddress, userAgent } = getRequestClientMeta(request);
    const now = new Date();

    if (key === "news") {
      await prisma.news.update({ where: { id }, data: { deletedAt: now, status: "ARCHIVED" } });
    } else if (key === "notices") {
      await prisma.notice.update({ where: { id }, data: { deletedAt: now, status: "ARCHIVED" } });
    } else if (key === "events") {
      await prisma.event.update({ where: { id }, data: { deletedAt: now, status: "ARCHIVED" } });
    } else if (key === "gallery") {
      await prisma.galleryAlbum.update({ where: { id }, data: { deletedAt: now, status: "ARCHIVED" } });
    } else if (key === "documents") {
      await prisma.document.update({ where: { id }, data: { deletedAt: now, status: "ARCHIVED" } });
    } else {
      throw new AppError("INVALID_CMS_RESOURCE", `Soft delete unsupported for "${resource}".`, 400);
    }

    await recordAuditLog({
      actorId: actor.userId,
      action: `CMS_${key.toUpperCase()}_SOFT_DELETED`,
      entityType: key,
      entityId: id,
      ipAddress,
      userAgent,
    });

    return apiSuccess({ deleted: true, id });
  } catch (error) {
    return handleApiError(error);
  }
}
