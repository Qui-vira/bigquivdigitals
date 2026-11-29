import type { Metadata } from "next";
import { PeacewayPayClient } from "./PeacewayPayClient";
import { isPeacewayRef } from "@/lib/peaceway-payments";
import { parseNaira } from "@/lib/peaceway-http";

/**
 * /pay/peaceway: pay a Peaceway Pharmacy order with this site's Flutterwave account.
 * Peaceway links here with ?ref=PW-XXXXXX&amount=...&name=...&phone=...&email=...
 * The amount shown is what Peaceway's order asked for; Peaceway re-checks it against its own
 * total before it marks the order paid. See lib/peaceway-payments.ts.
 */
export const metadata: Metadata = {
  title: "Pay your Peaceway order",
  robots: { index: false, follow: false },
};

type SP = Record<string, string | string[] | undefined>;
const one = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v) ?? "";

export default async function PeacewayPayPage({ searchParams }: { searchParams: Promise<SP> }) {
  const sp = await searchParams;
  const ref = one(sp.ref).trim().toUpperCase();
  const amount = parseNaira(one(sp.amount));
  const valid = isPeacewayRef(ref) && amount !== null;
  return (
    <main className="min-h-screen bg-[#0b0c09] px-4 py-12 text-white">
      <div className="mx-auto w-full max-w-md">
        {valid ? (
          <PeacewayPayClient
            orderRef={ref}
            amount={amount}
            name={one(sp.name).slice(0, 120)}
            phone={one(sp.phone).slice(0, 30)}
            email={one(sp.email).slice(0, 200)}
          />
        ) : (
          <div className="rounded-2xl border border-white/10 bg-white/5 p-6">
            <h1 className="text-xl font-bold">This payment link is not complete</h1>
            <p className="mt-2 text-sm text-white/70">
              Go back to your order on peacewayonline.com and tap Pay online again.
            </p>
            <a className="mt-4 inline-block text-sm text-emerald-400 underline" href="https://www.peacewayonline.com/orders">
              Back to Peaceway
            </a>
          </div>
        )}
      </div>
    </main>
  );
}
