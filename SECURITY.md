# Security

## Reporting a vulnerability

Do not disclose credentials or exploit details in a public issue. Use the repository's Security tab to report privately if private vulnerability reporting is enabled. Otherwise, ask a maintainer for a private contact channel without including sensitive details. No dedicated security email or response-time commitment is configured in this repository.

Include affected components, reproduction steps, impact, and a suggested fix if available. Use synthetic payloads and redact credentials.

## Credential handling

Commit placeholders only. Keep frontend configuration in `.env.local` and firmware configuration in `secrets.h`; both are ignored. The frontend publishable key is public by design. Backend secrets, device tokens, admin passwords, and Wi-Fi passwords must stay private.

If a secret is exposed, revoke or rotate it first. Removing it from the current tree does not remove it from Git history, forks, logs, or built artifacts. Review those separately before publication.

## Access model

The dashboard requires Supabase Auth plus membership in `admin_users`. RLS restricts data access. Device credentials have no browser-readable policy; ingestion verifies a device token hash and uses a backend-only RPC. Devices must use HTTPS certificate verification.

This repository does not implement application-level ingestion rate limiting or a request body size limit. Configure upstream limits for public deployments and monitor abuse. Automated frontend checks do not replace database policy tests or hardware validation.
