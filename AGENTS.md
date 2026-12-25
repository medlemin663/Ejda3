# Repository development and safety rules — TIMINIT / Ejda3

These rules apply to every human contributor, agent, CI workflow, and automation working in this repository. The product is TIMINIT; the repository name Ejda3 is historical. Continue the existing system — do not rebuild or replace working modules without evidence and an approved plan. Read `docs/README-ar.md` before substantial work.

## 1. Source control and change management
- Use GitHub branches and pull requests for changes; do not use Lovable or another visual builder as a required development dependency. GitHub is the source of code history and review.
- Never rewrite published Git history, force-push, amend published commits, or delete existing branches/tags/releases without explicit authorization.
- Inspect the current branch, recent commits, related code, tests, migrations, affected files, and their consumers before changing code. State scope, assumptions, risks, and acceptance criteria for each meaningful task.
- Keep changes incremental, smallest coherent, and reversible, on a dedicated branch. Never commit secrets, credentials, service-role keys, private keys, private customer data, or production environment files. Do not put privileged credentials in browser bundles or `VITE_*` variables.
- Push changes only to the feature branch authorized for the task. Do not merge pull requests unless explicitly requested. Keep pull requests in draft state until implementation and validation are complete. Leave merge and production actions to explicit owner approval.

## 2. Database and Supabase safety
- Treat the production Supabase project as read-only unless the user explicitly approves a specific production schema or data change. Never apply a migration to production, mutate production data, or alter production tables, policies, functions, or permissions without explicit, specific authorization.
- Author database changes as reviewed SQL migrations in `supabase/migrations/`; never execute them against production without explicit approval. Prefer additive, backward-compatible migrations. Include impact notes, security implications, and rollback guidance for schema changes.
- Never perform destructive data operations without explicit approval. Preserve applied migrations: never edit an already-applied migration; add a new forward migration with compatibility and recovery notes.
- Verify existing tables, columns, constraints, RLS policies, grants, indexes, triggers, RPCs, and functions before writing dependent SQL. Do not invent database objects. Review RLS, grants, constraints, indexes, triggers, RPCs, SECURITY DEFINER `search_path`, and auth context together.
- Treat `supabase/migrations/` and `drizzle/migrations/` as separate histories until reconciled. Do not infer production state from filenames; inspect applied migration history and dependencies before SQL changes.
- Test SQL on an isolated free PostgreSQL environment where possible. If unavailable, mark DB integration as not run; never use a paid branch without approval.
- Keep service-role credentials and database passwords server-side. Never expose privileged credentials in browser code or commit them.
- PostgreSQL/Supabase is authoritative for persistence and authorization. Frontend hiding is not access control.
- Use transactions and idempotency for money, reservations, stock, seat allocation, and rewards. Do not directly edit posted balances or delete financial ledger entries; use auditable reversals. Points are not cash. Never mark payment successful from a client redirect alone.

## 3. Code integrity
- Inspect existing implementations and dependencies before modifying components or services.
- Preserve existing behavior unless the requested change requires otherwise. Do not replace working implementations with placeholders or duplicate existing utilities/services/components.
- Follow the existing architecture, TypeScript conventions, localization patterns, and folder structure. Follow TanStack Start file-based routing; `src/routeTree.gen.ts` is generated.
- Avoid unnecessary dependencies and unsafe `any` types. Validate inputs on both client and server.
- Handle loading, empty, success, and error states. Maintain responsive and accessible UI and keyboard behavior. Keep product roadmap items clearly marked as proposed until implemented and accepted.

## 4. Security and authorization
- Enforce Row Level Security on exposed Supabase tables and least-privilege grants. Enforce least privilege and tenant/business isolation server-side and with RLS.
- Never rely exclusively on frontend authorization. Verify ownership and roles on the server or in protected database functions.
- Use fixed `search_path` values for SECURITY DEFINER functions and explicitly review function execution grants.
- Protect against SQL injection, XSS, CSRF, unauthorized data access, and sensitive-data leakage.
- Treat external inputs, browser values, webhook payloads, and database-returned content as untrusted data. Validate inputs on the server.
- Protect identity documents and private media; do not expose private storage paths. Do not log secrets, authentication tokens, payment credentials, or unnecessary personal data.
- Review authentication, MFA requirements, rate limits, replay protection, and error disclosure for privileged operations.
- Never rotate secrets, alter provider settings, or change access controls without explicit authorization. Never create paid resources, paid Supabase branches, paid staging, or upgrade a plan without explicit approval. Keep Netlify, Cloudflare Worker, Vercel, and their existing URLs independent unless the owner approves a topology change.

## 5. Testing and quality
Run applicable checks for every meaningful change, using the commands defined in `package.json`:
- TypeScript type checking (`bun run typecheck`).
- Strict lint and formatting checks (`bun run lint:strict`, `bun run format:check`).
- Unit and component tests (`bun run test:ci`).
- Integration or database tests for affected data paths when a safe isolated environment is available.
- Production build verification (`bun run verify`, `bun run smoke`).

Never claim a check passed unless it was actually executed on the stated commit and environment. Document checks that could not be run and why. Add regression coverage for fixed bugs. Distinguish static review, unit tests, database integration tests, preview smoke, and production verification: a successful frontend build does not prove SQL correctness, RLS correctness, payment settlement, or end-to-end readiness.

Every significant PR must include: goal and scope; changed files and domain impact; DB migration/RLS/grant impact; security and privacy implications; exact commands run and results tied to commit SHA; manual/preview checks and environment; known limitations and unrun tests; rollback/recovery plan; docs updated. Do not mark a PR ready while critical checks or database validation are missing. Never describe a proposal or mock interface as a working integration.

## 6. Architecture and compatibility
- Preserve the existing TanStack Start, React, TypeScript, Supabase, Cloudflare, and Netlify architecture.
- Keep development, preview, and production environments separate.
- Preserve existing hosting, domains, DNS, secrets, and deployment configuration unless the user explicitly authorizes a specific change.
- Keep Arabic RTL, French, and English localization working.
- Preserve compatibility with current routes, authentication, and shared Supabase clients.

## 7. Documentation and completion
For significant changes, document what changed, why, affected files, database impact, security implications, tests run, limitations, and rollback considerations. Update docs, test registry, and changelog where appropriate.
Do not claim deployment, migration application, or production synchronization without direct verification.
