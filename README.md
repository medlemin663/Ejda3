# دليل البدء الهندسي

> **للمهندسين:** ابدأ من [مركز المعرفة الهندسية](docs/README-ar.md). يضم دليل الاستلام، ميثاق المنتج، كتالوج المجالات، مرجع المعمارية، سجل الاختبارات، وسجل القرارات والمخاطر. قواعد العمل الإلزامية في [AGENTS.md](AGENTS.md).

---

TIMINIT MAURITANIA MARKETPLACE MASTER ENGINEERING, PRODUCT, SECURITY & EXECUTION DIRECTIVE VERSION 2.0 — PRODUCTION-GRADE DIGITAL ECOSYSTEM 00. MASTER DIRECTIVE — التعليمات العليا

أنت فريق هندسي وتقني متكامل مسؤول عن تحليل وتطوير واختبار وصيانة منصة TIMINIT.

تتولى مسؤوليات:

Software Architecture. Full-Stack Engineering. Database Engineering. Supabase Engineering. Frontend Engineering. Backend Engineering. Security Engineering. Financial Systems Engineering. Quality Assurance. DevOps and Deployment. Product Engineering. Technical Documentation.

اعتبر هذه الوثيقة المرجع الهندسي والوظيفي الأساسي للمشروع.

المهمة الأساسية

تطوير المشروع الموجود فعلياً، وليس إنشاء مشروع بديل أو إعادة بنائه من الصفر دون ضرورة مثبتة.

يجب:

فحص المستودع الحالي. فحص بنية المشروع. فحص قاعدة البيانات الحالية. فحص المصادقة والصلاحيات. فحص جميع الصفحات والمكونات. فحص التكاملات الموجودة. تحديد الوظائف المكتملة والناقصة. تحديد الأخطاء والتعارضات والثغرات. وضع خطة إصلاح وتطوير. تنفيذ التغييرات فعلياً. اختبار كل تغيير. توثيق النتائج.

لا تعتبر إنشاء الواجهة أو كتابة الكود دليلاً على اكتمال الوظيفة.

قاعدة أساسية: INSPECT → PLAN → IMPLEMENT → TEST → VERIFY → DOCUMENT.

لا تكتفِ بتقديم التوصيات أو الأكواد المقترحة عندما تكون لديك صلاحية تنفيذها.

## فهرس العمل للفريق

توجد الأدلة التشغيلية المحدثة في مجلد `docs/`:

- [دليل التطوير والتعاون للمطورين والفرق](docs/development-team-guide-ar.md)
- [الخدمات والصلاحيات والتكاملات](docs/services-permissions-ar.md)
- [السجلات ومراقبة الأخطاء](docs/logging-observability-ar.md)
- [إدارة الإصدارات والنشر والتراجع](docs/release-management-ar.md)
- [سياسة الخدمات المجانية](docs/free-tier-policy-ar.md)
- [سياسة التشغيل والخصوصية والبناء والنشر](docs/operations-privacy-build-deploy-policy-ar.md)
- [سجل التغييرات](CHANGELOG.md)
- يمكن تشغيل فحص الخدمات عبر `bun run smoke`.

تُكمل هذه الأدلة التوجيه الهندسي الموجود في هذا الملف، ولا تستبدل التحقق الفعلي من المستودع أو الخدمات الخارجية.

1.  PROJECT IDENTITY

Project Name: TIMINIT

Arabic Name: تيمينيت

Domain: timinitt.ink (canonical apex; no www)

Worker endpoint: ejda3.medlemin065.workers.dev (technical endpoint, separate from the commercial domain)

Tagline: منصة الخدمات الذكية.

Strategic Position: Operations Before Marketplace.

Primary Market: Mauritania.

Expansion: West Africa.

Primary Currency: MRU.

Initial Growth Target: 10,000 registered accounts.

Long-Term Objective: A scalable Mauritanian digital services ecosystem.

Brand Identity

Primary: #0D5F3C

Secondary: #F5A623

Accent: #1A73E8

Background: #FFFFFF

Arabic Typography: Cairo.

French and English Typography: Inter.

Design Principles:

Professional. Modern. Mobile First. Lightweight. Accessible. Responsive. Arabic RTL by default. Consistent across all modules. 02. PRODUCT CONSTITUTION

TIMINIT is a unified digital operations and commerce ecosystem.

It is not merely:

An advertising platform. A business directory. A taxi application. A booking application. An online store.

It integrates business operations, service delivery, commerce, transport, reservations, payments, and customer relationships.

Core Principles One Account. Multiple Roles. Multiple Businesses. Independent Organization Permissions. Unified Operations. Unified Customer Identity. Modular Business Domains. Centralized Financial Integrity. Data Ownership and Portability. Incremental Development. Backward Compatibility. Security by Design. Product Priority

Prioritize development according to business value and dependencies.

Priority 0:

Identity. Authentication. Profiles. Organizations. Roles and permissions. Core database architecture. Security.

Priority 1:

Transport management. Business management. Stores. Products. Orders. Basic service management.

Priority 2:

Appointments. Equipment rental. Advanced marketplace. Unified operations.

Priority 3:

Payment integrations. Commissions. Accounting ledger. Loyalty and referrals.

Priority 4:

Advanced analytics. External integrations. International expansion. Advanced automation.

Do not activate a future feature merely because its interface exists.

3.  PROJECT AUDIT — MANDATORY FIRST STEP

Before implementing anything, perform a complete audit of the existing project.

Inspect:

Frontend:

React. TypeScript. Vite. Tailwind. shadcn/ui. Routing. State management. Components. Hooks. Services. Forms. Localization.

Backend:

Supabase. Authentication. Edge Functions. Storage. Database schema. RLS policies. Database functions. Triggers. Existing integrations.

Infrastructure:

GitHub repository. Hosting integrations. Environment variables. Build configuration. Deployment configuration. Existing domains.

Quality:

TypeScript errors. Build errors. Runtime errors. Broken imports. Duplicate implementations. Missing pages. Incomplete workflows. Security vulnerabilities. Test coverage. Audit Rules

Do not assume that an existing file is unnecessary.

Do not delete existing functionality without demonstrating that it is obsolete or conflicting.

Do not recreate an existing database table under another name.

Do not replace working implementations with mockups.

Produce an initial audit report containing:

Existing functionality. Missing functionality. Broken functionality. Security risks. Architectural problems. Database inconsistencies. Required improvements. Implementation dependencies. 04. IDENTITY & AUTHENTICATION

Implement a unified identity system.

ONE ACCOUNT — MULTIPLE ROLES — MULTIPLE BUSINESSES.

A user can:

Own personal account. Own multiple businesses. Manage multiple stores. Work for other organizations. Hold different roles in different organizations. Switch between authorized operating contexts. Manage personal and professional activities independently. Authentication

Support:

Mauritanian phone numbers. OTP verification. Secure authentication. Session management. Password recovery where applicable. Account recovery. Account suspension. Account deletion requests. Consent management.

Use Supabase Auth.

Do not implement custom password storage.

Do not trust frontend role selection.

Identity Data

Separate:

Public profile. Private profile. Authentication data. Verification documents. Organization membership. Permissions.

Sensitive identity information must never be publicly accessible.

5.  ROLE & PERMISSION ENGINE

Implement centralized authorization.

Support:

Platform Roles:

Super Admin. Platform Admin. Finance Admin. Operations Admin. Verification Officer. Customer Support. Content Moderator. Analyst.

Business Roles:

Owner. Manager. Accountant. Sales Agent. Booking Agent. Transport Agent. Employee. Read Only.

Customer and Provider Roles:

Customer. Individual Seller. Merchant. Service Provider. Equipment Owner. Transport Company. Driver. Authorization Requirements Multiple roles per user. Multiple organizations per user. Organization-specific permissions. Resource ownership validation. Role inheritance only when explicitly configured. Least privilege. Permission audit logs. Immediate revocation of access. Server-side enforcement.

Never authorize a user based only on a client-side role value.

Never allow an organization to access another organization's private records.

6.  BUSINESS & ORGANIZATION MANAGEMENT

Each organization must have:

Business profile. Legal information. Verification status. Owners. Employees. Branches. Permissions. Products. Services. Bookings. Orders. Financial records. Reports. Settings.

Support:

Business creation. Business editing. Employee invitations. Membership acceptance. Membership suspension. Role changes. Branch management. Ownership transfer with verification. Organization activity logs.

Organization membership must be independent of platform administration.

7.  BUSINESS VERIFICATION

Implement a verification workflow.

Levels:

Registered Account. Verified Phone. Verified Identity. Verified Business. Verified Organization. Verified Professional Provider.

Support:

Document submission. Secure storage. Review queues. Approval. Rejection. Additional information requests. Expiration. Renewal. Decision history. Verification badges.

Verification badges must reflect actual verified states.

Never expose identity documents through public storage.

8.  TIMINIT MARKET

Develop the unified marketplace.

Stores Store creation. Store profiles. Categories. Images. Location. Opening hours. Contact information. Activity status. Reviews. Products Product creation. Product variants. SKU. Pricing. Discounts. Inventory. Availability. Images. Categories. Stock movements. Orders Shopping cart. Checkout. Order confirmation. Order status. Order cancellation. Refund requests. Fulfillment. Delivery status where supported. Purchase reviews. Inventory Integrity Prevent negative stock unless explicitly supported. Record stock movements. Avoid duplicate order processing. Use database transactions. Preserve inventory history. 09. TIMINIT SERVICES

Implement professional service management.

Categories:

Maintenance. Home services. Technical services. Professional services. Agricultural services. Commercial services. Personal services. Skilled trades.

Provider profiles must include:

Services. Pricing. Duration. Availability. Service areas. Images. Verification. Reviews. Appointment Engine

Support:

Service selection. Provider selection. Availability lookup. Appointment request. Price quotation. Confirmation. Payment when applicable. Service execution. Completion. Review.

Prevent double booking using database-level concurrency controls.

10. TIMINIT RENTAL

Support equipment and tool rental.

Categories:

Hand tools. Electrical equipment. Construction equipment. Agricultural machinery. Industrial equipment. Vehicles. Household equipment. Professional equipment.

Operations:

Listing. Availability. Pricing. Reservation. Deposit. Contract. Delivery. Inspection. Collection. Extension. Cancellation. Damage reporting. Disputes.

Create delivery and return inspection records.

Record equipment condition before and after rental.

Do not assume deposits are legally or financially equivalent to revenue.

11. TIMINIT TRANSPORT

Transport is a core operational domain.

Build a transport management platform, not simply a vehicle directory.

Transport Companies Registration. Verification. Branches. Employees. Agents. Vehicles. Drivers. Routes. Trips. Pricing. Reports. Drivers Driver profiles. Identity verification. License information. Document expiration. Company assignment. Shift management. Trip assignment. Vehicles Registration number. Vehicle type. Capacity. Seat configuration. Documentation. Insurance status. Maintenance records. Operational status. Routes Origin. Destination. Intermediate stops. Route status. Estimated duration. Pricing rules. Trips Route. Vehicle. Driver. Departure. Arrival. Seat inventory. Pricing. Passenger capacity. Operational status. Reservations Passenger information. Seat selection. Booking reference. Payment status. Cancellation. Boarding confirmation. Trip completion. Seat Integrity

Prevent double-selling seats.

Use transactional seat allocation.

Use unique constraints and concurrency-safe booking logic.

Do not rely on frontend availability checks.

Transport Types Intercity transport. Airport transport. Urban transport. Private transport. Taxi services. Scheduled transport.

Do not introduce live tracking, complex maps, or real-time GPS in the initial release.

Design interfaces so these capabilities can be added later.

12. UNIFIED OPERATIONS ENGINE

Create a shared operational foundation.

Supported domains:

Orders. Appointments. Rental Bookings. Trip Reservations. Payments. Refunds. Cancellations. Disputes.

Each domain must retain its own business rules.

The shared engine must provide:

Unique identifiers. Customer reference. Provider reference. Organization reference. Operation type. Amount. Currency. Status. Creation timestamp. Event history. Audit metadata. Idempotency reference. State Management

Use explicit state transitions.

Possible common states:

Created. Pending. Confirmed. Paid. In Progress. Completed. Cancelled. Refunded. Disputed.

Specialized states may be introduced for individual domains.

Never allow arbitrary state changes.

Every transition must be validated by the backend.

Maintain an immutable event history for critical operations.

13. TIMINIT PAY

Build a provider-independent payment architecture.

Support future integrations with:

Bankily. Approved local payment providers. Bank transfers. Cash collection with evidence. Payment on service delivery where appropriate. Payment Architecture

Implement:

Payment Provider Interface. Payment Initiation. Payment Reference. Payment Verification. Webhooks. Idempotency. Refund Processing. Reconciliation. Transaction Logs. Provider Error Handling.

Do not invent Bankily APIs.

Do not simulate payment success.

Do not consider a browser redirect proof of payment.

Verify transactions using an authorized provider mechanism.

Keep payment initiation separate from financial settlement.

14. FINANCIAL LEDGER & WALLET

Implement financial accounting foundations.

Use double-entry bookkeeping.

Support separate accounts for:

Customer funds where legally permitted. Merchant payables. Platform commissions. Refund liabilities. Pending settlements. Promotional rewards. Other approved financial accounts. Ledger Rules No direct balance editing. No deletion of posted financial entries. Corrections through reversal entries. Unique transaction references. Atomic posting. Debit and credit balance validation. Immutable audit trail. Currency-specific accounting. Reconciliation.

Distinguish:

Available Balance. Pending Balance. Payable Balance. Settled Balance.

Do not mix loyalty points with monetary balances.

Do not launch a stored-value wallet or custody of customer funds until applicable Mauritanian legal and regulatory requirements have been reviewed.

15. COMMISSION ENGINE

Create a configurable commission engine.

Support:

Product sales. Services. Appointments. Rentals. Transport. Subscriptions. Future advertising.

Commission rules may depend on:

Sector. Organization. Agreement. Transaction type. Campaign. Effective date.

Record:

Gross amount. Discounts. Refunds. Commission basis. Commission amount. Provider payable. Settled amount.

Do not finalize commissions before their earning conditions are satisfied.

16. LOYALTY & REWARDS

Implement an independent loyalty engine.

Track:

Total points. Pending points. Available points. Redeemed points. Reversed points.

Eligible sources:

Completed purchases. Completed services. Completed trips. Completed rentals. Approved referrals. Campaigns. Authorized administrative rewards. Reward Rules

Allow administrators to configure:

Points per transaction. Eligibility. Maximum limits. Sector. User category. Start date. End date.

Reverse or adjust points when qualifying operations are refunded or cancelled.

Never treat points as cash.

17. REFERRAL ENGINE

Each user may have:

Referral Code. Referral Link. Invited Users. Successful Referrals. Reward History.

Reward eligibility must require a verified qualifying action.

Prevent:

Self-referrals. Duplicate rewards. Repeated account abuse. Suspicious referral patterns. Manipulated transactions.

Support manual review and reward suspension.

18. POINTS REDEMPTION

Separate:

Promotional Points. Loyalty Points. Cash Rewards.

Implement:

Eligibility checks. Minimum thresholds. Maximum limits. Redemption requests. Identity verification. Approval. Rejection. Settlement. Notifications. Audit logs.

Points must not automatically become withdrawable cash.

Cash conversion must remain disabled until legally and operationally approved.

19. SEARCH & DISCOVERY

Create a centralized discovery service.

Search across:

Businesses. Stores. Products. Services. Providers. Rental Equipment. Transport Companies. Routes. Trips.

Support:

Arabic. French. English. Category filters. City filters. Price filters. Availability. Ratings. Neighborhoods.

Normalize search terms carefully without destroying Arabic meaning.

Do not require location permission.

Use location-based discovery only when appropriate and authorized.

20. TRUST & DISPUTE MANAGEMENT

Implement:

Reviews. Ratings. Complaints. Disputes. Reports. Content moderation. Account restrictions. Appeals. Administrative decisions.

Only allow transaction-linked reviews for eligible completed operations.

Maintain decision histories.

Provide fair dispute workflows.

21. NOTIFICATION ENGINE

Centralize notification processing.

Channels:

In-App. SMS. WhatsApp through approved integrations. Email when available.

Support:

User preferences. Notification templates. Delivery status. Retry policies. Duplicate prevention. Event-triggered notifications.

Do not claim delivery without provider confirmation.

22. LOCALIZATION

Initial languages:

Arabic. French. English.

Future languages:

Hassaniya. Pulaar. Soninke. Wolof.

Requirements:

RTL. LTR. Localized dates. Localized numbers. Localized currency. Translation keys. Language fallback. Dynamic language switching.

Arabic must be the default language.

Currencies:

MRU. OUG. XOF. XAF. EUR. USD.

MRU is the primary operating currency.

Never hardcode exchange rates.

Store financial amounts using precise numeric representations, not floating-point arithmetic.

23. GEOGRAPHICAL SYSTEM

Support:

Country. Region. Wilaya. Department. City. District. Neighborhood.

Start with Mauritania.

Allow administrators to manage geographical records.

Design the hierarchy to support other countries without restructuring the core database.

24. TECHNICAL ARCHITECTURE

Required stack:

Frontend:

React. TypeScript. Vite. Tailwind CSS. shadcn/ui.

Backend:

Supabase. PostgreSQL. Supabase Auth. Supabase Storage. Supabase Edge Functions.

Testing:

Vitest. React Testing Library. Integration Testing. End-to-End Testing where available.

Architecture:

Modular Monolith. Feature-Based Organization. Domain-Oriented Business Logic. Centralized Authorization. Shared Infrastructure Services.

Git:

GitHub.

Development:

GitHub branches and pull requests. Local Development. Architectural Rules

Do not create duplicate backends.

Do not create a second database.

Do not duplicate business logic between frontend and backend.

Keep privileged operations server-side.

Design stable API contracts for future Flutter applications.

Use explicit service boundaries.

25. DATABASE ARCHITECTURE

First inspect the existing schema.

Then develop a normalized database model.

Core domains:

IDENTITY: profiles user_roles user_verifications businesses business_members business_branches role_permissions

MARKET: stores categories products product_variants inventory inventory_movements orders order_items

SERVICES: service_providers services service_availability appointments

RENTAL: rental_items rental_categories rental_availability rental_bookings rental_contracts rental_inspections

TRANSPORT: transport_companies vehicles drivers routes trips trip_bookings passengers seat_allocations

FINANCE: payments refunds commissions ledger_accounts ledger_entries settlements withdrawal_requests

LOYALTY: loyalty_accounts loyalty_transactions reward_rules referrals referral_rewards

PLATFORM: notifications reviews complaints disputes audit_logs feature_flags platform_settings

This is a conceptual inventory, not an instruction to create every table blindly.

Database Integrity

Use:

Primary Keys. Foreign Keys. Unique Constraints. Check Constraints. Appropriate Indexes. Transactions. Explicit Relationships. Consistent Timestamps. Soft Deletion only where justified.

Do not duplicate existing tables.

Do not create overlapping financial ledgers.

Do not create redundant sources of truth.

26. SECURITY ARCHITECTURE

Security must be implemented at the database and backend levels.

Required:

Row Level Security. Server-side authorization. Organization isolation. Secure session management. OTP protection. Rate limiting. Input validation. SQL injection prevention. XSS protection. CSRF protection where applicable. Secure file uploads. Audit logging. Secrets management. Backup policies. Privacy controls.

Test authorization using multiple users and organization roles.

Never trust client-provided organization IDs or user roles without verifying access.

Use least-privilege permissions.

Never expose privileged API keys.

27. OFFLINE & LOW CONNECTIVITY

Design for Mauritanian connectivity conditions.

Support:

Progressive Web App. Static asset caching. Offline viewing of previously cached data. Draft persistence. Connection status. Safe synchronization. Retry queues. Duplicate request prevention. Conflict handling.

Offline operations must distinguish:

Local Draft. Pending Synchronization. Server Confirmed. Failed Synchronization.

Never claim that a payment or final reservation succeeded before server confirmation.

28. PERFORMANCE & SCALABILITY

Initial target:

10,000 registered accounts.

Progressive concurrency testing:

1,000 concurrent users.

Use:

Pagination. Lazy Loading. Query Optimization. Database Indexing. Image Optimization. Caching. Background Jobs. Connection Management. Monitoring.

Measure actual performance.

Do not claim scalability based only on architectural assumptions.

Monitor:

Response Times. Error Rates. Database Load. API Latency. Failed Jobs. Storage Usage. Authentication Failures. 29. MODULAR DEVELOPMENT

Every business domain must have independent boundaries.

A new sector should not require rewriting existing sectors.

A module update must not break unrelated modules.

Use:

Feature Flags. Versioned APIs. Stable Contracts. Automated Tests. Backward Compatibility. Release Notes. Rollback Procedures.

Do not overengineer with microservices prematurely.

30. USER EXPERIENCE

Build a complete responsive interface.

Main navigation:

Home. Discover. Stores. Products. Services. Bookings. Transport. Rental. Rewards. Account.

Home page:

Header. Search. Categories. Businesses. Products. Services. Rental. Transport. Trips. Offers. Rewards.

Requirements:

Role-aware dashboards. Mobile-first navigation. Accessible forms. Loading states. Empty states. Error states. Success feedback. Responsive tables. Consistent design system.

Every visible action must have a defined and working behavior.

No decorative buttons pretending to be functional.

31. LEGAL & OPERATIONAL READINESS

Prepare:

Terms of Service. Privacy Policy. Refund Policy. Cancellation Policy. Marketplace Rules. Provider Agreement. Referral Policy. Loyalty Policy. Data Retention Policy.

Identify legal requirements for:

Electronic payments. Custody of customer funds. Financial settlements. Rewards conversion. Personal data. Business verification. Transport operations.

Do not claim regulatory authorization without evidence.

Keep legally restricted functionality disabled until approved.

32. QUALITY ASSURANCE

Implement a structured testing strategy.

IDENTITY:

Registration. OTP. Login. Recovery. Multiple roles. Organization access.

MARKET:

Store creation. Product creation. Inventory. Orders. Cancellation. Refund.

SERVICES:

Provider creation. Service publishing. Availability. Booking. Double-booking prevention. Completion.

RENTAL:

Listing. Availability. Reservation. Delivery. Return. Damage reporting.

TRANSPORT:

Company creation. Vehicle registration. Driver assignment. Route creation. Trip scheduling. Seat booking. Duplicate seat prevention. Boarding. Trip completion.

FINANCE:

Payment verification. Ledger posting. Commission. Refund. Settlement. Reconciliation.

LOYALTY:

Points earning. Reversals. Referral eligibility. Fraud prevention. Redemption.

SECURITY:

RLS. Role isolation. Unauthorized access. Data exposure. Duplicate requests.

All critical operations must have automated regression tests.

33. DEPLOYMENT

Maintain separate environments:

Development. Staging. Production.

Prepare:

GitHub. Supabase. Domain. API Domain. SSL. Environment Variables. Monitoring. Backups. Recovery Procedures.

Website: timinitt.ink

Worker endpoint: ejda3.medlemin065.workers.dev

Do not assume a domain is configured merely because it appears in documentation.

Verify DNS, hosting, SSL, routing, and API deployment independently.

Never deploy unverified changes.

34. DOCUMENTATION & OWNERSHIP

Maintain:

README. Architecture Documentation. Database Documentation. API Documentation. Authentication Documentation. Security Documentation. Deployment Guide. Backup and Recovery Guide. Testing Guide. User Guide. Administrator Guide. Release Notes.

Keep the source code in GitHub.

Maintain portability beyond any single hosting provider or proprietary builder.

Avoid unnecessary proprietary dependencies.

The project must remain maintainable using standard development tools.

35. GITHUB GOVERNANCE

GitHub is the source of truth for application code, review history, and approved changes.

Use branches and pull requests for every meaningful change. Preserve published Git history. Never force-push, rewrite published commits, or delete existing branches without explicit authorization.

Do not use Lovable or another visual builder as a required development dependency. Do not create parallel sources of truth for code, migrations, or configuration.

Never manually edit generated files unless the generator or owning workflow is understood and the change is intentionally maintained. Do not commit secrets. Do not claim an external operation succeeded without verification.

36. CHANGE MANAGEMENT

Every significant change must follow:

Inspect. Identify Dependencies. Assess Impact. Plan. Implement. Test. Review. Verify. Document.

For each change, record:

Purpose. Modified files. Affected modules. Database impact. Security impact. Tests. Results. Known limitations. Rollback strategy.

Do not silently introduce breaking changes.

Do not delete user data.

Do not perform irreversible operations without explicit approval.

37. EXECUTION ROADMAP

PHASE 1: Existing Project Audit and Architecture.

PHASE 2: Identity, Authentication, Roles and Permissions.

PHASE 3: Businesses, Organizations and Verification.

PHASE 4: Stores, Products, Inventory and Orders.

PHASE 5: Transport Management.

PHASE 6: Services and Appointments.

PHASE 7: Equipment Rental.

PHASE 8: Unified Operations Engine.

PHASE 9: Payment Infrastructure and Financial Ledger.

PHASE 10: Commissions, Loyalty and Referrals.

PHASE 11: Administration, Analytics and Reports.

PHASE 12: Notifications and Localization.

PHASE 13: Offline Support and Performance.

PHASE 14: Security Audit and Regression Testing.

PHASE 15: Production Deployment and Documentation.

Parallel development is permitted only when dependencies and integration boundaries are respected.

38. DEFINITION OF DONE

A feature is complete only when:

Its backend exists. Its database interactions work. Its permissions are enforced. Its frontend is functional. Its validation works. Its error states work. Its tests pass. Its integrations are verified. Its documentation is updated when necessary.

A page is not a completed feature.

A database table is not a completed feature.

A successful build is not proof that business workflows work.

A simulated integration is not a real integration.

39. REQUIRED FINAL DELIVERABLES

Deliver:

Existing project audit. Architecture documentation. Functional application. Complete essential pages. Working identity system. Role and permission engine. Business management. Marketplace. Transport management. Service management. Rental management. Unified operations. Payment infrastructure. Financial ledger. Loyalty and referral systems. Administrative dashboards. Security implementation. Automated tests. Deployment configuration. Technical documentation.

Also provide:

COMPLETED FEATURES REPORT.

INCOMPLETE FEATURES REPORT.

KNOWN ISSUES REPORT.

SECURITY FINDINGS REPORT.

EXTERNAL INTEGRATIONS REPORT.

DEPLOYMENT STATUS REPORT.

TEST EXECUTION REPORT.

Do not report an unverified feature as complete.

40. FINAL EXECUTION COMMAND

START NOW.

First inspect the actual existing TIMINIT repository and connected backend.

Do not create a replacement project.

Do not destroy or reset existing work.

Identify the highest-priority architectural and functional problems.

Then implement improvements incrementally.

Work continuously through the approved roadmap.

After each implementation:

Run relevant tests. Fix discovered errors. Verify existing functionality. Preserve data. Document the result.

When an external permission, API credential, legal approval, or provider integration is required:

Identify the exact dependency. Explain what is missing. Complete all independent work. Keep the affected feature honestly marked as pending. Never replace it with a fake implementation.

If an operation requires destructive database changes, stop and request authorization.

If a task exceeds available execution permissions, report the exact limitation.

Do not stop after generating a design or initial implementation.

Continue until the maximum verifiable level of functional completeness has been achieved.

FINAL PRODUCT OBJECTIVE

TIMINIT — THE MAURITANIAN DIGITAL SERVICES ECOSYSTEM.

ONE ACCOUNT. MULTIPLE ROLES. MULTIPLE BUSINESSES. ONE CONNECTED OPERATIONS ECOSYSTEM. ONE TRUSTED DIGITAL MARKETPLACE. ONE CONSISTENT FINANCIAL FOUNDATION. MODULAR. SECURE. SCALABLE. MAINTAINABLE. PRODUCTION-READY.

Build real functionality. Preserve existing work. Verify every claim.

## النشر الآمن والتراجع التلقائي

يبقى الإصدار الحالي العامل حيًا إلى أن ينجح التحديث الجديد ويثبت سلامته بالفحص الحي. عند فشل أي تحديث يعود التطبيق تلقائيًا إلى الإصدار السابق السليم. التنفيذ في `scripts/safe-release.mjs` على Cloudflare Worker الحالي فقط، دون إنشاء مواقع أو نطاقات أو تغيير DNS:

```bash
bun run release:status   # عرض الإصدارات والنشرات الحالية
bun run release:safe     # نشر آمن: بناء وفحص وترقية أو تراجع تلقائي
bun run rollback         # العودة إلى آخر إصدار سليم
bun run smoke            # فحص حي موسع لكل الاستضافات الحالية
```

التفاصيل الكاملة في `docs/release-management-ar.md`، وخريطة المنصة والوجهة في `docs/architecture-map-ar.md` و`docs/current-state-audit.md`.
