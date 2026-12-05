<?php
// Dasar API. Cara menambah aksi baru (di file includes/api/<modul>.php):
//
//   api_aksi('takjil.daftar', ['murid', 'guru'], function (array $akun, array $in): array {
//       if (...) throw new ApiGalat('Pesan galat untuk pengguna', 422);
//       return ['daftar' => [...]];          // digabung ke {"ok": true, ...}
//   });
//
// $peran: [] = boleh tanpa login; ['murid'], ['guru'], ['murid','guru'];
//         ['admin'] = guru yang is_admin = 1.
// $in = body JSON, atau $_POST kalau multipart. Berkas unggahan ada di $_FILES seperti biasa.
// Handler yang mengirim berkas sendiri (misalnya unduhan XLSX) boleh langsung exit setelah mengirim header dan isi.

class ApiGalat extends RuntimeException {
    public function __construct(string $pesan, public int $kode = 400) { parent::__construct($pesan); }
}

function api_aksi(string $nama, array $peran, callable $fn): void {
    $GLOBALS['API_AKSI'][$nama] = ['peran' => $peran, 'fn' => $fn];
}

// Isi permintaan: JSON, atau form/multipart
function api_masukan(): array {
    $tipe = strtolower((string)($_SERVER['CONTENT_TYPE'] ?? ''));
    if (str_contains($tipe, 'application/json')) return body();
    return $_POST;
}

function api_jalankan(): never {
    // Aplikasi memanggil dari alamat yang sama (halaman APK dilayani dari <BACKEND_URL>/app/), jadi tidak perlu CORS.
    header('Cache-Control: no-store');
    if (($_SERVER['REQUEST_METHOD'] ?? '') !== 'POST') json_out(['ok' => false, 'pesan' => 'Gunakan POST'], 405);

    try {
        $in = api_masukan();
        $nama = (string)($in['aksi'] ?? '');
        $def = $GLOBALS['API_AKSI'][$nama] ?? null;
        if (!$def) json_out(['ok' => false, 'pesan' => 'Aksi tidak dikenal: ' . $nama], 404);

        $akun = null;
        if ($def['peran']) {
            $akun = akun_saat_ini();
            if (!$akun) json_out(['ok' => false, 'pesan' => 'Belum login'], 401);
            $admin = in_array('admin', $def['peran'], true);
            $boleh = $admin
                ? ($akun['role'] === 'guru' && (int)$akun['is_admin'] === 1)
                : in_array($akun['role'], $def['peran'], true);
            if (!$boleh) json_out(['ok' => false, 'pesan' => 'Tidak punya akses'], 403);
        }

        $hasil = ($def['fn'])($akun, $in);
        json_out(['ok' => true] + (is_array($hasil) ? $hasil : []));
    } catch (ApiGalat $e) {
        json_out(['ok' => false, 'pesan' => $e->getMessage()], $e->kode);
    } catch (RuntimeException $e) {
        // Galat validasi dari fungsi-fungsi bersama (misalnya takjil_tambah) adalah pesan untuk pengguna
        json_out(['ok' => false, 'pesan' => $e->getMessage()], 422);
    }
}
