# M2 payment provider boundary

- Added a server-side `PaymentProvider` contract shared by fake and Moosyl adapters.
- Added a deterministic `FakePaymentProvider` with no network access. It signs/verifies test webhooks with HMAC-SHA256 using only `TIMINIT_FAKE_WEBHOOK_SECRET`.
- Added timestamp freshness validation with a default ±300 second replay window.
- Tests cover deterministic checkout, valid HMAC, invalid signature, malformed payload, and timestamp boundaries.

The fake adapter is a CI/test utility, not a runtime fallback. Production/staging selection must be explicit and must never silently switch providers. Moosyl's real webhook event schema and timestamp/signature headers still require confirmation against the merchant sandbox contract before implementing its adapter.
