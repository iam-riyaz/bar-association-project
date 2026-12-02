import type { MemberStatus, Prisma } from "@prisma/client";

export type RenewalStatus = "LIFETIME" | "UP_TO_DATE" | "DUE_SOON" | "OVERDUE" | "INACTIVE";

export const DUE_SOON_DAYS = 30;

export function computeRenewalStatus(member: {
  status: MemberStatus;
  validUntil: Date | string | null;
  deletedAt?: Date | string | null;
}): { renewalStatus: RenewalStatus; daysUntilExpiry: number | null } {
  if (member.deletedAt || member.status === "SUSPENDED" || member.status === "RESIGNED" || member.status === "DECEASED") {
    return { renewalStatus: "INACTIVE", daysUntilExpiry: null };
  }

  if (member.status === "EXPIRED") {
    const expiryDate = member.validUntil ? new Date(member.validUntil) : null;
    const days = expiryDate
      ? Math.ceil((expiryDate.getTime() - Date.now()) / (24 * 60 * 60 * 1000))
      : -1;
    return { renewalStatus: "OVERDUE", daysUntilExpiry: days };
  }

  if (!member.validUntil) {
    return { renewalStatus: "LIFETIME", daysUntilExpiry: null };
  }

  const expiry = new Date(member.validUntil);
  const diffMs = expiry.getTime() - Date.now();
  const days = Math.ceil(diffMs / (24 * 60 * 60 * 1000));

  if (days < 0) {
    return { renewalStatus: "OVERDUE", daysUntilExpiry: days };
  }
  if (days <= DUE_SOON_DAYS) {
    return { renewalStatus: "DUE_SOON", daysUntilExpiry: days };
  }
  return { renewalStatus: "UP_TO_DATE", daysUntilExpiry: days };
}

export function buildMemberFilterWhere(searchParams: URLSearchParams): Prisma.MemberWhereInput {
  const q = (searchParams.get("q") ?? "").trim().slice(0, 120);
  const statusParam = searchParams.get("status")?.trim().toUpperCase();
  const categoryCode = searchParams.get("category")?.trim().toUpperCase();
  const joiningYearRaw = searchParams.get("joiningYear")?.trim();
  const renewalParam = searchParams.get("renewalStatus")?.trim().toUpperCase();
  const includeDeleted = searchParams.get("includeDeleted") === "true";

  const andClauses: Prisma.MemberWhereInput[] = [];

  if (!includeDeleted) {
    andClauses.push({ deletedAt: null });
  }

  const validStatuses: MemberStatus[] = ["ACTIVE", "EXPIRED", "SUSPENDED", "RESIGNED", "DECEASED"];
  if (statusParam && statusParam !== "ALL" && validStatuses.includes(statusParam as MemberStatus)) {
    andClauses.push({ status: statusParam as MemberStatus });
  }

  if (categoryCode && categoryCode !== "ALL") {
    andClauses.push({ category: { code: categoryCode } });
  }

  if (joiningYearRaw && /^\d{4}$/.test(joiningYearRaw)) {
    const year = Number.parseInt(joiningYearRaw, 10);
    andClauses.push({
      joinedAt: {
        gte: new Date(Date.UTC(year, 0, 1, 0, 0, 0)),
        lt: new Date(Date.UTC(year + 1, 0, 1, 0, 0, 0)),
      },
    });
  }

  // Date Range Filters: Created At / Joined At
  const rawStart = searchParams.get("startDate") ?? searchParams.get("from");
  const rawEnd = searchParams.get("endDate") ?? searchParams.get("to");
  if (rawStart || rawEnd) {
    const dateClause: Prisma.DateTimeFilter = {};
    if (rawStart) {
      const d = new Date(rawStart);
      if (!Number.isNaN(d.getTime())) {
        d.setHours(0, 0, 0, 0);
        dateClause.gte = d;
      }
    }
    if (rawEnd) {
      const d = new Date(rawEnd);
      if (!Number.isNaN(d.getTime())) {
        d.setHours(23, 59, 59, 999);
        dateClause.lte = d;
      }
    }
    andClauses.push({ createdAt: dateClause });
  }

  // Validity Date Range Filters
  const rawValidFrom = searchParams.get("validFrom");
  const rawValidTo = searchParams.get("validTo");
  if (rawValidFrom || rawValidTo) {
    const validClause: Prisma.DateTimeNullableFilter = {};
    if (rawValidFrom) {
      const d = new Date(rawValidFrom);
      if (!Number.isNaN(d.getTime())) {
        d.setHours(0, 0, 0, 0);
        validClause.gte = d;
      }
    }
    if (rawValidTo) {
      const d = new Date(rawValidTo);
      if (!Number.isNaN(d.getTime())) {
        d.setHours(23, 59, 59, 999);
        validClause.lte = d;
      }
    }
    andClauses.push({ validUntil: validClause });
  }

  const now = new Date();
  const soonDate = new Date(now.getTime() + DUE_SOON_DAYS * 24 * 60 * 60 * 1000);

  if (renewalParam === "LIFETIME") {
    andClauses.push({ status: "ACTIVE", validUntil: null, deletedAt: null });
  } else if (renewalParam === "UP_TO_DATE") {
    andClauses.push({ status: "ACTIVE", validUntil: { gt: soonDate }, deletedAt: null });
  } else if (renewalParam === "DUE_SOON") {
    andClauses.push({
      status: "ACTIVE",
      validUntil: { gte: now, lte: soonDate },
      deletedAt: null,
    });
  } else if (renewalParam === "OVERDUE") {
    andClauses.push({
      deletedAt: null,
      OR: [
        { status: "EXPIRED" },
        { status: "ACTIVE", validUntil: { lt: now } },
      ],
    });
  }

  if (q) {
    andClauses.push({
      OR: [
        { fullName: { contains: q, mode: "insensitive" } },
        { membershipNumber: { contains: q, mode: "insensitive" } },
        { enrollmentNumber: { contains: q, mode: "insensitive" } },
        { mobile: { contains: q } },
        { email: { contains: q, mode: "insensitive" } },
        { copNumber: { contains: q, mode: "insensitive" } },
      ],
    });
  }

  return andClauses.length > 0 ? { AND: andClauses } : {};
}

/**
 * RFC-4180 compliant CSV parser handling quoted values and escaped quotes.
 */
export function parseCsvText(csvText: string): string[][] {
  const rows: string[][] = [];
  let row: string[] = [];
  let field = "";
  let inQuotes = false;

  const normalized = csvText.replace(/^\uFEFF/, "").replace(/\r\n/g, "\n").replace(/\r/g, "\n");

  for (let i = 0; i < normalized.length; i += 1) {
    const ch = normalized[i]!;
    if (inQuotes) {
      if (ch === '"') {
        if (normalized[i + 1] === '"') {
          field += '"';
          i += 1;
        } else {
          inQuotes = false;
        }
      } else {
        field += ch;
      }
    } else if (ch === '"') {
      inQuotes = true;
    } else if (ch === ",") {
      row.push(field.trim());
      field = "";
    } else if (ch === "\n") {
      row.push(field.trim());
      if (row.some((cell) => cell.length > 0)) {
        rows.push(row);
      }
      row = [];
      field = "";
    } else {
      field += ch;
    }
  }

  row.push(field.trim());
  if (row.some((cell) => cell.length > 0)) {
    rows.push(row);
  }
  return rows;
}
