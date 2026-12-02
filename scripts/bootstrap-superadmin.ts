import { PrismaClient } from "@prisma/client";
import { hashPassword, generateOpaqueToken } from "../src/lib/auth/password";
import { ALL_PERMISSIONS, DEFAULT_ROLE_PERMISSIONS } from "../src/lib/auth/permissions";
import { ROLE_DISPLAY_NAMES, SYSTEM_ROLES } from "../src/lib/auth/constants";
import crypto from "crypto";

const prisma = new PrismaClient();

function parseArgs(): Record<string, string> {
  const args = process.argv.slice(2);
  const parsed: Record<string, string> = {};
  for (let i = 0; i < args.length; i++) {
    const arg = args[i];
    if (arg.startsWith("--")) {
      const key = arg.slice(2);
      const next = args[i + 1];
      if (next && !next.startsWith("--")) {
        parsed[key] = next;
        i++;
      } else {
        parsed[key] = "true";
      }
    }
  }
  return parsed;
}

function generateSecurePassword(length = 20): string {
  const upper = "ABCDEFGHJKLMNPQRSTUVWXYZ";
  const lower = "abcdefghijkmnopqrstuvwxyz";
  const digits = "23456789";
  const special = "!@#$%^&*()_+~=";
  const all = upper + lower + digits + special;

  let pwd = "";
  pwd += upper[crypto.randomInt(upper.length)];
  pwd += lower[crypto.randomInt(lower.length)];
  pwd += digits[crypto.randomInt(digits.length)];
  pwd += special[crypto.randomInt(special.length)];

  for (let i = 4; i < length; i++) {
    pwd += all[crypto.randomInt(all.length)];
  }

  // Shuffle
  return pwd
    .split("")
    .sort(() => crypto.randomInt(3) - 1)
    .join("");
}

async function syncRBAC() {
  console.log("==> [1/3] Syncing system roles and permissions...");
  const activePermCodes = ALL_PERMISSIONS.map((p) => p.code);
  const permissionMap = new Map<string, string>();
  for (const perm of ALL_PERMISSIONS) {
    const record = await prisma.permission.upsert({
      where: { code: perm.code },
      update: { module: perm.module, description: perm.description },
      create: { code: perm.code, module: perm.module, description: perm.description },
    });
    permissionMap.set(record.code, record.id);
  }

  await prisma.permission.deleteMany({
    where: { code: { notIn: activePermCodes } },
  });

  const roleMap = new Map<string, string>();
  for (const roleCode of SYSTEM_ROLES) {
    const displayName = ROLE_DISPLAY_NAMES[roleCode];

    const role = await prisma.role.upsert({
      where: { code: roleCode },
      update: { name: displayName, isSystem: true },
      create: {
        code: roleCode,
        name: displayName,
        description: `System role: ${displayName}`,
        isSystem: true,
      },
    });
    roleMap.set(roleCode, role.id);

    const permCodes = DEFAULT_ROLE_PERMISSIONS[roleCode] ?? [];
    const targetPermIds = permCodes
      .map((code) => permissionMap.get(code))
      .filter((id): id is string => Boolean(id));

    await prisma.rolePermission.deleteMany({
      where: {
        roleId: role.id,
        permissionId: { notIn: targetPermIds },
      },
    });

    for (const permissionId of targetPermIds) {
      await prisma.rolePermission.upsert({
        where: { roleId_permissionId: { roleId: role.id, permissionId } },
        update: {},
        create: { roleId: role.id, permissionId },
      });
    }
  }

  return roleMap;
}

async function ensureDefaultFeeCategories() {
  console.log("==> [2/3] Verifying core fee schedule categories...");
  const categories = [
    { code: "NEW_MEMBERSHIP", name: "New Advocate Membership Fee", amount: 15000 },
    { code: "ANNUAL_MEMBERSHIP", name: "Annual Membership Subscription Fee", amount: 2500 },
    { code: "RENEWAL", name: "Membership Annual Renewal Fee", amount: 1200 },
    { code: "VEHICLE_PASS_CAR", name: "Four Wheeler Parking Pass Fee", amount: 1200 },
    { code: "VEHICLE_PASS_BIKE", name: "Two Wheeler Parking Pass Fee", amount: 500 },
    { code: "CLERK_REG", name: "Advocate Clerk Registration Fee", amount: 1000 },
    { code: "INTERN_REG", name: "Law Intern Registration Fee", amount: 500 },
    { code: "ID_CARD", name: "Bar Association Identity Card Fee", amount: 250 },
    { code: "OTHER", name: "Other Association Miscellaneous Fees", amount: 100 },
  ];

  for (const cat of categories) {
    const feeCat = await prisma.feeCategory.upsert({
      where: { code: cat.code },
      update: { name: cat.name },
      create: {
        code: cat.code,
        name: cat.name,
        description: `${cat.name} standard schedule`,
        isActive: true,
      },
    });

    const existingStruct = await prisma.feeStructure.findFirst({
      where: { feeCategoryId: feeCat.id, isActive: true },
    });

    if (!existingStruct) {
      await prisma.feeStructure.create({
        data: {
          feeCategoryId: feeCat.id,
          amount: cat.amount,
          currency: "INR",
          effectiveFrom: new Date(),
          isActive: true,
        },
      });
    }
  }

  // Ensure current year RenewalPeriod exists
  const currentYear = new Date().getFullYear();
  await prisma.renewalPeriod.upsert({
    where: { year: currentYear },
    update: {},
    create: {
      title: `Annual Membership Renewal ${currentYear}-${(currentYear + 1).toString().slice(-2)}`,
      year: currentYear,
      startDate: new Date(`${currentYear}-01-01T00:00:00Z`),
      dueDate: new Date(`${currentYear}-03-31T23:59:59Z`),
      gracePeriodEnd: new Date(`${currentYear}-04-30T23:59:59Z`),
      feeAmount: "1200.00",
      lateFeeAmount: "200.00",
      isActive: true,
      description: `Official annual subscription renewal window for advocate members (${currentYear}).`,
    },
  });
}

async function bootstrapSuperAdmin(roleMap: Map<string, string>) {
  console.log("==> [3/3] Provisioning Production Super Administrator account...");
  const cliArgs = parseArgs();

  const email = (cliArgs.email ?? process.env.SUPERADMIN_EMAIL ?? "").trim().toLowerCase();
  const name = (cliArgs.name ?? process.env.SUPERADMIN_NAME ?? "System Super Administrator").trim();
  const mobile = (cliArgs.mobile ?? process.env.SUPERADMIN_MOBILE ?? "").trim();
  let password = cliArgs.password ?? process.env.SUPERADMIN_PASSWORD;

  if (!email) {
    console.error("\n[ERROR] An email address is required to provision the initial Super Admin.");
    console.error("Usage: npm run db:bootstrap -- --email <admin-email> [--password <password>] [--name <name>] [--mobile <mobile>]");
    console.error("Or define environment variable: SUPERADMIN_EMAIL=admin@yourdomain.org\n");
    process.exit(1);
  }

  let autoGenerated = false;
  if (!password) {
    password = generateSecurePassword(22);
    autoGenerated = true;
  } else if (password.length < 10) {
    console.error("[ERROR] Password must be at least 10 characters long.");
    process.exit(1);
  }

  const superAdminRoleId = roleMap.get("SUPER_ADMIN");
  if (!superAdminRoleId) {
    throw new Error("SUPER_ADMIN role not found in database.");
  }

  const existingSuperAdmin = await prisma.user.findFirst({
    where: { email, deletedAt: null },
    include: { role: true },
  });

  const passwordHash = hashPassword(password);

  const user = await prisma.user.upsert({
    where: { email },
    update: {
      fullName: name,
      mobile: mobile || undefined,
      passwordHash,
      roleId: superAdminRoleId,
      status: "ACTIVE",
      emailVerifiedAt: new Date(),
    },
    create: {
      email,
      fullName: name,
      mobile: mobile || null,
      passwordHash,
      roleId: superAdminRoleId,
      status: "ACTIVE",
      emailVerifiedAt: new Date(),
      mobileVerifiedAt: mobile ? new Date() : null,
    },
  });

  await prisma.activityLog.create({
    data: {
      actorId: user.id,
      action: "PRODUCTION_SUPERADMIN_BOOTSTRAP",
      entityType: "User",
      entityId: user.id,
      details: {
        email: user.email,
        fullName: user.fullName,
        timestamp: new Date().toISOString(),
      },
    },
  });

  console.log("\n==================================================================");
  console.log("       PRODUCTION SUPER ADMINISTRATOR PROVISIONED SUCCESSFULLY    ");
  console.log("==================================================================");
  console.log(`Portal URL : /admin/login`);
  console.log(`User ID    : ${user.id}`);
  console.log(`Email      : ${user.email}`);
  console.log(`Full Name  : ${user.fullName}`);
  if (autoGenerated) {
    console.log(`Password   : ${password}`);
    console.log("------------------------------------------------------------------");
    console.log("IMPORTANT: Copy this generated password immediately. It is hashed");
    console.log("in the database and will NOT be displayed again.");
  } else {
    console.log(`Password   : [Configured via CLI / Environment Variable]`);
  }
  console.log("==================================================================\n");
}

async function main() {
  try {
    const roleMap = await syncRBAC();
    await ensureDefaultFeeCategories();
    await bootstrapSuperAdmin(roleMap);
  } catch (error) {
    console.error("Bootstrap failed with error:", error);
    process.exit(1);
  } finally {
    await prisma.$disconnect();
  }
}

void main();
