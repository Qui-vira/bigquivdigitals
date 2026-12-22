import { listArticles } from "@/lib/articles-db";
import { ArticlesClient } from "@/components/ArticlesClient";

export const revalidate = 60;

export const metadata = {
  title: "Articles & Breakdowns | BigQuiv Digitals",
  description:
    "Published breakdowns on growth systems, Web3, AI content and market structure. The working notes behind the builds, not recycled advice.",
  alternates: { canonical: "/articles" },
};

export default async function ArticlesPage() {
  // The old version did `const { data } = await ...` then `data ?? []`, which
  // turned a rate-limited database into an empty page that returned HTTP 200.
  // Twenty-five articles were dark for days and nothing alerted.
  const { articles, source } = await listArticles();

  if (source === "none") {
    // Throwing keeps the last good list up. Only a build has no earlier page to keep.
    if (process.env.NEXT_PHASE !== "phase-production-build") throw new Error("[articles] Neon read failed: an outage, not an empty list");
    console.error("[articles] Neon read failed during the build: the list is empty until the database answers");
  }

  return <ArticlesClient articles={articles} />;
}
