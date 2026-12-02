export function maskEmail(email: string | null | undefined): string {
  if (!email || typeof email !== "string") return "N/A";
  const [local, domain] = email.split("@");
  if (!domain) return email.slice(0, 2) + "***";
  if (local.length <= 2) {
    return `${local[0]}***@${domain}`;
  }
  return `${local[0]}***${local[local.length - 1]}@${domain}`;
}

export function maskPhone(phone: string | null | undefined): string {
  if (!phone || typeof phone !== "string") return "N/A";
  const digits = phone.replace(/\D/g, "");
  if (digits.length <= 4) {
    return "****" + digits;
  }
  const last4 = digits.slice(-4);
  return `+91 ******${last4}`;
}

export function sanitizeRecipientForAudit(
  user: { fullName?: string; email?: string | null; mobile?: string | null } | null | undefined,
  allowClearText = false
): { fullName: string; maskedEmail: string; maskedMobile: string } {
  if (!user) {
    return { fullName: "Anonymous / System", maskedEmail: "N/A", maskedMobile: "N/A" };
  }

  return {
    fullName: user.fullName || "Member",
    maskedEmail: allowClearText && user.email ? user.email : maskEmail(user.email),
    maskedMobile: allowClearText && user.mobile ? user.mobile : maskPhone(user.mobile),
  };
}
