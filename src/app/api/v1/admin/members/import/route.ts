import ExcelJS from "exceljs";
import { NextResponse } from "next/server";
import { z } from "zod";
import { apiSuccess, AppError, handleApiError } from "@/lib/api/response";
import { getRequestClientMeta } from "@/lib/api/pagination";
import { generateOpaqueToken } from "@/lib/auth/password";
import { PERMISSIONS } from "@/lib/auth/permissions";
import { recordAuditLog, requirePermission } from "@/lib/auth/session";
import { prisma } from "@/lib/db/prisma";
import { parseCsvText } from "@/lib/members/helpers";

const importRowSchema = z.object({
  fullName: z.string().trim().min(2, "Full name too short").max(120),
  email: z.string().trim().email("Invalid email"),
  mobile: z.string().trim().regex(/^[0-9+\-\s]{10,15}$/, "Invalid mobile number"),
  enrollmentNumber: z.string().trim().min(3, "Enrollment number required").max(80),
  enrollmentDate: z.string().refine((v) => !Number.isNaN(Date.parse(v)), "Invalid enrollment date"),
  stateBarCouncil: z.string().trim().min(2).max(120).default("Bar Council of Uttar Pradesh"),
  categoryCode: z.string().trim().default("ORDINARY"),
  copNumber: z.string().trim().max(80).optional(),
  fatherOrSpouseName: z.string().trim().max(120).optional(),
  residentialAddress: z.string().trim().max(500).optional(),
  chamberAddress: z.string().trim().max(500).optional(),
});

const MAX_IMPORT_FILE_BYTES = 5 * 1024 * 1024;
const MAX_IMPORT_ROWS = 500;

function normalizeHeader(header: string): string {
  return header.toLowerCase().replace(/[^a-z0-9]/g, "");
}

function mapRawRowToObject(headers: string[], values: string[]): Record<string, string> {
  const mapped: Record<string, string> = {};
  const aliases: Record<string, string> = {
    fullname: "fullName",
    name: "fullName",
    advocatename: "fullName",
    email: "email",
    emailaddress: "email",
    mobile: "mobile",
    phone: "mobile",
    mobilenumber: "mobile",
    enrollmentnumber: "enrollmentNumber",
    enrollmentno: "enrollmentNumber",
    enrollmentdate: "enrollmentDate",
    statebarcouncil: "stateBarCouncil",
    barcouncil: "stateBarCouncil",
    category: "categoryCode",
    categorycode: "categoryCode",
    copnumber: "copNumber",
    copno: "copNumber",
    fatherorspousename: "fatherOrSpouseName",
    fathername: "fatherOrSpouseName",
    residentialaddress: "residentialAddress",
    address: "residentialAddress",
    chamberaddress: "chamberAddress",
  };

  headers.forEach((h, idx) => {
    const target = aliases[normalizeHeader(h)];
    const val = (values[idx] ?? "").trim();
    if (target && val !== "") {
      mapped[target] = val;
    }
  });
  return mapped;
}

async function extractTableFromFile(file: File): Promise<string[][]> {
  const lowerName = file.name.toLowerCase();
  const buffer = Buffer.from(await file.arrayBuffer());

  if (lowerName.endsWith(".csv") || file.type === "text/csv") {
    return parseCsvText(buffer.toString("utf-8"));
  }

  if (
    lowerName.endsWith(".xlsx") ||
    file.type === "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
  ) {
    const workbook = new ExcelJS.Workbook();
    await workbook.xlsx.load(buffer as unknown as ArrayBuffer);
    const worksheet = workbook.worksheets[0];
    if (!worksheet) {
      throw new AppError("EMPTY_WORKBOOK", "The uploaded Excel workbook contains no sheets.", 400);
    }

    const rows: string[][] = [];
    worksheet.eachRow((row) => {
      const cells: string[] = [];
      row.eachCell({ includeEmpty: true }, (cell, colNumber) => {
        const val = cell.value;
        let text = "";
        if (val instanceof Date) {
          text = val.toISOString().slice(0, 10);
        } else if (val && typeof val === "object" && "text" in val) {
          text = String(val.text);
        } else if (val !== null && val !== undefined) {
          text = String(val);
        }
        cells[colNumber - 1] = text.trim();
      });
      if (cells.some((c) => c && c.length > 0)) {
        rows.push(cells.map((c) => c ?? ""));
      }
    });
    return rows;
  }

  throw new AppError("UNSUPPORTED_FILE", "Upload a valid .csv or .xlsx Excel file.", 400);
}

/**
 * GET /api/v1/admin/members/import — Download sample CSV template
 */
export async function GET() {
  try {
    await requirePermission(PERMISSIONS.MEMBERS_CREATE);
    const template = [
      "fullName,email,mobile,enrollmentNumber,enrollmentDate,stateBarCouncil,categoryCode,copNumber,fatherOrSpouseName,residentialAddress,chamberAddress",
      '"Sample Import Advocate","import.sample@barassociation.example.org","9000009999","UP/99001/2022","2022-06-15","Bar Council of Uttar Pradesh","ORDINARY","COP/UP/2022/9901","Sample Guardian","12 Park Road, Sample City","Chamber 99, District Court"',
    ].join("\n");

    return new NextResponse(template, {
      status: 200,
      headers: {
        "Content-Type": "text/csv; charset=utf-8",
        "Content-Disposition": 'attachment; filename="bams-member-import-template.csv"',
      },
    });
  } catch (error) {
    return handleApiError(error);
  }
}

/**
 * POST /api/v1/admin/members/import — Validated Excel/CSV Bulk Import (supports dryRun=true preview)
 */
export async function POST(request: Request) {
  try {
    const actor = await requirePermission(PERMISSIONS.MEMBERS_CREATE);
    const { ipAddress, userAgent } = getRequestClientMeta(request);

    const formData = await request.formData();
    const file = formData.get("file");
    const dryRun = String(formData.get("dryRun") ?? "false").toLowerCase() === "true";

    if (!(file instanceof File)) {
      throw new AppError("FILE_REQUIRED", "Attach a .csv or .xlsx file in the 'file' field.", 400);
    }
    if (file.size === 0 || file.size > MAX_IMPORT_FILE_BYTES) {
      throw new AppError("INVALID_FILE_SIZE", "Import file must be non-empty and under 5 MB.", 400);
    }

    const table = await extractTableFromFile(file);
    if (table.length < 2) {
      throw new AppError("EMPTY_IMPORT", "File must contain a header row and at least one member row.", 400);
    }
    if (table.length - 1 > MAX_IMPORT_ROWS) {
      throw new AppError("TOO_MANY_ROWS", `Maximum ${MAX_IMPORT_ROWS} rows allowed per import batch.`, 400);
    }

    const headers = table[0]!;
    const dataRows = table.slice(1);

    const [categories, existingMembers] = await Promise.all([
      prisma.membershipCategory.findMany({ where: { isActive: true } }),
      prisma.member.findMany({
        select: { email: true, mobile: true, enrollmentNumber: true, copNumber: true },
      }),
    ]);

    const categoryByCode = new Map(categories.map((c) => [c.code.toUpperCase(), c]));
    const dbEmails = new Set(existingMembers.map((m) => m.email.toLowerCase()));
    const dbMobiles = new Set(existingMembers.map((m) => m.mobile));
    const dbEnrollments = new Set(existingMembers.map((m) => m.enrollmentNumber.toUpperCase()));
    const dbCops = new Set(existingMembers.map((m) => m.copNumber?.toUpperCase()).filter(Boolean));

    const fileEmails = new Set<string>();
    const fileMobiles = new Set<string>();
    const fileEnrollments = new Set<string>();

    const validRows: { rowNumber: number; data: z.infer<typeof importRowSchema>; categoryId: string; durationMonths: number | null }[] = [];
    const issues: { rowNumber: number; status: "ERROR" | "DUPLICATE"; message: string; identifier: string }[] = [];

    dataRows.forEach((rawValues, idx) => {
      const rowNumber = idx + 2;
      const obj = mapRawRowToObject(headers, rawValues);
      const parsed = importRowSchema.safeParse(obj);

      if (!parsed.success) {
        issues.push({
          rowNumber,
          status: "ERROR",
          identifier: obj.fullName || obj.email || `Row ${rowNumber}`,
          message: parsed.error.issues.map((i) => `${i.path.join(".")}: ${i.message}`).join("; "),
        });
        return;
      }

      const row = parsed.data;
      const email = row.email.toLowerCase();
      const enroll = row.enrollmentNumber.toUpperCase();
      const cop = row.copNumber?.trim().toUpperCase() || undefined;
      const cat = categoryByCode.get(row.categoryCode.toUpperCase());

      if (!cat) {
        issues.push({
          rowNumber,
          status: "ERROR",
          identifier: row.fullName,
          message: `Unknown membership category "${row.categoryCode}".`,
        });
        return;
      }

      if (
        dbEmails.has(email) ||
        dbMobiles.has(row.mobile) ||
        dbEnrollments.has(enroll) ||
        (cop && dbCops.has(cop))
      ) {
        issues.push({
          rowNumber,
          status: "DUPLICATE",
          identifier: `${row.fullName} (${enroll})`,
          message: "Already exists in database (email, mobile, enrollment, or COP conflict).",
        });
        return;
      }

      if (fileEmails.has(email) || fileMobiles.has(row.mobile) || fileEnrollments.has(enroll)) {
        issues.push({
          rowNumber,
          status: "DUPLICATE",
          identifier: `${row.fullName} (${enroll})`,
          message: "Duplicate entry within the uploaded file.",
        });
        return;
      }

      fileEmails.add(email);
      fileMobiles.add(row.mobile);
      fileEnrollments.add(enroll);
      validRows.push({
        rowNumber,
        data: { ...row, email, enrollmentNumber: enroll, copNumber: cop },
        categoryId: cat.id,
        durationMonths: cat.durationMonths,
      });
    });

    if (dryRun) {
      return apiSuccess({
        dryRun: true,
        totalRows: dataRows.length,
        validCount: validRows.length,
        duplicateCount: issues.filter((i) => i.status === "DUPLICATE").length,
        errorCount: issues.filter((i) => i.status === "ERROR").length,
        issues,
        previewValid: validRows.slice(0, 10).map((r) => ({
          rowNumber: r.rowNumber,
          fullName: r.data.fullName,
          email: r.data.email,
          enrollmentNumber: r.data.enrollmentNumber,
          categoryCode: r.data.categoryCode.toUpperCase(),
        })),
      });
    }

    if (validRows.length === 0) {
      return apiSuccess({
        dryRun: false,
        importedCount: 0,
        skippedCount: issues.length,
        issues,
      });
    }

    const importedMembers = await prisma.$transaction(async (tx) => {
      let currentCount = await tx.member.count();
      const year = new Date().getFullYear();
      const created: { id: string; membershipNumber: string; fullName: string }[] = [];

      for (const item of validRows) {
        currentCount += 1;
        const membershipNumber = `BA-${year}-${String(currentCount).padStart(4, "0")}`;
        const validUntil = item.durationMonths
          ? new Date(Date.now() + item.durationMonths * 30 * 24 * 60 * 60 * 1000)
          : null;

        const member = await tx.member.create({
          data: {
            membershipNumber,
            enrollmentNumber: item.data.enrollmentNumber,
            enrollmentDate: new Date(item.data.enrollmentDate),
            stateBarCouncil: item.data.stateBarCouncil,
            copNumber: item.data.copNumber ?? null,
            categoryId: item.categoryId,
            fullName: item.data.fullName,
            fatherOrSpouseName: item.data.fatherOrSpouseName ?? null,
            email: item.data.email,
            mobile: item.data.mobile,
            residentialAddress: item.data.residentialAddress ?? null,
            chamberAddress: item.data.chamberAddress ?? null,
            status: "ACTIVE",
            validUntil,
          },
          select: { id: true, membershipNumber: true, fullName: true },
        });

        await tx.membershipHistory.create({
          data: {
            memberId: member.id,
            categoryId: item.categoryId,
            newStatus: "ACTIVE",
            effectiveUntil: validUntil,
            reason: `Bulk imported from ${file.name}`,
            recordedBy: actor.userId,
          },
        });

        await tx.membershipIdCard.create({
          data: {
            memberId: member.id,
            cardNumber: `ID-${membershipNumber}`,
            verificationToken: generateOpaqueToken(24),
            validUntil,
            status: "ACTIVE",
            issuedById: actor.userId,
          },
        });

        created.push(member);
      }

      return created;
    });

    await recordAuditLog({
      actorId: actor.userId,
      action: "MEMBER_BULK_IMPORTED",
      entityType: "Member",
      ipAddress,
      userAgent,
      details: {
        fileName: file.name,
        importedCount: importedMembers.length,
        skippedCount: issues.length,
      },
    });

    return apiSuccess(
      {
        dryRun: false,
        importedCount: importedMembers.length,
        skippedCount: issues.length,
        importedMembers,
        issues,
      },
      201
    );
  } catch (error) {
    return handleApiError(error);
  }
}
