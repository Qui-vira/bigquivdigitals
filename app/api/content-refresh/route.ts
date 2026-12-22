import { createHash, timingSafeEqual } from "node:crypto";
import { NextRequest, NextResponse } from "next/server";
import { refreshStored, TAGS } from "@/lib/db-cache";

/**
 * POST after editing cta_documents or a price row in Neon, so the site shows it now
 * rather than within 6 hours. `node scripts/refresh-content.mjs` does it. The bearer
 * token is a hash of DATABASE_URL: whoever can edit the rows already holds it, so
 * there is no extra secret to create or rotate.
 */
export async function POST(req: NextRequest) {
  const url = (process.env.DATABASE_URL ?? "").trim();
  const given = Buffer.from(req.headers.get("authorization") ?? "");
  const want = Buffer.from(`Bearer ${createHash("sha256").update(`content-refresh:${url}`).digest("hex")}`);
  if (!url || given.length !== want.length || !timingSafeEqual(given, want)) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  const refreshed = Object.values(TAGS).filter((t) => refreshStored(t));
  return NextResponse.json({ refreshed });
}
