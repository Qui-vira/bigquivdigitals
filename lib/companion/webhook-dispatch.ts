/**
 * Called by the existing /api/payment/flutterwave/webhook route for payloads
 * whose data.tx_ref starts with TEC-. Wraps the pure handler with the real deps
 * and ALWAYS returns a Response (never throws), so a companion problem can only
 * affect TEC- events.
 */
import { NextResponse } from "next/server";
import { handleCompanionFlutterwaveWebhook } from "./flutterwave-handler";
import { buildPaymentsDeps } from "./payments-runtime";
import { alertPaidNotRecorded, paidCharge } from "../payment-alerts";

/** The route checked the signature before calling the dispatcher, so the charge is real. */
async function alertIfPaid(event: unknown, err: unknown): Promise<void> {
  const ev = (event ?? {}) as { event?: unknown; data?: Record<string, unknown> };
  if (ev.event === "charge.completed" && ev.data?.status === "successful") await alertPaidNotRecorded(paidCharge(ev.data), err);
}

export async function dispatchCompanionFlutterwave(verifHash: string | null, event: unknown): Promise<Response> {
  try {
    const r = await handleCompanionFlutterwaveWebhook(buildPaymentsDeps(), { verifHash, event });
    // The handler turns its own failures into a 500 instead of throwing.
    if (r.status >= 500) await alertIfPaid(event, new Error("the order could not be confirmed"));
    return NextResponse.json(r.body, { status: r.status });
  } catch (e) {
    console.error("[companion] webhook dispatch error", e instanceof Error ? e.message : "error");
    await alertIfPaid(event, e);
    return NextResponse.json({ error: "Webhook processing failed" }, { status: 500 });
  }
}
