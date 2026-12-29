import { readFile } from "node:fs/promises";

const migration = await readFile(
  new URL(
    "../supabase/migrations/20261229141000_serialize_point_transfer_limits.sql",
    import.meta.url,
  ),
  "utf8",
);

const lockPosition = migration.indexOf("for update");
const dailyPosition = migration.indexOf("into v_daily");
const monthlyPosition = migration.indexOf("into v_monthly");
const balancePosition = migration.indexOf("Insufficient points");

if (lockPosition < 0 || dailyPosition < 0 || monthlyPosition < 0 || balancePosition < 0) {
  throw new Error("Point transfer migration is missing a required lock or limit check.");
}

if (
  !(
    lockPosition < dailyPosition &&
    lockPosition < monthlyPosition &&
    lockPosition < balancePosition
  )
) {
  throw new Error("Point transfer account locks must precede daily/monthly and balance checks.");
}

if (!migration.includes("order by user_id")) {
  throw new Error("Point transfer account locks must use a stable order to avoid deadlocks.");
}

console.log("Point transfer concurrency guard: passed");
