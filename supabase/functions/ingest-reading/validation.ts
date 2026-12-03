export function validReading(value: unknown): value is Record<string, unknown> {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return false;
  const r = value as Record<string, unknown>;
  const inRange = (key: string, min: number, max: number, integer = false) =>
    typeof r[key] === 'number' && Number.isFinite(r[key]) && r[key] >= min && r[key] <= max && (!integer || Number.isInteger(r[key]));
  return typeof r.device_id === 'string' && /^[a-zA-Z0-9_-]{1,80}$/.test(r.device_id)
    && typeof r.boot_id === 'string' && /^[a-zA-Z0-9_-]{1,100}$/.test(r.boot_id)
    && inRange('sample_index', 0, Number.MAX_SAFE_INTEGER, true)
    && inRange('temperature_c', -40, 80)
    && inRange('humidity_pct', 0, 100)
    && inRange('mq135_raw', 0, 4095, true)
    && inRange('ldr_raw', 0, 4095, true)
    && (r.recorded_at === undefined || (typeof r.recorded_at === 'string'
      && /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d{1,3})?(?:Z|[+-]\d{2}:\d{2})$/.test(r.recorded_at)
      && !Number.isNaN(Date.parse(r.recorded_at))));
}
