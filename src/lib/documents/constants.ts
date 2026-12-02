export const DOCUMENT_CATEGORIES = [
  {
    code: "ENROLLMENT_CERT",
    label: "Advocate Enrollment Certificate",
    description: "State Bar Council Sanad / Certificate of Enrollment under Advocates Act 1961",
    allowedMimes: ["application/pdf", "image/jpeg", "image/png", "image/webp"],
    hasExpiry: false,
  },
  {
    code: "COP_CERT",
    label: "Certificate of Practice (COP)",
    description: "Valid Certificate of Practice issued under Bar Council of India Rules",
    allowedMimes: ["application/pdf", "image/jpeg", "image/png", "image/webp"],
    hasExpiry: true,
  },
  {
    code: "ID_PROOF",
    label: "Identity Proof",
    description: "Official government identification (Aadhaar, Voter ID, Passport, PAN)",
    allowedMimes: ["application/pdf", "image/jpeg", "image/png", "image/webp"],
    hasExpiry: false,
  },
  {
    code: "ADDRESS_PROOF",
    label: "Address Proof",
    description: "Proof of residence (Electricity bill, Telephone bill, Domicile certificate, Rent agreement)",
    allowedMimes: ["application/pdf", "image/jpeg", "image/png", "image/webp"],
    hasExpiry: false,
  },
  {
    code: "PHOTOGRAPH",
    label: "Passport Photograph",
    description: "Recent formal photograph in white band and advocate gown attire",
    allowedMimes: ["image/jpeg", "image/png", "image/webp"],
    hasExpiry: false,
  },
  {
    code: "SIGNATURE",
    label: "Specimen Signature",
    description: "Digital specimen signature scan on clear white background",
    allowedMimes: ["image/jpeg", "image/png", "image/webp"],
    hasExpiry: false,
  },
  {
    code: "MEMBERSHIP_APPLICATION",
    label: "Membership Application Document",
    description: "Signed physical application form, committee declarations and affidavits",
    allowedMimes: ["application/pdf", "image/jpeg", "image/png"],
    hasExpiry: false,
  },
  {
    code: "RENEWAL_DOC",
    label: "Renewal Document",
    description: "Annual subscription renewal declaration and active practice proof",
    allowedMimes: ["application/pdf", "image/jpeg", "image/png"],
    hasExpiry: true,
  },
  {
    code: "VEHICLE_DOC",
    label: "Vehicle Document",
    description: "Vehicle Registration Certificate (RC), Comprehensive Insurance, or Driving License",
    allowedMimes: ["application/pdf", "image/jpeg", "image/png"],
    hasExpiry: true,
  },
  {
    code: "CLERK_INTERN_DOC",
    label: "Clerk / Intern Document",
    description: "Clerk police verification, law college internship letter, or institutional ID",
    allowedMimes: ["application/pdf", "image/jpeg", "image/png"],
    hasExpiry: true,
  },
  {
    code: "OTHER",
    label: "Other Document",
    description: "General verification or supplementary legal documents",
    allowedMimes: ["application/pdf", "image/jpeg", "image/png", "image/webp"],
    hasExpiry: false,
  },
] as const;

export type DocumentCategoryCode = (typeof DOCUMENT_CATEGORIES)[number]["code"];

export const DOCUMENT_CATEGORY_MAP = new Map<string, (typeof DOCUMENT_CATEGORIES)[number]>(
  DOCUMENT_CATEGORIES.map((cat) => [cat.code, cat])
);

export function getDocumentCategoryLabel(code: string): string {
  return DOCUMENT_CATEGORY_MAP.get(code)?.label ?? code;
}

export type DocumentExpiryStatus = "VALID" | "EXPIRING_SOON" | "EXPIRED" | "NO_EXPIRY";

export function computeDocumentExpiryStatus(expiresAt: Date | string | null | undefined): {
  status: DocumentExpiryStatus;
  daysRemaining: number | null;
  label: string;
} {
  if (!expiresAt) {
    return { status: "NO_EXPIRY", daysRemaining: null, label: "No Expiration" };
  }

  const expDate = new Date(expiresAt);
  const now = new Date();
  const diffMs = expDate.getTime() - now.getTime();
  const daysRemaining = Math.ceil(diffMs / (1000 * 60 * 60 * 24));

  if (daysRemaining <= 0) {
    return {
      status: "EXPIRED",
      daysRemaining,
      label: `Expired ${Math.abs(daysRemaining)} days ago`,
    };
  }

  if (daysRemaining <= 30) {
    return {
      status: "EXPIRING_SOON",
      daysRemaining,
      label: `Expires in ${daysRemaining} day${daysRemaining === 1 ? "" : "s"}`,
    };
  }

  return {
    status: "VALID",
    daysRemaining,
    label: `Valid for ${daysRemaining} days`,
  };
}

export interface DocumentItem {
  id: string;
  memberId?: string | null;
  applicationId?: string | null;
  vehiclePassId?: string | null;
  clerkId?: string | null;
  internId?: string | null;
  title?: string | null;
  documentType: string;
  categoryLabel?: string;
  fileName: string;
  mimeType: string;
  sizeBytes: number;
  isPrivate: boolean;
  version: number;
  parentDocumentId?: string | null;
  isLatest: boolean;
  expiresAt?: string | Date | null;
  rejectionReason?: string | null;
  verificationStatus: "PENDING" | "VERIFIED" | "REJECTED";
  verificationNotes?: string | null;
  verifiedById?: string | null;
  verifiedAt?: string | Date | null;
  uploaderId?: string | null;
  createdAt: string | Date;
  updatedAt: string | Date;
  isCurrentTarget?: boolean;
  expiryInfo?: {
    status: DocumentExpiryStatus;
    daysRemaining: number | null;
    label: string;
  };
  member?: {
    id: string;
    fullName: string;
    membershipNumber?: string | null;
    enrollmentNumber?: string | null;
    status?: string;
  } | null;
  application?: {
    id: string;
    applicationNumber: string;
    fullName: string;
    status: string;
  } | null;
  verifiedBy?: {
    id?: string;
    fullName: string;
    email?: string;
  } | null;
  uploader?: {
    id: string;
    fullName: string;
    email?: string;
  } | null;
  previousVersion?: {
    id: string;
    version: number;
    fileName: string;
    verificationStatus: string;
    rejectionReason?: string | null;
    createdAt?: string | Date;
  } | null;
  nextVersions?: Array<{
    id: string;
    version: number;
    fileName: string;
    verificationStatus: string;
    createdAt?: string | Date;
  }>;
  auditLogs?: Array<{
    id: string;
    action: string;
    createdAt: string | Date;
    actor?: { fullName: string; role?: { name: string } } | null;
    details?: unknown;
  }>;
}
