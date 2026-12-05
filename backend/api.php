<?php
// Satu-satunya pintu masuk API. Aplikasi (APK) memanggil api.php dengan body JSON {"aksi": "modul.nama", ...}
// atau multipart/form-data (kalau ada berkas). Token login dikirim lewat header X-Token.
// Setiap file di includes/api/ mendaftarkan aksi-aksinya lewat api_aksi(). Lihat includes/api_dasar.php.
require __DIR__ . '/includes/koneksi.php';
require __DIR__ . '/includes/api_dasar.php';

foreach (glob(__DIR__ . '/includes/api/*.php') as $modul) require $modul;

api_jalankan();
