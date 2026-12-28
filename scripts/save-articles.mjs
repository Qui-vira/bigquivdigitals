// Saves a copy of every open guide to lib/articles-saved.json, which the site uses when Neon is down.
// Run after adding or editing a guide, then commit the file:  node scripts/save-articles.mjs
// Gated rows (with an access_code) are left out: the file is public in effect.
import fs from "node:fs";
import { neon } from "@neondatabase/serverless";

const FILE = new URL("../lib/articles-saved.json", import.meta.url);
const env = fs.readFileSync(new URL("../.env.local", import.meta.url), "utf8");
const url = env.match(/^DATABASE_URL=["']?([^"'\r\n]+)/m)?.[1]?.trim();
if (!url) throw new Error("DATABASE_URL is missing from .env.local");

// A failed read throws here, before the file is touched.
const rows = await neon(url)`
  select slug, title, cta_keyword, video_title, views, created_at,
    content, coalesce(trim(access_code), '') <> '' as gated
  from cta_documents
  order by created_at desc`;

const before = JSON.parse(fs.readFileSync(FILE, "utf8"));
const saved = rows
  .filter((r) => !r.gated)
  .map((r) => ({
    slug: r.slug,
    title: r.title,
    cta_keyword: r.cta_keyword,
    video_title: r.video_title,
    views: r.views,
    created_at: new Date(r.created_at).toISOString(),
    content: r.content,
  }));

// A guide that is saved but no longer in the database needs a person to look at it first.
const gone = before.filter((b) => !saved.some((s) => s.slug === b.slug)).map((b) => b.slug);
if (gone.length && !process.argv.includes("--allow-removals")) {
  console.error(`Not saved. These guides are in the file but not open in the database: ${gone.join(", ")}\nIf that is right, run again with --allow-removals.`);
  process.exit(1);
}

const words = (s) => s.replace(/\s+/g, " ").trim();
for (const s of saved) {
  const b = before.find((x) => x.slug === s.slug);
  if (!b) console.log(`new      ${s.slug}`);
  else if (words(b.content) !== words(s.content)) console.log(`changed  ${s.slug}`);
}
fs.writeFileSync(FILE, JSON.stringify(saved, null, 1) + "\n", "utf8");
console.log(`saved ${saved.length} guides (${rows.length - saved.length} gated, left out)`);
