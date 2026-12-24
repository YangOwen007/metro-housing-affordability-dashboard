import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { spawnSync } from "node:child_process";
import { readFileSync } from "node:fs";
import { PrismaClient } from "@prisma/client";
import { loadProjectEnv } from "../scripts/env-utils.mjs";

loadProjectEnv();
if (!process.env.DATABASE_URL) throw new Error("DATABASE_URL required for isolated database tests.");
// Only the temporary schema is mutated; existing application tables remain untouched.
const schema = `review_test_${randomUUID().replaceAll("-", "")}`;
const url = new URL(process.env.DATABASE_URL);
url.searchParams.set("schema", schema);
url.searchParams.set("connect_timeout", "5");
url.searchParams.set("pool_timeout", "5");
const env = { ...process.env, DATABASE_URL: url.toString() };
const prisma = new PrismaClient({ datasourceUrl: url.toString(), log: [] });
function run(args) {
  const result = spawnSync(process.execPath, args, { env, encoding: "utf8", timeout: 60000 });
  // Capture child output rather than logging connection details on errors.
  assert.equal(result.status, 0, `Database test command failed: ${args[0]}`);
}
try {
  await prisma.$executeRawUnsafe(`CREATE SCHEMA "${schema}"`);
  run(["node_modules/prisma/build/index.js", "migrate", "deploy"]);
  run(["scripts/import_dashboard_to_db.mjs"]);
  run(["scripts/import_dashboard_to_db.mjs"]);
  const dataset = JSON.parse(readFileSync("data/processed/housing_dashboard_sample.json", "utf8"));
  assert.equal(await prisma.region.count(), dataset.regions.length);
  assert.equal(await prisma.metricObservation.count(), dataset.observations.length);
  assert.equal(await prisma.refreshRun.count({ where: { runStatus: "success" } }), 2);
  // Execute the committed SQL and compare it against independent JavaScript arithmetic.
  const growth = await prisma.$queryRawUnsafe(readFileSync("sql/annual_growth.sql", "utf8"));
  assert.equal(growth.length, dataset.observations.length);
  for (const row of growth) {
    const current = dataset.observations.find((value) => value.regionId === row.region_id && Number(value.date.slice(0, 4)) === row.year);
    const previous = dataset.observations.find((value) => value.regionId === row.region_id && Number(value.date.slice(0, 4)) === row.year - 1);
    if (!previous) assert.equal(row.growth_gap_pp, null);
    else assert.ok(Math.abs(row.growth_gap_pp - ((current.medianRent / previous.medianRent) - (current.medianIncome / previous.medianIncome)) * 100) < 1e-8);
  }
  console.log(`PASS Isolated migration, idempotent imports and SQL growth analysis: ${dataset.regions.length} metros, ${dataset.observations.length} records.`);
} catch {
  console.error("FAIL Isolated database verification; check database access, migrations and import commands.");
  process.exitCode = 1;
} finally {
  // The generated identifier contains only letters, digits and underscores.
  await prisma.$executeRawUnsafe(`DROP SCHEMA IF EXISTS "${schema}" CASCADE`).catch(() => {});
  await prisma.$disconnect();
}
