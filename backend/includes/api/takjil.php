<?php
// Takjil (sisi pembeli dan pengelola menu): daftar, detail, ubah, hapus, pesan, pesanan saya, alamat pembeli.
// Menu milik sendiri, alamat dagangan, dan pesanan masuk ada di dagangan.php.
require_once __DIR__ . '/../takjil.php';

const TAKJIL_SQL_MENU = 'SELECT t.id, t.akun_id, t.nama, t.harga, t.deskripsi, t.gambar, t.dibuat, a.nama AS penjual,
        l.alamat AS alamat, l.patokan AS patokan, l.lat AS lat, l.lng AS lng, ';

function takjil_api_bentuk_menu(array $t): array {
    return [
        'id' => (int)$t['id'],
        'akun_id' => (int)$t['akun_id'],
        'nama' => (string)$t['nama'],
        'harga' => (int)$t['harga'],
        'harga_label' => takjil_harga_label($t),
        'gambar' => (string)$t['gambar'],
        'penjual' => (string)($t['penjual'] ?? ''),
        'jml_varian' => (int)($t['jml_varian'] ?? 0),
    ];
}

function takjil_api_alamat(array $a): array {
    return [
        'alamat' => (string)($a['alamat'] ?? ''),
        'patokan' => (string)($a['patokan'] ?? ''),
        'lat' => isset($a['lat']) && $a['lat'] !== null && $a['lat'] !== '' ? (float)$a['lat'] : null,
        'lng' => isset($a['lng']) && $a['lng'] !== null && $a['lng'] !== '' ? (float)$a['lng'] : null,
    ];
}

function takjil_api_tanggal(string $s): string {
    $t = strtotime($s);
    return $t ? date('d M Y, H:i', $t) : $s;
}

// Pesanan untuk JSON. $mode: 'masuk' (penjual) atau 'dibeli' (pembeli).
function takjil_api_pesanan(array $baris, string $mode): array {
    return array_map(function (array $p) use ($mode): array {
        $status = (string)$p['status'];
        $lanjut = [];
        if ($mode === 'masuk') {
            foreach (TAKJIL_STATUS_LANJUT[$status] ?? [] as $tujuan => $label) $lanjut[] = ['status' => $tujuan, 'label' => $label];
        }
        $a = takjil_api_alamat($p);
        return [
            'id' => (int)$p['id'],
            'nama_menu' => (string)$p['nama_menu'],
            'varian' => trim((string)($p['varian'] ?? '')),
            'harga' => (int)$p['harga'],
            'jumlah' => (int)$p['jumlah'],
            'total' => (int)$p['harga'] * (int)$p['jumlah'],
            'total_label' => takjil_rupiah((int)$p['harga'] * (int)$p['jumlah']),
            'lawan' => (string)$p['lawan'],
            'catatan' => trim((string)($p['catatan'] ?? '')),
            'status' => $status,
            'status_label' => TAKJIL_STATUS[$status] ?? $status,
            'alamat' => trim($a['alamat']),
            'patokan' => trim($a['patokan']),
            'lat' => $a['lat'],
            'lng' => $a['lng'],
            'dibuat' => takjil_api_tanggal((string)$p['dibuat']),
            'lanjut' => $lanjut,
            'bisa_batal' => $mode === 'dibeli' && $status === 'baru',
        ];
    }, $baris);
}

function takjil_api_ambil_menu(int $id): array {
    $st = db()->prepare(TAKJIL_SQL_MENU . takjil_sql_harga() . '
        FROM takjil t JOIN akun a ON a.id = t.akun_id LEFT JOIN takjil_lapak l ON l.akun_id = t.akun_id WHERE t.id = ?');
    $st->execute([$id]);
    $t = $st->fetch();
    if (!$t) throw new ApiGalat('Menu tidak ditemukan.', 404);
    return $t;
}

// Murid hanya boleh mengurus menu miliknya sendiri. Semua guru boleh mengurus menu siapa pun.
function takjil_api_boleh_kelola(array $akun, array $menu): bool {
    return $akun['role'] === 'guru' || (int)$menu['akun_id'] === (int)$akun['id'];
}

api_aksi('takjil.daftar', ['murid', 'guru'], function (array $akun, array $in): array {
    $idPenjual = (int)($in['penjual'] ?? 0);
    $st = db()->prepare(TAKJIL_SQL_MENU . takjil_sql_harga() . '
        FROM takjil t JOIN akun a ON a.id = t.akun_id LEFT JOIN takjil_lapak l ON l.akun_id = t.akun_id'
        . ($idPenjual ? ' WHERE t.akun_id = ?' : '') . ' ORDER BY t.dibuat DESC, t.id DESC');
    $st->execute($idPenjual ? [$idPenjual] : []);
    $daftar = array_map('takjil_api_bentuk_menu', $st->fetchAll());
    $namaPenjual = null;
    if ($idPenjual) {
        $namaPenjual = $daftar[0]['penjual'] ?? null;
        if ($namaPenjual === null) {
            $s = db()->prepare('SELECT nama FROM akun WHERE id = ?');
            $s->execute([$idPenjual]);
            $namaPenjual = $s->fetchColumn() ?: null;
        }
    }
    return [
        'daftar' => $daftar,
        'nama_penjual' => $namaPenjual,
        'admin' => $akun['role'] === 'guru' && (int)$akun['is_admin'] === 1,
    ];
});

api_aksi('takjil.detail', ['murid', 'guru'], function (array $akun, array $in): array {
    $t = takjil_api_ambil_menu((int)($in['id'] ?? 0));
    $varian = array_map(fn($v) => [
        'nama' => (string)$v['nama'],
        'harga' => (int)$v['harga'],
        'harga_label' => takjil_rupiah((int)$v['harga']),
        'harga_asli' => $v['harga_asli'] === null ? null : (int)$v['harga_asli'],
    ], takjil_varian_ambil((int)$t['id']));
    $menu = takjil_api_bentuk_menu($t) + [
        'deskripsi' => trim((string)($t['deskripsi'] ?? '')),
        'dibuat' => takjil_api_tanggal((string)$t['dibuat']),
        'varian' => $varian,
        'lapak' => takjil_api_alamat($t),
    ];
    return [
        'menu' => $menu,
        'milik_saya' => (int)$t['akun_id'] === (int)$akun['id'],
        'boleh_kelola' => takjil_api_boleh_kelola($akun, $t),
        'alamat_beli' => takjil_api_alamat(takjil_lapak_ambil((int)$akun['id'], 'beli')),
    ];
});

// Ubah menu (multipart; gambar opsional)
api_aksi('takjil.ubah', ['murid', 'guru'], function (array $akun, array $in): array {
    $id = (int)($in['id'] ?? 0);
    $t = takjil_api_ambil_menu($id);
    if (!takjil_api_boleh_kelola($akun, $t)) throw new ApiGalat('Anda hanya bisa mengubah menu milik sendiri.', 403);
    takjil_ubah($id, $in, $_FILES['gambar'] ?? ['error' => UPLOAD_ERR_NO_FILE]);
    return ['id' => $id];
});

api_aksi('takjil.hapus', ['murid', 'guru'], function (array $akun, array $in): array {
    $id = (int)($in['id'] ?? 0);
    $t = takjil_api_ambil_menu($id);
    if (!takjil_api_boleh_kelola($akun, $t)) throw new ApiGalat('Anda hanya bisa menghapus menu milik sendiri.', 403);
    db()->prepare('DELETE FROM takjil WHERE id = ?')->execute([$id]);
    takjil_hapus_gambar((string)$t['gambar']);
    return [];
});

api_aksi('takjil.hapus_semua', ['admin'], function (array $akun, array $in): array {
    $gambar = db()->query('SELECT gambar FROM takjil')->fetchAll(PDO::FETCH_COLUMN);
    db()->exec('DELETE FROM takjil');
    foreach ($gambar as $g) takjil_hapus_gambar((string)$g);
    return ['jumlah' => count($gambar)];
});

api_aksi('takjil.pesan', ['murid', 'guru'], function (array $akun, array $in): array {
    $id = takjil_pesan((int)$akun['id'], (int)($in['id'] ?? 0), (int)($in['jumlah'] ?? 0), (string)($in['catatan'] ?? ''), (string)($in['varian'] ?? ''));
    return ['pesanan_id' => $id];
});

api_aksi('takjil.pesanan_saya', ['murid', 'guru'], function (array $akun, array $in): array {
    return [
        'pesanan' => takjil_api_pesanan(takjil_pesanan_dibeli((int)$akun['id']), 'dibeli'),
        'alamat' => takjil_api_alamat(takjil_lapak_ambil((int)$akun['id'], 'beli')),
    ];
});

api_aksi('takjil.batal', ['murid', 'guru'], function (array $akun, array $in): array {
    if (!takjil_batalkan_pembeli((int)$akun['id'], (int)($in['id'] ?? 0))) {
        throw new ApiGalat('Pesanan ini tidak bisa dibatalkan.', 422);
    }
    return [];
});

api_aksi('takjil.alamat', ['murid', 'guru'], function (array $akun, array $in): array {
    return ['alamat' => takjil_api_alamat(takjil_lapak_ambil((int)$akun['id'], 'beli')), 'pusat' => TAKJIL_PUSAT];
});

api_aksi('takjil.alamat_simpan', ['murid', 'guru'], function (array $akun, array $in): array {
    takjil_lapak_simpan((int)$akun['id'], $in, 'beli');
    return [];
});
