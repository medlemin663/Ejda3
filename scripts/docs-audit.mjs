#!/usr/bin/env node
// Read-only static documentation inventory. No provider or database connections.
import { readFile, readdir, mkdir, writeFile } from "node:fs/promises";
import { existsSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { execFileSync } from "node:child_process";
import prettier from "prettier";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const out = path.join(root, "docs", "generated");
const check = process.argv.includes("--check");
let generatedAt = new Date().toISOString();
let storedCommit = null;

if (check && existsSync(path.join(out, "repository-inventory.json"))) {
  try {
    const stored = JSON.parse(await readFile(path.join(out, "repository-inventory.json"), "utf8"));
    generatedAt = stored.generatedAt || generatedAt;
    // In check mode, compare against the commit recorded at generation time.
    // HEAD moves on every merge, so embedding the current HEAD would mark the
    // tracked inventory stale after any unrelated commit.
    storedCommit = stored.commit || null;
  } catch {
    // The generated file will be reported as stale below.
  }
}

const read = async (file) => readFile(path.join(root, file), "utf8");

const walk = async (dir, accept = () => true) => {
  const absolute = path.join(root, dir);
  if (!existsSync(absolute)) return [];

  const result = [];
  for (const entry of await readdir(absolute, { withFileTypes: true })) {
    if (["node_modules", ".git", "dist", ".output", "coverage"].includes(entry.name)) {
      continue;
    }

    const file = path.posix.join(dir, entry.name);
    if (entry.isDirectory()) {
      result.push(...(await walk(file, accept)));
    } else if (entry.isFile() && accept(file)) {
      result.push(file);
    }
  }

  return result.sort();
};

const unique = (items) => [...new Set(items)].sort();
const basename = (file) => path.basename(file).replace(/\.[^.]+$/, "");

let commit = storedCommit || "unknown";
try {
  if (!storedCommit) {
    commit = execFileSync("git", ["rev-parse", "HEAD"], {
      cwd: root,
      encoding: "utf8",
    }).trim();
  }
} catch {
  // Running from a source archive without Git metadata is supported.
}

const routes = await walk(
  "src/routes",
  (file) => /\.(tsx?|jsx?)$/.test(file) && !file.endsWith("routeTree.gen.ts"),
);
const libraries = await walk("src/lib", (file) => /\.(tsx?|jsx?)$/.test(file));
const components = await walk("src/components", (file) => /\.(tsx?|jsx?)$/.test(file));
const tests = await walk("src", (file) => /\.(test|spec)\.[jt]sx?$/.test(file));
const migrations = unique([
  ...(await walk("supabase/migrations", (file) => /\.sql$/i.test(file))),
  ...(await walk("drizzle/migrations", (file) => /\.sql$/i.test(file))),
]);
const scripts = await walk("scripts", (file) => /\.(mjs|cjs|js|ts|sh)$/i.test(file));
const workflows = await walk(".github/workflows", (file) => /\.ya?ml$/i.test(file));

const scannedFiles = unique([
  ...routes,
  ...libraries,
  ...components,
  ...tests,
  ...migrations,
  ...scripts,
  ...workflows,
]);
const contents = new Map(
  await Promise.all(scannedFiles.map(async (file) => [file, await read(file)])),
);

const routeRows = routes.map((file) => {
  const raw = file.replace(/^src\/routes\//, "").replace(/\.(tsx?|jsx?)$/, "");
  const routeParts = raw
    .split("/")
    .filter((part) => part && !part.startsWith("_") && part !== "index" && part !== "route");
  const route = routeParts.length
    ? "/" + routeParts.join("/").replace(/\$([A-Za-z0-9_]+)/g, ":$1")
    : "/";
  const source = contents.get(file) || "";

  return {
    file,
    route,
    loader: /\b(loader|beforeLoad)\s*:/.test(source),
    serverFunction: /createServerFn|\.handler\s*\(/.test(source),
    form: /<form|useForm|handleSubmit/.test(source),
  };
});

const sql = migrations.map((file) => contents.get(file) || "").join("\n");
const extract = (pattern) => unique([...sql.matchAll(pattern)].map((match) => match[1]));

const sqlObjects = {
  tables: extract(/create\s+table\s+(?:if\s+not\s+exists\s+)?(?:public\.)?["']?([a-zA-Z_][\w]*)/gi),
  functions: extract(
    /create\s+(?:or\s+replace\s+)?function\s+(?:public\.)?["']?([a-zA-Z_][\w]*)/gi,
  ),
  triggers: extract(/create\s+trigger\s+["']?([a-zA-Z_][\w]*)/gi),
  policies: extract(/create\s+policy\s+["']?([^"\s]+)["']?/gi),
  indexes: extract(
    /create\s+(?:unique\s+)?index\s+(?:if\s+not\s+exists\s+)?["']?([a-zA-Z_][\w]*)/gi,
  ),
  rlsEnabled: extract(
    /alter\s+table\s+(?:only\s+)?(?:public\.)?["']?([a-zA-Z_][\w]*)["']?\s+enable\s+row\s+level\s+security/gi,
  ),
  rlsForced: extract(
    /alter\s+table\s+(?:only\s+)?(?:public\.)?["']?([a-zA-Z_][\w]*)["']?\s+force\s+row\s+level\s+security/gi,
  ),
  grants: (sql.match(/\bgrant\b/gi) || []).length,
  revokes: (sql.match(/\brevoke\b/gi) || []).length,
  securityDefiner: extract(
    /create\s+(?:or\s+replace\s+)?function\s+(?:public\.)?["']?([a-zA-Z_][\w]*)[\s\S]{0,1800}?\bsecurity\s+definer\b/gi,
  ),
};

const moduleTestMap = libraries.map((file) => {
  const stem = basename(file).toLowerCase();
  const matchingTests = tests.filter(
    (test) =>
      basename(test).toLowerCase().includes(stem) ||
      (contents.get(test) || "").toLowerCase().includes(stem),
  );

  return {
    module: file,
    testFiles: matchingTests,
    likelyTestReference: matchingTests.length > 0,
  };
});

const exportedSymbols = [];
for (const file of [...routes, ...libraries, ...components]) {
  const source = contents.get(file) || "";
  for (const match of source.matchAll(
    /export\s+(?:async\s+)?(?:function|const|class)\s+([A-Za-z_$][\w$]*)/g,
  )) {
    exportedSymbols.push({ file, name: match[1] });
  }
}

const markdownFiles = await walk(
  "docs",
  (file) => /\.md$/i.test(file) && !file.startsWith("docs/generated/"),
);
const links = [];
for (const file of markdownFiles) {
  const source = await read(file);
  for (const match of source.matchAll(/\]\(([^)]+)\)/g)) {
    const target = match[1].trim().split(/\s+/)[0];
    if (!target || /^(https?:|mailto:|#|data:)/i.test(target)) continue;

    const pathname = target.split("#")[0].split("?")[0];
    if (!pathname) continue;

    const resolved = path.resolve(root, path.dirname(file), decodeURIComponent(pathname));
    links.push({
      from: file,
      target,
      exists:
        existsSync(resolved) ||
        existsSync(resolved + ".md") ||
        existsSync(path.join(resolved, "README.md")),
    });
  }
}

const brokenLinks = links.filter((link) => !link.exists);
const packageJson = JSON.parse(await read("package.json"));
const configurationFiles = [
  ".env.example",
  "package.json",
  "tsconfig.json",
  "vite.config.ts",
  "vitest.config.ts",
  "drizzle.config.ts",
  "supabase/config.toml",
  "wrangler.toml",
  "netlify.toml",
  "vercel.json",
].filter((file) => existsSync(path.join(root, file)));

const inventory = {
  schemaVersion: 1,
  generatedAt,
  commit,
  repository: packageJson.name,
  runtime: packageJson.engines || {},
  stack: {
    framework: "TanStack Start",
    ui: "React",
    language: "TypeScript",
    build: "Vite",
    database: "Supabase / PostgreSQL",
    packageManager: "Bun lockfile",
  },
  counts: {
    routes: routes.length,
    libraries: libraries.length,
    components: components.length,
    tests: tests.length,
    migrations: migrations.length,
    scripts: scripts.length,
    workflows: workflows.length,
    exportedSymbols: exportedSymbols.length,
    markdownFiles: markdownFiles.length,
    localLinks: links.length,
    brokenLocalLinks: brokenLinks.length,
  },
  routes: routeRows,
  libraries,
  components,
  tests,
  moduleTestMap,
  exportedSymbols,
  migrations: migrations.map((file) => ({
    file,
    history: file.startsWith("supabase/") ? "supabase" : "drizzle",
    timestamp: (file.match(/(\d{14})/) || [])[1] || null,
  })),
  sqlObjects,
  packageScripts: Object.entries(packageJson.scripts || {}).map(([name, command]) => ({
    name,
    command,
  })),
  workflows,
  configurationFiles,
  brokenLinks,
  limitations: [
    "Static source scan only; no connection to Supabase, production, deployment providers, DNS, payment systems, or user data.",
    "SQL extraction uses regular expressions, not a PostgreSQL parser; dynamic SQL and non-migration schema changes may be missed.",
    "Module-to-test matches are heuristic and do not prove behavioral coverage.",
    "RLS extraction is from migration text, not the live database catalog.",
    "Deployment state, production migration state, runtime errors, secrets, and commercial metrics require separate authorized evidence.",
  ],
};

const lines = [
  "# Generated code audit — TIMINIT",
  "",
  "- Generated UTC: " + generatedAt,
  "- Commit: " + commit,
  "- Scope: static repository scan only; no external connections.",
  "",
  "## Summary",
  "",
  "| Metric | Count |",
  "|---|---:|",
  ...Object.entries(inventory.counts).map(([key, value]) => "| " + key + " | " + value + " |"),
  "",
  "## Routes",
  "",
  "| Route | File | Loader | Server function | Form |",
  "|---|---|---:|---:|---:|",
  ...routeRows.map(
    (route) =>
      "| " +
      route.route +
      " | " +
      route.file +
      " | " +
      (route.loader ? "yes" : "—") +
      " | " +
      (route.serverFunction ? "yes" : "—") +
      " | " +
      (route.form ? "yes" : "—") +
      " |",
  ),
  "",
  "## Library modules and likely test references",
  "",
  "| Module | Test reference |",
  "|---|---|",
  ...moduleTestMap.map(
    (module) =>
      "| " +
      module.module +
      " | " +
      (module.testFiles.join(", ") || "No likely filename/content match; manual review required") +
      " |",
  ),
  "",
  "## SQL inventory",
  "",
  ...Object.entries(sqlObjects).map(([key, value]) => {
    const values = Array.isArray(value) ? value : [];
    const items = values.length
      ? values.map((item) => "- " + item).join("\n")
      : "- None extracted.";
    return "### " + key + " (" + (Array.isArray(value) ? value.length : value) + ")\n\n" + items;
  }),
  "",
  "## Migrations",
  "",
  "| History | File | Timestamp |",
  "|---|---|---|",
  ...inventory.migrations.map(
    (migration) =>
      "| " +
      migration.history +
      " | " +
      migration.file +
      " | " +
      (migration.timestamp || "unknown") +
      " |",
  ),
  "",
  "## Broken local documentation links",
  "",
  brokenLinks.length
    ? brokenLinks.map((link) => "- " + link.from + " → " + link.target).join("\n")
    : "No unresolved local links detected by the simple checker.",
  "",
  "## Limitations",
  "",
  ...inventory.limitations.map((limitation) => "- " + limitation),
  "",
  "## Interpretation",
  "",
  "This is an inventory, not a quality or security certification. A route does not prove an end-to-end feature; extracted RLS statements do not prove policy correctness; a migration file does not prove it was applied.",
].join("\n");

await mkdir(out, { recursive: true });
// Format with the repository Prettier config so generated files also pass
// `prettier --check .` (format:check). Without this, the generator used
// Prettier defaults and its own output failed the repo-wide format check.
const prettierOptions =
  (await prettier.resolveConfig(path.join(out, "repository-inventory.json"))) ?? {};
const outputs = [
  [
    "repository-inventory.json",
    await prettier.format(JSON.stringify(inventory), { ...prettierOptions, parser: "json" }),
  ],
  ["platform-audit.md", await prettier.format(lines, { ...prettierOptions, parser: "markdown" })],
];
let stale = false;

for (const [name, content] of outputs) {
  const file = path.join(out, name);
  if (check) {
    if (!existsSync(file) || (await readFile(file, "utf8")) !== content) {
      console.error("STALE: docs/generated/" + name);
      stale = true;
    }
  } else {
    await writeFile(file, content, "utf8");
    console.log("WROTE: docs/generated/" + name);
  }
}

if (brokenLinks.length) {
  console.warn("Unresolved local links: " + brokenLinks.length);
  for (const link of brokenLinks) {
    console.warn(link.from + " -> " + link.target);
  }
}

if (check && stale) {
  process.exitCode = 1;
} else {
  console.log("Documentation audit " + (check ? "check" : "generation") + " complete.");
}
