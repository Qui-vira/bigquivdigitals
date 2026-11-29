"use client";

import { useEffect, useState } from "react";
import { peacewayReturnUrl } from "@/lib/peaceway-payments";

declare global {
  interface Window {
    FlutterwaveCheckout: (config: Record<string, unknown>) => void;
  }
}

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const ORDER_PAGE = "https://www.peacewayonline.com/order/";

type Props = { orderRef: string; amount: number; name: string; phone: string; email: string };

/**
 * The same Flutterwave popup components/FlutterwaveButton.tsx opens, with a Peaceway tx_ref
 * (from /api/payment/peaceway/start), meta.source = "peaceway", and the Peaceway verify route.
 */
export function PeacewayPayClient({ orderRef, amount, name, phone, email: initialEmail }: Props) {
  const [email, setEmail] = useState(initialEmail);
  const [scriptLoaded, setScriptLoaded] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [done, setDone] = useState(false);

  useEffect(() => {
    if (typeof window.FlutterwaveCheckout === "function") {
      setScriptLoaded(true);
      return;
    }
    const src = "https://checkout.flutterwave.com/v3.js";
    const existing = document.querySelector(`script[src="${src}"]`);
    if (existing) {
      existing.addEventListener("load", () => setScriptLoaded(true));
      return;
    }
    const s = document.createElement("script");
    s.src = src;
    s.async = true;
    s.onload = () => setScriptLoaded(true);
    document.head.appendChild(s);
  }, []);

  const notConfirmed = (id: unknown) =>
    `We could not confirm this payment yet. Your order page will update when it clears. Reference: ${String(id)}`;

  async function pay() {
    setError("");
    const cleanEmail = email.trim().toLowerCase();
    if (!EMAIL_RE.test(cleanEmail)) {
      setError("Enter your email. Flutterwave sends your receipt there.");
      return;
    }
    const publicKey = process.env.NEXT_PUBLIC_FLW_PUBLIC_KEY;
    if (!publicKey || !scriptLoaded) {
      setError("Card payment is loading. Try again in a moment.");
      return;
    }
    setBusy(true);
    let txRef = "";
    try {
      const res = await fetch("/api/payment/peaceway/start", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ref: orderRef, amount, email: cleanEmail, phone }),
      });
      const body = await res.json();
      if (!body.ok) throw new Error(body.error || "start failed");
      txRef = body.tx_ref;
    } catch {
      setError("Payment could not start. Check your connection and try again.");
      setBusy(false);
      return;
    }

    try {
      window.FlutterwaveCheckout({
        public_key: publicKey,
        tx_ref: txRef,
        amount,
        currency: "NGN",
        payment_options: "card,banktransfer,ussd",
        customer: { email: cleanEmail, name: name || cleanEmail.split("@")[0], phone_number: phone },
        meta: { source: "peaceway", order_ref: orderRef },
        customizations: {
          title: "Peaceway Pharmacy",
          description: `Order ${orderRef}`,
        },
        callback: async (data: Record<string, unknown>) => {
          if (data.status === "successful" || data.status === "completed") {
            try {
              const res = await fetch("/api/payment/peaceway/verify", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({ transaction_id: data.transaction_id, ref: orderRef, amount }),
              });
              const result = await res.json();
              if (result.success) {
                setDone(true);
                window.location.href = peacewayReturnUrl(orderRef);
                return;
              }
              setError(notConfirmed(data.transaction_id));
            } catch {
              setError(notConfirmed(data.transaction_id));
            }
          } else {
            setError("The payment was not completed. You have not been charged.");
          }
          setBusy(false);
        },
        onclose: () => setBusy(false),
      });
    } catch {
      setError("Payment failed to open. Try again.");
      setBusy(false);
    }
  }

  return (
    <div className="rounded-2xl border border-white/10 bg-white/5 p-6">
      <p className="text-xs uppercase tracking-[0.14em] text-white/60">Peaceway Pharmacy</p>
      <h1 className="mt-1 text-2xl font-bold">Pay for order {orderRef}</h1>
      <p className="mt-3 text-3xl font-bold text-emerald-400">₦{amount.toLocaleString("en-NG")}</p>
      <p className="mt-2 text-sm text-white/70">
        Card, bank transfer or USSD, through Flutterwave. Your order updates as soon as the payment clears.
      </p>

      <label htmlFor="pw-email" className="mt-6 block text-sm font-medium">Email for your receipt</label>
      <input
        id="pw-email"
        type="email"
        inputMode="email"
        autoComplete="email"
        value={email}
        onChange={(e) => setEmail(e.target.value)}
        className="mt-1.5 w-full rounded-xl border border-white/15 bg-black/30 px-4 py-3 text-base text-white outline-none focus:border-emerald-400"
        placeholder="you@example.com"
      />

      <button
        type="button"
        onClick={pay}
        disabled={busy || done}
        className="mt-5 w-full rounded-xl bg-emerald-500 px-4 py-3.5 text-base font-semibold text-black disabled:opacity-60"
      >
        {done ? "Paid. Taking you back…" : busy ? "Opening payment…" : `Pay ₦${amount.toLocaleString("en-NG")}`}
      </button>
      {error && <p role="alert" className="mt-3 text-sm text-red-400">{error}</p>}

      <a href={`${ORDER_PAGE}${encodeURIComponent(orderRef)}`} className="mt-5 inline-block text-sm text-white/70 underline">
        Back to your order
      </a>
    </div>
  );
}
