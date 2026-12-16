# Contributing

Bug reports, documentation fixes, tests, and improvements are welcome. Use your own development Supabase project and device credentials. Frontend utility tests do not need secrets or hardware.

## Workflow

1. Fork or clone the repository and create a focused branch.
2. Follow [setup](docs/SETUP.md), then install dependencies with `npm ci`.
3. Keep changes focused and add regression coverage for changed behavior.
4. Run `npm run typecheck`, `npm test`, and `npm run build`.
5. Open a pull request explaining the problem, resulting behavior, and validation. Include screenshots for UI changes and note any checks you could not run.

Use English for contributor documentation. Existing Indonesian interface text can remain Indonesian; keep terminology consistent. Be respectful and provide actionable feedback in discussions and reviews.

## Database and firmware changes

Add a new SQL migration for changes to an already deployed schema rather than rewriting the initial migration. Preserve RLS and backend-only ingestion privileges. Check access as anonymous, authenticated non-admin, and allowlisted admin users.

After applying migrations to a disposable local Supabase database, run:

```sh
psql "$DATABASE_URL" -v ON_ERROR_STOP=1 -f supabase/tests/smoke.sql
```

Set `DATABASE_URL` privately to the local database connection string. The smoke script creates test users, checks policies, observation conflicts, and ingestion idempotency, then rolls back. It assumes a freshly migrated database with only the seeded device; do not run it on production.

For ingestion changes, exercise valid and invalid tokens, malformed payloads, range checks, identical retries, and conflicting retries. For CSV changes, check exports beyond 1,000 rows and timezone boundaries. For firmware changes, report board, library versions, compilation result, and hardware observations.

## Reporting issues

Include reproduction steps, expected and actual behavior, relevant versions, and sanitized logs. Never attach `.env.local`, `secrets.h`, device tokens, real passwords, or production datasets. Use [SECURITY.md](SECURITY.md) for vulnerabilities.
