import { apiSuccess, handleApiError } from "@/lib/api/response";
import { PERMISSIONS } from "@/lib/auth/permissions";
import { requirePermission } from "@/lib/auth/session";
import { INSTITUTIONAL_TEMPLATES } from "@/lib/notifications/templates";

export async function GET() {
  try {
    await requirePermission(PERMISSIONS.NOTIFICATIONS_SEND);
    const templates = Object.values(INSTITUTIONAL_TEMPLATES);
    return apiSuccess(templates, 200);
  } catch (error) {
    return handleApiError(error);
  }
}
