import { NextRequest, NextResponse } from "next/server";
import { getNeonAdmin } from "@/lib/neon";
import { sendPurchaseConfirmation } from "@/lib/send-purchase-email";
import { assertPaidEnough, routeTxRef } from "@/lib/course-prices";
import { dispatchCompanionFlutterwave } from "@/lib/companion/webhook-dispatch";
import { confirmClassPayment, getClassDeps } from "@/lib/class-payments";
import { alertPaidNotRecorded, paidCharge, type PaidCharge } from "@/lib/payment-alerts";
import { refreshStored, TAGS } from "@/lib/db-cache";
import { createNeonPeacewayStore, recordPeacewayTx, type FlwTx } from "@/lib/peaceway-payments";

const COURSE_SLUG = "ai-content-mastery";

export async function POST(req: NextRequest) {
  // Set once a real, successful charge for this site is in hand. If anything after
  // that throws, the owner is told: the money has already moved.
  let charge: PaidCharge | null = null;
  try {
    // Flutterwave verifies webhooks via a secret hash header, not HMAC
    const signature = req.headers.get("verif-hash");
    const secretHash = process.env.FLW_SECRET_HASH;

    // Unconditional. This read `if (secretHash && ...)`, so an empty
    // FLW_SECRET_HASH turned the only authentication on a purchase-granting
    // endpoint into a no-op. Same shape that left the Telegram webhooks open.
    if (!secretHash || signature !== secretHash) {
      return NextResponse.json({ error: "Invalid signature" }, { status: 401 });
    }

    const event = await req.json() as Record<string, unknown>;
    const eventType = event.event as string;
    const data = (event.data || {}) as Record<string, unknown>;

    /**
     * ROUTING BY tx_ref PREFIX (lib/course-prices.ts routeTxRef). Nothing else
     * decides what a payment buys. Until 25 Nov 2026 every non-TEC payment became
     * an AI class seat, which would have turned a trading bot payment (QBOT-,
     * also ₦30,000) into a course seat with a Telegram invite.
     *
     *   TEC-               TheEditCompanion handler, never a course seat
     *   QBOT-              opportunity-agent's bot payments: acknowledged, nothing written
     *   CLS-*, CO2-*, CO3-* a /classes product: lib/class-payments.ts
     *   QV-                the AI Mastery class, the code below, unchanged
 *   PW-                a Peaceway Pharmacy order: peaceway_payments only, never a course seat
     *   anything else      acknowledged, nothing written
     */
    const route = routeTxRef(data.tx_ref);

    // TheEditCompanion guard: tx_ref "TEC-..." is another product. Hand it to the
    // companion handler and stop, so it can never become an AI class seat.
    if (route.kind === "companion") {
      return dispatchCompanionFlutterwave(signature, event);
    }

    // Trading bot guard: QBOT- payments belong to another system that confirms
    // them itself. Never a course seat, never an email from here.
    if (route.kind === "bot") {
      return NextResponse.json({ received: true, recorded: false });
    }

    if (eventType === "charge.completed" && data.status === "successful" && route.kind !== "unknown") {
      charge = paidCharge(data);
    }

    // Peaceway guard: PW- payments are pharmacy orders. Recorded in peaceway_payments (only
    // when successful, NGN and a valid Peaceway tx_ref) and nothing else: no seat, no email.
    if (route.kind === "peaceway") {
      if (eventType !== "charge.completed") return NextResponse.json({ received: true, recorded: false });
      const result = await recordPeacewayTx(createNeonPeacewayStore(), data as FlwTx, "webhook");
      if (!result.ok) console.error(`[Flutterwave] Peaceway webhook not recorded, tx ${String(data.id ?? "")}: ${result.reason}`);
      return NextResponse.json({ received: true, recorded: result.ok });
    }

    if (route.kind === "class") {
      if (eventType !== "charge.completed" || data.status !== "successful") {
        return NextResponse.json({ received: true });
      }
      const customer = (data.customer || {}) as Record<string, unknown>;
      const result = await confirmClassPayment(await getClassDeps(), {
        product: route.product,
        txRef: data.tx_ref as string,
        amount: data.amount,
        currency: (data.currency as string) || "NGN",
        email: String(customer.email ?? ""),
        name: String(customer.name ?? ""),
        chargedAt: data.created_at,
        source: "webhook",
      });
      if (result.ok && result.created) refreshStored(TAGS.classSeats);
      return NextResponse.json({ received: true, recorded: result.ok });
    }

    if (eventType === "charge.completed" && data.status === "successful") {
      // Only QV- refs are AI class payments. An unknown prefix, or a tx_ref
      // that is not a string, grants nothing.
      if (route.kind !== "ai-mastery") {
        console.error(`[Flutterwave] Webhook ignored, unknown tx_ref prefix, tx ${String(data.id ?? "")}`);
        return NextResponse.json({ received: true, recorded: false });
      }

      const customer = (data.customer || {}) as Record<string, unknown>;
      const email = (customer.email as string || "").toLowerCase().trim();
      const amount = data.amount as number;
      const currency = data.currency as string || "NGN";
      const txRef = data.tx_ref as string;
      const customerName = customer.name as string || "";

      // The same rule as the verify route: successful is not sufficient. A
      // webhook carrying a real signature still reports whatever amount was
      // charged, and the amount originated in the browser.
      const priced = assertPaidEnough(COURSE_SLUG, amount, currency);
      if (!priced.ok) {
        console.error(`[Flutterwave] Webhook rejected, tx ${txRef}: ${priced.reason}`);
        return NextResponse.json({ received: true, recorded: false });
      }

      console.log("[Flutterwave] Payment confirmed:", {
        txRef,
        txId: data.id,
        amount,
        currency,
        email,
        timestamp: new Date().toISOString(),
      });

      const supabase = getNeonAdmin();

      // Record purchase (ignore conflict if already exists)
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      const saved = await (supabase.from("course_purchases") as any).upsert(
        {
          email,
          first_name: customerName.split(" ")[0] || null,
          course_slug: COURSE_SLUG,
          amount,
          currency,
          payment_method: "flutterwave",
          transaction_ref: txRef,
          status: "confirmed",
        },
        { onConflict: "email,course_slug" }
      );
      // pg-client returns its error instead of throwing. Unchecked, a dead database
      // still sent the buyer a confirmation for a seat that was never written.
      if (saved.error) throw new Error(saved.error.message);

      // Add buyer to email list (prospects)
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      await (supabase.from("prospects") as any).upsert(
        {
          email,
          first_name: customerName.split(" ")[0] || null,
        },
        { onConflict: "email" }
      );

      // Send confirmation email with course access link
      if (email) {
        try {
          await sendPurchaseConfirmation(email, customerName.split(" ")[0] || undefined);
          // eslint-disable-next-line @typescript-eslint/no-explicit-any
          await (supabase.from("course_purchases") as any)
            .update({ email_sent: true })
            .eq("transaction_ref", txRef);
        } catch (emailErr) {
          console.error(`[Flutterwave] Email send failed for ${email}:`, emailErr);
        }
      }
    }

    return NextResponse.json({ received: true });
  } catch (err) {
    console.error("[Flutterwave] Webhook error:", err);
    if (charge) await alertPaidNotRecorded(charge, err);
    return NextResponse.json({ error: "Webhook processing failed" }, { status: 500 });
  }
}
