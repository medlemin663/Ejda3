# M2 implementation notes — pricing foundation

## Implemented in this commit

- Pure deterministic pricing calculation in `src/lib/pricing.ts`.
- The 15 category rates and 5 geographic factors supplied in the M2 brief.
- Integer-cent arithmetic in MRU to keep the breakdown balanced after rounding.
- Unit coverage for all 75 category/tier combinations, unknown category/tier fallbacks, zero, one MRU, the configured upper bound, invalid amounts, and balance conservation.

## Integration constraints discovered in the existing repository

The current schema is not the schema shown in the proposed M2 SQL:

- The commerce lifecycle is represented by `operations` plus source rows in `orders`; order participants and business ownership are resolved through `operations`.
- The repository already has `payment_attempts` and `payment_provider_events`, deliberately restricted to Moosyl sandbox. Adding a second generic `payments` table would duplicate payment state.
- The existing `operation_events` table and `transition_operation` function are the workflow foundation. A webhook cannot call the authenticated-user transition function as-is because it has no `auth.uid()`; a separate service-role-only atomic payment transition is required.
- The existing double-entry ledger consists of `ledger_transactions`, `ledger_entries`, `ledger_accounts`, and `deal_commissions`. A parallel `order_ledger` would violate the existing accounting model.
- The app already has notification center tables and functions. M2 needs a transactional outbox that feeds those notifications; it must not send FCM from the webhook.

The next M2 slice must therefore extend these existing structures rather than introduce parallel tables.

## Finance/legal gate

The VAT rate (16%) and commission schedule are represented exactly as supplied for calculation and testing. They are not independently verified tax/legal determinations. Live charging and production ledger posting must remain disabled until the applicable tax basis, commission schedule, and accounting treatment are approved by the responsible Finance/Legal owner.

## Not claimed

This is the pricing engine foundation only. It does not yet create orders, initiate Moosyl checkout, verify/process payment webhooks, post ledger entries, drain notification outbox, schedule Cloudflare Cron, or pass a full payment E2E test.
