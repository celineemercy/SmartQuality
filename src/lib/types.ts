export interface Device {
  device_id: string; device_name: string; location_name: string;
  expected_interval_seconds: number; created_at: string; last_seen_at: string | null;
}
export interface Reading {
  id: number; device_id: string; boot_id: string; sample_index: number;
  temperature_c: number; humidity_pct: number; mq135_raw: number; ldr_raw: number;
  recorded_at: string | null; received_at: string;
}
export interface Observation {
  id: number; device_id: string; start_time: string; end_time: string;
  category: 'ventilation' | 'lighting' | 'other'; condition_label: string;
  description: string; created_at: string;
}
export interface ChartPoint {
  bucket_at: string; temperature_c: number; humidity_pct: number;
  mq135_raw: number; ldr_raw: number; reading_count: number;
}
