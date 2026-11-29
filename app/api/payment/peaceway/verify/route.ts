/**
 * POST /api/payment/peaceway/verify — called by /pay/peaceway after the Flutterwave popup.
 *
 * Verifies the transaction with Flutterwave exactly like /api/payment/flutterwave/verify does
 * (server-side, this project's secret key), then checks it is a successful NGN charge for THIS
 * order of at least the amount the order asked for, and records it in peaceway_payments.
 * Returns only success and the Peaceway order page to go back to. Never a course seat.
 */
import { NextRequest, NextResponse } from "next/server";
import { rateLimit, getClientIp } from "@/lib/rate-limit";
import { fromThisSite, parseNaira } from "@/lib/peaceway-http";
import {
  createFlutterwaveApi,
  createNeonPeacewayStore,
  isPeacewayRef,
  peacewayReturnUrl,
  recordPeacewayTx,
} from "@/lib/peaceway-payments";

export async function POST(req: NextRequest) {
  try {
    const rl = rateLimit(`pw-verify:${getClientIp(req.headers)}`, 10, 60_000);
    if (!rl.allowed) {
      return NextResponse.json({ success: false, error: "Too many requests" }, { status: 429, headers: { "Retry-After": String(rl.retryAfter) } });
    }
    if (!fromThisSite(req)) return NextResponse.json({ success: false, error: "Forbidden" }, { status: 403 });

    const body = (await req.json()) as Record<string, unknown>;
    const transactionId = String(body.transaction_id ?? "").trim();
    const ref = body.ref;
    const amount = parseNaira(body.amount);
    if (!transactionId || !/^\d{1,20}$/.test(transactionId) || !isPeacewayRef(ref) || amount === null) {
      return NextResponse.json({ success: false, error: "Bad request" }, { status: 400 });
    }

    const flw = createFlutterwaveApi();
    if (!flw) return NextResponse.json({ success: false, error: "Payment not configured" }, { status: 503 });

    const tx = await flw.verifyById(transactionId);
    if (!tx) return NextResponse.json({ success: false, error: "Payment not verified" }, { status: 400 });

    const result = await recordPeacewayTx(createNeonPeacewayStore(), tx, "verify", ref, amount);
    if (!result.ok) {
      console.error(`[peaceway] verify rejected for ${ref}: ${result.reason}`);
      return NextResponse.json({ success: false, error: "Payment not verified" }, { status: 400 });
    }
    return NextResponse.json({ success: true, redirect: peacewayReturnUrl(ref) });
  } catch (e) {
    console.error("[peaceway] verify error", e instanceof Error ? e.message : "error");
    return NextResponse.json({ success: false, error: "Verification failed" }, { status: 500 });
  }
}
