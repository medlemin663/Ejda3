# Generated code audit — TIMINIT

- Generated UTC: 2027-01-02T11:25:43.790Z
- Commit: 457b83cbe8b0c55340b7ffdb8a43e84e82ea5089
- Scope: static repository scan only; no external connections.

## Summary

| Metric           | Count |
| ---------------- | ----: |
| routes           |    25 |
| libraries        |    32 |
| components       |    55 |
| tests            |    17 |
| migrations       |    47 |
| scripts          |     4 |
| workflows        |    10 |
| exportedSymbols  |   104 |
| markdownFiles    |    34 |
| localLinks       |    24 |
| brokenLocalLinks |     0 |

## Routes

| Route               | File                                             | Loader | Server function | Form |
| ------------------- | ------------------------------------------------ | -----: | --------------: | ---: |
| /                   | src/routes/__root.tsx                            |      — |               — |    — |
| /account            | src/routes/_authenticated/account.tsx            |    yes |               — |  yes |
| /admin              | src/routes/_authenticated/admin.tsx              |    yes |               — |    — |
| /brokerage          | src/routes/_authenticated/brokerage.tsx          |      — |               — |  yes |
| /moderation-support | src/routes/_authenticated/moderation-support.tsx |    yes |               — |  yes |
| /notifications      | src/routes/_authenticated/notifications.tsx      |    yes |               — |  yes |
| /operations         | src/routes/_authenticated/operations.tsx         |    yes |               — |    — |
| /queues             | src/routes/_authenticated/queues.tsx             |    yes |               — |    — |
| /referrals          | src/routes/_authenticated/referrals.tsx          |    yes |               — |    — |
| /rewards            | src/routes/_authenticated/rewards.tsx            |    yes |               — |  yes |
| /                   | src/routes/_authenticated/route.tsx              |    yes |               — |    — |
| /security-center    | src/routes/_authenticated/security-center.tsx    |    yes |               — |    — |
| /studio             | src/routes/_authenticated/studio.tsx             |    yes |               — |  yes |
| /auth               | src/routes/auth.tsx                              |      — |               — |  yes |
| /discover           | src/routes/discover.tsx                          |    yes |               — |  yes |
| /download           | src/routes/download.tsx                          |      — |               — |    — |
| /                   | src/routes/index.tsx                             |    yes |               — |  yes |
| /legal              | src/routes/legal.tsx                             |      — |               — |    — |
| /market             | src/routes/market.tsx                            |    yes |               — |  yes |
| /mfa-challenge      | src/routes/mfa-challenge.tsx                     |      — |               — |  yes |
| /rental             | src/routes/rental.tsx                            |    yes |               — |  yes |
| /reset-password     | src/routes/reset-password.tsx                    |      — |               — |  yes |
| /services           | src/routes/services.tsx                          |    yes |               — |  yes |
| /support            | src/routes/support.tsx                           |      — |               — |  yes |
| /transport          | src/routes/transport.tsx                         |    yes |               — |  yes |

## Library modules and likely test references

| Module                                  | Test reference                                                                        |
| --------------------------------------- | ------------------------------------------------------------------------------------- |
| src/lib/account.functions.ts            | No likely filename/content match; manual review required                              |
| src/lib/admin.functions.ts              | No likely filename/content match; manual review required                              |
| src/lib/auth-errors.test.ts             | src/lib/auth-errors.test.ts                                                           |
| src/lib/auth-errors.ts                  | src/lib/auth-errors.test.ts                                                           |
| src/lib/catalog.functions.ts            | No likely filename/content match; manual review required                              |
| src/lib/commission.ts                   | src/test/commission.test.ts                                                           |
| src/lib/error-capture.ts                | No likely filename/content match; manual review required                              |
| src/lib/error-page.ts                   | No likely filename/content match; manual review required                              |
| src/lib/format.ts                       | src/lib/safe-release-utils.test.ts, src/lib/whatsapp.test.ts, src/test/format.test.ts |
| src/lib/listing-media.ts                | No likely filename/content match; manual review required                              |
| src/lib/merchant-analytics.functions.ts | No likely filename/content match; manual review required                              |
| src/lib/mfa.test.ts                     | src/lib/mfa.test.ts                                                                   |
| src/lib/mfa.ts                          | src/lib/mfa.test.ts, src/test/auth-ui.test.tsx                                        |
| src/lib/module-contracts.ts             | src/test/module-contracts.test.ts                                                     |
| src/lib/notifications.functions.ts      | No likely filename/content match; manual review required                              |
| src/lib/points.functions.ts             | No likely filename/content match; manual review required                              |
| src/lib/points.server.ts                | No likely filename/content match; manual review required                              |
| src/lib/queries.ts                      | No likely filename/content match; manual review required                              |
| src/lib/safe-release-utils.test.ts      | src/lib/safe-release-utils.test.ts                                                    |
| src/lib/security-center.test.ts         | src/lib/security-center.test.ts                                                       |
| src/lib/security-center.ts              | src/lib/security-center.test.ts, src/test/routing-coverage.test.tsx                   |
| src/lib/security-findings.test.ts       | src/lib/security-findings.test.ts                                                     |
| src/lib/security-headers.test.ts        | src/lib/security-headers.test.ts                                                      |
| src/lib/security-headers.ts             | src/lib/security-headers.test.ts                                                      |
| src/lib/support.functions.ts            | No likely filename/content match; manual review required                              |
| src/lib/transport-operations.test.ts    | src/lib/transport-operations.test.ts                                                  |
| src/lib/transport-operations.ts         | src/lib/transport-operations.test.ts                                                  |
| src/lib/utils.ts                        | src/lib/safe-release-utils.test.ts                                                    |
| src/lib/whatsapp.test.ts                | src/lib/whatsapp.test.ts                                                              |
| src/lib/whatsapp.ts                     | src/lib/auth-errors.test.ts, src/lib/whatsapp.test.ts                                 |
| src/lib/worker-version.test.ts          | src/lib/worker-version.test.ts                                                        |
| src/lib/worker-version.ts               | src/lib/worker-version.test.ts                                                        |

## SQL inventory

### tables (51)

- admin_audit_logs
- appointments
- brokerage_agreements
- brokerage_events
- brokerage_listings
- brokerage_promotions
- brokerage_public_offers
- business_members
- business_referrals
- businesses
- cash_refunds
- categories
- cities
- deal_commissions
- drivers
- favorites
- ledger_accounts
- ledger_entries
- ledger_transactions
- listing_offers
- loyalty_accounts
- loyalty_transactions
- notification_preferences
- notifications
- operation_events
- operations
- order_items
- orders
- payment_collections
- point_policies
- point_redemptions
- point_transfer_approvals
- point_transfers
- products
- profiles
- queue_tickets
- referrals
- reminders
- rental_bookings
- rental_items
- reward_rules
- routes
- service_queues
- services
- stores
- support_tickets
- transport_companies
- trip_bookings
- trips
- user_roles
- vehicles

### functions (45)

- advance_queue
- assert_ledger_transaction_balanced
- award_completed_operation
- book_appointment
- book_rental
- book_trip
- bootstrap_super_admin
- can_manage_brokerage_public_offer
- cancel_queue_ticket
- close_deal_commission
- create_business_with_referral
- create_operation_event
- deactivate_brokerage_offers_when_listing_paused
- execute_point_transfer
- get_brokerage_listing_base_price
- grant_staff_role
- guard_business_verification_level
- handle_new_user
- has_role
- hide_notification
- is_business_owner
- join_queue
- log_brokerage_listing_created
- mark_all_notifications_read
- mark_notification_read
- place_order
- protect_business_referral
- protect_profile_referral_fields
- qualify_referrals_after_full_collection
- record_business_referral
- record_cash_collection
- record_cash_refund
- request_brokerage_promotion
- request_point_redemption
- reset_referrals_after_operation_refund
- resolve_point_recipient
- respond_brokerage_proposal
- respond_listing_offer
- respond_support_ticket
- reverse_deal_commissions
- review_point_redemption
- set_brokerage_offer_active
- submit_brokerage_proposal
- transition_operation
- validate_trip_assets

### triggers (13)

- brokerage_listing_created_audit
- brokerage_listing_pause_deactivates_offers
- guard_business_verification_level_update
- on_auth_user_created
- operation_created
- operation_reward
- protect_business_referral_before_update
- protect_profile_referral_fields_before_update
- qualify_referrals_after_commission_recorded
- record_business_referral_after_insert
- reset_referrals_after_operation_refund
- reverse_commissions_on_refund
- validate_trip_assets_before_write

### policies (24)

- Anonymous
- Appointment
- Authenticated
- Broker
- Buyers
- Company
- Customers
- Listing
- Members
- Offer
- Only
- Operation
- Order
- Owners
- Participants
- Public
- Published
- Referral
- Referrers
- Rental
- Super
- Transfer
- Trip
- Users

### indexes (89)

- admin_audit_logs_actor_idx
- appointments_customer_idx
- appointments_service_idx
- brokerage_agreements_broker_idx
- brokerage_agreements_listing_idx
- brokerage_agreements_owner_id_fk_idx
- brokerage_agreements_proposed_by_fk_idx
- brokerage_events_actor_id_fk_idx
- brokerage_events_agreement_id_fk_idx
- brokerage_events_listing_idx
- brokerage_listings_business_id_fk_idx
- brokerage_listings_open_idx
- brokerage_listings_owner_idx
- brokerage_one_active_agreement_per_broker_listing
- brokerage_promotions_active_idx
- brokerage_promotions_public_offer_id_fk_idx
- brokerage_promotions_requested_by_fk_idx
- brokerage_promotions_reviewed_by_fk_idx
- brokerage_public_offers_broker_id_fk_idx
- brokerage_public_offers_discovery_idx
- brokerage_public_offers_listing_id_fk_idx
- brokerage_public_offers_owner_id_fk_idx
- business_members_business_idx
- business_members_user_business_idx
- business_referrals_qualified_operation_key
- business_referrals_referrer_created_idx
- businesses_owner_id_idx
- businesses_referral_code_key
- businesses_referred_by_business_id_idx
- businesses_referred_by_idx
- cash_refunds_refunded_by_fk_idx
- deal_commissions_operation_idx
- drivers_company_idx
- drivers_user_idx
- favorites_product_idx
- ledger_entries_account_idx
- ledger_entries_transaction_idx
- ledger_transactions_operation_idx
- listing_offers_buyer_idx
- listing_offers_product_idx
- loyalty_transactions_user_idx
- notifications_operation_idx
- notifications_user_idx
- notifications_user_unread_idx
- one_active_passenger_per_seat
- operation_events_actor_idx
- operation_events_operation_idx
- operations_business_idx
- operations_customer_idx
- order_items_order_idx
- order_items_product_idx
- orders_customer_idx
- orders_store_idx
- payment_collections_collected_by_idx
- payment_collections_operation_idx
- point_redemptions_reviewer_idx
- point_redemptions_user_idx
- point_transfer_approvals_recipient_idx
- point_transfer_approvals_sender_idx
- point_transfers_recipient_idx
- point_transfers_sender_idx
- products_category_idx
- products_search_idx
- products_store_idx
- profiles_referred_by_idx
- queue_tickets_customer_idx
- queue_tickets_queue_status_idx
- referrals_referrer_idx
- reminders_operation_idx
- reminders_user_due_idx
- rental_bookings_customer_idx
- rental_bookings_item_idx
- rental_items_business_idx
- rental_items_category_idx
- routes_company_idx
- service_queues_business_idx
- service_queues_service_idx
- services_business_idx
- services_category_idx
- stores_business_idx
- stores_category_idx
- support_tickets_responder_idx
- support_tickets_user_idx
- trip_bookings_customer_idx
- trip_bookings_trip_idx
- trips_driver_idx
- trips_route_idx
- trips_vehicle_idx
- vehicles_company_idx

### rlsEnabled (51)

- admin_audit_logs
- appointments
- brokerage_agreements
- brokerage_events
- brokerage_listings
- brokerage_promotions
- brokerage_public_offers
- business_members
- business_referrals
- businesses
- cash_refunds
- categories
- cities
- deal_commissions
- drivers
- favorites
- ledger_accounts
- ledger_entries
- ledger_transactions
- listing_offers
- loyalty_accounts
- loyalty_transactions
- notification_preferences
- notifications
- operation_events
- operations
- order_items
- orders
- payment_collections
- point_policies
- point_redemptions
- point_transfer_approvals
- point_transfers
- products
- profiles
- queue_tickets
- referrals
- reminders
- rental_bookings
- rental_items
- reward_rules
- routes
- service_queues
- services
- stores
- support_tickets
- transport_companies
- trip_bookings
- trips
- user_roles
- vehicles

### rlsForced (0)

- None extracted.

### grants (267)

- None extracted.

### revokes (86)

- None extracted.

### securityDefiner (42)

- advance_queue
- assert_ledger_transaction_balanced
- award_completed_operation
- book_appointment
- book_rental
- book_trip
- bootstrap_super_admin
- can_manage_brokerage_public_offer
- cancel_queue_ticket
- close_deal_commission
- create_business_with_referral
- create_operation_event
- deactivate_brokerage_offers_when_listing_paused
- execute_point_transfer
- get_brokerage_listing_base_price
- grant_staff_role
- handle_new_user
- has_role
- hide_notification
- is_business_owner
- join_queue
- log_brokerage_listing_created
- mark_all_notifications_read
- mark_notification_read
- place_order
- protect_business_referral
- qualify_referrals_after_full_collection
- record_business_referral
- record_cash_collection
- record_cash_refund
- request_brokerage_promotion
- request_point_redemption
- reset_referrals_after_operation_refund
- resolve_point_recipient
- respond_brokerage_proposal
- respond_listing_offer
- respond_support_ticket
- reverse_deal_commissions
- review_point_redemption
- set_brokerage_offer_active
- submit_brokerage_proposal
- transition_operation

## Migrations

| History  | File                                                                                    | Timestamp      |
| -------- | --------------------------------------------------------------------------------------- | -------------- |
| drizzle  | drizzle/migrations/0000_timinit_identity_business_foundation.sql                        | unknown        |
| drizzle  | drizzle/migrations/0001_timinit_operations_engine.sql                                   | unknown        |
| drizzle  | drizzle/migrations/0002_timinit_operation_transitions_and_referrals.sql                 | unknown        |
| drizzle  | drizzle/migrations/0003_timinit_notifications_and_integrity.sql                         | unknown        |
| drizzle  | drizzle/migrations/0004_timinit_commission_double_entry_ledger.sql                      | unknown        |
| drizzle  | drizzle/migrations/0005_timinit_expanded_commerce_catalog.sql                           | unknown        |
| drizzle  | drizzle/migrations/0006_timinit_media_and_digital_queues.sql                            | unknown        |
| drizzle  | drizzle/migrations/0007_timinit_admin_role_types.sql                                    | unknown        |
| drizzle  | drizzle/migrations/0008_timinit_points_operation_type.sql                               | unknown        |
| drizzle  | drizzle/migrations/0009_timinit_security_access_hardening.sql                           | unknown        |
| drizzle  | drizzle/migrations/0010_timinit_operation_transition_state_machine.sql                  | unknown        |
| drizzle  | drizzle/migrations/0010_timinit_points_transfers_redemptions_admin.sql                  | unknown        |
| drizzle  | drizzle/migrations/0011_timinit_financial_refund_state.sql                              | unknown        |
| drizzle  | drizzle/migrations/0011_timinit_notifications_reminders_support.sql                     | unknown        |
| drizzle  | drizzle/migrations/0012_bind_listing_media_reads_to_owner.sql                           | unknown        |
| drizzle  | drizzle/migrations/0012_timinit_cash_collection_idempotency.sql                         | unknown        |
| drizzle  | drizzle/migrations/0013_timinit_ledger_balance_enforcement.sql                          | unknown        |
| drizzle  | drizzle/migrations/0014_timinit_commission_close_idempotency.sql                        | unknown        |
| supabase | supabase/migrations/20261220133135_0000_timinit_identity_business_foundation.sql        | 20261220133135 |
| supabase | supabase/migrations/20261220133139_0001_timinit_operations_engine.sql                   | 20261220133139 |
| supabase | supabase/migrations/20261220133142_0002_timinit_operation_transitions_and_referrals.sql | 20261220133142 |
| supabase | supabase/migrations/20261220133144_0003_timinit_notifications_and_integrity.sql         | 20261220133144 |
| supabase | supabase/migrations/20261220133815_0004_timinit_commission_double_entry_ledger.sql      | 20261220133815 |
| supabase | supabase/migrations/20261220133818_0005_timinit_expanded_commerce_catalog.sql           | 20261220133818 |
| supabase | supabase/migrations/20261220133820_0006_timinit_media_and_digital_queues.sql            | 20261220133820 |
| supabase | supabase/migrations/20261220133822_0007_timinit_admin_role_types.sql                    | 20261220133822 |
| supabase | supabase/migrations/20261220133825_0008_timinit_points_operation_type.sql               | 20261220133825 |
| supabase | supabase/migrations/20261220133827_0009_timinit_security_access_hardening.sql           | 20261220133827 |
| supabase | supabase/migrations/20261220133835_0010_timinit_operation_transition_state_machine.sql  | 20261220133835 |
| supabase | supabase/migrations/20261220133838_0010_timinit_points_transfers_redemptions_admin.sql  | 20261220133838 |
| supabase | supabase/migrations/20261220133841_0011_timinit_notifications_reminders_support.sql     | 20261220133841 |
| supabase | supabase/migrations/20261220133844_0011_timinit_financial_refund_state.sql              | 20261220133844 |
| supabase | supabase/migrations/20261220133848_0012_bind_listing_media_reads_to_owner.sql           | 20261220133848 |
| supabase | supabase/migrations/20261220133851_0012_timinit_cash_collection_idempotency.sql         | 20261220133851 |
| supabase | supabase/migrations/20261220133853_0013_timinit_ledger_balance_enforcement.sql          | 20261220133853 |
| supabase | supabase/migrations/20261220133856_0014_timinit_commission_close_idempotency.sql        | 20261220133856 |
| supabase | supabase/migrations/20261220134127_0015_public_active_transport_routes.sql              | 20261220134127 |
| supabase | supabase/migrations/20261220232356_enforce_aal2_point_redemption_review.sql             | 20261220232356 |
| supabase | supabase/migrations/20261224110112_brokerage_marketplace_and_promotions.sql             | 20261224110112 |
| supabase | supabase/migrations/20261224110214_brokerage_private_table_grants.sql                   | 20261224110214 |
| supabase | supabase/migrations/20261224153356_harden_rpc_permissions_and_index_foreign_keys.sql    | 20261224153356 |
| supabase | supabase/migrations/20261224153854_harden_security_definer_search_paths.sql             | 20261224153854 |
| supabase | supabase/migrations/20261224154151_fix_public_promotions_rls_access.sql                 | 20261224154151 |
| supabase | supabase/migrations/20261224154225_split_public_offer_rls_by_role.sql                   | 20261224154225 |
| supabase | supabase/migrations/20261225110000_independent_business_referrals.sql                   | 20261225110000 |
| supabase | supabase/migrations/20261225113000_live_database_security_regressions.sql               | 20261225113000 |
| supabase | supabase/migrations/20261229110000_seed_demo_catalog.sql                                | 20261229110000 |

## Broken local documentation links

No unresolved local links detected by the simple checker.

## Limitations

- Static source scan only; no connection to Supabase, production, deployment providers, DNS, payment systems, or user data.
- SQL extraction uses regular expressions, not a PostgreSQL parser; dynamic SQL and non-migration schema changes may be missed.
- Module-to-test matches are heuristic and do not prove behavioral coverage.
- RLS extraction is from migration text, not the live database catalog.
- Deployment state, production migration state, runtime errors, secrets, and commercial metrics require separate authorized evidence.

## Interpretation

This is an inventory, not a quality or security certification. A route does not prove an end-to-end feature; extracted RLS statements do not prove policy correctness; a migration file does not prove it was applied.
