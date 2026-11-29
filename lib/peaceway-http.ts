/** Request guards shared by the /api/payment/peaceway/* routes. */
import type { NextRequest } from "next/server";

const ALLOWED_HOSTS = new Set(["bigquivdigitals.com", "www.bigquivdigitals.com", "localhost"]);

/** Host-exact origin check, the same rule as /api/payment/flutterwave/verify. */
export function fromThisSite(req: NextRequest): boolean {
  const originHeader = req.headers.get("origin") || req.headers.get("referer") || "";
  try {
    return ALLOWED_HOSTS.has(new URL(originHeader).hostname);
  } catch {
    return false;
  }
}

/** A positive naira amount with at most 2 decimals, or null. */
export function parseNaira(v: unknown): number | null {
  const n = typeof v === "number" ? v : Number(v);
  if (!Number.isFinite(n) || n <= 0 || n > 10_000_000) return null;
  return Math.round(n * 100) / 100;
}
