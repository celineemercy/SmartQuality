#include <WiFi.h>
#include <WiFiClientSecure.h>
#include <HTTPClient.h>
#include <DHT.h>
#include <esp_system.h>

// Replace all placeholders before flashing. Keep DEVICE_TOKEN out of version control.
const char* WIFI_SSID = "YOUR_WIFI_SSID";
const char* WIFI_PASSWORD = "YOUR_WIFI_PASSWORD";
const char* FUNCTION_URL = "https://YOUR_PROJECT_REF.supabase.co/functions/v1/ingest-reading";
const char* DEVICE_TOKEN = "YOUR_RANDOM_DEVICE_TOKEN";
const char* DEVICE_ID = "esp32-room-01";

// Paste the current root CA certificate for your Supabase HTTPS host.
// TLS trust and X-Device-Token authentication are separate requirements.
const char* ROOT_CA = R"EOF(
-----BEGIN CERTIFICATE-----
PASTE_ROOT_CA_CERTIFICATE_HERE
-----END CERTIFICATE-----
)EOF";

constexpr int DHT_PIN = 4;
constexpr int MQ135_PIN = 1;
constexpr int LDR_PIN = 2;
DHT dht(DHT_PIN, DHT22);
String bootId;
uint64_t sampleIndex = 0;
String pendingPayload;
unsigned long lastSample = 0;
unsigned long lastRetry = 0;
unsigned long lastReconnect = 0;

bool sendPayload(const String& payload) {
  if (WiFi.status() != WL_CONNECTED) return false;
  WiFiClientSecure client;
  client.setCACert(ROOT_CA);  // Never use setInsecure() in production.
  HTTPClient http;
  if (!http.begin(client, FUNCTION_URL)) return false;
  http.addHeader("Content-Type", "application/json");
  http.addHeader("X-Device-Token", DEVICE_TOKEN);
  int status = http.POST(payload);
  http.end();
  if (status == 200 || status == 201) return true;
  if (status == 409 || status == 401 || status == 422) {
    Serial.printf("Permanent ingestion error: %d\n", status);
    return true; // Do not retry an invalid sample forever.
  }
  Serial.printf("Retry later, HTTP status: %d\n", status);
  return false;
}

void setup() {
  Serial.begin(115200);
  dht.begin();
  analogReadResolution(12);
  bootId = String((uint32_t)(esp_random()), HEX) + String((uint32_t)(esp_random()), HEX);
  WiFi.begin(WIFI_SSID, WIFI_PASSWORD);
  lastSample = millis() - 60000;
}

void loop() {
  if (WiFi.status() != WL_CONNECTED && millis() - lastReconnect >= 10000) {
    lastReconnect = millis(); WiFi.reconnect();
  }
  if (pendingPayload.length() && millis() - lastRetry >= 10000) {
    lastRetry = millis();
    if (sendPayload(pendingPayload)) pendingPayload = "";
  }
  if (millis() - lastSample < 60000) { delay(250); return; }
  lastSample = millis();
  float t = dht.readTemperature();
  float h = dht.readHumidity();
  if (isnan(t) || isnan(h) || t < -40 || t > 80 || h < 0 || h > 100) {
    Serial.println("DHT22 reading invalid; skipping sample"); return;
  }
  // This example keeps only one unsent sample in RAM. Add persistent queue for outage tolerance.
  if (pendingPayload.length()) { Serial.println("Queue full; sample skipped"); return; }
  int mq = analogRead(MQ135_PIN);
  int ldr = analogRead(LDR_PIN);
  pendingPayload = "{\"device_id\":\"" + String(DEVICE_ID) +
    "\",\"boot_id\":\"" + bootId +
    "\",\"sample_index\":" + String((unsigned long)sampleIndex++) +
    ",\"temperature_c\":" + String(t, 2) +
    ",\"humidity_pct\":" + String(h, 2) +
    ",\"mq135_raw\":" + String(mq) +
    ",\"ldr_raw\":" + String(ldr) + "}";
  lastRetry = millis();
  if (sendPayload(pendingPayload)) pendingPayload = "";
}
