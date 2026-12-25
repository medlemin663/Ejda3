# Repository development and safety rules

These rules apply to all contributors and automated agents working in this repository.

## 1. Source control and change management
- Use GitHub branches and pull requests for changes; do not use Lovable or another visual builder as a required development dependency.
- Never rewrite published Git history, force-push, amend published commits, or delete existing branches without explicit authorization.
- Inspect the current branch, recent commits, affected files, and their consumers before changing code.
- Keep changes incremental and reversible. Never commit secrets, credentials, private keys, or production environment files.
- Push changes only to the feature branch authorized for the task. Do not merge pull requests unless explicitly requested.
- Keep pull requests in draft state until implementation and validation are complete.

## 2. Database and Supabase safety
- Treat the production Supabase project as read-only unless the user explicitly approves a specific production schema or data change.
- Author database changes as reviewed SQL migrations in `supabase/migrations/`; never execute them against production without explicit approval.
- Prefer additive, backward-compatible migrations. Include impact notes, security implications, and rollback guidance for schema changes.
- Never perform destructive data operations or alter production tables, policies, functions, or permissions without explicit approval.
- Verify existing tables, columns, constraints, RLS policies, grants, and functions before writing dependent SQL. Do not invent database objects.
- Keep service-role credentials and database passwords server-side. Never expose privileged credentials in browser code or commit them.

## 3. Code integrity
- Inspect existing implementations and dependencies before modifying components or services.
- Preserve existing behavior unless the requested change requires otherwise. Do not replace working implementations with placeholders or duplicate existing utilities.
- Follow the existing architecture, TypeScript conventions, localization patterns, and folder structure.
- Avoid unnecessary dependencies and unsafe `any` types. Validate inputs on both client and server.
- Handle loading, empty, success, and error states.

## 4. Security and authorization
- Enforce Row Level Security on exposed Supabase tables and least-privilege grants.
- Never rely exclusively on frontend authorization. Verify ownership and roles on the server or in protected database functions.
- Use fixed `search_path` values for SECURITY DEFINER functions and explicitly review function execution grants.
- Protect against SQL injection, XSS, CSRF, unauthorized data access, and sensitive-data leakage.
- Treat external inputs and database-returned content as untrusted data.

## 5. Testing and quality
Run applicable checks for every meaningful change:
- TypeScript type checking.
- Strict lint and formatting checks.
- Unit and component tests.
- Integration or database tests for affected data paths when a safe isolated environment is available.
- Production build verification.
- Accessibility and responsive checks for UI changes.

Never claim a check passed unless it was actually executed. Document checks that could not be run and why. Add regression coverage for fixed bugs.

## 6. Architecture and compatibility
- Preserve the existing TanStack Start, React, TypeScript, Supabase, Cloudflare, and Netlify architecture.
- Keep development, preview, and production environments separate.
- Preserve existing hosting, domains, DNS, secrets, and deployment configuration unless the user explicitly authorizes a specific change.
- Keep Arabic RTL, French, and English localization working.
- Preserve compatibility with current routes, authentication, and shared Supabase clients.

## 7. Documentation and completion
For significant changes, document what changed, why, affected files, database impact, security implications, tests run, limitations, and rollback considerations.
Do not claim deployment, migration application, or production synchronization without direct verification.
