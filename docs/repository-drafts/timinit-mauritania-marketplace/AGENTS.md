[!IMPORTANT]

LOVABLE PROJECT GOVERNANCE & SAFETY RULES 

This project is connected to Lovable. All development operations must preserve project integrity, Git history, database consistency, security, and deployment stability.

These rules are mandatory for every developer, AI agent, automated tool, and contributor working on this repository.

1. Git History & Repository Protection NEVER rewrite published Git history. NEVER force-push to connected branches. NEVER rebase, amend, or squash commits that have already been pushed. NEVER delete or recreate the connected Lovable branch. NEVER reset the repository to an older commit without explicit authorization. NEVER overwrite existing project files without inspecting their current contents. Prefer small, incremental, reversible commits. Preserve all existing branches, tags, releases, and project history. Inspect git status, the current branch, and recent commits before significant changes. Never commit secrets, credentials, private keys, or production environment files. Do not automatically push changes unless explicitly authorized. 

Branch safety:

Keep the connected branch buildable and operational. Test changes before committing. Avoid partially completed features in production branches. Use separate feature branches for substantial or experimental changes when compatible with the Lovable workflow. 2. Lovable Ownership & Managed Resources 

Lovable manages specific project resources.

These resources MUST NOT be modified manually when they are under Lovable management.

2.1 Database Schema NEVER manually create, modify, delete, rename, or rewrite files inside: supabase/migrations/ drizzle/ Do not bypass Lovable database management. Do not execute destructive schema changes directly. Do not modify production tables, columns, constraints, indexes, or relationships without an approved database change. Request schema modifications through Lovable. Preserve existing data and backward compatibility. Require migration review, impact assessment, and rollback planning before schema changes. 2.2 Generated Files NEVER manually edit files identified as automatically generated. Inspect file headers before modifying generated code. Modify the original source, schema, or configuration that produces the generated output. Regenerate files using the appropriate project tooling. Do not commit inconsistent generated artifacts. 2.3 AI Gateway Keep AI model requests routed through Lovable's designated AI gateway. NEVER expose LOVABLE_API_KEY in browser code. NEVER place private AI credentials in VITE_ environment variables. Do not bypass gateway authentication or security controls. Keep privileged AI operations server-side. Validate inputs and outputs. Implement appropriate error handling, rate limits, and usage controls. 2.4 Native Connectors Prefer Lovable's native connectors when available. Use list_connectors to inspect enabled connectors. Use get_connector_setup_url to obtain the appropriate setup dashboard. Route enabled connector requests through the designated connector gateway. Use LOVABLE_API_KEY only in approved server-side environments. When a native connector is unavailable, use an alternative integration only after reviewing its security, permissions, and maintenance implications. Store externally supplied credentials in approved Secrets management. 2.5 Secrets Management Lovable manages project secrets. NEVER commit secret values to Git. NEVER expose service-role keys, secret API keys, database passwords, or privileged credentials in frontend code. Do not place private credentials in: .env.example .env.local committed to Git vite.config.ts src/ public configuration files client-side logs Use public publishable keys only where explicitly designed for browser exposure. Use server-side secrets for privileged operations. If a secret is exposed, treat it as compromised and rotate it. 3. Development & Code Integrity 

Before modifying any existing component:

Inspect the current implementation. Identify its dependencies and consumers. Understand its existing behavior. Check whether it is generated or Lovable-managed. Identify possible regressions. Preserve existing functionality unless a change is explicitly requested. 

Mandatory development rules:

Do not replace working implementations with simplified placeholders. Do not remove existing features to make a new feature work. Do not introduce duplicate components, services, hooks, or utilities unnecessarily. Follow the existing project architecture and coding conventions. Prefer reusable, maintainable, strongly typed implementations. Avoid any unless technically justified. Handle loading, empty, success, and error states. Validate user input on both client and server. Avoid unnecessary dependencies. Check dependency compatibility before upgrading packages. Never silently change application behavior. 4. Testing & Quality Assurance 

Every meaningful change must undergo appropriate validation.

Required checks where applicable:

TypeScript type checking. ESLint and static analysis. Vitest unit tests. React component tests. Integration tests. Supabase integration tests. Authentication and authorization tests. Production build verification. Responsive UI verification. Accessibility checks. 

Additional requirements:

Do not claim a test passed unless it was actually executed. Do not ignore failing tests without documenting the reason. Do not disable tests merely to obtain a successful build. Add regression tests for fixed bugs. Test affected functionality before and after significant modifications. Preserve existing test coverage and improve it where practical. 5. Security & Authorization 

Security is a mandatory architectural requirement.

Enforce Row Level Security (RLS) on exposed Supabase tables. Never rely exclusively on frontend authorization. Enforce role-based permissions on the backend. Validate ownership and access rights for sensitive records. Apply least-privilege access principles. Prevent unauthorized data access and modification. Protect authentication and session handling. Validate uploaded files and external inputs. Avoid exposing sensitive information through error messages. Protect against SQL injection, XSS, CSRF, and other applicable vulnerabilities. Never bypass existing security policies to simplify development. 6. Database & Data Integrity Preserve existing database records. Never perform destructive data operations without explicit approval. Respect existing foreign keys and relational constraints. Preserve transaction consistency. Avoid duplicate records and inconsistent states. Use transactions for operations requiring atomicity. Validate data before insertion and updates. Keep application types consistent with the actual database schema. Do not invent tables, columns, RPC functions, or database relationships. Verify database capabilities before implementing dependent features. 7. Application Architecture & Compatibility Preserve the existing framework and technology stack. Respect the established folder structure. Maintain compatibility with existing routes and components. Keep shared services centralized. Avoid multiple competing Supabase clients. Maintain consistent error handling. Keep frontend and backend contracts synchronized. Preserve backward compatibility whenever possible. Do not introduce architectural changes without explaining their impact. 8. UI, UX & Internationalization 

Preserve the established Timinit identity and interface requirements.

Maintain Arabic RTL support. Preserve French and English localization. Support existing language configurations. Maintain responsive behavior across mobile, tablet, and desktop. Preserve accessibility and keyboard navigation. Avoid hardcoded translations. Maintain consistent typography, spacing, colors, and components. Preserve existing user workflows. Do not introduce visual regressions. Ensure that forms, validation, notifications, and error messages work correctly in supported languages. 9. Build, Deployment & Environment Verify production builds before deployment. Keep development, staging, and production configurations separate. Never replace production environment variables with development values. Never expose private environment variables to the browser. Preserve existing deployment configuration. Do not modify hosting, domains, DNS, or deployment settings without authorization. Verify environment variable availability before starting the application. Do not assume local development success guarantees production compatibility. Avoid deploying incomplete or unverified changes. 10. Change Management & Documentation 

For significant changes, document:

What was changed. Why the change was necessary. Which files were affected. Dependencies introduced or modified. Security implications. Database implications. Tests executed and their results. Known limitations. Rollback or recovery considerations. 

Maintain existing documentation and update it when implementation changes make it inaccurate.

11. Failure Prevention & Recovery Never hide errors to make an operation appear successful. Never silently discard user data. Never overwrite working code without a recovery strategy. Stop when an operation risks irreversible damage. Preserve backups before authorized destructive operations. Report unexpected failures accurately. Distinguish verified facts from assumptions. Do not claim successful deployment, database modification, or synchronization without verification. 12. Lovable Communication Protocol 

When Lovable-managed resources require modification:

Use the Lovable MCP send_message capability when available. Clearly describe the requested change and its expected outcome. Include affected resources and dependencies. Specify security and backward-compatibility requirements. Request verification after implementation. If Lovable MCP is unavailable, instruct the user to perform the managed operation through the Lovable editor. Never simulate a successful Lovable operation. 13. Mandatory Completion Criteria 

A development task is not considered complete merely because code was written.

Completion requires:

Requested functionality implemented. Existing functionality preserved. No unintended destructive changes. Type and build checks completed where applicable. Relevant tests executed. Security implications reviewed. Database compatibility verified where applicable. Documentation updated when necessary. Changes reviewed for regressions. Remaining limitations explicitly reported. 

Final Principle:

Protect the existing project first, understand before modifying, implement incrementally, test before delivery, and never sacrifice data integrity, security, or working functionality for development speed.

