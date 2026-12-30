import type { MetadataRoute } from "next";
import { listArticles } from "@/lib/articles-db";
import { SITE_URL } from "@/lib/site";

export const revalidate = 3600;

/**
 * sitemap.xml — previously 404.
 *
 * Static routes are listed explicitly rather than derived from the filesystem,
 * because "the route exists" and "the route belongs in an index" are different
 * questions. Judgement calls, all deliberate:
 *
 *   - /admin/*        excluded, auth-guarded
 *   - /api/*          excluded, not pages
 *   - /portfolio      public proof-of-work index
 *   - /pricing        excluded, 308-redirects
 *   - /greatwork      excluded ON PURPOSE. The page is BUILT and works; it is
 *                     unlisted until launch day because a live priced page kills
 *                     the waitlist it exists to convert. It also sets
 *                     robots index:false. Add it here when the launch opens.
 *   - /aimastery      excluded ON PURPOSE, same as above. Also BUILT. This one is
 *                     a re-open rather than a launch — people have already bought
 *                     the material — but it must not go live mid-way through The
 *                     Great Work's 30-day arc. One launch at a time, one audience.
 *                     ⚠ Its price is still a PLACEHOLDER. Set it before listing.
 *   - /greatwork-waitlist and /aimastery-waitlist: LISTED since 2026-08-20
 *                     (owner's instruction, launch night). The 60-day challenge
 *                     and the Great Work arc both send people to "my waitlist";
 *                     the waitlist pages are public even while the two priced
 *                     sales pages above stay unlisted.
 *
 * /drone-signup was removed entirely on 2026-08-16. It was Altara Aerial pilot
 * recruitment living in the wrong codebase, and it belongs on that project's own
 * site. Excluding it from the sitemap only hid it; it was still a live public
 * route on bigquivdigitals.com. The drone_pilot_signups table is left in place
 * and holds one row, which is the owner's own test entry.
 *
 * Article slugs come from Supabase. The fetch swallows its own errors and
 * returns [], so an unreachable backend degrades this to the static routes
 * instead of failing the build.
 */

const STATIC_ROUTES: Array<{ path: string; priority: number; changeFrequency: MetadataRoute.Sitemap[number]["changeFrequency"] }> = [
  { path: "", priority: 1.0, changeFrequency: "weekly" },
  { path: "/services", priority: 0.9, changeFrequency: "monthly" },
  { path: "/portfolio", priority: 0.9, changeFrequency: "monthly" },
  { path: "/work/peaceway", priority: 0.8, changeFrequency: "monthly" },
  { path: "/work/alpha-plays", priority: 0.8, changeFrequency: "monthly" },
  { path: "/work/content-engine", priority: 0.8, changeFrequency: "monthly" },
  { path: "/work/nigeria-business-costs", priority: 0.8, changeFrequency: "monthly" },
  { path: "/about", priority: 0.7, changeFrequency: "monthly" },
  { path: "/articles", priority: 0.7, changeFrequency: "weekly" },
  { path: "/contact", priority: 0.6, changeFrequency: "yearly" },
  // /waitlist: the one waitlist (owner, 30 Dec 2026). The two older waitlist paths redirect here.
  { path: "/waitlist", priority: 0.9, changeFrequency: "weekly" },
  { path: "/newsletter", priority: 0.8, changeFrequency: "weekly" },
  // /ugc: LISTED, but kept out of the nav. Linked from bios and pitches (owner, 2026-10-04).
  { path: "/ugc", priority: 0.7, changeFrequency: "monthly" },
  // /motion: motion design only, linked from the nav and from motion design pitches (4 Dec 2026).
  { path: "/motion", priority: 0.7, changeFrequency: "monthly" },
  // /theeditcompanion: LISTED and indexable (owner, 15 Oct 2026). The thanks page is private
  // and not listed. Legal pages are drafts, listed at low priority.
  { path: "/theeditcompanion", priority: 0.9, changeFrequency: "weekly" },
  // /classes: LISTED and indexable (owner, 25 Nov 2026). The seven AI niches, the combo
  // and coaching. Seat counts change daily while the first cohort sells.
  { path: "/classes", priority: 0.9, changeFrequency: "daily" },
  { path: "/terms", priority: 0.3, changeFrequency: "yearly" },
  { path: "/privacy", priority: 0.3, changeFrequency: "yearly" },
  { path: "/licence", priority: 0.3, changeFrequency: "yearly" },
];

async function articleSlugs(): Promise<Array<{ slug: string; updated: Date }>> {
  try {
    const { articles: data } = await listArticles();
    return data
      .filter((d) => Boolean(d?.slug))
      .map((d) => ({ slug: d.slug, updated: new Date(d.created_at ?? Date.now()) }));
  } catch {
    return [];
  }
}

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const now = new Date();

  const statics = STATIC_ROUTES.map((r) => ({
    url: `${SITE_URL}${r.path}`,
    lastModified: now,
    changeFrequency: r.changeFrequency,
    priority: r.priority,
  }));

  const articles = (await articleSlugs()).map((a) => ({
    url: `${SITE_URL}/doc/${a.slug}`,
    lastModified: a.updated,
    changeFrequency: "monthly" as const,
    priority: 0.5,
  }));

  return [...statics, ...articles];
}
