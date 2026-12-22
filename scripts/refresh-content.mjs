// Run after any direct edit to cta_documents: node scripts/refresh-content.mjs
import { createHash } from "node:crypto";
import fs from "node:fs";
const env = fs.readFileSync(new URL("../.env.local", import.meta.url), "utf8");
const url = env.match(/^DATABASE_URL=["']?([^"'\r\n]+)/m)?.[1]?.trim();
if (!url) throw new Error("DATABASE_URL is missing from .env.local");
const token = createHash("sha256").update(`content-refresh:${url}`).digest("hex");
const res = await fetch("https://bigquivdigitals.com/api/content-refresh", { method: "POST", headers: { Authorization: `Bearer ${token}` } });
console.log(res.status, await res.text());
if (!res.ok) process.exitCode = 1;
