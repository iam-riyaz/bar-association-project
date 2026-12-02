/**
 * Returns the current institutional financial year string (e.g. "2026-27").
 * Financial year in India begins on April 1st.
 */
export function getCurrentFinancialYear(referenceDate = new Date()): string {
  const currentYear = referenceDate.getFullYear();
  const isAprilOrLater = referenceDate.getMonth() >= 3;
  const startYear = isAprilOrLater ? currentYear : currentYear - 1;
  const nextYearShort = String((startYear + 1) % 100).padStart(2, "0");
  return `${startYear}-${nextYearShort}`;
}

/**
 * Deterministically generates the next sequential official receipt number
 * in format "RCP/YYYY-YY/XXXXX" by inspecting the highest sequence in the active fiscal year.
 */
export async function generateSequentialReceiptNumber(
  client: { receipt: { findFirst: typeof import("@prisma/client").PrismaClient.prototype.receipt.findFirst } },
  referenceDate = new Date()
): Promise<string> {
  const fy = getCurrentFinancialYear(referenceDate);
  const prefix = `RCP/${fy}/`;

  const lastReceipt = await client.receipt.findFirst({
    where: { receiptNumber: { startsWith: prefix } },
    orderBy: { receiptNumber: "desc" },
    select: { receiptNumber: true },
  });

  let nextSeq = 1;
  if (lastReceipt?.receiptNumber) {
    const parts = lastReceipt.receiptNumber.split("/");
    const parsed = parseInt(parts[parts.length - 1], 10);
    if (!Number.isNaN(parsed) && parsed >= 1) {
      nextSeq = parsed + 1;
    }
  }

  return `${prefix}${String(nextSeq).padStart(5, "0")}`;
}
