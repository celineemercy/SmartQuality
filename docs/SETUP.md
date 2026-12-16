# Setup and deployment

## 1. Create the backend

Create a Supabase project. Disable public email signups in Authentication settings and create an admin user manually. Use a separate development project when contributing.

Apply `supabase/migrations/202611160001_init.sql` in the SQL Editor, or install the Supabase CLI and run from the repository root:

```sh
supabase login
supabase link --project-ref YOUR_PROJECT_REF
supabase db push
```

The migration creates the schema, RLS policies, ingestion RPC, and a sample device named `esp32-room-01`. Add your Auth user's UUID to the allowlist using the SQL Editor:

```sql
insert into public.admin_users(user_id, email)
values ('YOUR_ADMIN_USER_UUID', 'admin@example.com');
```

Additional devices must be registered before assigning credentials:

```sql
insert into public.devices(device_id, device_name, location_name)
values ('esp32-room-02', 'Room 02', 'Lab');
```

## 2. Configure credentials

| Value | Where to obtain it | Where it belongs |
| --- | --- | --- |
| Project URL | Supabase project API settings | `.env.local`, firmware endpoint |
| Publishable key | Supabase project API settings | `.env.local` |
| Admin email/password | Your manually created Auth user | Login form or password manager |
| Device token | Generate a unique random token per device | Local firmware `secrets.h`; only its hash in the database |
| Backend secret/service role key | Supabase Edge Function environment | Backend only; never a `VITE_` variable or firmware value |
| Wi-Fi credentials | Your network | Local firmware `secrets.h` |
| Root CA certificate | Certificate authority for your HTTPS endpoint | Local firmware `secrets.h` (public certificate) |

All `VITE_` variables are included in browser bundles. A publishable key is intended for browser use; RLS controls access. Never use a secret or service-role key there.

Generate a device token with Node.js:

```sh
node -e "console.log(require('node:crypto').randomBytes(32).toString('hex'))"
```

Keep the generated value private. In the SQL Editor, replace the placeholder and store its SHA-256 hash:

```sql
insert into public.device_credentials(device_id, token_sha256)
values (
  'esp32-room-01',
  encode(extensions.digest('YOUR_RANDOM_DEVICE_TOKEN', 'sha256'), 'hex')
);
```

To rotate a token, update `token_sha256` and `rotated_at`, then update the device. Tokens must contain 32–256 characters. Do not commit real tokens, database exports, or passwords.

## 3. Deploy ingestion

```sh
supabase functions deploy ingest-reading --no-verify-jwt
```

`supabase/config.toml` disables gateway JWT verification for this endpoint because devices authenticate using `X-Device-Token`. The function checks that token against the stored hash before invoking the backend-only ingestion RPC. Keep this check enabled.

The function reads `SUPABASE_URL` and either `SUPABASE_SECRET_KEYS.default` or `SUPABASE_SERVICE_ROLE_KEY` from its backend environment. Hosted Supabase supplies backend credentials; never copy them into frontend configuration.

## 4. Run the dashboard

Copy `.env.example` to `.env.local`:

```dotenv
VITE_SUPABASE_URL=https://YOUR_PROJECT_REF.supabase.co
VITE_SUPABASE_PUBLISHABLE_KEY=sb_publishable_YOUR_KEY
```

```sh
npm ci
npm run dev
```

Open the URL printed by Vite and sign in with your allowlisted admin. Restart Vite after changing environment variables.

For hosting, run `npm run build` and publish `dist/`. Configure the host to rewrite application routes to `index.html` for BrowserRouter. Set the two frontend environment variables before building; they are build-time values. Use HTTPS and configure Supabase Auth URLs for the deployed site.

## 5. Test a reading

From PowerShell at the repository root:

```powershell
$headers = @{ 'X-Device-Token' = 'YOUR_RANDOM_DEVICE_TOKEN' }
Invoke-RestMethod -Method Post -Uri 'https://YOUR_PROJECT_REF.supabase.co/functions/v1/ingest-reading' -Headers $headers -ContentType 'application/json' -InFile 'examples/reading.json'
```

| Status | Meaning |
| --- | --- |
| 201 | New reading inserted |
| 200 | Identical retry already stored |
| 400 | Invalid JSON |
| 401 | Missing or invalid device credentials |
| 405 | Method other than POST |
| 409 | Same device, boot, and sample index with different values |
| 422 | Invalid fields, ranges, or database constraints |
| 500 | Backend configuration or database failure |

`sample_index` identifies a sample within a `boot_id`. Firmware should increment it for each new sample, preserve it on retries, and create a fresh boot ID after restart. Monotonic ordering is a device convention, not a server constraint. Optional `recorded_at` must be an ISO 8601 timestamp with timezone; server `received_at` determines filtering and labels.

## 6. Configure firmware

Copy `examples/esp32-s3/secrets.example.h` to `secrets.h` in the same directory. Fill in Wi-Fi credentials, function URL, device ID, token, and the root CA certificate for your HTTPS host. `secrets.h` is ignored by Git.

Open `SmartRoomMonitor.ino` in the Arduino IDE with ESP32-S3 board support. Install Adafruit's DHT sensor library and its dependencies. Adjust pins for your board: defaults are DHT22 GPIO 4, MQ-135 GPIO 1, and LDR GPIO 2. Compile and flash with your board's settings, then inspect the serial monitor at 115200 baud.

Keep TLS verification enabled. Ensure ADC inputs stay within the ESP32's voltage limits; use suitable divider circuits for sensor outputs. The example uses 12-bit ADC values from 0 to 4095. A persistent queue and sensor calibration require additional implementation.

## Troubleshooting

- Setup screen: check `.env.local` values and restart Vite.
- Login works but access is denied: match the Auth UUID in `public.admin_users`.
- Ingestion returns 401: check device ID, token length, and stored token hash.
- Ingestion returns 422: check the payload and that the device exists.
- HTTPS fails on firmware: check the CA certificate, endpoint, and board TLS clock requirements.
- Refreshing a deployed route returns 404: add the host's SPA fallback to `index.html`.
