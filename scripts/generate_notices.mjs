import { readFileSync, readdirSync, existsSync, mkdirSync, writeFileSync, copyFileSync } from "node:fs";
import path from "node:path";

const root = process.cwd();
const read = (file) => readFileSync(file, "utf8").replaceAll("\r\n", "\n").trimEnd();
const lock = read(path.join(root, "pnpm-lock.yaml"));

// The pinned pnpm v9 lock format has a flat package-key section. Reject format drift.
if (!lock.startsWith("lockfileVersion: '9.0'")) throw new Error("Review notice generation for this lockfile format.");
const start = lock.indexOf("\npackages:\n");
const end = lock.indexOf("\nsnapshots:\n");
if (start < 0 || end < start) throw new Error("Cannot locate locked package inventory.");
const locked = new Set([...lock.slice(start, end).matchAll(/^ {2}(?:'([^']+)'|([^:\s]+)):\s*$/gm)].map((match) => match[1] ?? match[2]));
const packages = new Map();

// Inventory the installed platform only; do not fetch packages or run their code.
function collectPackages(directory) {
  for (const entry of readdirSync(directory, { withFileTypes: true })) {
    if (entry.name.startsWith(".")) continue;
    const packageDirectory = path.join(directory, entry.name);
    if (entry.name.startsWith("@") && entry.isDirectory()) {
      collectPackages(packageDirectory);
      continue;
    }
    const manifestPath = path.join(packageDirectory, "package.json");
    if (!existsSync(manifestPath)) continue;
    const manifest = JSON.parse(read(manifestPath));
    const key = `${manifest.name}@${manifest.version}`;
    if (locked.has(key) && !packages.has(key)) packages.set(key, { manifest, directory: packageDirectory });
  }
}
for (const entry of readdirSync(path.join(root, "node_modules/.pnpm"), { withFileTypes: true })) {
  const directory = path.join(root, "node_modules/.pnpm", entry.name, "node_modules");
  if (entry.isDirectory() && existsSync(directory)) collectPackages(directory);
}
const manifest = JSON.parse(read(path.join(root, "package.json")));
for (const name of Object.keys({ ...manifest.dependencies, ...manifest.devDependencies })) {
  if (![...packages.values()].some((pkg) => pkg.manifest.name === name)) throw new Error(`Missing installed direct dependency: ${name}`);
}

// Include vendored license trees (notably Next and Victory), but never follow nested dependencies.
function licenseFiles(directory, relative = "") {
  const files = [];
  for (const entry of readdirSync(path.join(directory, relative), { withFileTypes: true })) {
    if (entry.isSymbolicLink() || entry.name === "node_modules" || entry.name === ".git") continue;
    const file = path.join(relative, entry.name);
    if (entry.isDirectory()) files.push(...licenseFiles(directory, file));
    else if (/^(?:licen[sc]e|copying|notice|copyright)(?:$|[._-])/i.test(entry.name) || /third.?party.*(?:notice|licen[sc]e)/i.test(entry.name)) files.push(file);
  }
  return files.sort();
}
const sections = [
  "THIRD-PARTY COPYRIGHT AND LICENSE NOTICES",
  "Generated from installed packages matched to pnpm-lock.yaml. Regenerate when dependencies or the build platform change.",
  "Includes runtime and development packages. Optional packages for other architectures are not installed here.",
  "A license declaration alone is not a substitute for its license text or binary/source distribution obligations.",
  "Project license: /legal/project-license.txt. This file does not relicense third-party work."
];
const missing = [];
for (const [key, pkg] of [...packages].sort(([a], [b]) => a.localeCompare(b, "en"))) {
  const files = licenseFiles(pkg.directory);
  // Sharp's README supplies the nested native-library license inventory.
  if (/^@img\/sharp/.test(pkg.manifest.name) && existsSync(path.join(pkg.directory, "README.md"))) files.push("README.md");
  const license = pkg.manifest.license;
  if (typeof license !== "string") throw new Error(`Unknown license declaration: ${key}`);
  sections.push(`\n${"=".repeat(72)}\n${key}\nDeclared license: ${license}`);
  const repository = typeof pkg.manifest.repository === "string" ? pkg.manifest.repository : pkg.manifest.repository?.url;
  if (repository) sections.push(`Upstream repository: ${repository}`);
  if (pkg.manifest.author) sections.push(`Publisher-supplied author metadata: ${JSON.stringify(pkg.manifest.author)}`);
  if (!files.length) {
    const readme = readdirSync(pkg.directory).find((file) => /^readme(?:\.|$)/i.test(file));
    const readmeText = readme ? read(path.join(pkg.directory, readme)) : "";
    if (readme) sections.push(`\n--- Supplied README including attribution ---\n${readmeText}`);
    let fallback;
    if (pkg.manifest.name.startsWith("@next/") || pkg.manifest.name === "eslint-config-next") {
      const next = JSON.parse(read(path.join(root, "node_modules/next/package.json")));
      if (next.version === pkg.manifest.version) fallback = "node_modules/next/license.md";
    } else if (pkg.manifest.name === "unrs-resolver" || pkg.manifest.name.startsWith("@unrs/resolver-binding-")) {
      if (pkg.manifest.version === "1.12.2") fallback = "licenses/unrs-resolver-LICENSE.txt";
    } else if (["MIT", "Apache-2.0", "CC0-1.0"].includes(license)) {
      fallback = `licenses/${license}.txt`;
    } else if (license === "BSD-2-Clause" && readmeText.includes("Redistribution and use in source and binary forms") && readmeText.includes("THIS SOFTWARE IS PROVIDED")) {
      // esrecurse supplies its complete BSD grant and copyright inside README.
      fallback = null;
    } else missing.push(key);
    if (fallback) {
      if (!existsSync(path.join(root, fallback))) throw new Error(`Missing supplemental license: ${fallback}`);
      sections.push(`\n--- Supplemental license text (${fallback}) ---\n${read(path.join(root, fallback))}`);
    } else if (!readmeText.includes("Redistribution and use in source and binary forms")) missing.push(key);
  }
  for (const file of files) sections.push(`\n--- ${file.replaceAll("\\", "/")} ---\n${read(path.join(pkg.directory, file))}`);
}
if (missing.length) {
  // Do not silently ship an inventory that cannot accompany copies with license texts.
  throw new Error(`Upstream license text needs review for: ${missing.join(", ")}`);
}

// Generated text is a build artifact, served with the deployed browser code.
const output = path.join(root, "public/legal");
mkdirSync(output, { recursive: true });
writeFileSync(path.join(output, "third-party-notices.txt"), `${sections.join("\n\n")}\n`);
copyFileSync(path.join(root, "LICENSE"), path.join(output, "project-license.txt"));
copyFileSync(path.join(root, "DATA_SOURCES.md"), path.join(output, "data-sources.txt"));
console.log(`Generated legal notices for ${packages.size} installed locked package versions.`);
