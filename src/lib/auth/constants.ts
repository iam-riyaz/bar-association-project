export const SYSTEM_ROLES = [
  "SUPER_ADMIN",
  "ADMIN",
  "PRESIDENT",
  "SECRETARY",
  "TREASURER",
  "MEMBERSHIP_CLERK",
  "DOCUMENT_VERIFICATION_OFFICER",
  "COMPLAINT_OFFICER",
  "ELECTION_OFFICER",
  "CONTENT_MANAGER",
  "VIEWER",
  "MEMBER",
] as const;

export type SystemRole = (typeof SYSTEM_ROLES)[number];

export const ROLE_DISPLAY_NAMES: Record<SystemRole, string> = {
  SUPER_ADMIN: "Super Admin",
  ADMIN: "Administrator",
  PRESIDENT: "President",
  SECRETARY: "Secretary",
  TREASURER: "Treasurer",
  MEMBERSHIP_CLERK: "Membership Clerk",
  DOCUMENT_VERIFICATION_OFFICER: "Document Verification Officer",
  COMPLAINT_OFFICER: "Complaint Officer",
  ELECTION_OFFICER: "Election Officer",
  CONTENT_MANAGER: "Content Manager",
  VIEWER: "Viewer",
  MEMBER: "Member",
};

export const AUTH_COOKIES = {
  MEMBER_SESSION: "bams_member_session",
  ADMIN_SESSION: "bams_admin_session",
} as const;

export const PORTAL_SCOPES = {
  PUBLIC: "public",
  MEMBER: "member",
  ADMIN: "admin",
} as const;

export type PortalScope = (typeof PORTAL_SCOPES)[keyof typeof PORTAL_SCOPES];
