# SmartRoom Monitor

Dashboard pengumpulan data sensor asli dari ESP32-S3 melalui Supabase. Frontend memakai React, Vite, TypeScript, Tailwind CSS, komponen bergaya shadcn/ui, dan Recharts. Data tidak dibuat otomatis atau dimock pada mode produksi.

## Status implementasi

- Database, RLS, ingestion, login admin, monitoring, dataset berhalaman, CSV mentah/berlabel, observasi, pengelolaan perangkat, dan panduan tersedia dalam kode.
- Koneksi Supabase, login nyata, dan pengiriman dari ESP32 belum dapat diverifikasi tanpa proyek Supabase, kredensial, dan perangkat fisik Anda.
- `received_at` ditentukan server. Semua filter tanggal dan waktu tampilan memakai Asia/Jakarta; CSV menuliskan timestamp UTC agar mudah diproses ulang.

## Persyaratan

- Node.js 20.19+ atau 22.12+ (Node 24 juga didukung), npm.
- Proyek Supabase dan Supabase CLI (`npx supabase`). Docker diperlukan bila menjalankan Supabase lokal.
- Untuk sketch: board ESP32-S3, library **DHT sensor library** dan dependensinya, serta root CA yang valid untuk host Supabase.

## 1. Siapkan Supabase

1. Buat proyek Supabase. Di **Authentication → Providers → Email**, nonaktifkan pendaftaran publik; buat akun admin secara manual dari dashboard Auth.
2. Jalankan migrasi `supabase/migrations/202611160001_init.sql` melalui SQL Editor, atau CLI:

   ```powershell
   npx supabase login
   npx supabase link --project-ref YOUR_PROJECT_REF
   npx supabase db push
   ```

3. Temukan UUID akun admin di **Authentication → Users**, lalu daftarkan:

   ```sql
   insert into public.admin_users(user_id, email)
   values ('YOUR_ADMIN_USER_UUID', 'admin@example.com');
   ```

4. Buat token acak minimal 32 karakter, misalnya dengan pengelola kata sandi atau generator kriptografis. Simpan token asli hanya di ESP32. Hash token dan simpan di database (ganti nilai contoh secara manual):

   ```sql
   insert into public.device_credentials(device_id, token_sha256)
   values (
     'esp32-room-01',
     encode(extensions.digest('YOUR_RANDOM_DEVICE_TOKEN', 'sha256'), 'hex')
   );
   ```

   Untuk rotasi, ubah `token_sha256` dan `rotated_at` lalu flash token baru ke perangkat. Jangan simpan token asli dalam migrasi atau Git.

5. Deploy fungsi. `verify_jwt = false` ada di `supabase/config.toml` agar header token kustom dapat mencapai fungsi; fungsi tetap memverifikasi token dan hanya memakai kunci berhak tinggi di backend.

   ```powershell
   npx supabase functions deploy ingest-reading --no-verify-jwt
   ```

   Edge Functions menerima kunci proyek dari variabel lingkungan Supabase bawaan. Tidak perlu menaruh secret key di frontend atau firmware.

## 2. Jalankan website

Salin `.env.example` menjadi `.env.local` dan isi:

| Variabel | Nilai |
| --- | --- |
| `VITE_SUPABASE_URL` | Project URL dari **Settings → API** |
| `VITE_SUPABASE_PUBLISHABLE_KEY` | Publishable key (`sb_publishable_...`) dari **Settings → API** |

Jangan gunakan `sb_secret_...` atau `service_role` sebagai variabel `VITE_`.

```powershell
npm install
npm run dev
```

Buka URL yang dicetak Vite, login memakai akun admin yang didaftarkan pada allowlist. Tanpa `.env.local`, aplikasi menampilkan instruksi konfigurasi dan tidak menggunakan data palsu.

## 3. Uji ingestion

Gunakan `examples/reading.json` sebagai payload. PowerShell:

```powershell
$headers = @{ 'X-Device-Token' = 'YOUR_RANDOM_DEVICE_TOKEN' }
Invoke-RestMethod -Method Post -Uri 'https://YOUR_PROJECT_REF.supabase.co/functions/v1/ingest-reading' -Headers $headers -ContentType 'application/json' -InFile 'examples/reading.json'
```

Respons `201 inserted` berarti sampel baru, `200 duplicate` berarti retry identik, `409 sample_conflict` berarti identitas sampel sama tetapi isinya berbeda. `401` berarti token atau perangkat salah; `422` berarti validasi gagal. `sample_index` harus naik dalam satu `boot_id`; buat `boot_id` baru setiap restart. `recorded_at` boleh dikirim dalam ISO 8601 bila jam perangkat valid. Waktu status perangkat selalu memakai penerimaan server.

## 4. Firmware ESP32-S3

Sketch contoh ada di `examples/esp32-s3/SmartRoomMonitor.ino`. Sesuaikan pin sensor, kredensial Wi-Fi, endpoint, token, dan root CA. **Jangan** memakai `setInsecure()` untuk produksi. Pastikan tegangan analog MQ-135/LDR yang masuk ESP32 tidak melebihi batas pin ADC (umumnya 3,3 V); gunakan pembagi tegangan/rangkaian yang sesuai. MQ-135 dan LDR disimpan sebagai raw ADC 12-bit, bukan ppm/lux.

Sketch menahan satu payload gagal di RAM dan mengirim ulang dengan `(device_id, boot_id, sample_index)` yang sama. Antrean ini hilang saat listrik mati; jika Wi-Fi lama putus, sampel baru dapat terlewat. Untuk pengumpulan lebih tahan gangguan, implementasikan antrean persisten di firmware dan uji kapasitas serta umur penyimpanannya.

## Perilaku dashboard dan dataset

- **Online** jika `last_seen_at` berumur paling lama 150 detik; **Offline** setelahnya; **Unknown** sebelum pembacaan pertama. Status koneksi database terpisah.
- Grafik memakai rata-rata per bucket, paling banyak sekitar 100 titik untuk 7 hari. Empat satuan sensor memakai grafik terpisah.
- Dataset memakai pagination 25 baris. Ekspor CSV mengambil seluruh hasil filter dalam batch 1.000 baris, dengan cutoff waktu saat ekspor dimulai agar pembacaan baru tidak menggeser halaman.
- Sesi observasi menggunakan rentang `[start_time, end_time)`. Label bertentangan dalam kategori yang sama tidak dapat disimpan. CSV berlabel memiliki kolom ventilasi, lampu, dan lainnya; baris tanpa pengamatan valid tetap kosong.
- CSV diawali BOM UTF-8 agar Excel lebih mudah membuka teks Indonesia. Timestamp CSV adalah UTC dan nama file memakai tanggal Asia/Jakarta.
- Untuk dataset sangat besar, ekspor di browser memerlukan memori sebanding dengan ukuran CSV. Ekspor server-side atau paged archive dapat ditambahkan bila volume melampaui kapasitas browser.

## Pemeriksaan

```powershell
npm run typecheck
npm test
npm run build
npm audit
```

Pengujian RLS dan ingestion end-to-end memerlukan Supabase lokal/remote. Jalankan tes manual sebagai `anon`, user Auth bukan admin, dan admin: `anon`/non-admin tidak boleh membaca data atau menulis observasi; admin boleh membaca dan mengelola observasi; tidak ada INSERT langsung ke `room_readings` dari browser. Uji token valid/salah, nilai di luar rentang, retry, konflik, dan ekspor lebih dari 1.000 baris sebelum digunakan untuk penelitian.

`supabase/tests/smoke.sql` berisi pemeriksaan RLS, konflik label, dan idempotensi RPC untuk database Supabase lokal yang dapat dibuang. Jalankan dengan `psql -v ON_ERROR_STOP=1 -f supabase/tests/smoke.sql` terhadap database lokal setelah migrasi. Skrip memakai transaksi dan melakukan `ROLLBACK`.

## Pengembangan berikutnya

CSV dapat dipakai untuk pelatihan Random Forest, evaluasi train/validation/test, lalu ekspor model dengan `micromlgen`. Prediksi TinyML dan Node-RED belum diimplementasikan dan tidak ditampilkan sebagai hasil palsu.
