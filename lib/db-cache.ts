/**
 * Stored database reads for public pages (22 Dec 2026).
 *
 * WHY. Neon's free plan gives 100 compute hours a month and the database sleeps
 * after 5 idle minutes. Every public page revalidates every 60 seconds, and Next
 * preloads the linked pages on every visit, so visits kept it awake day and night:
 * the allowance ran out on 29 Nov and again on 16 Dec 2026, which took down the
 * class prices, the checkout and every /doc page.
 *
 * HOW. Pages still revalidate every 60 seconds, but read the stored answer. The
 * database is asked again after READ_TTL_SECONDS, or at once when a tag is
 * refreshed (a sale, or POST /api/content-refresh after an article edit).
 *
 * 🛑 THE READ MUST THROW ON FAILURE. A thrown read is not stored, so the last good
 * answer stays. Returning null or [] from an outage would be stored for hours.
 */
import { revalidateTag, unstable_cache } from "next/cache";

export const READ_TTL_SECONDS = 6 * 60 * 60;

export const TAGS = {
  articles: "db-articles",
  classSeats: "db-class-seats",
  companionProduct: "db-companion-product",
} as const;
export type DbTag = (typeof TAGS)[keyof typeof TAGS];

/** Arguments and result must be plain JSON: a Date comes back as a string. */
export function storedRead<A extends unknown[], R>(key: string, tag: DbTag, read: (...args: A) => Promise<R>): (...args: A) => Promise<R> {
  // Outside the Next server (the test runner) there is no cache to use.
  if (!process.env.NEXT_RUNTIME) return read;
  return unstable_cache(read, [key], { revalidate: READ_TTL_SECONDS, tags: [tag] });
}

/** Never throws: a sale must not fail because a page could not be refreshed. */
export function refreshStored(tag: DbTag): boolean {
  try {
    revalidateTag(tag, { expire: 0 });
    return true;
  } catch (e) {
    console.error(`[db-cache] could not refresh ${tag}:`, e instanceof Error ? e.message : "unknown");
    return false;
  }
}
