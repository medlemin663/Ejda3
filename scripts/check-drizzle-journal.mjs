import { readdir, readFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const drizzleDir = path.join(root, "drizzle/migrations");
const supabaseDir = path.join(root, "supabase/migrations");
const journalPath = path.join(drizzleDir, "meta/_journal.json");
const journal = JSON.parse(await readFile(journalPath, "utf8"));
const drizzleFiles = (await readdir(drizzleDir)).filter((name) => name.endsWith(".sql")).sort();
const supabaseFiles = (await readdir(supabaseDir)).filter((name) => name.endsWith(".sql"));
const errors = [];
const tags = new Set();
const journalTags = new Set();
const canonicalDateByTag = new Map();
const seenTimestamps = new Set();
let previousWhen = -Infinity;

if (journal.dialect !== "postgresql" || journal.version !== "7") {
  errors.push("Drizzle journal dialect/version must remain PostgreSQL v7.");
}

for (const file of supabaseFiles) {
  const match = /^(\d{14})_(.+)\.sql$/.exec(file);
  if (!match) {
    errors.push(`Supabase migration filename has no canonical 14-digit timestamp: ${file}.`);
    continue;
  }
  const [, timestamp, tag] = match;
  if (canonicalDateByTag.has(tag)) {
    errors.push(`Duplicate Supabase migration tag: ${tag}.`);
  }
  if (seenTimestamps.has(timestamp)) {
    errors.push(`Duplicate Supabase migration timestamp: ${timestamp}.`);
  }
  canonicalDateByTag.set(tag, timestamp);
  seenTimestamps.add(timestamp);
}

for (const [index, entry] of journal.entries.entries()) {
  if (entry.idx !== index)
    errors.push(`Journal index ${entry.idx} is not contiguous at position ${index}.`);
  if (tags.has(entry.tag)) errors.push(`Duplicate journal tag: ${entry.tag}.`);
  if (!Number.isFinite(entry.when) || entry.when < previousWhen) {
    errors.push(`Journal timestamp order is invalid at ${entry.tag}.`);
  }
  tags.add(entry.tag);
  journalTags.add(entry.tag);
  previousWhen = entry.when;
}

for (const file of drizzleFiles) {
  const tag = file.slice(0, -".sql".length);
  if (!journalTags.has(tag)) errors.push(`Drizzle SQL has no journal entry: ${file}.`);
  if (!canonicalDateByTag.has(tag)) {
    errors.push(`No canonical Supabase migration matches Drizzle mirror: ${tag}.`);
  }
}

for (const entry of journal.entries) {
  if (!drizzleFiles.includes(`${entry.tag}.sql`))
    errors.push(`Journal entry has no Drizzle SQL file: ${entry.tag}.`);
}

const expectedOrder = drizzleFiles
  .map((file) => file.slice(0, -".sql".length))
  .sort((left, right) =>
    (canonicalDateByTag.get(left) ?? "").localeCompare(canonicalDateByTag.get(right) ?? ""),
  );
const actualOrder = journal.entries.map((entry) => entry.tag);
if (
  actualOrder.length !== expectedOrder.length ||
  actualOrder.some((tag, index) => tag !== expectedOrder[index])
) {
  errors.push(
    "Drizzle journal order differs from the timestamps of its matching Supabase migrations.",
  );
}

if (errors.length) {
  console.error("Migration registry check failed:");
  for (const error of errors) console.error(`- ${error}`);
  process.exitCode = 1;
} else {
  console.log(
    `Migration registry OK: ${drizzleFiles.length} Drizzle SQL files, ${journal.entries.length} journal entries; all mirror Supabase migrations.`,
  );
  console.log(
    `Supabase remains canonical and contains ${supabaseFiles.length} migrations; later Supabase-only migrations are intentionally not run by Drizzle.`,
  );
}
