import { apiSuccess, handleApiError } from "@/lib/api/response";
import { prisma } from "@/lib/db/prisma";
import { getServerEnv } from "@/lib/env";

export const dynamic = "force-dynamic";

async function checkDatabaseConnectivity(): Promise<"connected" | "unreachable" | "not_configured"> {
  if (!process.env.DATABASE_URL) {
    return "not_configured";
  }

  let timeoutId: ReturnType<typeof setTimeout> | undefined;
  try {
    const timeoutPromise = new Promise<never>((_, reject) => {
      timeoutId = setTimeout(() => reject(new Error("DB_PING_TIMEOUT")), 1500);
    });

    await Promise.race([prisma.$queryRaw`SELECT 1`, timeoutPromise]);
    return "connected";
  } catch {
    return "unreachable";
  } finally {
    if (timeoutId) {
      clearTimeout(timeoutId);
    }
  }
}

export async function GET() {
  try {
    const env = getServerEnv();
    const database = await checkDatabaseConnectivity();

    return apiSuccess(
      {
        status: database === "connected" ? "ok" : "degraded",
        service: env.NEXT_PUBLIC_APP_NAME,
        environment: env.NODE_ENV,
        phase: "02-foundation",
        database,
        timestamp: new Date().toISOString(),
      },
      200,
      undefined,
      {
        "Cache-Control": "no-store, max-age=0",
      }
    );
  } catch (error) {
    return handleApiError(error);
  }
}
