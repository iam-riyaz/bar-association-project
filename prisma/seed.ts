import { PrismaClient } from "@prisma/client";
import { hashPassword, generateOpaqueToken } from "../src/lib/auth/password";
import { ALL_PERMISSIONS, DEFAULT_ROLE_PERMISSIONS } from "../src/lib/auth/permissions";
import { ROLE_DISPLAY_NAMES, SYSTEM_ROLES } from "../src/lib/auth/constants";

const prisma = new PrismaClient();

async function main() {
  if (process.env.NODE_ENV === "production" && process.env.ALLOW_PROD_SEED !== "true") {
    console.error(
      "\n[SECURITY ALERT] Refusing to run development seed in PRODUCTION environment!\n" +
      "Development seed contains sample advocate records and known demo credentials.\n" +
      "To provision your production system safely, use: npm run db:bootstrap\n"
    );
    process.exit(1);
  }

  console.log("[seed] Syncing Bar Association RBAC roles, permissions & development accounts...");

  // 1. Upsert all granular permissions & clean up legacy superseded permission codes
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

  // 2. Upsert all system roles & sync default granular role permissions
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


  // 3. Upsert Development Staff & Member Users for all 11 Roles (preserves existing accounts!)
  const staffAccounts: {
    email: string;
    mobile: string;
    fullName: string;
    password: string;
    roleCode: (typeof SYSTEM_ROLES)[number];
  }[] = [
    {
      email: "superadmin@barassociation.example.org",
      mobile: "9000000001",
      fullName: "System Super Administrator",
      password: "Admin@12345",
      roleCode: "SUPER_ADMIN",
    },
    {
      email: "admin@barassociation.example.org",
      mobile: "9000000011",
      fullName: "Office Administrator (Dev)",
      password: "Admin@12345",
      roleCode: "ADMIN",
    },
    {
      email: "president@barassociation.example.org",
      mobile: "9000000012",
      fullName: "Association President (Dev)",
      password: "President@123",
      roleCode: "PRESIDENT",
    },
    {
      email: "secretary@barassociation.example.org",
      mobile: "9000000013",
      fullName: "General Secretary (Dev)",
      password: "Secretary@123",
      roleCode: "SECRETARY",
    },
    {
      email: "treasurer@barassociation.example.org",
      mobile: "9000000002",
      fullName: "Office Treasurer (Dev)",
      password: "Treasurer@123",
      roleCode: "TREASURER",
    },
    {
      email: "clerk@barassociation.example.org",
      mobile: "9000000003",
      fullName: "Membership Clerk (Dev)",
      password: "Clerk@12345",
      roleCode: "MEMBERSHIP_CLERK",
    },
    {
      email: "docofficer@barassociation.example.org",
      mobile: "9000000014",
      fullName: "Document Verification Officer (Dev)",
      password: "DocOfficer@123",
      roleCode: "DOCUMENT_VERIFICATION_OFFICER",
    },
    {
      email: "complaintofficer@barassociation.example.org",
      mobile: "9000000015",
      fullName: "Complaint Officer (Dev)",
      password: "Complaint@123",
      roleCode: "COMPLAINT_OFFICER",
    },
    {
      email: "electionofficer@barassociation.example.org",
      mobile: "9000000016",
      fullName: "Election Officer (Dev)",
      password: "Election@123",
      roleCode: "ELECTION_OFFICER",
    },
    {
      email: "contentmanager@barassociation.example.org",
      mobile: "9000000017",
      fullName: "Content Manager (Dev)",
      password: "Content@123",
      roleCode: "CONTENT_MANAGER",
    },
  ];

  let superAdminId = "";
  for (const acc of staffAccounts) {
    const user = await prisma.user.upsert({
      where: { email: acc.email },
      update: {},
      create: {
        email: acc.email,
        mobile: acc.mobile,
        fullName: acc.fullName,
        passwordHash: hashPassword(acc.password),
        roleId: roleMap.get(acc.roleCode)!,
        emailVerifiedAt: new Date(),
      },
    });
    if (acc.roleCode === "SUPER_ADMIN") {
      superAdminId = user.id;
    }
  }

  const memberUser1 = await prisma.user.upsert({
    where: { email: "advocate1@barassociation.example.org" },
    update: {},
    create: {
      email: "advocate1@barassociation.example.org",
      mobile: "9000000101",
      fullName: "Sample Advocate One",
      passwordHash: hashPassword("Member@12345"),
      roleId: roleMap.get("MEMBER")!,
      emailVerifiedAt: new Date(),
    },
  });

  const memberUser2 = await prisma.user.upsert({
    where: { email: "advocate2@barassociation.example.org" },
    update: {},
    create: {
      email: "advocate2@barassociation.example.org",
      mobile: "9000000102",
      fullName: "Sample Advocate Two",
      passwordHash: hashPassword("Member@12345"),
      roleId: roleMap.get("MEMBER")!,
      emailVerifiedAt: new Date(),
    },
  });

  // 4. Seed Membership Categories
  const categories = [
    { code: "ORDINARY", name: "Ordinary Member", durationMonths: 12, isVotingEligible: true },
    { code: "LIFE", name: "Life Member", durationMonths: null, isVotingEligible: true },
    { code: "SENIOR", name: "Senior Advocate", durationMonths: 12, isVotingEligible: true },
    { code: "ASSOCIATE", name: "Associate Member", durationMonths: 12, isVotingEligible: false },
    { code: "HONORARY", name: "Honorary Member", durationMonths: null, isVotingEligible: false },
  ];
  const categoryMap = new Map<string, string>();
  for (const cat of categories) {
    const rec = await prisma.membershipCategory.upsert({
      where: { code: cat.code },
      update: { name: cat.name, durationMonths: cat.durationMonths, isVotingEligible: cat.isVotingEligible },
      create: cat,
    });
    categoryMap.set(cat.code, rec.id);
  }

  // 5. Seed Fee Categories & Structures
  const feeCategories = [
    { code: "NEW_MEMBERSHIP", name: "New Membership Fee", amount: "2500.00" },
    { code: "ANNUAL_MEMBERSHIP", name: "Annual Membership Subscription", amount: "1200.00" },
    { code: "RENEWAL", name: "Membership Renewal Fee", amount: "1200.00" },
    { code: "ID_CARD", name: "Digital & Physical ID Card Fee", amount: "250.00" },
    { code: "VEHICLE_PASS", name: "Court Campus Vehicle Pass Fee", amount: "300.00" },
    { code: "CLERK_REG", name: "Advocate Clerk (Munshi) Registration", amount: "500.00" },
    { code: "INTERN_REG", name: "Law Intern Registration", amount: "200.00" },
    { code: "OTHER", name: "Miscellaneous Association Fee", amount: "100.00" },
  ];

  for (const fc of feeCategories) {
    const feeCat = await prisma.feeCategory.upsert({
      where: { code: fc.code },
      update: { name: fc.name },
      create: { code: fc.code, name: fc.name, description: `${fc.name} schedule` },
    });
    const existingStruct = await prisma.feeStructure.findFirst({
      where: { feeCategoryId: feeCat.id, isActive: true },
    });
    if (!existingStruct) {
      await prisma.feeStructure.create({
        data: {
          feeCategoryId: feeCat.id,
          amount: fc.amount,
          currency: "INR",
          effectiveFrom: new Date("2026-04-01T00:00:00Z"),
          isActive: true,
        },
      });
    }
  }


  // 5b. Seed Renewal Period for current year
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

  // 6. Seed Sample Non-Personal Members, Histories & QR ID Cards
  const nextYear = new Date(Date.now() + 365 * 24 * 60 * 60 * 1000);
  const lastYear = new Date(Date.now() - 90 * 24 * 60 * 60 * 1000);

  const member1 = await prisma.member.upsert({
    where: { membershipNumber: "BA-2026-0001" },
    update: {},
    create: {
      userId: memberUser1.id,
      membershipNumber: "BA-2026-0001",
      enrollmentNumber: "UP/00001/2012",
      enrollmentDate: new Date("2012-07-15"),
      stateBarCouncil: "Bar Council of Uttar Pradesh",
      copNumber: "COP/UP/2012/0001",
      categoryId: categoryMap.get("LIFE")!,
      fullName: "Sample Advocate One",
      fatherOrSpouseName: "Sample Guardian One",
      email: "advocate1@barassociation.example.org",
      mobile: "9000000101",
      residentialAddress: "101 Civil Lines, Sample City",
      chamberAddress: "Chamber 12, District Court Complex",
      status: "ACTIVE",
      validUntil: nextYear,
    },
  });

  const member2 = await prisma.member.upsert({
    where: { membershipNumber: "BA-2026-0002" },
    update: {},
    create: {
      userId: memberUser2.id,
      membershipNumber: "BA-2026-0002",
      enrollmentNumber: "UP/00002/2016",
      enrollmentDate: new Date("2016-08-20"),
      stateBarCouncil: "Bar Council of Uttar Pradesh",
      copNumber: "COP/UP/2016/0002",
      categoryId: categoryMap.get("ORDINARY")!,
      fullName: "Sample Advocate Two",
      fatherOrSpouseName: "Sample Guardian Two",
      email: "advocate2@barassociation.example.org",
      mobile: "9000000102",
      residentialAddress: "202 Secretariat Road, Sample City",
      chamberAddress: "Chamber 24, District Court Complex",
      status: "ACTIVE",
      validUntil: nextYear,
    },
  });

  await prisma.member.upsert({
    where: { membershipNumber: "BA-2026-0003" },
    update: {},
    create: {
      membershipNumber: "BA-2026-0003",
      enrollmentNumber: "UP/00003/2019",
      enrollmentDate: new Date("2019-03-10"),
      stateBarCouncil: "Bar Council of Uttar Pradesh",
      copNumber: "COP/UP/2019/0003",
      categoryId: categoryMap.get("ORDINARY")!,
      fullName: "Sample Advocate Three",
      email: "advocate3@barassociation.example.org",
      mobile: "9000000103",
      chamberAddress: "Chamber 45, District Court Complex",
      status: "EXPIRED",
      validUntil: lastYear,
    },
  });

  for (const m of [member1, member2]) {
    const existingCard = await prisma.membershipIdCard.findFirst({ where: { memberId: m.id } });
    if (!existingCard) {
      await prisma.membershipIdCard.create({
        data: {
          memberId: m.id,
          cardNumber: `ID-${m.membershipNumber}`,
          verificationToken: generateOpaqueToken(24),
          validUntil: m.validUntil,
          status: "ACTIVE",
          issuedById: superAdminId,
        },
      });
    }
  }


  console.log("[seed] RBAC sync and development accounts completed cleanly.");
}

main()
  .catch((error) => {
    console.error("[seed] Failed:", error);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
