import type { PermissionCode } from "@/lib/auth/permissions";
import { PERMISSIONS } from "@/lib/auth/permissions";
import { ROUTES } from "./routes";

export type NavIconKey =
  | "dashboard"
  | "user"
  | "badge"
  | "refresh"
  | "documents"
  | "payments"
  | "car"
  | "complaint"
  | "bell"
  | "settings"
  | "users"
  | "applications"
  | "verify"
  | "clerks"
  | "interns"
  | "committees"
  | "elections"
  | "cms"
  | "reports"
  | "roles"
  | "userCog"
  | "shield";

export interface NavItemConfig {
  id: string;
  label: string;
  href: string;
  icon: NavIconKey;
  description?: string;
  /** Empty / undefined means visible to any authenticated user in this portal */
  requiredPermissions?: PermissionCode[];
  /** Optional match prefixes for active highlighting */
  matchPaths?: string[];
}

export interface NavGroupConfig {
  id: string;
  label: string;
  items: NavItemConfig[];
}

export interface PublicNavLink {
  id: string;
  label: string;
  href: string;
  description?: string;
}

export interface PublicNavItem {
  id: string;
  label: string;
  href?: string;
  children?: PublicNavLink[];
}

export const PUBLIC_NAV_ITEMS: PublicNavItem[] = [
  {
    id: "home",
    label: "Home",
    href: ROUTES.PUBLIC.HOME,
  },
  {
    id: "association",
    label: "Association",
    children: [
      {
        id: "about",
        label: "About Us & History",
        href: ROUTES.PUBLIC.ABOUT,
        description: "Institutional charter, founding heritage & mission",
      },
      {
        id: "committee",
        label: "Office Bearers & Committees",
        href: ROUTES.PUBLIC.COMMITTEE,
        description: "Elected governing council and leadership seats",
      },
      {
        id: "services",
        label: "Quick Access Services",
        href: ROUTES.PUBLIC.ELECTIONS,
        description: "Portal utilities, renewals & campus passes",
      },
    ],
  },
  {
    id: "directory",
    label: "Advocate Directory",
    href: ROUTES.PUBLIC.ADVOCATES,
  },
  {
    id: "bulletins",
    label: "Bulletins & Resources",
    children: [
      {
        id: "notices",
        label: "Notices & Circulars",
        href: ROUTES.PUBLIC.NOTICES,
        description: "Official secretariat notices and court bulletins",
      },
      {
        id: "news-events",
        label: "News & Events",
        href: ROUTES.PUBLIC.NEWS,
        description: "Recent bar announcements, seminars & schedules",
      },
      {
        id: "gallery",
        label: "Gallery",
        href: ROUTES.PUBLIC.GALLERY,
        description: "Published institutional photo albums",
      },
      {
        id: "downloads",
        label: "Downloads & Forms",
        href: ROUTES.PUBLIC.DOCUMENTS,
        description: "Constitution, rules, bylaws & official forms",
      },
    ],
  },
  {
    id: "contact",
    label: "Contact Us",
    href: ROUTES.PUBLIC.CONTACT,
  },
];

export const MEMBER_NAV_GROUPS: NavGroupConfig[] = [
  {
    id: "overview",
    label: "Overview & Identity",
    items: [
      {
        id: "member-dashboard",
        label: "Dashboard",
        href: ROUTES.MEMBER.DASHBOARD,
        icon: "dashboard",
        matchPaths: [ROUTES.MEMBER.DASHBOARD],
      },
      {
        id: "member-profile",
        label: "My Profile",
        href: ROUTES.MEMBER.PROFILE,
        icon: "user",
        matchPaths: [ROUTES.MEMBER.PROFILE, ROUTES.MEMBER.MEMBERSHIP],
      },
      {
        id: "member-membership",
        label: "Membership Details",
        href: `${ROUTES.MEMBER.PROFILE}#membership-details`,
        icon: "shield",
      },
      {
        id: "member-id-card",
        label: "Digital ID Card",
        href: ROUTES.MEMBER.ID_CARD,
        icon: "badge",
        matchPaths: [ROUTES.MEMBER.ID_CARD],
      },
    ],
  },
  {
    id: "services",
    label: "Member Services",
    items: [
      {
        id: "member-renewals",
        label: "Membership Renewal",
        href: ROUTES.MEMBER.RENEWALS,
        icon: "refresh",
        matchPaths: [ROUTES.MEMBER.RENEWALS],
      },
      {
        id: "member-documents",
        label: "Documents",
        href: ROUTES.MEMBER.DOCUMENTS,
        icon: "documents",
        matchPaths: [ROUTES.MEMBER.DOCUMENTS],
      },
      {
        id: "member-payments",
        label: "Payments & Receipts",
        href: ROUTES.MEMBER.PAYMENTS,
        icon: "payments",
        matchPaths: [ROUTES.MEMBER.PAYMENTS],
      },
      {
        id: "member-vehicle-pass",
        label: "Vehicle Pass",
        href: ROUTES.MEMBER.VEHICLE_PASS,
        icon: "car",
        matchPaths: [ROUTES.MEMBER.VEHICLE_PASS],
      },
      {
        id: "member-complaints",
        label: "Complaints",
        href: ROUTES.MEMBER.COMPLAINTS,
        icon: "complaint",
        matchPaths: [ROUTES.MEMBER.COMPLAINTS],
      },
    ],
  },
  {
    id: "account",
    label: "Updates & Account",
    items: [
      {
        id: "member-notifications",
        label: "Notifications",
        href: ROUTES.MEMBER.NOTIFICATIONS,
        icon: "bell",
        matchPaths: [ROUTES.MEMBER.NOTIFICATIONS],
      },
      {
        id: "member-settings",
        label: "Settings",
        href: ROUTES.MEMBER.SETTINGS,
        icon: "settings",
        matchPaths: [ROUTES.MEMBER.SETTINGS],
      },
    ],
  },
];

export const ADMIN_NAV_GROUPS: NavGroupConfig[] = [
  {
    id: "overview",
    label: "Control Center",
    items: [
      {
        id: "admin-dashboard",
        label: "Dashboard",
        href: ROUTES.ADMIN.DASHBOARD,
        icon: "dashboard",
        matchPaths: [ROUTES.ADMIN.DASHBOARD],
      },
    ],
  },
  {
    id: "membership",
    label: "Membership & Verification",
    items: [
      {
        id: "admin-members",
        label: "Member Management",
        href: ROUTES.ADMIN.MEMBERS,
        icon: "users",
        requiredPermissions: [PERMISSIONS.MEMBERS_VIEW],
        matchPaths: [ROUTES.ADMIN.MEMBERS],
      },
      {
        id: "admin-applications",
        label: "Membership Applications",
        href: ROUTES.ADMIN.APPLICATIONS,
        icon: "applications",
        requiredPermissions: [PERMISSIONS.APPLICATIONS_VIEW],
        matchPaths: [ROUTES.ADMIN.APPLICATIONS],
      },
      {
        id: "admin-documents",
        label: "Document Verification",
        href: ROUTES.ADMIN.DOCUMENTS,
        icon: "verify",
        requiredPermissions: [PERMISSIONS.DOCUMENTS_VIEW],
        matchPaths: [ROUTES.ADMIN.DOCUMENTS],
      },
      {
        id: "admin-renewals",
        label: "Membership Renewals",
        href: ROUTES.ADMIN.RENEWALS,
        icon: "refresh",
        requiredPermissions: [PERMISSIONS.MEMBERS_VIEW],
        matchPaths: [ROUTES.ADMIN.RENEWALS],
      },
    ],
  },
  {
    id: "operations",
    label: "Finance & Campus Services",
    items: [
      {
        id: "admin-payments",
        label: "Payments & Finance",
        href: ROUTES.ADMIN.PAYMENTS,
        icon: "payments",
        requiredPermissions: [PERMISSIONS.PAYMENTS_VIEW, PERMISSIONS.FEES_MANAGE],
        matchPaths: [ROUTES.ADMIN.PAYMENTS, ROUTES.ADMIN.FEES],
      },
      {
        id: "admin-vehicle-passes",
        label: "Vehicle Pass Management",
        href: ROUTES.ADMIN.VEHICLE_PASSES,
        icon: "car",
        requiredPermissions: [PERMISSIONS.VEHICLE_PASSES_VIEW],
        matchPaths: [ROUTES.ADMIN.VEHICLE_PASSES],
      },
      {
        id: "admin-clerks",
        label: "Clerk Management",
        href: ROUTES.ADMIN.CLERKS,
        icon: "clerks",
        requiredPermissions: [PERMISSIONS.CLERKS_VIEW],
        matchPaths: [ROUTES.ADMIN.CLERKS],
      },
      {
        id: "admin-interns",
        label: "Intern Management",
        href: ROUTES.ADMIN.INTERNS,
        icon: "interns",
        requiredPermissions: [PERMISSIONS.INTERNS_VIEW],
        matchPaths: [ROUTES.ADMIN.INTERNS],
      },
      {
        id: "admin-complaints",
        label: "Complaint Management",
        href: ROUTES.ADMIN.COMPLAINTS,
        icon: "complaint",
        requiredPermissions: [PERMISSIONS.COMPLAINTS_VIEW],
        matchPaths: [ROUTES.ADMIN.COMPLAINTS],
      },
    ],
  },
  {
    id: "governance",
    label: "Governance & Content",
    items: [
      {
        id: "admin-committees",
        label: "Committee Management",
        href: ROUTES.ADMIN.COMMITTEES,
        icon: "committees",
        requiredPermissions: [PERMISSIONS.COMMITTEES_VIEW],
        matchPaths: [ROUTES.ADMIN.COMMITTEES],
      },
      {
        id: "admin-elections",
        label: "Election Management",
        href: ROUTES.ADMIN.ELECTIONS,
        icon: "elections",
        requiredPermissions: [PERMISSIONS.ELECTIONS_VIEW],
        matchPaths: [ROUTES.ADMIN.ELECTIONS],
      },
      {
        id: "admin-cms",
        label: "News, Notices & Gallery",
        href: ROUTES.ADMIN.CMS,
        icon: "cms",
        requiredPermissions: [PERMISSIONS.CMS_VIEW],
        matchPaths: [ROUTES.ADMIN.CMS],
      },
      {
        id: "admin-notifications",
        label: "Communications",
        href: ROUTES.ADMIN.NOTIFICATIONS,
        icon: "bell",
        requiredPermissions: [PERMISSIONS.NOTIFICATIONS_SEND],
        matchPaths: [ROUTES.ADMIN.NOTIFICATIONS],
      },
    ],
  },
  {
    id: "administration",
    label: "Reporting & System",
    items: [
      {
        id: "admin-reports",
        label: "Reports & Exports",
        href: ROUTES.ADMIN.REPORTS,
        icon: "reports",
        requiredPermissions: [PERMISSIONS.REPORTS_VIEW],
        matchPaths: [ROUTES.ADMIN.REPORTS],
      },
      {
        id: "admin-users",
        label: "User Management",
        href: ROUTES.ADMIN.USERS,
        icon: "userCog",
        requiredPermissions: [PERMISSIONS.USERS_VIEW],
        matchPaths: [ROUTES.ADMIN.USERS],
      },
      {
        id: "admin-roles",
        label: "Roles & Permissions",
        href: ROUTES.ADMIN.ROLES,
        icon: "roles",
        requiredPermissions: [PERMISSIONS.ROLES_VIEW],
        matchPaths: [ROUTES.ADMIN.ROLES],
      },
      {
        id: "admin-settings",
        label: "System Settings",
        href: ROUTES.ADMIN.SETTINGS,
        icon: "settings",
        requiredPermissions: [PERMISSIONS.SETTINGS_MANAGE, PERMISSIONS.AUDIT_VIEW],
        matchPaths: [ROUTES.ADMIN.SETTINGS, ROUTES.ADMIN.AUDIT_LOGS],
      },
    ],
  },
];

export function hasAnyNavPermission(
  role: string,
  permissions: string[],
  required?: PermissionCode[]
): boolean {
  if (!required || required.length === 0) return true;
  if (role === "SUPER_ADMIN") return true;
  return required.some((code) => permissions.includes(code));
}

export function filterNavGroupsByPermissions(
  groups: NavGroupConfig[],
  role: string,
  permissions: string[]
): NavGroupConfig[] {
  return groups
    .map((group) => ({
      ...group,
      items: group.items.filter((item) =>
        hasAnyNavPermission(role, permissions, item.requiredPermissions)
      ),
    }))
    .filter((group) => group.items.length > 0);
}

/**
 * Verifies whether an authenticated admin/staff user is allowed to visit a given
 * /admin/* path after login redirect.
 */
export function canAccessAdminPath(
  pathname: string,
  role: string,
  permissions: string[]
): boolean {
  if (role === "MEMBER") return false;
  if (role === "SUPER_ADMIN") return true;
  const cleanPath = pathname.split("?")[0].split("#")[0];
  if (cleanPath === ROUTES.ADMIN.DASHBOARD || cleanPath === `${ROUTES.ADMIN.DASHBOARD}/`) {
    return true;
  }

  for (const group of ADMIN_NAV_GROUPS) {
    for (const item of group.items) {
      if (item.href === ROUTES.ADMIN.DASHBOARD) continue;
      const baseHref = item.href.split("#")[0];
      const matches =
        cleanPath === baseHref ||
        cleanPath.startsWith(`${baseHref}/`) ||
        item.matchPaths?.some(
          (mp) => cleanPath === mp || cleanPath.startsWith(`${mp}/`)
        );
      if (matches) {
        return hasAnyNavPermission(role, permissions, item.requiredPermissions);
      }
    }
  }
  return false;
}

export interface BreadcrumbSegment {
  label: string;
  href?: string;
}

export function getPortalBreadcrumbs(
  portal: "MEMBER" | "ADMIN",
  pathname: string
): BreadcrumbSegment[] {
  const groups = portal === "ADMIN" ? ADMIN_NAV_GROUPS : MEMBER_NAV_GROUPS;
  const rootHref = portal === "ADMIN" ? ROUTES.ADMIN.DASHBOARD : ROUTES.MEMBER.DASHBOARD;
  const rootLabel = portal === "ADMIN" ? "Admin Dashboard" : "Member Dashboard";

  const cleanPath = pathname.split("?")[0].split("#")[0];
  if (cleanPath === rootHref || cleanPath === `${rootHref}/`) {
    return [{ label: rootLabel }];
  }

  for (const group of groups) {
    for (const item of group.items) {
      const itemBase = item.href.split("#")[0];
      if (itemBase === rootHref) continue;
      const matched =
        cleanPath === itemBase ||
        cleanPath.startsWith(`${itemBase}/`) ||
        item.matchPaths?.some((mp) => mp !== rootHref && (cleanPath === mp || cleanPath.startsWith(`${mp}/`)));
      if (matched) {
        const segments: BreadcrumbSegment[] = [{ label: rootLabel, href: rootHref }];
        if (group.label !== "Control Center" && group.label !== "Overview & Identity") {
          segments.push({ label: group.label });
        }
        segments.push({ label: item.label });
        return segments;
      }
    }
  }

  return [{ label: rootLabel, href: rootHref }, { label: "Workspace" }];
}
