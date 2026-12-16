#pragma once

// Copy to secrets.h (ignored by Git); configure your own credentials.
const char* WIFI_SSID = "YOUR_WIFI_SSID";
const char* WIFI_PASSWORD = "YOUR_WIFI_PASSWORD";
const char* FUNCTION_URL = "https://YOUR_PROJECT_REF.supabase.co/functions/v1/ingest-reading";
const char* DEVICE_TOKEN = "YOUR_RANDOM_DEVICE_TOKEN_AT_LEAST_32_CHARACTERS";
const char* DEVICE_ID = "esp32-room-01";

// Paste the current root CA certificate for your Supabase HTTPS host.
// TLS trust and X-Device-Token authentication are separate requirements.
const char* ROOT_CA = R"EOF(
-----BEGIN CERTIFICATE-----
PASTE_ROOT_CA_CERTIFICATE_HERE
-----END CERTIFICATE-----
)EOF";

