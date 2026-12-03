import { supabase } from './supabase';
import type { ChartPoint, Device, Observation, Reading } from './types';
import { csvCell, localDateBounds } from './format';
import { pages } from './pagination';

function client() { if (!supabase) throw new Error('Supabase belum dikonfigurasi.'); return supabase; }
export async function getDevices(): Promise<Device[]> {
  const { data, error } = await client().from('devices').select('*').order('device_id');
  if (error) throw error; return data ?? [];
}
export async function getLatest(deviceId: string): Promise<Reading[]> {
  const { data, error } = await client().from('room_readings').select('*').eq('device_id', deviceId).order('received_at', { ascending: false }).order('id', { ascending: false }).limit(2);
  if (error) throw error; return data ?? [];
}
export async function getCount(deviceId?: string, start?: string, end?: string): Promise<number> {
  let q = client().from('room_readings').select('id', { count: 'exact', head: true });
  if (deviceId) q = q.eq('device_id', deviceId);
  if (start) q = q.gte('received_at', start);
  if (end) q = q.lt('received_at', end);
  const { count, error } = await q; if (error) throw error; return count ?? 0;
}
export async function getChart(deviceId: string, hours: number): Promise<ChartPoint[]> {
  const bucket = hours <= 1 ? 60 : hours <= 6 ? 300 : hours <= 24 ? 900 : 7200;
  const { data, error } = await client().rpc('reading_chart', { p_device_id: deviceId, p_since: new Date(Date.now() - hours * 3600_000).toISOString(), p_bucket_seconds: bucket });
  if (error) throw error; return data ?? [];
}
export interface Filters { deviceId: string; start: string; end: string; search: string; ascending: boolean; }
function readingsQuery(filters: Filters, cutoff?: string) {
  const bounds = localDateBounds(filters.start, filters.end);
  let q = client().from('room_readings').select('*', { count: 'exact' });
  if (filters.deviceId) q = q.eq('device_id', filters.deviceId);
  if (bounds.start) q = q.gte('received_at', bounds.start);
  if (bounds.end) q = q.lt('received_at', bounds.end);
  if (cutoff) q = q.lte('received_at', cutoff);
  const search = filters.search.trim();
  if (search) q = q.or(`device_id.ilike.%${search.replace(/[%,()]/g, '')}%,boot_id.ilike.%${search.replace(/[%,()]/g, '')}%`);
  return q.order('received_at', { ascending: filters.ascending }).order('id', { ascending: filters.ascending });
}
export async function getReadings(filters: Filters, page: number, size = 25) {
  const { data, count, error } = await readingsQuery(filters).range(page * size, (page + 1) * size - 1);
  if (error) throw error; return { rows: (data ?? []) as Reading[], count: count ?? 0 };
}
export async function getObservations(deviceId?: string): Promise<Observation[]> {
  const all: Observation[] = [];
  for await (const page of pages(async (offset, size) => {
    let q = client().from('observation_sessions').select('*').order('start_time', { ascending: false }).order('id', { ascending: false }).range(offset, offset + size - 1);
    if (deviceId) q = q.eq('device_id', deviceId);
    const { data, error } = await q; if (error) throw error;
    return (data ?? []) as Observation[];
  })) all.push(...page);
  return all;
}
export async function saveObservation(input: Omit<Observation, 'id' | 'created_at'>, id?: number) {
  const q = id ? client().from('observation_sessions').update(input).eq('id', id) : client().from('observation_sessions').insert(input);
  const { error } = await q; if (error) throw error;
}
export async function deleteObservation(id: number) {
  const { error } = await client().from('observation_sessions').delete().eq('id', id);
  if (error) throw error;
}
function labelFor(row: Reading, observations: Observation[], category: Observation['category']) {
  const matching = observations.filter(s => s.device_id === row.device_id && s.category === category && s.start_time <= row.received_at && row.received_at < s.end_time);
  const labels = [...new Set(matching.map(s => s.condition_label))];
  return labels.length === 1 ? labels[0] : '';
}
export async function exportCsv(filters: Filters, labeled: boolean, onProgress?: (count: number) => void) {
  const cutoff = new Date().toISOString();
  const observations = labeled ? await getObservations(filters.deviceId || undefined) : [];
  const lines = [
    ['id', 'device_id', 'boot_id', 'sample_index', 'temperature_c', 'humidity_pct', 'mq135_raw', 'ldr_raw', 'recorded_at_utc', 'received_at_utc', ...(labeled ? ['ventilation_label', 'lighting_label', 'other_label'] : [])].map(csvCell).join(','),
  ];
  let count = 0;
  for await (const rows of pages(async (offset, size) => {
    const { data, error } = await readingsQuery(filters, cutoff).range(offset, offset + size - 1);
    if (error) throw error;
    return (data ?? []) as Reading[];
  })) {
    for (const r of rows) lines.push([
      r.id, r.device_id, r.boot_id, r.sample_index, r.temperature_c, r.humidity_pct, r.mq135_raw, r.ldr_raw, r.recorded_at, r.received_at,
      ...(labeled ? [labelFor(r, observations, 'ventilation'), labelFor(r, observations, 'lighting'), labelFor(r, observations, 'other')] : []),
    ].map(csvCell).join(','));
    count += rows.length; onProgress?.(count);
  }
  const blob = new Blob(['\ufeff', lines.join('\r\n')], { type: 'text/csv;charset=utf-8' });
  const link = document.createElement('a');
  link.href = URL.createObjectURL(blob);
  link.download = `smartroom_dataset_${new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Jakarta', year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date())}${labeled ? '_labeled' : ''}.csv`;
  document.body.append(link); link.click(); link.remove(); URL.revokeObjectURL(link.href);
  return count;
}
