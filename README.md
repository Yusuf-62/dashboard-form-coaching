# Coaching Dashboard - Next.js

Migrasi dari website HTML statis + Microsoft Forms ke Next.js App Router.

## Status

- Native form berdasarkan dokumen Form Coaching (2).
- Form bersifat mobile-first.
- Input tipe coaching: BH, SAC, Salesman.
- 14 indikator bernilai 1/0.
- SQL migration tersedia di `supabase/migrations/`.
- Penyimpanan Supabase belum aktif sampai project database dan environment variables dikonfigurasi.
- Branch migrasi: `nextjs-migration`; branch `main` tetap dipertahankan selama pengembangan.

## Stack

- Next.js 16.5.0 (App Router)
- React 19
- TypeScript
- Supabase PostgreSQL

## Local setup

1. Install dependencies: `npm install`
2. Copy `.env.example` menjadi `.env.local`
3. Isi:
   - `NEXT_PUBLIC_SUPABASE_URL`
   - `NEXT_PUBLIC_SUPABASE_ANON_KEY`
4. Jalankan `npm run dev`

Tanpa environment variables Supabase, halaman form tetap bisa dibuka untuk pemeriksaan UI, tetapi tombol simpan nonaktif.

## Database setup

Jalankan file SQL `supabase/migrations/202612070001_create_coaching_entries.sql` di SQL Editor pada project Supabase khusus Coaching. Migration mengaktifkan RLS dan hanya memberi role `anon` izin INSERT; tidak ada kebijakan baca, update, atau delete untuk publik.

**Catatan keamanan:** policy insert publik berarti siapa pun yang dapat mengakses form dapat mengirim data. Sebelum aplikasi dibuka ke publik luas, tambahkan autentikasi internal atau CAPTCHA dan rate limiting. Jangan menaruh service-role key di browser.

## Form decisions / source gaps

- PDF sumber menampilkan halaman 8 kosong sehingga format pertanyaan 15 (Start Selling) tidak terlihat. Implementasi awal menggunakan input waktu; verifikasi dengan pemilik form diperlukan.
- Opsi Other disediakan untuk pertanyaan yang memiliki pilihan Other pada PDF.
- Nilai ID dan kode disimpan sebagai text untuk mempertahankan leading zero.
