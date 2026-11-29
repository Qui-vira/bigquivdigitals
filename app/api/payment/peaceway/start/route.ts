/**
 * POST /api/payment/peaceway/start — open one payment attempt for a Peaceway order.
 *
 * Returns the tx_ref the popup must use, and records the attempt as pending so the status route
 * can ask Flutterwave about it later even if the tab is closed before the callback fires.
 * See lib/peaceway-payments.ts.
 */
import { NextRequest, NextResponse } from "next/server";
import { rateLimit, getClientIp } from "@/lib/rate-limit";
import { fromThisSite, parseNaira } from "@/lib/peaceway-http";
import { createNeonPeacewayStore, isPeacewayRef, newPeacewayTxRef } from "@/lib/peaceway-payments";

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export async function POST(req: NextRequest) {
  const rl = rateLimit(`pw-start:${getClientIp(req.headers)}`, 10, 60_000);
  if (!rl.allowed) {
    return NextResponse.json({ ok: false, error: "Too many requests" }, { status: 429, headers: { "Retry-After": String(rl.retryAfter) } });
  }
  if (!fromThisSite(req)) return NextResponse.json({ ok: false, error: "Forbidden" }, { status: 403 });

  let body: Record<string, unknown>;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ ok: false, error: "Bad request" }, { status: 400 });
  }
  const ref = body.ref;
  const amount = parseNaira(body.amount);
  const email = String(body.email ?? "").trim().toLowerCase().slice(0, 200);
  const phone = String(body.phone ?? "").trim().slice(0, 30);
  if (!isPeacewayRef(ref) || amount === null || !EMAIL_RE.test(email)) {
    return NextResponse.json({ ok: false, error: "Check the order reference, amount and email." }, { status: 400 });
  }

  const txRef = newPeacewayTxRef(ref);
  try {
    await createNeonPeacewayStore().insertAttempt({ ref, txRef, requestedAmount: amount, email, phone });
  } catch (e) {
    console.error("[peaceway] start failed", e instanceof Error ? e.message : "error");
    return NextResponse.json({ ok: false, error: "Payment could not start. Try again." }, { status: 500 });
  }
  return NextResponse.json({ ok: true, tx_ref: txRef });
}
