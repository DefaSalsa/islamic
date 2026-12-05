<?php
// Kunjungan murid ke rumah guru: kirim (scan QR + GPS), daftar sudah/belum, dan data peta lacak.

function kunjungan_id_murid(array $akun): int {
    $st = db()->prepare('SELECT id FROM murid WHERE akun_id = ?');
    $st->execute([(int)$akun['id']]);
    $id = $st->fetchColumn();
    if (!$id) throw new ApiGalat('Data murid tidak ditemukan', 403);
    return (int)$id;
}

api_aksi('kunjungan.kirim', ['murid'], function (array $akun, array $in): array {
    $muridId = kunjungan_id_murid($akun);

    $guruId = (int)($in['guru_id'] ?? 0);
    $token = (string)($in['token'] ?? '');
    $lat = isset($in['lat']) && is_numeric($in['lat']) ? (float)$in['lat'] : NAN;
    $lng = isset($in['lng']) && is_numeric($in['lng']) ? (float)$in['lng'] : NAN;
    $akurasi = isset($in['akurasi']) && is_numeric($in['akurasi']) ? (float)$in['akurasi'] : 9999.0;

    if (!$guruId || $token === '' || !is_finite($lat) || !is_finite($lng)) {
        throw new ApiGalat('Data kunjungan tidak lengkap', 400);
    }
    if (abs($lat) > 90 || abs($lng) > 180) throw new ApiGalat('Koordinat tidak valid', 400);
    if (!valid_token($guruId, $token)) {
        throw new ApiGalat('QR sudah kedaluwarsa, minta guru memindai ulang', 403);
    }
    if ($akurasi > MAX_AKURASI_M) {
        throw new ApiGalat('Akurasi GPS terlalu rendah (' . round($akurasi) . ' m)', 422);
    }

    $st = db()->prepare('SELECT g.lat, g.lng, g.radius_m FROM guru g JOIN akun a ON a.id = g.akun_id WHERE g.id = ?');
    $st->execute([$guruId]);
    $guru = $st->fetch();
    if (!$guru) throw new ApiGalat('Guru tidak ditemukan', 404);
    if ($guru['lat'] === null) throw new ApiGalat('Lokasi rumah guru belum diatur', 422);

    $jarak = haversine_m((float)$guru['lat'], (float)$guru['lng'], $lat, $lng);
    if ($jarak > (int)$guru['radius_m']) {
        throw new ApiGalat('Anda di luar radius rumah (' . round($jarak) . ' m)', 403);
    }

    // Satu murid hanya tercatat sekali per rumah guru
    $st = db()->prepare('SELECT 1 FROM kunjungan WHERE murid_id = ? AND guru_id = ?');
    $st->execute([$muridId, $guruId]);
    if ($st->fetch()) throw new ApiGalat('Kunjungan ke rumah ini sudah tercatat', 409);

    db()->prepare(
        'INSERT INTO kunjungan (murid_id, guru_id, lat, lng, akurasi, jarak_m, waktu) VALUES (?, ?, ?, ?, ?, ?, ?)'
    )->execute([$muridId, $guruId, $lat, $lng, $akurasi, (int)round($jarak), date('c')]);

    return ['jarak_m' => (int)round($jarak)];
});

api_aksi('kunjungan.daftar', ['murid'], function (array $akun, array $in): array {
    $muridId = kunjungan_id_murid($akun);
    $st = db()->prepare(
        'SELECT g.id, a.nama, g.alamat, k.waktu
         FROM guru g JOIN akun a ON a.id = g.akun_id
         LEFT JOIN kunjungan k ON k.guru_id = g.id AND k.murid_id = ?
         WHERE g.lat IS NOT NULL ORDER BY a.nama'
    );
    $st->execute([$muridId]);
    $sudah = [];
    $belum = [];
    foreach ($st->fetchAll() as $r) {
        $baris = ['id' => (int)$r['id'], 'nama' => $r['nama'], 'alamat' => (string)$r['alamat'], 'waktu' => $r['waktu']];
        if ($r['waktu'] !== null) $sudah[] = $baris; else $belum[] = $baris;
    }
    return ['sudah' => $sudah, 'belum' => $belum];
});

api_aksi('kunjungan.lacak', ['murid'], function (array $akun, array $in): array {
    $muridId = kunjungan_id_murid($akun);
    $st = db()->prepare(
        'SELECT g.id, a.nama, g.alamat, g.lat, g.lng, g.radius_m, (k.id IS NOT NULL) AS sudah
         FROM guru g JOIN akun a ON a.id = g.akun_id
         LEFT JOIN kunjungan k ON k.guru_id = g.id AND k.murid_id = ?
         WHERE g.lat IS NOT NULL'
    );
    $st->execute([$muridId]);
    return ['guru' => array_map(fn($r) => [
        'id' => (int)$r['id'],
        'nama' => $r['nama'],
        'alamat' => (string)$r['alamat'],
        'lat' => (float)$r['lat'],
        'lng' => (float)$r['lng'],
        'radius' => (int)$r['radius_m'],
        'sudah' => (bool)$r['sudah'],
    ], $st->fetchAll())];
});
