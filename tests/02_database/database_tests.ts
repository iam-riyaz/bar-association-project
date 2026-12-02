import assert from "node:assert/strict";
import { PrismaClient, Prisma } from "@prisma/client";
import { randomSuffix } from "../helpers/fixtures";
import { TestReporter } from "../helpers/reporter";

const prisma = new PrismaClient();

export async function runDatabaseTests(reporter = new TestReporter("Database Test Suite")) {
  reporter.setCategory("Database: Connectivity & Schema Models");

  // 1. Connection check
  await reporter.runTest("Prisma connects to live PostgreSQL database", async () => {
    const result = await prisma.$queryRaw<Array<{ ok: number }>>`SELECT 1 as ok`;
    assert.equal(result[0]?.ok, 1, "Database query should return 1");
  });

  // 2. Core Model Insertion & Foreign Key Validation
  await reporter.runTest("Create Category, User, and Member with proper relations", async () => {
    const suffix = randomSuffix();
    const role = await prisma.role.findFirst({ where: { code: "MEMBER" } });
    assert.ok(role, "Member role should exist in DB");

    const category = await prisma.membershipCategory.findFirst({ where: { code: "ORDINARY" } });
    assert.ok(category, "Ordinary membership category should exist in DB");

    // Insert user
    const user = await prisma.user.create({
      data: {
        email: `db.test.${suffix}@testbarassociation.org`,
        mobile: `98${suffix.slice(-8)}`,
        fullName: `DB Test Member ${suffix}`,
        passwordHash: "salt:dummy_key_hash",
        roleId: role.id,
      },
    });
    assert.ok(user.id, "User must have a generated ID");

    // Insert member referencing user and category
    const member = await prisma.member.create({
      data: {
        userId: user.id,
        categoryId: category.id,
        membershipNumber: `BA-DB-${suffix}`,
        enrollmentNumber: `BC/DEL/DB/${suffix}`,
        enrollmentDate: new Date("2021-01-15T00:00:00Z"),
        stateBarCouncil: "Delhi",
        fullName: user.fullName,
        email: user.email,
        mobile: user.mobile ?? "9800000000",
        residentialAddress: "123 Court Lane",
        status: "ACTIVE",
        validUntil: new Date("2027-12-31"),
      },
    });

    assert.equal(member.userId, user.id, "Member userId foreign key must match");
    assert.equal(member.categoryId, category.id, "Member categoryId foreign key must match");

    // Query with relations
    const fetched = await prisma.member.findUnique({
      where: { id: member.id },
      include: { user: true, category: true },
    });
    assert.equal(fetched?.user?.email, user.email);
    assert.equal(fetched?.category.code, "ORDINARY");
  });

  // 3. Unique Constraints (Success & Failure Scenarios)
  reporter.setCategory("Database: Constraints & Data Integrity");

  await reporter.runTest("Enforce unique constraint on User email (duplicate throws P2002)", async () => {
    const suffix = randomSuffix();
    const role = await prisma.role.findFirst({ where: { code: "MEMBER" } });

    await prisma.user.create({
      data: {
        email: `unique.email.${suffix}@testbar.org`,
        mobile: `91${suffix.slice(-8)}`,
        fullName: "First User",
        passwordHash: "hash",
        roleId: role!.id,
      },
    });

    let duplicateFailed = false;
    try {
      await prisma.user.create({
        data: {
          email: `unique.email.${suffix}@testbar.org`, // duplicate
          mobile: `92${suffix.slice(-8)}`,
          fullName: "Second User",
          passwordHash: "hash",
          roleId: role!.id,
        },
      });
    } catch (err) {
      if (err instanceof Prisma.PrismaClientKnownRequestError && err.code === "P2002") {
        duplicateFailed = true;
      }
    }
    assert.ok(duplicateFailed, "Inserting duplicate user email must throw Prisma P2002 unique constraint error");
  });

  await reporter.runTest("Enforce foreign key constraint (referencing non-existent roleId throws P2003)", async () => {
    let fkFailed = false;
    try {
      await prisma.user.create({
        data: {
          email: `nonexistent.role.${randomSuffix()}@testbar.org`,
          mobile: `93${randomSuffix().slice(-8)}`,
          fullName: "Bad FK User",
          passwordHash: "hash",
          roleId: "00000000-0000-0000-0000-000000000000", // invalid non-existent UUID
        },
      });
    } catch (err) {
      if (err instanceof Prisma.PrismaClientKnownRequestError && err.code === "P2003") {
        fkFailed = true;
      }
    }
    assert.ok(fkFailed, "Referencing non-existent roleId must trigger P2003 foreign key violation");
  });

  // 4. Soft Delete Handling
  reporter.setCategory("Database: Soft Delete Invariants");

  await reporter.runTest("Soft-deleted records set deletedAt and are excluded from active findFirst/findMany", async () => {
    const suffix = randomSuffix();
    const role = await prisma.role.findFirst({ where: { code: "MEMBER" } });

    const user = await prisma.user.create({
      data: {
        email: `softdelete.${suffix}@testbar.org`,
        mobile: `94${suffix.slice(-8)}`,
        fullName: "To Be Soft Deleted",
        passwordHash: "hash",
        roleId: role!.id,
      },
    });

    // Soft delete user
    const deleted = await prisma.user.update({
      where: { id: user.id },
      data: { deletedAt: new Date() },
    });
    assert.ok(deleted.deletedAt !== null, "deletedAt must be populated");

    // Standard business query filters deletedAt: null
    const activeQuery = await prisma.user.findFirst({
      where: { id: user.id, deletedAt: null },
    });
    assert.equal(activeQuery, null, "Active query must not return soft-deleted user");

    // Audit query can still locate soft-deleted record
    const auditQuery = await prisma.user.findUnique({
      where: { id: user.id },
    });
    assert.ok(auditQuery !== null, "Audit query must locate record with deletedAt timestamp for forensics");
  });

  // 5. Composite Index Query Performance
  reporter.setCategory("Database: Indexing & Query Execution");

  await reporter.runTest("Query on Member composite index (showInPublicDirectory, status, deletedAt) executes cleanly", async () => {
    const members = await prisma.member.findMany({
      where: {
        showInPublicDirectory: true,
        status: "ACTIVE",
        deletedAt: null,
      },
      take: 5,
    });
    assert.ok(Array.isArray(members), "Composite indexed query must return array without error");
  });

  await reporter.runTest("Query on Payment composite index (status, paidAt) executes cleanly", async () => {
    const payments = await prisma.payment.findMany({
      where: {
        status: "CAPTURED",
        paidAt: { gte: new Date("2026-01-01") },
      },
      take: 5,
    });
    assert.ok(Array.isArray(payments), "Payment composite index query must succeed");
  });

  return reporter;
}

if (process.argv[1]?.endsWith("database_tests.ts") || process.argv[1]?.endsWith("database_tests.mjs")) {
  runDatabaseTests().then((rep) => rep.printSummary()).finally(() => prisma.$disconnect());
}
