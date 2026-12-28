import { storedRead, TAGS } from "./db-cache";
import { neon } from "@neondatabase/serverless";
import savedArticles from "./articles-saved.json";

/**
 * Articles for /articles, /doc/[slug] and the sitemap. Neon only.
 *
 * ⚠ SUPABASE IS GONE FROM THIS FILE. Owner's decision, 2026-09-13: "i am not
 * using supabase again". This was the last thing in the repo still reading it.
 *
 * Until now Supabase project `bnoqtghdptobbtrssmdj` was the source of truth and
 * Neon was a read-only mirror kept fresh opportunistically. **Neon is now the
 * source of truth.** Verified before the switch: 25 articles on both sides,
 * identical newest timestamp, no slug present on one side and missing from the
 * other. Nothing was lost in the cutover.
 *
 * ⚠ NOTHING HAS PUBLISHED SINCE 2026-05-19. The writer that produced these
 * articles lives outside this repo and wrote to Supabase. It has been silent for
 * roughly four months, which is why cutting the read over is safe today. **If
 * that publisher is ever restarted it must be pointed at Neon**, or it will
 * write somewhere this site no longer reads and the new article will never
 * appear — with no error, because an unseen article and no article look the
 * same from here.
 *
 * ── WHY THE ERROR HANDLING LOOKS PARANOID ───────────────────────────────────
 *
 * On 2026-08-14 Supabase began returning HTTP 402 (egress quota, burned by
 * unrelated trading and scraper tables on the same org). Every article page
 * still returned HTTP 200 with an empty body, because the old code did
 * `const { data } = await ...` then `data ?? []`, discarding the error. All 25
 * articles went dark for days and nothing alerted, because a silent empty list
 * is indistinguishable from "there are no articles".
 *
 * 🛑 SO: A FAILED READ IS NEVER QUIETLY TURNED INTO AN EMPTY LIST. It is logged
 * and reported through `source`, so a caller can tell "nothing published" apart
 * from "could not reach the database". Keep that property in any rewrite.
 *
 * ── SAVED COPIES (28 Dec 2026) ──────────────────────────────────────────────
 *
 * Neon's monthly allowance ran out on 29 Nov and again on 16 Dec 2026, and every
 * guide went down with it. `articles-saved.json` holds a copy of every open guide.
 * Neon is still asked first; the copy is used only when that read FAILS, is logged,
 * and is reported as source "saved". A slug missing from the file stays "none".
 * 🛑 Run `node scripts/save-articles.mjs` and commit the file after adding or editing
 * a guide, or it goes down in the next outage. Gated rows are never saved there.
 *
 * ⚠ `access_code` IS DELIBERATELY NOT SELECTED. `getArticle` used `select("*")`,
 * which pulled that column into a page component for all 25 articles even though
 * nothing renders it. Flagged in the 2026-09-12 security audit. Ask for columns
 * by name; do not reintroduce a star select.
 *
 * ⚠ GATED ARTICLES (2026-10-07). A row with an `access_code` is a code-word page:
 * `getArticle` returns it with `gated: true` and an EMPTY body, and the body is
 * only released by `unlockArticle` (via POST /api/doc-unlock) for the right code.
 */

/** Null when DATABASE_URL is absent, so a missing database degrades rather than throws. */
const sql = process.env.DATABASE_URL ? neon(process.env.DATABASE_URL) : null;

export type ArticleSummary = {
  slug: string;
  title: string;
  cta_keyword: string | null;
  video_title: string | null;
  views: number | null;
  created_at: string;
};

export type Article = ArticleSummary & {
  /** Empty for a gated article. Its body only leaves the server through `unlockArticle`. */
  content: string;
  /** True when the row has an `access_code`. The code itself is never selected here. */
  gated: boolean;
};

/**
 * Where the data came from. `saved` means the read failed and the copy in this repo
 * was used. `none` means the read failed and there is no copy.
 *
 * `"mirror"` is kept as the success value rather than renamed to `"neon"` so
 * the two call sites that branch on it keep compiling and keep meaning the same
 * thing: you got articles. Only `"none"` leaves the visitor with nothing.
 */
export type Source = "mirror" | "saved" | "none";

type SavedArticle = Omit<Article, "gated">;
const SAVED = savedArticles as SavedArticle[];

function savedList(): { articles: ArticleSummary[]; source: Source } {
  if (!SAVED.length) return { articles: [], source: "none" };
  const articles = SAVED.map(({ slug, title, cta_keyword, video_title, views, created_at }) => ({
    slug, title, cta_keyword, video_title, views, created_at,
  }));
  return { articles, source: "saved" };
}

function savedOne(slug: string): { article: Article | null; source: Source } {
  const row = SAVED.find((a) => a.slug === slug);
  return row ? { article: { ...row, gated: false }, source: "saved" } : { article: null, source: "none" };
}

const readList = storedRead("articles-list", TAGS.articles, async (): Promise<ArticleSummary[]> => {
  const rows = await sql!`
      select slug, title, cta_keyword, video_title, views, created_at
      from cta_documents
      order by created_at desc`;
  return rows as ArticleSummary[];
});

class NoSuchArticle extends Error {}

/** A miss throws so it is not stored: a new article must appear within a minute. */
const readOne = storedRead("article", TAGS.articles, async (slug: string): Promise<Article> => {
  // A gated row's body is withheld in the query itself, so it cannot reach a
  // page component, its metadata, or the static HTML by accident.
  const rows = await sql!`
      select slug, title, cta_keyword, video_title, views, created_at,
        coalesce(trim(access_code), '') <> '' as gated,
        case when coalesce(trim(access_code), '') <> '' then '' else content end as content
      from cta_documents
      where slug = ${slug}
      limit 1`;
  if (!rows[0]) throw new NoSuchArticle(slug);
  return rows[0] as Article;
});

export async function listArticles(): Promise<{
  articles: ArticleSummary[];
  source: Source;
}> {
  if (!sql) {
    console.error("[articles] DATABASE_URL is not set. Serving the saved copies.");
    return savedList();
  }

  try {
    return { articles: await readList(), source: "mirror" };
  } catch (e) {
    // Logged, never swallowed into an empty list. See the note above.
    console.error("[articles] NEON LIST FAILED, serving the saved copies:", e);
    return savedList();
  }
}

export async function getArticle(
  slug: string
): Promise<{ article: Article | null; source: Source }> {
  if (!sql) {
    console.error("[articles] DATABASE_URL is not set. Serving the saved copy.");
    return savedOne(slug);
  }

  try {
    return { article: await readOne(slug), source: "mirror" };
  } catch (e) {
    // A clean miss is a real answer: the caller 404s. Only a failed query is a
    // failure, and that is the one case that must not look like "no such slug".
    if (e instanceof NoSuchArticle) return { article: null, source: "mirror" };
    console.error(`[articles] NEON READ FAILED for "${slug}", serving the saved copy if there is one:`, e);
    return savedOne(slug);
  }
}

/**
 * The body of a gated article, but only for the right code word (trimmed,
 * case-insensitive). Null for a wrong code or an ungated slug, answered the
 * same way so nothing about the row leaks. A failed read THROWS, so an outage
 * never looks like a wrong code word. The comparison runs in SQL; the stored
 * code never comes back to Node.
 */
export async function unlockArticle(slug: string, code: string): Promise<string | null> {
  if (!sql) throw new Error("[articles] DATABASE_URL is not set.");
  try {
    const rows = await sql`
      select content
      from cta_documents
      where slug = ${slug}
        and coalesce(trim(access_code), '') <> ''
        and lower(trim(access_code)) = lower(trim(${code}))
      limit 1`;
    return (rows[0]?.content as string | undefined) ?? null;
  } catch (e) {
    console.error(`[articles] NEON UNLOCK READ FAILED for "${slug}":`, e);
    throw e;
  }
}
