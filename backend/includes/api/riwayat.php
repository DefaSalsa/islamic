<?php
// Riwayat guru: semua murid, dengan status sudah atau belum datang ke rumah guru ini.

api_aksi('riwayat.daftar', ['guru'], function (array $akun, array $in): array {
    $st = db()->prepare('SELECT id FROM guru WHERE akun_id = ?');
    $st->execute([(int)$akun['id']]);
    $guruId = $st->fetchColumn();
    if (!$guruId) throw new ApiGalat('Data guru tidak ditemukan', 404);

    $st = db()->prepare(
        'SELECT a.nama, a.username, m.kelas, k.waktu
         FROM murid m
         JOIN akun a ON a.id = m.akun_id
         LEFT JOIN kunjungan k ON k.murid_id = m.id AND k.guru_id = ?
         ORDER BY m.kelas, a.nama'
    );
    $st->execute([(int)$guruId]);
    $daftar = [];
    $kelas = [];
    foreach ($st->fetchAll() as $r) {
        $k = (string)($r['kelas'] ?? '');
        if ($k !== '') $kelas[$k] = true;
        $daftar[] = ['nama' => $r['nama'], 'username' => $r['username'], 'kelas' => $k, 'waktu' => $r['waktu']];
    }
    ksort($kelas);
    return ['daftar' => $daftar, 'kelas' => array_map('strval', array_keys($kelas))];
});
