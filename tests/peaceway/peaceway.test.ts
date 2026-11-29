/**
 * Peaceway payments: ref parsing, the success check, the status answer and its safety net,
 * and that PW- refs never route to a course. No network, no database.
 * Run: npx tsx --test tests/peaceway/peaceway.test.ts
 */
import assert from "node:assert/strict";
import { test } from "node:test";
import { routeTxRef } from "../../lib/course-prices";
import {
  checkPeacewayTx,
  createNeonPeacewayStore,
  isPeacewayRef,
  newPeacewayTxRef,
  orderRefFromTxRef,
  peacewayPaidState,
  peacewayReturnUrl,
  recordPeacewayTx,
  type FlutterwaveApi,
  type FlwTx,
  type PeacewayStore,
} from "../../lib/peaceway-payments";

const REF = "PW-7QK3M2";

function memoryStore(): PeacewayStore & { rows: Map<string, Record<string, unknown>> } {
  const rows = new Map<string, Record<string, unknown>>();
  return {
    rows,
    async insertAttempt(a) {
      if (!rows.has(a.txRef)) rows.set(a.txRef, { ref: a.ref, tx_ref: a.txRef, status: "pending", amount: null });
    },
    async recordSuccess(r) {
      const cur = rows.get(r.txRef);
      if (cur?.status === "successful") return;
      rows.set(r.txRef, { ref: r.ref, tx_ref: r.txRef, status: "successful", amount: r.amount, currency: "NGN", paid_at: r.paidAt });
    },
    async paidForRef(ref) {
      const paid = [...rows.values()].filter((r) => r.ref === ref && r.status === "successful");
      paid.sort((a, b) => Number(b.amount) - Number(a.amount));
      const top = paid[0];
      return top ? { amount: Number(top.amount), currency: "NGN", paid_at: String(top.paid_at) } : null;
    },
    async pendingTxRefs(ref, limit) {
      return [...rows.values()].filter((r) => r.ref === ref && r.status === "pending").map((r) => String(r.tx_ref)).slice(0, limit);
    },
  };
}

const okTx = (over: Partial<FlwTx> = {}): FlwTx => ({
  id: 123,
  tx_ref: `${REF}-abc12345`,
  status: "successful",
  amount: 5700,
  currency: "NGN",
  created_at: "2026-11-29T10:00:00.000Z",
  customer: { email: "A@B.com", phone_number: "0800" },
  ...over,
});

test("refs: order codes and per-attempt tx_refs", () => {
  assert.ok(isPeacewayRef(REF));
  assert.ok(!isPeacewayRef("PW-7QK3M"), "too short");
  assert.ok(!isPeacewayRef("PW-7QK3MO"), "O is not in the alphabet");
  assert.ok(!isPeacewayRef("pw-7qk3m2"));
  const tx = newPeacewayTxRef(REF, 1_700_000_000_000);
  assert.equal(orderRefFromTxRef(tx), REF);
  assert.equal(orderRefFromTxRef(REF), null, "a bare order ref is not an attempt");
  assert.equal(orderRefFromTxRef("QV-1"), null);
  assert.equal(peacewayReturnUrl(REF), "https://www.peacewayonline.com/order/PW-7QK3M2?paid=1");
});

test("routing: PW- is Peaceway, never a course", () => {
  assert.deepEqual(routeTxRef(`${REF}-abc12345`), { kind: "peaceway" });
  assert.deepEqual(routeTxRef("QV-1700000000000"), { kind: "ai-mastery" }, "course routing unchanged");
});

test("check: successful is not sufficient", () => {
  assert.equal(checkPeacewayTx(okTx()).ok, true);
  assert.equal(checkPeacewayTx(okTx({ status: "failed" })).ok, false);
  assert.equal(checkPeacewayTx(okTx({ currency: "USD" })).ok, false);
  assert.equal(checkPeacewayTx(okTx({ tx_ref: "QV-1" })).ok, false);
  assert.equal(checkPeacewayTx(okTx({ amount: "abc" })).ok, false);
  assert.equal(checkPeacewayTx(okTx(), "PW-AAAAAA").ok, false, "another order's tx_ref");
  assert.equal(checkPeacewayTx(okTx(), REF, 6000).ok, false, "under the order amount");
  assert.equal(checkPeacewayTx(okTx(), REF, 5700).ok, true);
  assert.equal(checkPeacewayTx(null).ok, false);
});

test("status: unpaid, then paid after a recorded verify, and no personal data", async () => {
  const store = memoryStore();
  assert.deepEqual(await peacewayPaidState(store, null, REF), { paid: false, amount: null, currency: null, paid_at: null });
  await recordPeacewayTx(store, okTx(), "verify", REF, 5700);
  const s = await peacewayPaidState(store, null, REF);
  assert.deepEqual(Object.keys(s).sort(), ["amount", "currency", "paid", "paid_at"]);
  assert.equal(s.paid, true);
  assert.equal(s.amount, 5700);
});

test("status safety net: a pending attempt that succeeded at Flutterwave is recorded", async () => {
  const store = memoryStore();
  const txRef = `${REF}-zzz99999`;
  await store.insertAttempt({ ref: REF, txRef, requestedAmount: 5700, email: "a@b.com", phone: "" });
  const asked: string[] = [];
  const flw: FlutterwaveApi = {
    async verifyById() { return null; },
    async verifyByRef(t) { asked.push(t); return okTx({ tx_ref: t }); },
  };
  const s = await peacewayPaidState(store, flw, REF);
  assert.deepEqual(asked, [txRef]);
  assert.equal(s.paid, true);
});

test("status safety net: a failed attempt stays unpaid", async () => {
  const store = memoryStore();
  await store.insertAttempt({ ref: REF, txRef: `${REF}-fff11111`, requestedAmount: 5700, email: "a@b.com", phone: "" });
  const flw: FlutterwaveApi = {
    async verifyById() { return null; },
    async verifyByRef(t) { return okTx({ tx_ref: t, status: "failed" }); },
  };
  assert.equal((await peacewayPaidState(store, flw, REF)).paid, false);
});

test("neon store: success upsert never downgrades and uses parameters", async () => {
  const calls: { text: string; params: unknown[] }[] = [];
  const store = createNeonPeacewayStore({
    async query(text, params = []) {
      calls.push({ text: text.replace(/\s+/g, " "), params });
      return [];
    },
  });
  await store.recordSuccess({ ref: REF, txRef: `${REF}-a1b2c3d4`, flwTxId: "9", amount: 1, paidAt: "2026-11-29T00:00:00Z", email: null, phone: null, source: "webhook" });
  assert.match(calls[0].text, /where peaceway_payments.status <> 'successful'/);
  assert.equal(calls[0].params[0], REF);
});
