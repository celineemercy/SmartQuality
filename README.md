# SmartRoom Monitor

Collect environmental readings from an ESP32-S3, monitor them in a React dashboard, and export labeled datasets for research.

The dashboard uses React, TypeScript, Vite, Tailwind CSS, Recharts, and Supabase. The interface is primarily Indonesian. It displays real stored readings; there is no generated demo data.

## Features

- Admin login with a database allowlist and row-level security.
- Temperature, humidity, MQ-135 raw ADC, and LDR raw ADC monitoring.
- Authenticated device ingestion with idempotent retries.
- Date and device filters, paginated readings, and CSV export.
- Observation sessions for ventilation, lighting, and other labels.
- An ESP32-S3 firmware example with HTTPS certificate verification.

## Getting started

Use Node.js 22.12+ (Node 24 recommended) and npm. Create your own Supabase project for database and authentication work. Contributors do not need access to the maintainer's credentials.

```sh
npm ci
```

Copy `.env.example` to `.env.local`, then fill in your project's URL and publishable key. See the [setup guide](docs/SETUP.md) for database migrations, admin access, device tokens, firmware, and deployment.

```sh
npm run dev
```

Without configuration, the app displays setup instructions. Utility tests and production builds run without a Supabase project or physical hardware.

## Development

```sh
npm run typecheck
npm test
npm run build
npm run preview
```

CI runs the first three checks on pushes and pull requests. See [CONTRIBUTING.md](CONTRIBUTING.md) for the contribution workflow and database checks.

## Repository map

| Path | Purpose |
| --- | --- |
| `src/App.tsx` | Authentication and navigation |
| `src/pages.tsx` | Dashboard pages and observation forms |
| `src/components/` | Shared UI components |
| `src/lib/` | Supabase queries, formatting, CSV export, and tests |
| `supabase/migrations/` | Database schema, policies, and RPCs |
| `supabase/functions/ingest-reading/` | Device authentication and payload validation |
| `supabase/tests/` | Transactional SQL smoke checks |
| `examples/` | Sensor payload and ESP32-S3 firmware |

## Data behavior and limitations

Display dates and filters use Asia/Jakarta; CSV timestamps use UTC. Device status uses server `last_seen_at`: online for 150 seconds after contact, offline after that, unknown before first contact. The dashboard polls rather than using a realtime subscription.

Charts show bucket averages. Dataset pages contain 25 rows; CSV exports fetch batches of 1,000 rows and hold the output in browser memory. Large exports may need a server-side implementation. Observations use half-open `[start_time, end_time)` intervals; conflicting labels in the same category are rejected.

MQ-135 and LDR values are 12-bit ADC readings, not calibrated ppm or lux. The firmware holds one pending reading in RAM, so outages and power loss can lose samples. TinyML predictions and Node-RED integration are not implemented. Device configuration is managed through SQL; the device page displays status rather than editing devices.

Read the [audit notes](docs/AUDIT.md) for review scope and remaining verification. Report sensitive findings as described in [SECURITY.md](SECURITY.md).

## License

[MIT](LICENSE).
