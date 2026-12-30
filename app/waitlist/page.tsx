import type { Metadata } from "next";
import { getSetting } from "@/lib/queries";
import { CLASS_COHORT } from "@/lib/course-prices";
import { OneWaitlistClient } from "./OneWaitlistClient";

/**
 * /waitlist: the ONE waitlist (owner, 30 Dec 2026).
 *
 * It was a chooser between two lists. The owner's ruling: one waitlist, one positioning, and
 * people tick what they came for. /aimastery-waitlist and /greatwork-waitlist redirect here
 * (next.config.ts), and the ?src= tag on those links carries over.
 *
 * The old AI Mastery page promised the class free to the first 100. That offer closed here on
 * 30 Dec 2026. Everyone already on that list (source `aimastery*`, without `aimastery-one`) keeps it.
 */
export const metadata: Metadata = {
  title: "Join the waitlist | BigQuiv Digitals",
  description:
    "One list for everything. Learn a skill with me, get 1-on-1 help, or have me do it for your business. Tick what you want and you hear first.",
  alternates: { canonical: "/waitlist" },
  openGraph: {
    title: "Join the waitlist",
    description: "Learn it with me, or let me do it for you. Tick what you want and you hear first.",
    type: "website",
    url: "/waitlist",
  },
};

export default async function WaitlistPage() {
  // A dropped settings read must never take the sign-up page down: the button falls back to /contact.
  const calendlyUrl = (await getSetting("calendly_url").catch(() => "")) || "/contact";
  const roomUrl = process.env.WHATSAPP_GROUP_URL?.trim() || null;
  return <OneWaitlistClient startsLabel={CLASS_COHORT.startsLabel} calendlyUrl={calendlyUrl} roomUrl={roomUrl} />;
}
