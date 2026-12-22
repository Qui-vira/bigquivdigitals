"use client";

import { useEffect, useState } from "react";
import { formatPrice } from "@/lib/format-price";
import { newClassTxRef } from "@/lib/course-prices";

declare global {
  interface Window {
    FlutterwaveCheckout: (config: Record<string, unknown>) => void;
  }
}

interface FlutterwaveButtonProps {
  email: string;
  amount: number;
  currency: string;
  serviceName: string;
  onValidate: () => boolean;
  onSuccess: () => void;
  /**
   * The /classes products pass their prefix (CLS-EDIT-, CO2-AGENT-, ...) so the
   * webhook and the verify route can tell which product was bought. Omitted, the
   * ref stays "QV-<time>", which is what AI Mastery and The Great Work have
   * always sent and what the routes treat as an AI class payment.
   */
  txRefPrefix?: string;
}

export function FlutterwaveButton({
  email,
  amount,
  currency,
  serviceName,
  onValidate,
  onSuccess,
  txRefPrefix,
}: FlutterwaveButtonProps) {
  const [scriptLoaded, setScriptLoaded] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    if (typeof window !== "undefined" && typeof window.FlutterwaveCheckout === "function") {
      // Payment logic left exactly as it was (paper redesign is visual only).
      // eslint-disable-next-line react-hooks/set-state-in-effect
      setScriptLoaded(true);
      return;
    }
    const existing = document.querySelector('script[src="https://checkout.flutterwave.com/v3.js"]');
    if (existing) {
      existing.addEventListener("load", () => setScriptLoaded(true));
      return;
    }
    const script = document.createElement("script");
    script.src = "https://checkout.flutterwave.com/v3.js";
    script.async = true;
    script.onload = () => setScriptLoaded(true);
    document.head.appendChild(script);
  }, []);

  async function handlePay() {
    if (!onValidate()) return;
    if (!scriptLoaded) {
      setError("Payment system loading, please try again.");
      return;
    }

    const publicKey = process.env.NEXT_PUBLIC_FLW_PUBLIC_KEY;
    if (!publicKey) {
      setError("Card payments not yet configured. Contact us directly to pay.");
      return;
    }

    setError("");
    setLoading(true);

    try {
      window.FlutterwaveCheckout({
        public_key: publicKey,
        tx_ref: txRefPrefix ? newClassTxRef(txRefPrefix) : `QV-${Date.now()}`,
        amount,
        currency,
        payment_options: "card,banktransfer,ussd",
        customer: {
          email,
          name: email.split("@")[0],
        },
        customizations: {
          title: "BigQuiv Digitals",
          description: serviceName,
          logo: "https://bigquivdigitals.com/logo.png",
        },
        callback: async (data: Record<string, unknown>) => {
          if (data.status === "successful") {
            try {
              const res = await fetch("/api/payment/flutterwave/verify", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({ transaction_id: data.transaction_id }),
              });
              const result = await res.json();
              if (result.success) {
                onSuccess();
              } else if (result.paid) {
                // Money moved, the seat did not save. Say so, or they pay twice.
                setError("Your payment went through, but we could not save it yet. Do not pay again. DM @Quivira_Ophir with this transaction ID: " + data.transaction_id);
              } else {
                setError("Payment verification failed. DM @Quivira_Ophir with your transaction ID: " + data.transaction_id);
              }
            } catch {
              setError("Verification error. DM @Quivira_Ophir with transaction ID: " + data.transaction_id);
            }
          } else {
            setError("Payment was not completed.");
          }
          setLoading(false);
        },
        onclose: () => setLoading(false),
      });
    } catch {
      setError("Payment failed to launch. Please try again.");
      setLoading(false);
    }
  }

  return (
    <div className="grid gap-3">
      <button
        type="button"
        onClick={handlePay}
        disabled={loading}
        className="v3-btn v3-pay__btn"
      >
        {loading ? "Processing..." : `Pay ${formatPrice(amount, currency)} with Card / Bank`}
      </button>
      {error && <p role="alert" className="v3-pay__err">{error}</p>}
    </div>
  );
}
