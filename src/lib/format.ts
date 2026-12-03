export const zone = 'Asia/Jakarta';
export function dateTime(value: string | null | undefined) {
  return value ? new Intl.DateTimeFormat('id-ID', { timeZone: zone, day: '2-digit', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit', second: '2-digit' }).format(new Date(value)) + ' WIB' : '—';
}
export function shortTime(value: string) {
  return new Intl.DateTimeFormat('id-ID', { timeZone: zone, day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit' }).format(new Date(value));
}
export function deviceStatus(lastSeen: string | null, now = Date.now()) {
  if (!lastSeen) return 'Unknown' as const;
  return now - new Date(lastSeen).getTime() <= 150_000 ? 'Online' as const : 'Offline' as const;
}
export function localDateBounds(start: string, end: string) {
  // Date inputs represent calendar days in Asia/Jakarta (UTC+07, no DST).
  return {
    start: start ? new Date(`${start}T00:00:00+07:00`).toISOString() : undefined,
    end: end ? new Date(new Date(`${end}T00:00:00+07:00`).getTime() + 86_400_000).toISOString() : undefined,
  };
}
export function csvCell(value: unknown) {
  const s = value == null ? '' : String(value);
  const safe = typeof value === 'number' ? s : /^[=+@\-\t\r]/.test(s) ? `'${s}` : s;
  return `"${safe.replaceAll('"', '""')}"`;
}
