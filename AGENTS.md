# Engineering governance — TIMINIT / Ejda3

These rules apply to every human contributor, agent, CI workflow, and automation working in this repository.

## Product and source of truth

- The product is TIMINIT; the repository name Ejda3 is historical.
- Continue the existing system. Do not rebuild or replace working modules without evidence and an approved plan.
- GitHub is the source of code history and review. Develop through branches and pull requests.
- Do not depend on Lovable. Use code, GitHub, reviewed SQL migrations, and official provider tooling.
- Read `docs/README-ar.md` before substantial work.

## Hard safety boundaries

- Never apply a migration to production, mutate production data, deploy to production, change DNS/domains, rotate secrets, alter provider settings, or change access controls without explicit, specific authorization.
- Never create paid resources, paid Supabase branches, paid staging, or upgrade a plan without explicit approval.
- Keep Netlify, Cloudflare Worker, Vercel, and their existing URLs independent unless the owner approves a topology change.
- Never merge a pull request unless explicitly asked to merge that PR.
- Never commit secrets, credentials, service-role keys, private customer data, or production environment files.
- Do not put privileged credentials in browser bundles or `VITE_*` variables.
- Preserve Git history. Never force-push, rewrite published history, or delete branches/tags/releases as cleanup.
- Preserve applied migrations. Never edit an already-applied migration; add a new forward migration with compatibility and recovery notes.

## Required engineering method

For each meaningful task:

1. Inspect current branch, status, recent commits, related code, tests, migrations, and deployment dependencies.
2. State scope, assumptions, risks, and acceptance criteria.
3. Implement the smallest coherent change on a dedicated branch.
4. Validate the behavior at the correct layer.
5. Update docs, test registry, and changelog where appropriate.
6. Open a focused PR with evidence and limitations.
7. Leave merge and production actions to explicit owner approval.

Do not claim a check passed unless it actually ran on the stated commit and environment. Distinguish static review, unit tests, database integration tests, preview smoke, and production verification.

## Database and financial integrity

- PostgreSQL/Supabase is authoritative for persistence and authorization. Frontend hiding is not access control.
- Review RLS, grants, constraints, indexes, triggers, RPCs, SECURITY DEFINER search_path, and auth context together.
- Treat `supabase/migrations/` and `drizzle/migrations/` as separate histories until reconciled. Do not infer production state from filenames.
- Before SQL changes, inspect applied migration history and dependencies. Test on an isolated free PostgreSQL environment where possible. If unavailable, mark DB integration as not run; never use a paid branch without approval.
- Use transactions and idempotency for money, reservations, stock, seat allocation, and rewards.
- Do not directly edit posted balances or delete financial ledger entries. Use auditable reversals.
- Points are not cash. Never mark payment successful from a client redirect alone.

## Security and privacy

- Enforce least privilege and tenant/business isolation server-side and with RLS.
- Validate inputs on the server. Treat browser values and external webhook payloads as untrusted.
- Protect identity documents and private media; do not expose private storage paths.
- Do not log secrets, authentication tokens, payment credentials, or unnecessary personal data.
- Review authentication, MFA requirements, rate limits, replay protection, and error disclosure for privileged operations.

## Frontend and product quality

- Preserve Arabic RTL and existing French/English support.
- Maintain responsive and accessible UI, loading/empty/error states, and keyboard behavior.
- Follow TanStack Start file-based routing; `src/routeTree.gen.ts` is generated.
- Avoid duplicate services/components and unnecessary dependencies.
- Keep product roadmap items clearly marked as proposed until implemented and accepted.

## Validation

Use the commands defined in `package.json`, as applicable:

```bash
bun install --frozen-lockfile
bun run typecheck
bun run lint:strict
bun run format:check
bun run test:ci
bun run verify
bun run smoke
```

A successful frontend build does not prove SQL correctness, RLS correctness, payment settlement, or end-to-end readiness. Add regression tests for bugs. Document tests that are blocked or not run.

## Pull request evidence

Every significant PR must include:

- Goal and scope.
- Changed files and domain impact.
- DB migration/RLS/grant impact.
- Security and privacy implications.
- Exact commands run and results, tied to commit SHA.
- Manual/preview checks and environment.
- Known limitations and unrun tests.
- Rollback/recovery plan.
- Docs updated.

Do not mark a PR ready while critical checks or database validation are missing. Never describe a proposal or mock interface as a working integration.
