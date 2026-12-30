import { CLASS_PRODUCTS } from "./course-prices";

/**
 * The one waitlist (owner, 30 Dec 2026): everybody joins the same list and ticks what they want.
 * The form and the API both read this file, so a choice can never exist in one and not the other.
 */
export const WANTS = [
  { id: "skill", label: "Teach me 1 skill" },
  { id: "all", label: "Teach me all 7 skills" },
  { id: "coaching", label: "Teach me 1-on-1" },
  { id: "hire", label: "Do it for my business" },
  { id: "sunday", label: "Just send me the free Sunday email" },
] as const;

export type Want = (typeof WANTS)[number]["id"];

export const SKILLS = CLASS_PRODUCTS.filter((p) => p.kind === "niche").map((p) => ({ id: p.niche, label: p.name }));

export type Choices = { ok: true; wants: string; whatsapp: string } | { ok: false; error: string };

/** Turns a request body into "skill:editing+hire" and a clean phone number. Unknown values are dropped. */
export function readChoices(body: { wants?: unknown; skill?: unknown; whatsapp?: unknown }): Choices {
  const picked = Array.isArray(body.wants) ? body.wants : [];
  const skill = SKILLS.find((s) => s.id === body.skill)?.id;
  const wants = WANTS.filter((w) => picked.includes(w.id))
    .map((w) => (w.id === "skill" && skill ? `skill:${skill}` : w.id))
    .join("+");

  const raw = typeof body.whatsapp === "string" ? body.whatsapp.trim() : "";
  if (!raw) return { ok: true, wants, whatsapp: "" };
  const digits = raw.replace(/\D/g, "");
  if (/[^\d\s()+.-]/.test(raw) || digits.length < 7 || digits.length > 15) {
    return { ok: false, error: "Check the WhatsApp number, or leave it empty." };
  }
  return { ok: true, wants, whatsapp: (raw.startsWith("+") ? "+" : "") + digits };
}
