import type { SystemRole } from "./constants";

export const PERMISSIONS = {
  // Users, Roles, Audit & Settings
  USERS_VIEW: "users:view",
  USERS_CREATE: "users:create",
  USERS_EDIT: "users:edit",
  USERS_DELETE: "users:delete",
  ROLES_VIEW: "roles:view",
  ROLES_MANAGE: "roles:manage",
  AUDIT_VIEW: "audit:view",
  SETTINGS_MANAGE: "settings:manage",

  // Members & Applications
  MEMBERS_VIEW: "members:view",
  MEMBERS_CREATE: "members:create",
  MEMBERS_EDIT: "members:edit",
  MEMBERS_DELETE: "members:delete",
  MEMBERS_EXPORT: "members:export",
  APPLICATIONS_VIEW: "applications:view",
  APPLICATIONS_APPROVE: "applications:approve",
  APPLICATIONS_REJECT: "applications:reject",

  // Documents & Digital ID Cards
  DOCUMENTS_VIEW: "documents:view",
  DOCUMENTS_VERIFY: "documents:verify",
  DOCUMENTS_REJECT: "documents:reject",
  ID_CARDS_VIEW: "id_cards:view",
  ID_CARDS_MANAGE: "id_cards:manage",

  // Finance (Restricted)
  FEES_MANAGE: "fees:manage",
  PAYMENTS_VIEW: "payments:view",
  PAYMENTS_CREATE: "payments:create",
  PAYMENTS_ADJUST: "payments:adjust",
  PAYMENTS_EXPORT: "payments:export",

  // Campus Services (Vehicle Passes, Clerks, Interns)
  VEHICLE_PASSES_VIEW: "vehicle_passes:view",
  VEHICLE_PASSES_APPROVE: "vehicle_passes:approve",
  VEHICLE_PASSES_REJECT: "vehicle_passes:reject",
  CLERKS_VIEW: "clerks:view",
  CLERKS_APPROVE: "clerks:approve",
  CLERKS_REJECT: "clerks:reject",
  INTERNS_VIEW: "interns:view",
  INTERNS_APPROVE: "interns:approve",
  INTERNS_REJECT: "interns:reject",

  // Complaints (Restricted)
  COMPLAINTS_VIEW: "complaints:view",
  COMPLAINTS_MANAGE: "complaints:manage",

  // Committees & Elections (Restricted)
  COMMITTEES_VIEW: "committees:view",
  COMMITTEES_MANAGE: "committees:manage",
  ELECTIONS_VIEW: "elections:view",
  ELECTIONS_CREATE: "elections:create",
  ELECTIONS_APPROVE: "elections:approve",
  ELECTIONS_REJECT: "elections:reject",
  ELECTIONS_PUBLISH: "elections:publish",

  // CMS, Enquiries, Notifications & Reports
  CMS_VIEW: "cms:view",
  CMS_CREATE: "cms:create",
  CMS_EDIT: "cms:edit",
  CMS_DELETE: "cms:delete",
  ENQUIRIES_MANAGE: "enquiries:manage",
  NOTIFICATIONS_SEND: "notifications:send",
  REPORTS_VIEW: "reports:view",
  REPORTS_EXPORT: "reports:export",

  // Member Self-Service Portal
  MEMBER_SELF: "member:self",
} as const;

export type PermissionCode = (typeof PERMISSIONS)[keyof typeof PERMISSIONS];

export type PermissionAction =
  | "view"
  | "create"
  | "edit"
  | "approve"
  | "reject"
  | "export"
  | "delete"
  | "manage";

export interface PermissionDefinition {
  code: PermissionCode;
  module: string;
  action: PermissionAction;
  description: string;
}

export const ALL_PERMISSIONS: PermissionDefinition[] = [
  // Users, Roles, Audit & Settings
  { code: PERMISSIONS.USERS_VIEW, module: "users", action: "view", description: "View system staff and user accounts" },
  { code: PERMISSIONS.USERS_CREATE, module: "users", action: "create", description: "Create new staff or administrative accounts" },
  { code: PERMISSIONS.USERS_EDIT, module: "users", action: "edit", description: "Edit user profiles, status, and non-Super-Admin roles" },
  { code: PERMISSIONS.USERS_DELETE, module: "users", action: "delete", description: "Soft-delete and deactivate user accounts" },
  { code: PERMISSIONS.ROLES_VIEW, module: "roles", action: "view", description: "View roles and permission matrix" },
  { code: PERMISSIONS.ROLES_MANAGE, module: "roles", action: "manage", description: "Create roles and modify permission assignments" },
  { code: PERMISSIONS.AUDIT_VIEW, module: "audit", action: "view", description: "View immutable system activity and permission audit logs" },
  { code: PERMISSIONS.SETTINGS_MANAGE, module: "settings", action: "manage", description: "Configure association settings and institutional parameters" },

  // Members & Applications
  { code: PERMISSIONS.MEMBERS_VIEW, module: "members", action: "view", description: "View advocate member directory and detailed profiles" },
  { code: PERMISSIONS.MEMBERS_CREATE, module: "members", action: "create", description: "Create advocate member records directly" },
  { code: PERMISSIONS.MEMBERS_EDIT, module: "members", action: "edit", description: "Edit member profiles, categories, and membership statuses" },
  { code: PERMISSIONS.MEMBERS_DELETE, module: "members", action: "delete", description: "Soft-delete member records" },
  { code: PERMISSIONS.MEMBERS_EXPORT, module: "members", action: "export", description: "Export member directory reports" },
  { code: PERMISSIONS.APPLICATIONS_VIEW, module: "applications", action: "view", description: "View pending and processed membership applications" },
  { code: PERMISSIONS.APPLICATIONS_APPROVE, module: "applications", action: "approve", description: "Approve membership applications and assign permanent numbers" },
  { code: PERMISSIONS.APPLICATIONS_REJECT, module: "applications", action: "reject", description: "Reject or request corrections on membership applications" },

  // Documents & Digital ID Cards
  { code: PERMISSIONS.DOCUMENTS_VIEW, module: "documents", action: "view", description: "View and download private member/applicant verification documents" },
  { code: PERMISSIONS.DOCUMENTS_VERIFY, module: "documents", action: "approve", description: "Mark uploaded verification documents as verified" },
  { code: PERMISSIONS.DOCUMENTS_REJECT, module: "documents", action: "reject", description: "Reject invalid or unclear verification documents" },
  { code: PERMISSIONS.ID_CARDS_VIEW, module: "id_cards", action: "view", description: "View issued digital membership ID cards" },
  { code: PERMISSIONS.ID_CARDS_MANAGE, module: "id_cards", action: "manage", description: "Issue, regenerate, replace, and revoke digital ID cards" },

  // Finance
  { code: PERMISSIONS.FEES_MANAGE, module: "finance", action: "manage", description: "Configure fee categories and effective-date fee structures" },
  { code: PERMISSIONS.PAYMENTS_VIEW, module: "finance", action: "view", description: "View financial transactions, pending dues, and receipts" },
  { code: PERMISSIONS.PAYMENTS_CREATE, module: "finance", action: "create", description: "Record manual cash, cheque, DD, or bank transfer payments" },
  { code: PERMISSIONS.PAYMENTS_ADJUST, module: "finance", action: "edit", description: "Record audited payment waivers, refunds, or adjustments" },
  { code: PERMISSIONS.PAYMENTS_EXPORT, module: "finance", action: "export", description: "Export financial and payment ledger reports" },

  // Campus Services
  { code: PERMISSIONS.VEHICLE_PASSES_VIEW, module: "vehicle_passes", action: "view", description: "View vehicle pass applications and records" },
  { code: PERMISSIONS.VEHICLE_PASSES_APPROVE, module: "vehicle_passes", action: "approve", description: "Approve and renew court campus vehicle passes" },
  { code: PERMISSIONS.VEHICLE_PASSES_REJECT, module: "vehicle_passes", action: "reject", description: "Reject or revoke vehicle passes" },
  { code: PERMISSIONS.CLERKS_VIEW, module: "clerks", action: "view", description: "View advocate clerk (Munshi) registrations" },
  { code: PERMISSIONS.CLERKS_APPROVE, module: "clerks", action: "approve", description: "Approve clerk registrations and issue QR IDs" },
  { code: PERMISSIONS.CLERKS_REJECT, module: "clerks", action: "reject", description: "Reject or revoke clerk registrations" },
  { code: PERMISSIONS.INTERNS_VIEW, module: "interns", action: "view", description: "View law intern registrations" },
  { code: PERMISSIONS.INTERNS_APPROVE, module: "interns", action: "approve", description: "Approve law intern registrations and issue QR IDs" },
  { code: PERMISSIONS.INTERNS_REJECT, module: "interns", action: "reject", description: "Reject or revoke law intern registrations" },

  // Complaints
  { code: PERMISSIONS.COMPLAINTS_VIEW, module: "complaints", action: "view", description: "View confidential member complaints and history" },
  { code: PERMISSIONS.COMPLAINTS_MANAGE, module: "complaints", action: "manage", description: "Assign, respond to, update, resolve, or reject complaints" },

  // Committees & Elections
  { code: PERMISSIONS.COMMITTEES_VIEW, module: "committees", action: "view", description: "View governing committee sessions and office-bearers" },
  { code: PERMISSIONS.COMMITTEES_MANAGE, module: "committees", action: "manage", description: "Create, edit, and archive committee sessions and office-bearers" },
  { code: PERMISSIONS.ELECTIONS_VIEW, module: "elections", action: "view", description: "View election sessions, nominations, voter lists, and results" },
  { code: PERMISSIONS.ELECTIONS_CREATE, module: "elections", action: "create", description: "Create election sessions and add nomination records" },
  { code: PERMISSIONS.ELECTIONS_APPROVE, module: "elections", action: "approve", description: "Approve candidate nominations after scrutiny" },
  { code: PERMISSIONS.ELECTIONS_REJECT, module: "elections", action: "reject", description: "Reject or mark candidate nominations withdrawn" },
  { code: PERMISSIONS.ELECTIONS_PUBLISH, module: "elections", action: "manage", description: "Generate voter lists, update election status, and publish results" },

  // CMS, Enquiries, Notifications & Reports
  { code: PERMISSIONS.CMS_VIEW, module: "cms", action: "view", description: "View draft, published, and archived CMS content" },
  { code: PERMISSIONS.CMS_CREATE, module: "cms", action: "create", description: "Create news, notices, events, gallery albums, and public documents" },
  { code: PERMISSIONS.CMS_EDIT, module: "cms", action: "edit", description: "Edit, publish, unpublish, and pin CMS content" },
  { code: PERMISSIONS.CMS_DELETE, module: "cms", action: "delete", description: "Archive and soft-delete CMS content" },
  { code: PERMISSIONS.ENQUIRIES_MANAGE, module: "enquiries", action: "manage", description: "View and respond to public contact enquiries" },
  { code: PERMISSIONS.NOTIFICATIONS_SEND, module: "notifications", action: "create", description: "View notification logs and dispatch targeted/broadcast notices" },
  { code: PERMISSIONS.REPORTS_VIEW, module: "reports", action: "view", description: "View operational dashboard and summary reports" },
  { code: PERMISSIONS.REPORTS_EXPORT, module: "reports", action: "export", description: "Export authorized reports in CSV/downloadable formats" },

  // Member Self-Service
  { code: PERMISSIONS.MEMBER_SELF, module: "member_portal", action: "view", description: "Access own member portal profile, ID card, payments, passes, and complaints" },
];

export const DEFAULT_ROLE_PERMISSIONS: Record<SystemRole, PermissionCode[]> = {
  // 1. Super Admin — Complete, immutable system authority
  SUPER_ADMIN: ALL_PERMISSIONS.map((p) => p.code),

  // 2. Administrator — Full operational management except altering role/permission definitions
  ADMIN: ALL_PERMISSIONS.map((p) => p.code).filter(
    (code) => code !== PERMISSIONS.ROLES_MANAGE
  ),

  // 3. President — Executive oversight & high-level approvals (no raw financial accounting edits or role/user deletion)
  PRESIDENT: [
    PERMISSIONS.USERS_VIEW,
    PERMISSIONS.ROLES_VIEW,
    PERMISSIONS.AUDIT_VIEW,
    PERMISSIONS.MEMBERS_VIEW,
    PERMISSIONS.MEMBERS_EXPORT,
    PERMISSIONS.APPLICATIONS_VIEW,
    PERMISSIONS.APPLICATIONS_APPROVE,
    PERMISSIONS.APPLICATIONS_REJECT,
    PERMISSIONS.DOCUMENTS_VIEW,
    PERMISSIONS.ID_CARDS_VIEW,
    PERMISSIONS.PAYMENTS_VIEW,
    PERMISSIONS.PAYMENTS_EXPORT,
    PERMISSIONS.VEHICLE_PASSES_VIEW,
    PERMISSIONS.VEHICLE_PASSES_APPROVE,
    PERMISSIONS.VEHICLE_PASSES_REJECT,
    PERMISSIONS.CLERKS_VIEW,
    PERMISSIONS.CLERKS_APPROVE,
    PERMISSIONS.CLERKS_REJECT,
    PERMISSIONS.INTERNS_VIEW,
    PERMISSIONS.INTERNS_APPROVE,
    PERMISSIONS.INTERNS_REJECT,
    PERMISSIONS.COMPLAINTS_VIEW,
    PERMISSIONS.COMMITTEES_VIEW,
    PERMISSIONS.COMMITTEES_MANAGE,
    PERMISSIONS.ELECTIONS_VIEW,
    PERMISSIONS.CMS_VIEW,
    PERMISSIONS.NOTIFICATIONS_SEND,
    PERMISSIONS.REPORTS_VIEW,
    PERMISSIONS.REPORTS_EXPORT,
  ],

  // 4. Secretary — Secretariat operations, membership approvals, complaints, committees & notices (no financial mutations, no elections, no user/role deletion)
  SECRETARY: [
    PERMISSIONS.USERS_VIEW,
    PERMISSIONS.AUDIT_VIEW,
    PERMISSIONS.MEMBERS_VIEW,
    PERMISSIONS.MEMBERS_CREATE,
    PERMISSIONS.MEMBERS_EDIT,
    PERMISSIONS.MEMBERS_EXPORT,
    PERMISSIONS.APPLICATIONS_VIEW,
    PERMISSIONS.APPLICATIONS_APPROVE,
    PERMISSIONS.APPLICATIONS_REJECT,
    PERMISSIONS.DOCUMENTS_VIEW,
    PERMISSIONS.DOCUMENTS_VERIFY,
    PERMISSIONS.DOCUMENTS_REJECT,
    PERMISSIONS.ID_CARDS_VIEW,
    PERMISSIONS.ID_CARDS_MANAGE,
    PERMISSIONS.VEHICLE_PASSES_VIEW,
    PERMISSIONS.VEHICLE_PASSES_APPROVE,
    PERMISSIONS.VEHICLE_PASSES_REJECT,
    PERMISSIONS.CLERKS_VIEW,
    PERMISSIONS.CLERKS_APPROVE,
    PERMISSIONS.CLERKS_REJECT,
    PERMISSIONS.INTERNS_VIEW,
    PERMISSIONS.INTERNS_APPROVE,
    PERMISSIONS.INTERNS_REJECT,
    PERMISSIONS.COMPLAINTS_VIEW,
    PERMISSIONS.COMPLAINTS_MANAGE,
    PERMISSIONS.COMMITTEES_VIEW,
    PERMISSIONS.COMMITTEES_MANAGE,
    PERMISSIONS.CMS_VIEW,
    PERMISSIONS.CMS_CREATE,
    PERMISSIONS.CMS_EDIT,
    PERMISSIONS.ENQUIRIES_MANAGE,
    PERMISSIONS.NOTIFICATIONS_SEND,
    PERMISSIONS.REPORTS_VIEW,
    PERMISSIONS.REPORTS_EXPORT,
  ],

  // 5. Treasurer — Strictly financial governance, fees, manual payments, adjustments & financial exports
  TREASURER: [
    PERMISSIONS.MEMBERS_VIEW,
    PERMISSIONS.FEES_MANAGE,
    PERMISSIONS.PAYMENTS_VIEW,
    PERMISSIONS.PAYMENTS_CREATE,
    PERMISSIONS.PAYMENTS_ADJUST,
    PERMISSIONS.PAYMENTS_EXPORT,
    PERMISSIONS.REPORTS_VIEW,
    PERMISSIONS.REPORTS_EXPORT,
    PERMISSIONS.AUDIT_VIEW,
  ],

  // 6. Membership Clerk — Front-desk member records, intake & ID cards (cannot approve/reject applications, no finance/complaints/elections/CMS)
  MEMBERSHIP_CLERK: [
    PERMISSIONS.MEMBERS_VIEW,
    PERMISSIONS.MEMBERS_CREATE,
    PERMISSIONS.MEMBERS_EDIT,
    PERMISSIONS.APPLICATIONS_VIEW,
    PERMISSIONS.DOCUMENTS_VIEW,
    PERMISSIONS.ID_CARDS_VIEW,
    PERMISSIONS.ID_CARDS_MANAGE,
    PERMISSIONS.VEHICLE_PASSES_VIEW,
    PERMISSIONS.CLERKS_VIEW,
    PERMISSIONS.INTERNS_VIEW,
  ],

  // 7. Document Verification Officer — Strictly document inspection, verification & rejection (no approvals of membership/finance/complaints/elections)
  DOCUMENT_VERIFICATION_OFFICER: [
    PERMISSIONS.MEMBERS_VIEW,
    PERMISSIONS.APPLICATIONS_VIEW,
    PERMISSIONS.DOCUMENTS_VIEW,
    PERMISSIONS.DOCUMENTS_VERIFY,
    PERMISSIONS.DOCUMENTS_REJECT,
    PERMISSIONS.VEHICLE_PASSES_VIEW,
    PERMISSIONS.CLERKS_VIEW,
    PERMISSIONS.INTERNS_VIEW,
  ],

  // 8. Complaint Officer — Strictly confidential grievance handling
  COMPLAINT_OFFICER: [
    PERMISSIONS.MEMBERS_VIEW,
    PERMISSIONS.COMPLAINTS_VIEW,
    PERMISSIONS.COMPLAINTS_MANAGE,
  ],

  // 9. Election Officer — Strictly election sessions, nominations scrutiny, voter lists & results
  ELECTION_OFFICER: [
    PERMISSIONS.MEMBERS_VIEW,
    PERMISSIONS.ELECTIONS_VIEW,
    PERMISSIONS.ELECTIONS_CREATE,
    PERMISSIONS.ELECTIONS_APPROVE,
    PERMISSIONS.ELECTIONS_REJECT,
    PERMISSIONS.ELECTIONS_PUBLISH,
    PERMISSIONS.REPORTS_VIEW,
    PERMISSIONS.REPORTS_EXPORT,
  ],

  // 10. Content Manager — Strictly public website CMS, committees display, enquiries & announcements
  CONTENT_MANAGER: [
    PERMISSIONS.CMS_VIEW,
    PERMISSIONS.CMS_CREATE,
    PERMISSIONS.CMS_EDIT,
    PERMISSIONS.CMS_DELETE,
    PERMISSIONS.COMMITTEES_VIEW,
    PERMISSIONS.COMMITTEES_MANAGE,
    PERMISSIONS.ENQUIRIES_MANAGE,
    PERMISSIONS.NOTIFICATIONS_SEND,
  ],

  // Legacy Read-only Viewer (preserved for backward compatibility with existing accounts)
  VIEWER: [
    PERMISSIONS.MEMBERS_VIEW,
    PERMISSIONS.REPORTS_VIEW,
    PERMISSIONS.AUDIT_VIEW,
  ],

  // 11. Member — Self-service advocate portal only
  MEMBER: [PERMISSIONS.MEMBER_SELF],
};
