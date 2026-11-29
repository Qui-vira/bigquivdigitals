/**
 * peaceway-payments.ts — Peaceway Pharmacy orders paid through this site's Flutterwave account.
 *
 * WHY THIS LIVES HERE
 * The owner (29 Nov 2026): "My website already uses my Flutterwave. You can just extend it to
 * Peaceway." The Flutterwave keys stay in this project's env and never move to Peaceway. Peaceway
 * sends the customer to /pay/peaceway with its order ref and total, and later asks
 * GET /api/payment/peaceway/status whether that ref was paid. That answer carries no personal data.
 *
 * REFS
 *   order ref  PW-XXXXXX           Peaceway's order code (app/services/orders.py generate_code)
 *   tx_ref     PW-XXXXXX-<suffix>  one per payment attempt, so a declined or abandoned attempt
 *                                  never blocks a retry with a "duplicate tx_ref"
 *
 * 🛑 NEVER A COURSE SEAT. routeTxRef sends every "PW-" ref here and nowhere else. Nothing in this
 * file touches course_purchases, prospects, invites or emails.
 *
 * 🛑 SUCCESSFUL IS NOT SUFFICIENT. A payment counts only when Flutterwave says successful, the
 * currency is NGN and the tx_ref belongs to the ref. The amount is checked twice: here against the
 * amount the order asked for, and again by Peaceway against its own order total (the amount in the
 * pay link came from a URL, so Peaceway's check is the one that decides).
 */
import { neon } from "@neondatabase/serverless";

/** Peaceway's order code alphabet (no I, O, 0, 1). */
export const PEACEWAY_REF_RE = /^PW-[A-HJ-NP-Z2-9]{6}$/;
const PEACEWAY_TX_RE = /^(PW-[A-HJ-NP-Z2-9]{6})-([a-z0-9]{6,20})$/;

/** Where the customer goes back to after paying. Fixed host: never taken from the request. */
export const PEACEWAY_ORDER_URL = "https://www.peacewayonline.com/order/";

export function isPeacewayRef(ref: unknown): ref is string {
  return typeof ref === "string" && PEACEWAY_REF_RE.test(ref);
}

/** The order ref a tx_ref belongs to, or null when it is not a Peaceway tx_ref. */
export function orderRefFromTxRef(txRef: unknown): string | null {
  if (typeof txRef !== "string") return null;
  const m = PEACEWAY_TX_RE.exec(txRef);
  return m ? m[1] : null;
}

export function newPeacewayTxRef(ref: string, now = Date.now()): string {
  const rand = Math.random().toString(36).slice(2, 6).padEnd(4, "0");
  return `${ref}-${now.toString(36)}${rand}`;
}

export function peacewayReturnUrl(ref: string): string {
  return `${PEACEWAY_ORDER_URL}${encodeURIComponent(ref)}?paid=1`;
}

/** The fields of a Flutterwave transaction this file reads. */
export type FlwTx = {
  id?: unknown;
  tx_ref?: unknown;
  status?: unknown;
  amount?: unknown;
  currency?: unknown;
  created_at?: unknown;
  customer?: { email?: unknown; phone_number?: unknown } | null;
};

export type TxCheck = { ok: true; ref: string; amount: number; paidAt: string } | { ok: false; reason: string };

/**
 * True only for a successful NGN charge whose tx_ref belongs to a Peaceway order (and, when
 * `expectedRef` / `minimum` are given, to THAT order for at least that much). Fails closed.
 */
export function checkPeacewayTx(tx: FlwTx | null | undefined, expectedRef?: string, minimum?: number): TxCheck {
  if (!tx) return { ok: false, reason: "no transaction" };
  const ref = orderRefFromTxRef(tx.tx_ref);
  if (!ref) return { ok: false, reason: "not a Peaceway tx_ref" };
  if (expectedRef !== undefined && ref !== expectedRef) return { ok: false, reason: "tx_ref belongs to another order" };
  if (tx.status !== "successful") return { ok: false, reason: `status ${String(tx.status)}` };
  if (String(tx.currency || "").toUpperCase() !== "NGN") return { ok: false, reason: `currency ${String(tx.currency)}` };
  const amount = typeof tx.amount === "number" ? tx.amount : Number(tx.amount);
  if (!Number.isFinite(amount) || amount <= 0) return { ok: false, reason: `amount ${String(tx.amount)}` };
  if (minimum !== undefined && amount < minimum) return { ok: false, reason: `paid ${amount}, order asked ${minimum}` };
  const paidAt = typeof tx.created_at === "string" && !Number.isNaN(Date.parse(tx.created_at))
    ? new Date(tx.created_at).toISOString()
    : new Date().toISOString();
  return { ok: true, ref, amount, paidAt };
}

// ── Storage (Neon, table peaceway_payments: drizzle/peaceway-payments.sql) ──────────────────

export type PaidState = { paid: boolean; amount: number | null; currency: string | null; paid_at: string | null };

export interface PeacewayStore {
  insertAttempt(a: { ref: string; txRef: string; requestedAmount: number; email: string; phone: string }): Promise<void>;
  recordSuccess(r: {
    ref: string; txRef: string; flwTxId: string; amount: number; paidAt: string;
    email: string | null; phone: string | null; source: "verify" | "webhook" | "status";
  }): Promise<void>;
  /** The largest successful payment for the ref, or null. */
  paidForRef(ref: string): Promise<{ amount: number; currency: string; paid_at: string } | null>;
  /** Recent attempts that never reported back, newest first. */
  pendingTxRefs(ref: string, limit: number): Promise<string[]>;
}

export interface SqlClient {
  query(text: string, params?: unknown[]): Promise<Record<string, unknown>[]>;
}

export function createNeonPeacewayStore(sql?: SqlClient): PeacewayStore {
  const db: SqlClient = sql ?? (() => {
    const url = process.env.DATABASE_URL;
    if (!url) throw new Error("DATABASE_URL is not set (Neon)");
    return neon(url) as unknown as SqlClient;
  })();
  return {
    async insertAttempt(a) {
      await db.query(
        `insert into peaceway_payments (ref, tx_ref, requested_amount, currency, status, customer_email, customer_phone, source)
         values ($1, $2, $3, 'NGN', 'pending', $4, $5, 'start')
         on conflict (tx_ref) do nothing`,
        [a.ref, a.txRef, a.requestedAmount, a.email || null, a.phone || null],
      );
    },
    async recordSuccess(r) {
      // Never downgrades a row that is already successful (a repeat webhook is a no-op).
      await db.query(
        `insert into peaceway_payments (ref, tx_ref, flw_tx_id, amount, currency, status, paid_at, customer_email, customer_phone, source)
         values ($1, $2, $3, $4, 'NGN', 'successful', $5, $6, $7, $8)
         on conflict (tx_ref) do update set
           flw_tx_id = excluded.flw_tx_id, amount = excluded.amount, currency = 'NGN', status = 'successful',
           paid_at = excluded.paid_at,
           customer_email = coalesce(peaceway_payments.customer_email, excluded.customer_email),
           customer_phone = coalesce(peaceway_payments.customer_phone, excluded.customer_phone),
           source = excluded.source, updated_at = now()
         where peaceway_payments.status <> 'successful'`,
        [r.ref, r.txRef, r.flwTxId, r.amount, r.paidAt, r.email, r.phone, r.source],
      );
    },
    async paidForRef(ref) {
      const rows = await db.query(
        `select amount, currency, paid_at from peaceway_payments
          where ref = $1 and status = 'successful' order by amount desc limit 1`,
        [ref],
      );
      const row = rows[0];
      if (!row) return null;
      const paidAt = row.paid_at instanceof Date ? row.paid_at.toISOString() : String(row.paid_at);
      return { amount: Number(row.amount), currency: String(row.currency), paid_at: paidAt };
    },
    async pendingTxRefs(ref, limit) {
      const rows = await db.query(
        `select tx_ref from peaceway_payments
          where ref = $1 and status = 'pending' and created_at > now() - interval '3 days'
          order by created_at desc limit $2`,
        [ref, limit],
      );
      return rows.map((r) => String(r.tx_ref));
    },
  };
}

// ── Flutterwave (server-side, this project's secret key) ─────────────────────────────────────

export interface FlutterwaveApi {
  verifyById(id: string): Promise<FlwTx | null>;
  verifyByRef(txRef: string): Promise<FlwTx | null>;
}

export function createFlutterwaveApi(secretKey = process.env.FLW_SECRET_KEY, fetchImpl: typeof fetch = fetch): FlutterwaveApi | null {
  if (!secretKey) return null;
  async function get(path: string): Promise<FlwTx | null> {
    const res = await fetchImpl(`https://api.flutterwave.com/v3/${path}`, {
      headers: { Authorization: `Bearer ${secretKey}`, "Content-Type": "application/json" },
      cache: "no-store",
    });
    if (!res.ok) return null;
    const body = (await res.json()) as { status?: string; data?: FlwTx };
    return body?.status === "success" && body.data ? body.data : null;
  }
  return {
    verifyById: (id) => get(`transactions/${encodeURIComponent(id)}/verify`),
    verifyByRef: (txRef) => get(`transactions/verify_by_reference?tx_ref=${encodeURIComponent(txRef)}`),
  };
}

function customerOf(tx: FlwTx): { email: string | null; phone: string | null } {
  const c = tx.customer || {};
  const email = typeof c.email === "string" && c.email ? c.email.toLowerCase().trim() : null;
  const phone = typeof c.phone_number === "string" && c.phone_number ? c.phone_number : null;
  return { email, phone };
}

/** Record a transaction if it passes checkPeacewayTx. Shared by verify, webhook and status. */
export async function recordPeacewayTx(
  store: PeacewayStore,
  tx: FlwTx,
  source: "verify" | "webhook" | "status",
  expectedRef?: string,
  minimum?: number,
): Promise<TxCheck> {
  const check = checkPeacewayTx(tx, expectedRef, minimum);
  if (!check.ok) return check;
  const { email, phone } = customerOf(tx);
  await store.recordSuccess({
    ref: check.ref,
    txRef: String(tx.tx_ref),
    flwTxId: String(tx.id ?? ""),
    amount: check.amount,
    paidAt: check.paidAt,
    email,
    phone,
    source,
  });
  return check;
}

/**
 * The answer GET /api/payment/peaceway/status gives. Reads what is recorded; when nothing paid is
 * recorded it asks Flutterwave about the ref's recent unfinished attempts (the safety net for a
 * closed tab or a lost webhook), records any that succeeded, and answers from that.
 */
export async function peacewayPaidState(store: PeacewayStore, flw: FlutterwaveApi | null, ref: string): Promise<PaidState> {
  const unpaid: PaidState = { paid: false, amount: null, currency: null, paid_at: null };
  let row = await store.paidForRef(ref);
  if (!row && flw) {
    for (const txRef of await store.pendingTxRefs(ref, 3)) {
      const tx = await flw.verifyByRef(txRef);
      if (tx && (await recordPeacewayTx(store, tx, "status", ref)).ok) {
        row = await store.paidForRef(ref);
        break;
      }
    }
  }
  return row ? { paid: true, amount: row.amount, currency: row.currency, paid_at: row.paid_at } : unpaid;
}
