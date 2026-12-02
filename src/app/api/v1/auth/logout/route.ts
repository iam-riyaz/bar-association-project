import { z } from "zod";
import { apiSuccess, handleApiError } from "@/lib/api/response";
import { getRequestClientMeta } from "@/lib/api/pagination";
import { getCurrentSession, recordAuditLog, revokeCurrentSession } from "@/lib/auth/session";

const logoutSchema = z
  .object({
    portal: z.enum(["MEMBER", "ADMIN"]).optional(),
  })
  .optional();

export async function POST(request: Request) {
  try {
    const rawBody = await request.text();
    const parsed = rawBody ? logoutSchema.parse(JSON.parse(rawBody)) : undefined;
    const session = await getCurrentSession(parsed?.portal);
    const { ipAddress, userAgent } = getRequestClientMeta(request);

    await revokeCurrentSession(parsed?.portal);

    if (session) {
      await recordAuditLog({
        actorId: session.userId,
        action: "AUTH_LOGOUT",
        entityType: "User",
        entityId: session.userId,
        ipAddress,
        userAgent,
        details: { portal: parsed?.portal ?? session.portalType },
      });
    }

    return apiSuccess({ loggedOut: true });
  } catch (error) {
    return handleApiError(error);
  }
}
