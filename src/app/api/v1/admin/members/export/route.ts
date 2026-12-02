import ExcelJS from "exceljs";
import { NextResponse } from "next/server";
import { handleApiError } from "@/lib/api/response";
import { getRequestClientMeta } from "@/lib/api/pagination";
import { PERMISSIONS } from "@/lib/auth/permissions";
import { recordAuditLog, requirePermission } from "@/lib/auth/session";
import { prisma } from "@/lib/db/prisma";
import { buildMemberFilterWhere, computeRenewalStatus } from "@/lib/members/helpers";

export async function GET(request: Request) {
  try {
    const actor = await requirePermission(PERMISSIONS.MEMBERS_EXPORT);
    const { ipAddress, userAgent } = getRequestClientMeta(request);
    const { searchParams } = new URL(request.url);
    const format = (searchParams.get("format") ?? "csv").toLowerCase();

    const where = buildMemberFilterWhere(searchParams);

    const members = await prisma.member.findMany({
      where,
      orderBy: { membershipNumber: "asc" },
      include: {
        category: { select: { name: true, code: true } },
        documents: { where: { deletedAt: null }, select: { verificationStatus: true } },
      },
    });

    const rows = members.map((m) => {
      const renewal = computeRenewalStatus(m);
      const verifiedDocs = m.documents.filter((d) => d.verificationStatus === "VERIFIED").length;
      return {
        membershipNumber: m.membershipNumber,
        fullName: m.fullName,
        email: m.email,
        mobile: m.mobile,
        enrollmentNumber: m.enrollmentNumber,
        enrollmentDate: m.enrollmentDate.toISOString().slice(0, 10),
        stateBarCouncil: m.stateBarCouncil,
        copNumber: m.copNumber ?? "",
        category: m.category.name,
        status: m.deletedAt ? "DEACTIVATED" : m.status,
        renewalStatus: renewal.renewalStatus,
        joinedAt: m.joinedAt.toISOString().slice(0, 10),
        validUntil: m.validUntil ? m.validUntil.toISOString().slice(0, 10) : "Lifetime",
        verifiedDocuments: `${verifiedDocs}/${m.documents.length}`,
        chamberAddress: m.chamberAddress ?? "",
      };
    });

    await recordAuditLog({
      actorId: actor.userId,
      action: "MEMBER_BULK_EXPORTED",
      entityType: "Member",
      ipAddress,
      userAgent,
      details: { format, exportedCount: rows.length, query: searchParams.toString() },
    });

    if (format === "xlsx") {
      const workbook = new ExcelJS.Workbook();
      const sheet = workbook.addWorksheet("Members");
      sheet.columns = [
        { header: "Membership No.", key: "membershipNumber", width: 18 },
        { header: "Full Name", key: "fullName", width: 26 },
        { header: "Email", key: "email", width: 30 },
        { header: "Mobile", key: "mobile", width: 16 },
        { header: "Enrollment No.", key: "enrollmentNumber", width: 20 },
        { header: "Enrollment Date", key: "enrollmentDate", width: 16 },
        { header: "State Bar Council", key: "stateBarCouncil", width: 28 },
        { header: "COP Number", key: "copNumber", width: 20 },
        { header: "Category", key: "category", width: 18 },
        { header: "Status", key: "status", width: 14 },
        { header: "Renewal Status", key: "renewalStatus", width: 16 },
        { header: "Joined Date", key: "joinedAt", width: 14 },
        { header: "Valid Until", key: "validUntil", width: 14 },
        { header: "Verified Docs", key: "verifiedDocuments", width: 14 },
        { header: "Chamber Address", key: "chamberAddress", width: 32 },
      ];
      sheet.getRow(1).font = { bold: true };
      rows.forEach((row) => sheet.addRow(row));

      const arrayBuffer = await workbook.xlsx.writeBuffer();
      return new NextResponse(new Uint8Array(arrayBuffer as ArrayBuffer), {
        status: 200,
        headers: {
          "Content-Type":
            "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
          "Content-Disposition": 'attachment; filename="bams-members-export.xlsx"',
        },
      });
    }

    const headers = [
      "membershipNumber",
      "fullName",
      "email",
      "mobile",
      "enrollmentNumber",
      "enrollmentDate",
      "stateBarCouncil",
      "copNumber",
      "category",
      "status",
      "renewalStatus",
      "joinedAt",
      "validUntil",
      "verifiedDocuments",
      "chamberAddress",
    ] as const;

    const escapeCsv = (val: unknown) => `"${String(val ?? "").replace(/"/g, '""')}"`;
    const csv = [
      headers.join(","),
      ...rows.map((r) => headers.map((h) => escapeCsv(r[h])).join(",")),
    ].join("\n");

    return new NextResponse(csv, {
      status: 200,
      headers: {
        "Content-Type": "text/csv; charset=utf-8",
        "Content-Disposition": 'attachment; filename="bams-members-export.csv"',
      },
    });
  } catch (error) {
    return handleApiError(error);
  }
}
