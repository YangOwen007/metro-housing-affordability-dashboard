import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync, mkdtempSync, writeFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import runtime from "../.test-build/lib/runtime-config.js";
import analytics from "../.test-build/lib/dashboard-data.js";
import { validateDataset } from "../scripts/validate_dataset.mjs";
import { loadProjectEnv } from "../scripts/env-utils.mjs";
import filtering from "../.test-build/lib/dashboard-filters.js";
import csv from "../.test-build/lib/dashboard-csv.js";

const dataset = JSON.parse(readFileSync("data/processed/housing_dashboard_sample.json", "utf8"));

// These cases protect storage policy: file mode must never touch an optional database.
test("file bypasses database; database fails closed; auto falls back", async () => {
  let calls = 0;
  const file = async () => dataset;
  const broken = async () => { calls++; throw new Error("unavailable"); };
  assert.equal((await runtime.resolveSource("file", file, broken)).resolvedSource, "file");
  assert.equal(calls, 0);
  await assert.rejects(runtime.resolveSource("database", file, broken));
  assert.equal((await runtime.resolveSource("auto", file, broken)).resolvedSource, "file");
  assert.equal((await runtime.resolveSource("database", file, file)).resolvedSource, "database");
});
test("mode typos fail and unset mode defaults to file", () => {
  assert.equal(runtime.getDataSourceMode(""), "file");
  assert.throws(() => runtime.getDataSourceMode("databsae"));
});

// Malformed data must fail before any database mutation or API serialization.
test("committed data validates; duplicates, sentinels, orphan rows and bad ratios fail", () => {
  validateDataset(dataset);
  for (const mutate of [
    (d) => d.observations.push(d.observations[0]),
    (d) => { d.observations[0].medianIncome = 0; },
    (d) => { d.observations[0].medianRent = -666666666; },
    (d) => { d.observations[0].vacancyRate = 101; },
    (d) => { d.observations[0].regionId = "unknown"; },
    (d) => { d.observations[0].affordabilityPressure = 99; },
    (d) => { d.observations = []; }
  ]) {
    const invalid = structuredClone(dataset);
    mutate(invalid);
    assert.throws(() => validateDataset(invalid));
  }
});
test("year boundaries use UTC and comparison filters do not mutate observations", () => {
  const before = structuredClone(dataset);
  assert.deepEqual(analytics.getAvailableYears(dataset), [2021, 2022, 2023, 2024, 2025]);
  const series = analytics.buildComparisonSeries(dataset, [dataset.regions[0].id], 2022, 2023, "medianRent");
  assert.deepEqual(series.map((row) => row.year), ["2022", "2023"]);
  assert.equal(analytics.getLatestObservationInRange(dataset, dataset.regions[0].id, 2021, 2021).date.slice(0, 4), "2021");
  assert.deepEqual(dataset, before);
  assert.equal(analytics.getMetricChange(dataset, "missing", "medianRent"), null);
});
test("filtered insight winner uses percentage growth rather than absolute dollars", () => {
  const regions = dataset.regions.slice(0, 2);
  const observation = dataset.observations[0];
  const records = regions.flatMap((region, index) => [
    { ...observation, regionId: region.id, date: "2021-01-01T00:00:00.000Z", medianIncome: index ? 200 : 50 },
    { ...observation, regionId: region.id, date: "2024-01-01T00:00:00.000Z", medianIncome: index ? 240 : 75 }
  ]);
  assert.match(analytics.buildInsights(regions, records)[1].title, new RegExp(regions[0].name));
  assert.deepEqual(analytics.buildInsights([], []), []);
  assert.equal(analytics.buildInsights(regions, records.filter((record) => record.date.startsWith("2024"))).length, 2);
});
test("local env overrides base env; explicit shell values including empty strings win", () => {
  const directory = mkdtempSync(path.join(tmpdir(), "dashboard-env-"));
  const key = "DASHBOARD_TEST_SETTING";
  try {
    writeFileSync(path.join(directory, ".env"), `${key}=base`);
    writeFileSync(path.join(directory, ".env.local"), `${key}=local`);
    delete process.env[key];
    loadProjectEnv(directory);
    assert.equal(process.env[key], "local");
    process.env[key] = "";
    loadProjectEnv(directory);
    assert.equal(process.env[key], "");
  } finally {
    delete process.env[key];
    rmSync(directory, { recursive: true });
  }
});

// Shared links are an input boundary used by the HTML page and public CSV route.
test("filters round-trip, reject duplicates, invalid identifiers and reversed windows", () => {
  const filters = filtering.parseDashboardFilters(new URLSearchParams("metro=seattle-wa&compare=seattle-wa,boston-ma&metric=medianIncome&from=2022&to=2025&view=indexed"), dataset);
  assert.deepEqual(filtering.parseDashboardFilters(filtering.serializeFilters(filters), dataset), filters);
  for (const query of ["from=2025&to=2021", "compare=missing", "compare=austin-tx,austin-tx", "metric=DROP", "from=2022.5", "view=unknown", "from=2022&from=2023", "compare=austin-tx,miami-fl,seattle-wa"]) {
    assert.throws(() => filtering.parseDashboardFilters(new URLSearchParams(query), dataset), filtering.InvalidFilterError);
  }
});
test("CSV export contains only selected metros/years, all metrics, and neutralizes formula labels", () => {
  const filters = filtering.parseDashboardFilters(new URLSearchParams("compare=austin-tx,boston-ma&from=2023&to=2024"), dataset);
  const text = csv.exportDashboardCsv(dataset, filters);
  assert.equal(text.trim().split("\r\n").length, 5);
  assert.ok(text.includes('"Austin"'));
  assert.ok(text.includes('"Boston"'));
  assert.ok(!text.includes('"Miami"'));
  assert.ok(text.includes('"total_vacancy_percent"'));
  assert.equal(csv.csvCell('a,"b"'), '"a,""b"""');
  assert.equal(csv.csvCell("=SUM(A1)"), '"\'=SUM(A1)"');
  assert.equal(csv.csvCell(-3), '"-3"');
});
test("indexed series starts at 100; growth gaps use matching endpoints and percentage points", () => {
  const region = dataset.regions[0];
  const series = analytics.buildComparisonSeries(dataset, [region.id], 2021, 2025, "medianRent", "indexed");
  assert.equal(series[0][region.id], 100);
  const growth = analytics.buildGrowthComparison(dataset, 2021, 2025);
  assert.equal(growth.length, 12);
  assert.ok(growth.every((row) => Math.abs(row.gap - (row.rentGrowth - row.incomeGrowth)) < 1e-9));
  assert.deepEqual(analytics.buildGrowthComparison(dataset, 2025, 2025), []);
  const incomplete = structuredClone(dataset);
  incomplete.observations = incomplete.observations.filter((row) => !(row.regionId === region.id && row.date.startsWith("2021")));
  assert.ok(!analytics.buildGrowthComparison(incomplete, 2021, 2025).some((row) => row.region.id === region.id));
  assert.throws(() => validateDataset(incomplete));
});
