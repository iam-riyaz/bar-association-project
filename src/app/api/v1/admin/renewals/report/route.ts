import { NextResponse } from "next/server";
import { apiSuccess, handleApiError } from "@/lib/api/response";
import { getRequestClientMeta } from "@/lib/api/pagination";
import { PERMISSIONS } from "@/lib/auth/permissions";
import { recordAuditLog, requirePermission } from "@/lib/auth/session";
import { prisma } from "@/lib/db/prisma";

export async function GET(request: Request) {
  try {
    const actor = await requirePermission(PERMISSIONS.MEMBERS_VIEW);
    const { ipAddress, userAgent } = getRequestClientMeta(request);
    const { searchParams } = new URL(request.url);
    const format = searchParams.get("format")?.toLowerCase();

    const renewals = await prisma.membershipRenewal.findMany({
      where: { deletedAt: null },
      include: {
        member: {
          select: {
            fullName: true,
            membershipNumber: true,
            enrollmentNumber: true,
            mobile: true,
            status: true,
          },
        },
        payment: {
          include: { receipt: true },
        },
        reviewedBy: {
          select: { fullName: true },
        },
      },
      orderBy: [{ createdAt: "desc" }],
    });

    if (format === "csv") {
      const headers = [
        "Renewal Number",
        "Advocate Name",
        "Membership Number",
        "Enrollment Number",
        "Renewal Year",
        "Status",
        "Base Fee",
        "Late Fee",
        "Total Fee",
        "Payment Mode",
        "Receipt Number",
        "Current Validity",
        "Requested Validity",
        "Reviewer",
        "Submitted At",
      ];

      const rows = renewals.map((r) => [
        `"${r.renewalNumber}"`,
        `"${r.member.fullName.replace(/"/g, '""')}"`,
        `"${r.member.membershipNumber}"`,
        `"${r.member.enrollmentNumber}"`,
        r.renewalYear,
        `"${r.status}"`,
        Number(r.amount).toFixed(2),
        Number(r.lateFee).toFixed(2),
        (Number(r.amount) + Number(r.lateFee)).toFixed(2),
        `"${r.payment?.paymentMode ?? "UNPAID"}"`,
        `"${r.payment?.receipt?.receiptNumber ?? "N/A"}"`,
        `"${r.currentValidUntil ? new Date(r.currentValidUntil).toLocaleDateString() : "N/A"}"`,
        `"${r.requestedValidUntil ? new Date(r.requestedValidUntil).toLocaleDateString() : "N/A"}"`,
        `"${r.reviewedBy?.fullName ?? "Unassigned"}"`,
        `"${new Date(r.createdAt).toISOString()}"`,
      ]);

      const csvContent = [headers.join(","), ...rows.map((row) => row.join(","))].join("\n");

      await recordAuditLog({
        actorId: actor.userId,
        action: "RENEWAL_REPORT_EXPORTED",
        entityType: "MembershipRenewal",
        entityId: "REPORT",
        ipAddress,
        userAgent,
        details: { format: "csv", totalRows: rows.length },
      });

      return new NextResponse(csvContent, {
        status: 200,
        headers: {
          "Content-Type": "text/csv; charset=utf-8",
          "Content-Disposition": `attachment; filename="bams-renewals-report-${new Date().toISOString().slice(0, 10)}.csv"`,
          "Cache-Control": "private, no-store",
        },
      });
    }

    return apiSuccess({
      totalRenewals: renewals.length,
      renewals,
    });
  } catch (error) {
    return handleApiError(error);
  }
}
