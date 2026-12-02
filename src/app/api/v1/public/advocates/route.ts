import type { MemberStatus } from "@prisma/client";
import { apiSuccess, handleApiError } from "@/lib/api/response";
import { buildPaginationMeta, getRequestClientMeta, parsePagination } from "@/lib/api/pagination";
import { enforceRateLimit } from "@/lib/api/rate-limit";
import { prisma } from "@/lib/db/prisma";

const PUBLIC_STATUS_ALLOWLIST = new Set<MemberStatus>(["ACTIVE", "EXPIRED", "SUSPENDED"]);

export async function GET(request: Request) {
  try {
    const { ipAddress } = getRequestClientMeta(request);
    enforceRateLimit(`public:advocates:${ipAddress}`, 60, 60_000);

    const { searchParams } = new URL(request.url);
    const { page, pageSize, skip, take, q, sortOrder } = parsePagination(searchParams, 20);
    const statusParam = searchParams.get("status")?.trim().toUpperCase() as MemberStatus | undefined;
    const categoryCode = searchParams.get("category")?.trim().toUpperCase();
    const sortBy = searchParams.get("sortBy") === "membershipNumber" ? "membershipNumber" : "fullName";

    const where = {
      deletedAt: null,
      showInPublicDirectory: true,
      ...(statusParam && PUBLIC_STATUS_ALLOWLIST.has(statusParam) ? { status: statusParam } : {}),
      ...(categoryCode ? { category: { code: categoryCode } } : {}),
      ...(q
        ? {
            OR: [
              { fullName: { contains: q, mode: "insensitive" as const } },
              { membershipNumber: { contains: q, mode: "insensitive" as const } },
              { enrollmentNumber: { contains: q, mode: "insensitive" as const } },
              { copNumber: { contains: q, mode: "insensitive" as const } },
            ],
          }
        : {}),
    };

    const [total, members] = await Promise.all([
      prisma.member.count({ where }),
      prisma.member.findMany({
        where,
        skip,
        take,
        orderBy: { [sortBy]: sortOrder },
        // Strictly approved public fields only — zero PII leakage
        select: {
          membershipNumber: true,
          fullName: true,
          enrollmentNumber: true,
          copNumber: true,
          stateBarCouncil: true,
          chamberAddress: true,
          photoUrl: true,
          status: true,
          validUntil: true,
          category: { select: { code: true, name: true } },
        },
      }),
    ]);

    return apiSuccess(members, 200, buildPaginationMeta(total, page, pageSize), {
      "Cache-Control": "public, s-maxage=30, stale-while-revalidate=120",
    });
  } catch (error) {
    return handleApiError(error);
  }
}
