export type TestStatus = "PASSED" | "FAILED" | "SKIPPED" | "BLOCKED";

export interface TestRecord {
  id: number;
  category: string;
  name: string;
  status: TestStatus;
  durationMs: number;
  error: string | null;
  detail: string;
}

export interface CategorySummary {
  total: number;
  passed: number;
  failed: number;
  skipped: number;
  blocked: number;
}

export interface TestSuiteSummary {
  suiteName: string;
  total: number;
  passed: number;
  failed: number;
  skipped: number;
  blocked: number;
  totalDurationMs: number;
  categories: Record<string, CategorySummary>;
  tests: TestRecord[];
}

export class TestReporter {
  public suiteName: string;
  public startTime: number;
  public tests: TestRecord[];
  public currentCategory: string;

  constructor(suiteName = "BAMS Comprehensive Test Suite") {
    this.suiteName = suiteName;
    this.startTime = Date.now();
    this.tests = [];
    this.currentCategory = "General";
  }

  setCategory(category: string): void {
    this.currentCategory = category;
  }

  record(params: {
    name: string;
    category?: string;
    status: TestStatus;
    durationMs?: number;
    error?: string | null;
    detail?: string;
  }): TestRecord {
    const item: TestRecord = {
      id: this.tests.length + 1,
      category: params.category || this.currentCategory,
      name: params.name,
      status: params.status,
      durationMs: params.durationMs || 0,
      error: params.error || null,
      detail: params.detail || "",
    };
    this.tests.push(item);

    const statusIcons: Record<TestStatus, string> = {
      PASSED: "✓ [PASS]",
      FAILED: "✗ [FAIL]",
      SKIPPED: "○ [SKIP]",
      BLOCKED: "⊘ [BLOCK]",
    };

    const icon = statusIcons[item.status] || item.status;
    const durStr = item.durationMs > 0 ? ` (${item.durationMs}ms)` : "";
    const detailStr = item.detail ? ` — ${item.detail}` : "";
    const errStr = item.error ? `\n    Error: ${item.error}` : "";

    console.log(`  ${icon} ${item.name}${durStr}${detailStr}${errStr}`);
    return item;
  }

  async runTest(
    name: string,
    fn: () => Promise<void> | void,
    options: { category?: string; skipReason?: string; blockedReason?: string } = {}
  ): Promise<TestRecord> {
    const cat = options.category || this.currentCategory;
    if (options.skipReason) {
      return this.record({ name, category: cat, status: "SKIPPED", detail: options.skipReason });
    }
    if (options.blockedReason) {
      return this.record({ name, category: cat, status: "BLOCKED", detail: options.blockedReason });
    }

    const start = Date.now();
    try {
      await fn();
      const durationMs = Date.now() - start;
      return this.record({ name, category: cat, status: "PASSED", durationMs });
    } catch (err) {
      const durationMs = Date.now() - start;
      const errMsg = err instanceof Error ? err.message : String(err);
      return this.record({ name, category: cat, status: "FAILED", durationMs, error: errMsg });
    }
  }

  assert(name: string, condition: boolean, errorMsg = "Assertion failed"): TestRecord {
    if (condition) {
      return this.record({ name, status: "PASSED" });
    } else {
      return this.record({ name, status: "FAILED", error: errorMsg });
    }
  }

  getSummary(): TestSuiteSummary {
    const total = this.tests.length;
    const passed = this.tests.filter((t) => t.status === "PASSED").length;
    const failed = this.tests.filter((t) => t.status === "FAILED").length;
    const skipped = this.tests.filter((t) => t.status === "SKIPPED").length;
    const blocked = this.tests.filter((t) => t.status === "BLOCKED").length;
    const totalDurationMs = Date.now() - this.startTime;

    const categories: Record<string, CategorySummary> = {};
    for (const test of this.tests) {
      if (!categories[test.category]) {
        categories[test.category] = { total: 0, passed: 0, failed: 0, skipped: 0, blocked: 0 };
      }
      categories[test.category].total++;
      if (test.status === "PASSED") categories[test.category].passed++;
      if (test.status === "FAILED") categories[test.category].failed++;
      if (test.status === "SKIPPED") categories[test.category].skipped++;
      if (test.status === "BLOCKED") categories[test.category].blocked++;
    }

    return {
      suiteName: this.suiteName,
      total,
      passed,
      failed,
      skipped,
      blocked,
      totalDurationMs,
      categories,
      tests: this.tests,
    };
  }

  printSummary(): TestSuiteSummary {
    const s = this.getSummary();
    console.log("\n" + "=".repeat(80));
    console.log(`                ${s.suiteName.toUpperCase()} SUMMARY                 `);
    console.log("=".repeat(80));
    console.log(`  Total Executed Tests : ${s.total}`);
    console.log(`  ✓ Passed             : ${s.passed}`);
    console.log(`  ✗ Failed             : ${s.failed}`);
    console.log(`  ○ Skipped            : ${s.skipped}`);
    console.log(`  ⊘ Blocked            : ${s.blocked}`);
    console.log(`  Total Duration       : ${(s.totalDurationMs / 1000).toFixed(2)}s`);
    console.log("-".repeat(80));
    console.log("  Category Breakdown:");
    for (const [cat, counts] of Object.entries(s.categories)) {
      console.log(
        `    - ${cat.padEnd(30)} | Total: ${String(counts.total).padStart(3)} | Pass: ${String(counts.passed).padStart(3)} | Fail: ${String(counts.failed).padStart(2)} | Skip: ${String(counts.skipped).padStart(2)} | Block: ${String(counts.blocked).padStart(2)}`
      );
    }
    console.log("=".repeat(80) + "\n");
    return s;
  }
}
