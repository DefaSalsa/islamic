<?php
// Dashboard guru: token QR dinamis dan ringkasan (murid yang sudah datang, angka admin).

function dashboard_guru(array $akun): array {
    $st = db()->prepare('SELECT id, alamat, lat, lng FROM guru WHERE akun_id = ?');
    $st->execute([(int)$akun['id']]);
    $guru = $st->fetch();
    if (!$guru) throw new ApiGalat('Data guru tidak ditemukan', 404);
    return $guru;
}

// Token QR terbaru. Isi QR yang digambar klien: KL1|guru_id|token (dibaca halaman scan murid).
api_aksi('dashboard.token', ['guru'], function (array $akun, array $in): array {
    $guru = dashboard_guru($akun);
    if ($guru['lat'] === null) throw new ApiGalat('Lokasi rumah belum diatur', 422);
    $guruId = (int)$guru['id'];
    $bucket = intdiv(time(), QR_BUCKET_SEC);
    return [
        'guru_id' => $guruId,
        'nama' => $akun['nama'],
        'token' => make_token($guruId, $bucket),
        'berlaku_detik' => QR_BUCKET_SEC - (time() % QR_BUCKET_SEC),
    ];
});

api_aksi('dashboard.ringkasan', ['guru'], function (array $akun, array $in): array {
    $guru = dashboard_guru($akun);
    $punyaLokasi = $guru['lat'] !== null;
    $hasil = ['nama' => $akun['nama'], 'admin' => (int)$akun['is_admin'] === 1, 'punya_lokasi' => $punyaLokasi, 'jumlah_tamu' => 0, 'tamu' => []];

    if ($punyaLokasi) {
        $st = db()->prepare(
            'SELECT m.kelas, a.nama, k.jarak_m, k.waktu
             FROM kunjungan k
             JOIN murid m ON m.id = k.murid_id
             JOIN akun a ON a.id = m.akun_id
             WHERE k.guru_id = ?
             ORDER BY k.id DESC
             LIMIT 5'
        );
        $st->execute([(int)$guru['id']]);
        foreach ($st->fetchAll() as $t) {
            $hasil['tamu'][] = ['nama' => $t['nama'], 'kelas' => $t['kelas'] ?? '', 'jarak_m' => (int)$t['jarak_m'], 'waktu' => $t['waktu']];
        }
        $st = db()->prepare('SELECT COUNT(*) FROM kunjungan WHERE guru_id = ?');
        $st->execute([(int)$guru['id']]);
        $hasil['jumlah_tamu'] = (int)$st->fetchColumn();
    }

    if ($hasil['admin']) {
        $hasil['jumlah_guru'] = (int)db()->query("SELECT COUNT(*) FROM akun WHERE role='guru'")->fetchColumn();
        $hasil['jumlah_murid'] = (int)db()->query("SELECT COUNT(*) FROM akun WHERE role='murid'")->fetchColumn();
        $hasil['jumlah_kunjungan'] = (int)db()->query('SELECT COUNT(*) FROM kunjungan')->fetchColumn();
    }
    return $hasil;
});
