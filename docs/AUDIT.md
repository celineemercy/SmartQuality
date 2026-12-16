# Repository audit

Review date: 2026-12-16.

## Scope

Reviewed the tracked frontend, UI helpers, configuration, lockfile, Supabase migration and policies, ingestion function and validation, SQL smoke script, firmware example, payload example, and existing documentation. Checked tracked files for credential patterns and inspected the available Git history (one initial commit). This is a source review and local frontend validation, not a penetration test or a certification of deployment security.

## Changes made

- Replaced the README with a contributor-facing overview and moved setup details into an English setup guide.
- Documented every required credential, its owner, and its correct storage location. No shared production credentials are required for contributors.
- Moved firmware configuration into an ignored `secrets.h`, with a committed `secrets.example.h` template.
- Consolidated ignore rules for secrets, build output, and local tooling.
- Removed unused direct dependencies `@radix-ui/react-dialog` and `@radix-ui/react-select`; retained Radix Slot because the shared Button uses it.
- Added contribution and security guidance, an MIT license, editor conventions, a pull request template, and frontend CI.
- Added package description, Node requirement, license metadata, and a preview command.

No live credential values were identified in the reviewed tracked files. Examples contain placeholders and synthetic identities. No Git history rewrite or credential rotation was performed.

## Validation

- TypeScript project check: passed.
- Vitest: 2 files, 6 tests passed. Coverage includes ingestion field validation, CSV escaping, device freshness, Jakarta date bounds, and pagination beyond 1,000 rows.
- Vite production build: passed.
- npm dependency audit: zero known vulnerabilities at review time.
- Git whitespace check: passed.
- Verified `.env.local` and firmware `secrets.h` are ignored.

No Supabase service or physical board was used. SQL smoke tests, deployed authentication/RLS, Edge Function runtime behavior, firmware compilation, and hardware delivery remain unverified. CI currently covers frontend checks only. The dependency audit does not cover Arduino libraries or the Edge Function's separate Deno dependency resolution.

## Follow-up findings

| Area | Finding and next step |
| --- | --- |
| Ingestion resource limits | The handler parses JSON without an application body limit and has no application rate limiter. Configure gateway limits or implement bounded request handling before exposing it to untrusted traffic. |
| Backend startup configuration | `SUPABASE_SECRET_KEYS` is parsed at module initialization. Malformed JSON can prevent startup. Validate deployment environment values and consider a guarded parser. |
| Deno reproducibility | The function imports Supabase with a major-only version and has no Deno lockfile. Pin and lock it when adding a Deno check workflow. |
| Concurrent observation edits | Conflict detection uses advisory locks and an overlap query. The SQL smoke test exercises sequential inserts only. Add concurrent transaction tests before relying on this invariant for research labeling. |
| Export consistency | A time cutoff excludes newer readings, but offset pagination is not a database snapshot. Concurrent changes and independently loaded observations can affect an export. Consider a snapshot/server export for strict research reproducibility. |
| Async UI requests | Several page loads can overlap during polling or rapid filter changes without cancellation. Add request sequencing if stale responses become visible. |
| Firmware reliability | One pending sample is kept in RAM. Long outages skip new samples; power loss drops the pending sample. Add a persistent queue for continuous collection. |
| Firmware TLS | Certificate provisioning and clock requirements depend on the board environment. Verify handshake behavior on hardware; keep certificate validation enabled. |
| Dataset quality flags | Interval gaps are estimated from neighboring visible rows with a fixed threshold. Mixed devices and page boundaries can mislead; compare per-device samples and configured intervals if using this for data quality analysis. |

The existing authorization design uses RLS for dashboard data, an Auth UUID allowlist for admins, hashed device tokens, and a backend-only ingestion RPC. These controls were inspected in source; verify them against a disposable Supabase instance using the documented smoke test and access matrix before deployment.
