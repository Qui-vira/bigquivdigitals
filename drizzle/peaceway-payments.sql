-- Peaceway Pharmacy orders paid through this site's Flutterwave account (lib/peaceway-payments.ts).
-- ADDITIVE ONLY: creates one new table, touches nothing else. Owner approved 29 Nov 2026.
-- Applied with: node --env-file=.env.local scripts/apply-peaceway-payments.mjs  (Neon, DATABASE_URL)
-- Neon has no Supabase service_role. The table is reachable only through this server's
-- DATABASE_URL connection; the only public reader is /api/payment/peaceway/status, which returns
-- paid / amount / currency / paid_at and no personal data.

create extension if not exists pgcrypto;

create table if not exists peaceway_payments (
  id               uuid primary key default gen_random_uuid(),
  ref              text not null check (ref ~ '^PW-[A-HJ-NP-Z2-9]{6}$'),
  tx_ref           text not null unique,
  flw_tx_id        text null,
  requested_amount numeric(12,2) null,
  amount           numeric(12,2) null,
  currency         text not null default 'NGN' check (currency = 'NGN'),
  status           text not null default 'pending' check (status in ('pending','successful','failed')),
  paid_at          timestamptz null,
  customer_email   text null,
  customer_phone   text null,
  source           text null check (source in ('start','verify','webhook','status')),
  created_at       timestamptz not null default now(),
  updated_at       timestamptz not null default now()
);

create index if not exists peaceway_payments_ref_idx on peaceway_payments (ref, status);
