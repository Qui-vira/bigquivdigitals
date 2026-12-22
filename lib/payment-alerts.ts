/**
 * A PAID CUSTOMER MUST NEVER DISAPPEAR (22 Dec 2026).
 *
 * Neon hit its monthly limit on 16 Dec 2026 and every query answered 402. Both
 * Flutterwave routes then returned a bare 500: money taken, no seat, no email,
 * no alert. This tells the owner, over channels that do not need the database
 * (Resend and Telegram).
 *
 * It can arrive twice for one payment (webhook, its retries, and verify). That is
 * deliberate: deduplicating would need the database that is down.
 */
import { createDefaultNotifier, type Notifier } from "./companion/emails/notify";

export type PaidCharge = {
  txRef: string;
  transactionId: string;
  amount: unknown;
  currency: string;
  email: string;
};

let override: Notifier | null = null;
/** Tests only. */
export function setPaymentAlertNotifierForTests(n: Notifier | null) {
  override = n;
}

/** Reads the alert's fields off a Flutterwave transaction object. */
export function paidCharge(data: Record<string, unknown>): PaidCharge {
  const customer = (data.customer || {}) as Record<string, unknown>;
  return {
    txRef: String(data.tx_ref ?? ""),
    transactionId: String(data.id ?? ""),
    amount: data.amount,
    currency: String(data.currency ?? "NGN"),
    email: String(customer.email ?? "").toLowerCase().trim(),
  };
}

/** Never throws: it runs while another failure is being handled. */
export async function alertPaidNotRecorded(charge: PaidCharge, err: unknown): Promise<void> {
  try {
    const reason = (err instanceof Error ? err.message : String(err)).replace(/postgres(ql)?:\/\/\S+/g, "[database]").slice(0, 200);
    const sent = await (override ?? createDefaultNotifier()).alertOwner(
      `PAID BUT NOT SAVED: ${charge.currency} ${String(charge.amount)}`,
      [
        "A customer paid, but the site could not finish saving it. They may have no seat and no email.",
        `Buyer: ${charge.email || "no email given"}`,
        `Reference: ${charge.txRef}`,
        `Flutterwave transaction ID: ${charge.transactionId}`,
        `Reason: ${reason}`,
        "Action: tell the buyer you have their payment. Once the site's database is back, ask Claude to record this transaction ID.",
        "This alert can arrive more than once for the same payment.",
      ].join("\n"),
    );
    if (!sent) console.error(`[payments] PAID BUT NOT SAVED and the owner alert failed too, tx ${charge.txRef}`);
  } catch {
    console.error(`[payments] PAID BUT NOT SAVED and the owner alert threw, tx ${charge.txRef}`);
  }
}
