# Islamic MAN Keerom — APK + API

Aplikasi kunjungan ke rumah guru saat Lebaran, ditambah fitur Ramadhan dan takjil.

- **Seluruh tampilan (HTML, JS, CSS, font, ikon) ada di dalam APK** dan dilayani dari dalam APK, jadi layar bisa dibuka tanpa internet.
- **Server hanya menyediakan API JSON** (PHP + SQLite). Tidak ada halaman web di server dan tidak ada versi browser.
- APK dibangun otomatis oleh GitHub Actions. Tidak ada skrip build yang dijalankan sendiri.

## Struktur

```
.github/workflows/build.yml   build APK di GitHub Actions
build.env                     nama app, ID aplikasi, logo, versi, BACKEND_URL
logo.png                      logo PNG persegi minimal 512x512 (tambahkan sendiri)
tools/                        pengunduh aset saat build: Tailwind, Font Awesome, font, Leaflet, QR, jsQR
android/                      proyek Android (Kotlin, WebView), minSdk 26, targetSdk 34
  app/src/main/assets/web/    seluruh tampilan
    index.html, css/, js/     kerangka, gaya, router, dan halaman (js/halaman/*.js)
    app.css, vendor/, img/    dibuat saat build, tidak disimpan di repo
backend/                      API PHP + SQLite, diunggah ke hosting
  api.php                     satu pintu: POST api.php?aksi=nama.aksi
  includes/api/*.php          daftar aksi per fitur
  data/                       database SQLite (dibuat otomatis, diblokir dari web)
  uploads/                    foto menu dan tanda tangan
```

## Cara kerja

- APK membuka `<BACKEND_URL>/app/`. Permintaan ke alamat itu dicegat dan dijawab dari `assets/web/` di dalam APK, tanpa menyentuh server. Permintaan ke `<BACKEND_URL>/api.php` dan `uploads/` tetap ke server.
- Login memakai token (header `X-Token`), disimpan di HP, kedaluwarsa setelah 60 hari tidak dipakai.
- Data terakhir yang dibuka disimpan di HP. Tanpa sinyal, halaman tampil dengan data tersimpan dan ada peringatan. Login, kirim kunjungan, pesan, dan semua perubahan butuh koneksi.
- Tailwind dibangun saat build dengan memindai HTML dan JS di `assets/web/`. Class baru di JS baru bergaya setelah workflow dijalankan lagi.
- Unduhan (XLSX/CSV) disimpan ke folder Download HP lewat jembatan Android.

## 1. Siapkan repositori GitHub

1. Buat repositori (sebaiknya private) dan unggah seluruh isi folder ini.
2. Tambahkan `logo.png` di folder utama (PNG persegi, minimal 512x512).
3. Isi `build.env`: `APP_NAME`, `APP_PACKAGE`, `VERSION_CODE`, `VERSION_NAME`, `BACKEND_URL`. Naikkan `VERSION_CODE` tiap rilis.
4. `keystore.b64` sudah ada di folder utama (keystore dalam base64; saat build diubah jadi `keystore.jks`). Alias dan password ada di `build.env` (`KEYSTORE_PASSWORD`, `KEY_ALIAS`); password kunci sama dengan `KEYSTORE_PASSWORD`. **Cadangkan file ini di tempat aman**: kalau hilang, APK baru tidak bisa menimpa yang terpasang. Karena password ikut di repo, repo harus **private**.

## 2. Siapkan backend di server

1. Hosting perlu PHP 8.1+ dengan `pdo_sqlite`. Tidak perlu membuat database di panel.
2. Isi `APP_SECRET` di `backend/includes/koneksi.php` dengan string acak panjang (`openssl rand -hex 32`).
3. Unggah folder `backend/` ke hosting (HTTPS). Database dibuat otomatis saat API pertama dipanggil.
4. Login pertama: `admin` / `admin123`. Segera ganti password.
5. Tambah guru dan murid lewat menu **Guru** dan **Murid** (admin), bisa impor CSV/XLSX. Guru mengatur lokasi rumah di menu **Rumah**.
6. Cek `https://domain-anda/backend/data/sqlite.db` menampilkan **403**.
7. Isi `BACKEND_URL` di `build.env` dengan folder yang berisi `api.php`, tanpa slash di akhir.

## 3. Build dan pasang

Setiap push ke `main`/`master` menjalankan workflow (atau manual lewat tab Actions, Run workflow). Ambil file APK dari artifact **apk**, salin ke HP, izinkan sumber tidak dikenal, lalu pasang. Izinkan lokasi dan kamera saat diminta.

## Mencoba di komputer (tanpa APK)

Untuk pengembangan saja: `cd tools && npm install && node siapkan-aset.mjs`, lalu dari folder utama:

```
KL_DATA_DIR=/tmp/data php -S 127.0.0.1:8951 -t backend tools/dev-router.php
```

Buka `http://127.0.0.1:8951/app/`. Alamat `/app/` dilayani dari `assets/web/`.

## Keystore

Simpan cadangan keystore dan passwordnya. Jika berubah, APK baru tidak bisa menimpa versi lama. Keystore dan passwordnya ikut di repo private.

## Catatan teknis

- **Anti-replay QR:** token tamu berubah tiap 30 detik; server menerima interval sekarang dan sebelumnya.
- **Radius GPS:** dihitung di server (haversine), default 100 m. Akurasi GPS di atas 100 m ditolak.
- **Keterbatasan:** GPS palsu di perangkat root belum dideteksi.
