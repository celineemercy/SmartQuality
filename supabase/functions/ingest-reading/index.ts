import { createClient } from 'npm:@supabase/supabase-js@2';
import { validReading } from './validation.ts';

const headers = { 'content-type': 'application/json' };
const json = (status: number, code: string, message: string) =>
  new Response(JSON.stringify({ code, message }), { status, headers });

const secretKeys = Deno.env.get('SUPABASE_SECRET_KEYS');
const secretKey = secretKeys ? JSON.parse(secretKeys).default : Deno.env.get('SUPABASE_SERVICE_ROLE_KEY');
const url = Deno.env.get('SUPABASE_URL');
const admin = url && secretKey ? createClient(url, secretKey, { auth: { persistSession: false } }) : null;

async function sha256(value: string): Promise<string> {
  const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(value));
  return Array.from(new Uint8Array(digest), b => b.toString(16).padStart(2, '0')).join('');
}

function sameHash(a: string, b: string): boolean {
  if (a.length !== b.length) return false;
  let mismatch = 0;
  for (let i = 0; i < a.length; i++) mismatch |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return mismatch === 0;
}

Deno.serve(async (request) => {
  if (request.method !== 'POST') return json(405, 'method_not_allowed', 'Use POST.');
  if (!admin) return json(500, 'server_error', 'Server is not configured.');
  const token = request.headers.get('X-Device-Token');
  if (!token || token.length < 32 || token.length > 256) return json(401, 'unauthorized', 'Invalid device credentials.');
  let body: unknown;
  try { body = await request.json(); } catch { return json(400, 'invalid_json', 'Request body must be JSON.'); }
  if (!validReading(body)) return json(422, 'validation_error', 'Invalid reading fields or ranges.');
  const r = body;
  try {
    const { data: credential, error: credentialError } = await admin.from('device_credentials')
      .select('token_sha256').eq('device_id', r.device_id).maybeSingle();
    if (credentialError) throw credentialError;
    const hash = await sha256(token);
    if (!credential || !sameHash(hash, credential.token_sha256)) return json(401, 'unauthorized', 'Invalid device credentials.');
    const { data, error } = await admin.rpc('ingest_device_reading', {
      p_device_id: r.device_id, p_boot_id: r.boot_id, p_sample_index: r.sample_index,
      p_temperature_c: r.temperature_c, p_humidity_pct: r.humidity_pct,
      p_mq135_raw: r.mq135_raw, p_ldr_raw: r.ldr_raw, p_recorded_at: r.recorded_at ?? null,
    });
    if (error) {
      if (error.code?.startsWith('22') || error.code?.startsWith('23')) return json(422, 'validation_error', 'Reading violates database constraints.');
      throw error;
    }
    if (data === 'conflict') return json(409, 'sample_conflict', 'Sample identity already exists with different values.');
    return json(data === 'inserted' ? 201 : 200, data, data === 'inserted' ? 'Reading saved.' : 'Reading already received.');
  } catch (error) {
    console.error('ingest-reading failed', error instanceof Error ? error.name : 'unknown');
    return json(500, 'server_error', 'Could not save reading.');
  }
});
