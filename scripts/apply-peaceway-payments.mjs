// Applies drizzle/peaceway-payments.sql to the Neon database in DATABASE_URL.
// Run: node --env-file=.env.local scripts/apply-peaceway-payments.mjs
// Prints column names only, never connection details.
import { readFileSync } from "node:fs";
import { neon } from "@neondatabase/serverless";

const url = process.env.DATABASE_URL;
if (!url) throw new Error("DATABASE_URL is not set");
const sql = neon(url);
const text = readFileSync(new URL("../drizzle/peaceway-payments.sql", import.meta.url), "utf8")
  .split("\n")
  .filter((l) => !l.trim().startsWith("--"))
  .join("\n");
for (const stmt of text.split(";").map((s) => s.trim()).filter(Boolean)) {
  await sql.query(stmt);
}
const cols = await sql.query(
  "select column_name from information_schema.columns where table_name = 'peaceway_payments' order by ordinal_position",
);
console.log("peaceway_payments columns:", cols.map((c) => c.column_name).join(", "));
