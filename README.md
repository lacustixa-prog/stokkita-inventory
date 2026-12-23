# StokKita — Inventory Management (Cloud)

Aplikasi web responsif untuk satu admin, dengan data cloud Supabase. Bisa dibuka dari HP dan laptop. Ini adalah MVP awal, bukan layanan hosted yang sudah dibuatkan akun cloud-nya.

## Fitur saat ini
- Daftar produk, kategori, satuan, SKU otomatis jika kolom SKU dikosongkan.
- Barcode Code 128 otomatis dari SKU jika barcode dikosongkan.
- Cetak label barcode melalui dialog print browser.
- Stok masuk, stok keluar, restock, dan validasi agar stok tidak minus.
- Riwayat pergerakan stok.
- Dashboard total produk/unit, stok menipis, dan stok habis.
- Ekspor daftar produk dan riwayat ke CSV yang bisa dibuka di Excel.
- Login email/password dan isolasi data per akun melalui Row Level Security.
- Layout responsif dan PWA shell caching.

## Agar sinkron online (gratis sesuai kuota layanan)
Aplikasi memakai Supabase Free. Kamu perlu membuat proyek sendiri; aplikasi ini tidak bisa menyimpan data cloud sebelum URL dan anon key milik proyek dimasukkan.

1. Buka https://supabase.com/ lalu buat akun dan proyek baru (Free).
2. Di dashboard proyek, buka **SQL Editor**.
3. Buka file `supabase_schema.sql` dari folder ini, salin seluruh isinya, lalu jalankan di SQL Editor.
4. Buka **Project Settings → API** (atau API Keys).
5. Salin **Project URL** dan **anon/public key**. Jangan pernah gunakan `service_role` key di browser.
6. Buka `app.js`, ganti:
   - `https://YOUR-PROJECT.supabase.co` dengan Project URL.
   - `YOUR_SUPABASE_ANON_KEY` dengan anon/public key.
7. Simpan file. Upload seluruh isi folder ke hosting static HTTPS. Pilihan gratis yang umum: GitHub Pages, Netlify, atau Cloudflare Pages.
8. Buka URL hosting dari laptop dan HP. Daftar satu akun admin melalui tombol **Buat akun admin**.
9. Jika Supabase meminta konfirmasi email, konfirmasi email terlebih dahulu lalu masuk.

## Catatan penting
- Supabase Free memiliki batas penggunaan dan kebijakan kuota yang dapat berubah. Periksa halaman pricing resmi sebelum dipakai untuk operasional penting.
- Hosting gratis juga memiliki batas dan ketentuan sendiri. Domain kustom biasanya berbayar; URL subdomain gratis cukup.
- Kamera barcode membutuhkan HTTPS dan izin kamera. Jika scanner browser tidak tersedia, pilih produk secara manual. Kamera HP biasanya lebih mudah dipakai pada browser modern.
- Saat ini transaksi stok memakai fungsi database atomik untuk menghindari stok minus saat transaksi bersamaan.
- Untuk menjaga data, aktifkan backup/ekspor CSV berkala. Paket gratis tidak selalu menyediakan backup otomatis.
- Jangan publikasikan `service_role` key. Anon/public key memang dipakai di frontend dan diamankan dengan RLS.
- Untuk satu admin, buat hanya satu akun. Jangan aktifkan pendaftaran publik jika nanti aplikasi dibagikan ke orang lain; atur kebijakan Auth di Supabase.
- Service worker menyimpan shell aplikasi agar halaman dasar bisa dibuka kembali, tetapi operasi data tetap membutuhkan internet. Ini bukan mode transaksi offline penuh.

## Deploy gratis singkat (GitHub Pages)
1. Buat repository GitHub baru.
2. Upload seluruh file/folder ini ke repository.
3. Masuk Settings → Pages → Deploy from a branch → pilih `main` dan root.
4. Tunggu URL Pages aktif, lalu buka dari HP/laptop.
5. Pastikan URL HTTPS.

## Struktur
- `index.html` — halaman aplikasi
- `styles.css` — desain responsif
- `app.js` — logika aplikasi dan koneksi Supabase
- `supabase_schema.sql` — tabel, keamanan RLS, dan fungsi transaksi stok
- `manifest.webmanifest`, `sw.js`, `icon.svg` — dukungan PWA

## Batasan MVP
Belum termasuk multi-gudang, purchase order supplier, role karyawan, audit log perubahan data produk, impor massal CSV, atau sinkronisasi transaksi offline. Fitur-fitur tersebut bisa ditambahkan pada iterasi berikutnya.
