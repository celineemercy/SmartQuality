import { describe, expect, it } from 'vitest';
import { csvCell, deviceStatus, localDateBounds } from './format';
import { validReading } from '../../supabase/functions/ingest-reading/validation';

const reading = { device_id: 'esp32-room-01', boot_id: 'boot-001', sample_index: 1, temperature_c: 28.4, humidity_pct: 72.1, mq135_raw: 1840, ldr_raw: 2560 };

describe('ingestion validation', () => {
  it('accepts the documented sensor payload', () => expect(validReading(reading)).toBe(true));
  it('rejects invalid ranges, types, and ADC resolution', () => {
    expect(validReading({ ...reading, temperature_c: 81 })).toBe(false);
    expect(validReading({ ...reading, humidity_pct: -1 })).toBe(false);
    expect(validReading({ ...reading, mq135_raw: 4096 })).toBe(false);
    expect(validReading({ ...reading, ldr_raw: 2.5 })).toBe(false);
    expect(validReading({ ...reading, sample_index: '1' })).toBe(false);
    expect(validReading({ ...reading, recorded_at: 'tomorrow' })).toBe(false);
  });
});

describe('display and CSV boundaries', () => {
  it('uses server last seen for device status', () => {
    const now = Date.parse('2026-11-16T12:00:00Z');
    expect(deviceStatus(null, now)).toBe('Unknown');
    expect(deviceStatus('2026-11-16T11:57:30Z', now)).toBe('Online');
    expect(deviceStatus('2026-11-16T11:57:29Z', now)).toBe('Offline');
  });
  it('maps Jakarta dates to UTC half-open bounds', () => {
    expect(localDateBounds('2026-11-16', '2026-11-16')).toEqual({ start: '2026-11-15T17:00:00.000Z', end: '2026-11-16T17:00:00.000Z' });
  });
  it('escapes quotes and spreadsheet formula prefixes', () => {
    expect(csvCell('a,"b"')).toBe('"a,""b"""');
    expect(csvCell('=1+2')).toBe('"\'=1+2"');
    expect(csvCell(-12.5)).toBe('"-12.5"');
  });
});
