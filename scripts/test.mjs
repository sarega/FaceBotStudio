import { spawnSync } from "node:child_process";
import { globSync } from "node:fs";

const mode = process.argv[2] ?? "all";
const flags = process.argv.slice(3);
if (!["all", "unit", "integration", "postgres"].includes(mode) ||
  flags.some(flag => flag !== "--coverage")) {
  console.error("Usage: node scripts/test.mjs [all|unit|integration|postgres] [--coverage]");
  process.exit(1);
}

const postgresFixtures = {
  PAID_TEST_POSTGRES_URL: "paid_registration_test",
  PAID_TEST_POSTGRES_FRESH_URL: "paid_registration_fresh_test",
  STAFF_TEST_POSTGRES_URL: "staff_email_test",
  ADAPTER_PARITY_POSTGRES_URL: "adapter_parity_test",
};
const postgresTests = [
  "backend/db/adapterParity.test.ts",
  "backend/db/paidRegistrationPostgres.test.ts",
  "backend/db/staffEmail.test.ts",
];
const browserTests = [
  "backend/eventDescriptionHtml.test.ts",
  "backend/organizerSelection.test.ts",
];
const isIntegration = file => file.startsWith("backend/db/") || browserTests.includes(file);
const files = globSync(["backend/**/*.test.ts", "src/**/*.test.ts"])
  .map(file => file.replaceAll("\\", "/"))
  .sort()
  .filter(file => mode === "all" ||
    (mode === "unit" && !isIntegration(file)) ||
    (mode === "integration" && isIntegration(file)) ||
    (mode === "postgres" && postgresTests.includes(file)));
if (!files.length) throw new Error("No regression tests found");

const env = Object.fromEntries([
  "PATH", "SystemRoot", "TEMP", "TMP", "TMPDIR",
  "PUPPETEER_EXECUTABLE_PATH", "PUPPETEER_CACHE_DIR",
].filter(key => process.env[key]).map(key => [key, process.env[key]]));
env.TZ = "Asia/Bangkok";

if (mode === "postgres") {
  for (const [key, database] of Object.entries(postgresFixtures)) {
    let url;
    try { url = new URL(process.env[key]); } catch {}
    if (!url || !["postgres:", "postgresql:"].includes(url.protocol) ||
      !["127.0.0.1", "[::1]", "localhost"].includes(url.hostname) ||
      url.pathname !== `/${database}` || url.search) {
      console.error(`${key} must point to the disposable loopback database ${database}`);
      process.exit(1);
    }
    env[key] = url.href;
  }
} else if (mode !== "unit") {
  console.log("PostgreSQL fixture tests skip in this run. Use npm run test:postgres with disposable databases.");
}

const coverage = flags.includes("--coverage")
  ? ["--experimental-test-coverage", "--test-coverage-exclude=**/*.test.ts"]
  : [];
const result = spawnSync(process.execPath, [
  "--import", "tsx", "--test", ...coverage, ...files,
], { stdio: "inherit", env });
if (result.error) throw result.error;
process.exitCode = result.status ?? 1;
