import test from "node:test";
import assert from "node:assert/strict";
import { mkdtempSync, mkdirSync, writeFileSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { spawnSync } from "node:child_process";

const generator = path.resolve("scripts/generate_notices.mjs");
const projectLicense = readFileSync("LICENSE", "utf8");

// Isolated fixtures verify attribution delivery without relying on a machine's package store.
function fixture(run) {
  const root = mkdtempSync(path.join(tmpdir(), "dashboard-notices-"));
  const put = (name, contents) => {
    const file = path.join(root, name);
    mkdirSync(path.dirname(file), { recursive: true });
    writeFileSync(file, contents);
  };
  try {
    put("package.json", JSON.stringify({ dependencies: { demo: "1.0.0" } }));
    put("pnpm-lock.yaml", "lockfileVersion: '9.0'\n\npackages:\n  demo@1.0.0:\n    resolution: {}\n\nsnapshots:\n  demo@1.0.0: {}\n");
    put("LICENSE", projectLicense);
    put("DATA_SOURCES.md", "Test data provenance.");
    put("node_modules/.pnpm/demo@1.0.0/node_modules/demo/package.json", JSON.stringify({ name: "demo", version: "1.0.0", license: "MIT" }));
    run(root, put);
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
}
test("notices preserve license text and nested notices, exclude unlocked packages, and copy project/data text", () => fixture((root, put) => {
  const directory = "node_modules/.pnpm/demo@1.0.0/node_modules/demo/";
  put(`${directory}LICENSE`, projectLicense);
  put(`${directory}vendor/library/NOTICE`, "Original nested attribution.");
  put("node_modules/.pnpm/unlocked@1.0.0/node_modules/unlocked/package.json", JSON.stringify({ name: "unlocked", version: "1.0.0", license: "MIT" }));
  const result = spawnSync(process.execPath, [generator], { cwd: root, encoding: "utf8" });
  assert.equal(result.status, 0, result.stderr);
  const output = readFileSync(path.join(root, "public/legal/third-party-notices.txt"), "utf8");
  assert.ok(output.includes(projectLicense.trimEnd()));
  assert.match(output, /Original nested attribution/);
  assert.doesNotMatch(output, /unlocked@/);
  assert.equal(readFileSync(path.join(root, "public/legal/project-license.txt"), "utf8"), projectLicense);
  assert.equal(readFileSync(path.join(root, "public/legal/data-sources.txt"), "utf8"), "Test data provenance.");
}));
test("canonical fallback retains supplied attribution and fails when the fallback text is absent", () => fixture((root, put) => {
  const directory = "node_modules/.pnpm/demo@1.0.0/node_modules/demo/";
  put(`${directory}README.md`, "Copyright (c) Example Author. Released under MIT.");
  const missing = spawnSync(process.execPath, [generator], { cwd: root, encoding: "utf8" });
  assert.notEqual(missing.status, 0);
  assert.match(missing.stderr, /Missing supplemental license/);
  put("licenses/MIT.txt", projectLicense);
  const result = spawnSync(process.execPath, [generator], { cwd: root, encoding: "utf8" });
  assert.equal(result.status, 0, result.stderr);
  const output = readFileSync(path.join(root, "public/legal/third-party-notices.txt"), "utf8");
  assert.match(output, /Copyright \(c\) Example Author/);
  assert.ok(output.includes(projectLicense.trimEnd()));
}));
