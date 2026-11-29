/**
 * GET /api/payment/peaceway/status?ref=PW-XXXXXX — read-only, for Peaceway's server.
 *
 * Answers only { paid, amount, currency, paid_at }. No name, email, phone or transaction id, so a
 * guessed ref reveals nothing about anyone. Rate limited per IP and cached briefly (in memory and
 * at the edge) so polling cannot hammer Flutterwave. Peaceway marks an order paid only when
 * paid is true AND amount >= its own order total.
 */
import { NextRequest, NextResponse } from "next/server";
import { rateLimit, getClientIp } from "@/lib/rate-limit";
import {
  createFlutterwaveApi,
  createNeonPeacewayStore,
  isPeacewayRef,
  peacewayPaidState,
  type PaidState,
} from "@/lib/peaceway-payments";

const CACHE_MS = 20_000;
const cache = new Map<string, { at: number; state: PaidState }>();

export async function GET(req: NextRequest) {
  const rl = rateLimit(`pw-status:${getClientIp(req.headers)}`, 30, 60_000);
  if (!rl.allowed) {
    return NextResponse.json({ error: "Too many requests" }, { status: 429, headers: { "Retry-After": String(rl.retryAfter) } });
  }
  const ref = req.nextUrl.searchParams.get("ref") ?? "";
  if (!isPeacewayRef(ref)) return NextResponse.json({ error: "Bad ref" }, { status: 400 });

  const hit = cache.get(ref);
  let state: PaidState;
  if (hit && Date.now() - hit.at < CACHE_MS) {
    state = hit.state;
  } else {
    try {
      state = await peacewayPaidState(createNeonPeacewayStore(), createFlutterwaveApi(), ref);
    } catch (e) {
      console.error("[peaceway] status error", e instanceof Error ? e.message : "error");
      return NextResponse.json({ error: "Status unavailable" }, { status: 503, headers: { "Cache-Control": "no-store" } });
    }
    cache.set(ref, { at: Date.now(), state });
    if (cache.size > 5000) cache.clear();
  }
  return NextResponse.json(state, { headers: { "Cache-Control": "public, max-age=0, s-maxage=15" } });
}
