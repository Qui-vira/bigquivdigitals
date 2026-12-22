/**
 * A paid customer during a database outage (Neon answering 402, as on 16 Dec 2026):
 * the owner is told, the buyer is told not to pay again, nothing claims success.
 * No network: global fetch is replaced.
 *
 * Run: npx tsx --test tests/payments/paid-not-saved.test.ts
 */
import assert from "node:assert/strict";
import { createHash, createHmac } from "node:crypto";
import { after, before, beforeEach, test } from "node:test";
import { NextRequest } from "next/server";
import { setPaymentAlertNotifierForTests } from "../../lib/payment-alerts";
import { storedRead, TAGS } from "../../lib/db-cache";

process.env.DATABASE_URL = "postgres://u:p@fake.neon.invalid/db";
process.env.FLW_SECRET_HASH = "test-hash";
process.env.FLW_SECRET_KEY = "test-key";
process.env.BLOCKRADAR_WEBHOOK_SECRET = "br-secret";
delete process.env.RESEND_API_KEY;
delete process.env.COURSE_BOT_TOKEN;

let alerts: Array<{ subject: string; text: string }> = [];
let hosts: string[] = [];
let charge: Record<string, unknown> = {};
const realFetch = globalThis.fetch;
const realError = console.error;

before(() => {
  console.error = () => {};
  setPaymentAlertNotifierForTests({ async alertOwner(subject, text) { alerts.push({ subject, text }); return true; } });
  globalThis.fetch = (async (input: RequestInfo | URL) => {
    const host = new URL(typeof input === "string" ? input : input instanceof URL ? input.href : input.url).hostname;
    hosts.push(host);
    if (host.endsWith("neon.invalid")) return new Response(JSON.stringify({ message: "exceeded the quota" }), { status: 402 });
    if (host === "api.flutterwave.com") return new Response(JSON.stringify({ status: "success", data: charge }), { status: 200 });
    return new Response("{}", { status: 200 });
  }) as typeof fetch;
});
after(() => { globalThis.fetch = realFetch; console.error = realError; setPaymentAlertNotifierForTests(null); });
beforeEach(() => { alerts = []; hosts = []; });

const tx = (tx_ref: string, over: Record<string, unknown> = {}) => ({
  id: 987654, tx_ref, status: "successful", amount: 45000, currency: "NGN",
  customer: { email: "Buyer@example.com", name: "Test Buyer" }, ...over,
});
const req = (path: string, body: unknown, headers: Record<string, string>) =>
  new NextRequest(`http://localhost${path}`, { method: "POST", body: typeof body === "string" ? body : JSON.stringify(body), headers });
async function webhook(data: Record<string, unknown>, hash = "test-hash") {
  const { POST } = await import("../../app/api/payment/flutterwave/webhook/route");
  return POST(req("/api/payment/flutterwave/webhook", { event: "charge.completed", data }, { "verif-hash": hash }));
}
async function verify(data: Record<string, unknown>) {
  charge = data;
  const { POST } = await import("../../app/api/payment/flutterwave/verify/route");
  return POST(req("/api/payment/flutterwave/verify", { transaction_id: 987654 }, { origin: "https://bigquivdigitals.com" }));
}

for (const ref of ["CLS-EDIT-123-abc", "QV-123", "TEC-ABCDEFGH-1"]) {
  test(`webhook ${ref}: database down alerts the owner and asks Flutterwave to retry`, async () => {
    charge = tx(ref); // what Flutterwave answers when the handler asks it
    const res = await webhook(tx(ref));
    assert.equal(res.status, 500);
    assert.equal(alerts.length, 1);
    assert.match(alerts[0].text, /987654/);
    assert.match(alerts[0].text, /buyer@example\.com/);
    assert.doesNotMatch(alerts[0].text, /postgres/);
  });
}
for (const ref of ["CLS-EDIT-123-abc", "QV-123"]) {
  test(`verify ${ref}: the buyer hears that the money arrived, and gets no false success`, async () => {
    const res = await verify(tx(ref));
    assert.equal(res.status, 500);
    assert.deepEqual(await res.json(), { success: false, paid: true, error: "Payment received, not saved yet" });
    assert.equal(alerts.length, 1);
    assert.ok(!hosts.includes("api.resend.com"), "no confirmation email for an unsaved seat");
  });
}
test("crypto webhook: database down alerts the owner", async () => {
  const { POST } = await import("../../app/api/payment/blockradar/webhook/route");
  const raw = JSON.stringify({ event: "deposit.confirmed", data: { amount: 30, token: "USDC", hash: "0xabc", metadata: { email: "b@example.com" } } });
  const res = await POST(req("/x", raw, { "x-blockradar-signature": createHmac("sha256", "br-secret").update(raw).digest("hex") }));
  assert.equal(res.status, 500);
  assert.equal(alerts.length, 1);
});
test("no alert for a forged webhook, a failed charge or an unknown reference", async () => {
  assert.equal((await webhook(tx("CLS-EDIT-1-a"), "wrong")).status, 401);
  await webhook(tx("CLS-EDIT-1-a", { status: "failed" }));
  await webhook(tx("XYZ-1"));
  await verify(tx("CLS-EDIT-1-a", { status: "failed" }));
  assert.equal(alerts.length, 0);
});
test("content-refresh refuses a missing or wrong token, and everything when there is no database", async () => {
  const { POST } = await import("../../app/api/content-refresh/route");
  assert.equal((await POST(req("/x", "{}", {}))).status, 401);
  assert.equal((await POST(req("/x", "{}", { authorization: `Bearer ${"0".repeat(64)}` }))).status, 401);
  const keep = process.env.DATABASE_URL;
  delete process.env.DATABASE_URL;
  try {
    const empty = createHash("sha256").update("content-refresh:").digest("hex");
    assert.equal((await POST(req("/x", "{}", { authorization: `Bearer ${empty}` }))).status, 401);
  } finally {
    process.env.DATABASE_URL = keep;
  }
});
test("a stored read passes a failure on instead of turning it into an answer", async () => {
  await assert.rejects(storedRead("t", TAGS.articles, async () => { throw new Error("402"); })());
});
