<?php
// Guru mengatur lokasi rumahnya sendiri (alamat, patokan, titik peta). Radius tetap RADIUS_DEFAULT.

function rumah_data(array $akun): array {
    $st = db()->prepare('SELECT id, alamat, patokan, lat, lng FROM guru WHERE akun_id = ?');
    $st->execute([(int)$akun['id']]);
    $g = $st->fetch();
    if (!$g) throw new ApiGalat('Data guru tidak ditemukan.', 404);
    return $g;
}

api_aksi('rumah.ambil', ['guru'], function (array $akun, array $in): array {
    $g = rumah_data($akun);
    return [
        'alamat' => (string)$g['alamat'],
        'patokan' => (string)$g['patokan'],
        'lat' => $g['lat'] !== null ? (float)$g['lat'] : null,
        'lng' => $g['lng'] !== null ? (float)$g['lng'] : null,
        'radius_m' => RADIUS_DEFAULT,
    ];
});

api_aksi('rumah.simpan', ['guru'], function (array $akun, array $in): array {
    $g = rumah_data($akun);
    $lat = filter_var($in['lat'] ?? '', FILTER_VALIDATE_FLOAT);
    $lng = filter_var($in['lng'] ?? '', FILTER_VALIDATE_FLOAT);
    if ($lat === false || $lng === false || $lat < -90 || $lat > 90 || $lng < -180 || $lng > 180) {
        throw new ApiGalat('Titik di peta belum valid. Klik peta atau isi latitude dan longitude.', 422);
    }
    $alamat = mb_substr(trim((string)($in['alamat'] ?? '')), 0, 255);
    $patokan = mb_substr(trim((string)($in['patokan'] ?? '')), 0, 255);
    db()->prepare('UPDATE guru SET alamat = ?, patokan = ?, lat = ?, lng = ?, radius_m = ? WHERE id = ?')
        ->execute([$alamat, $patokan, round($lat, 7), round($lng, 7), RADIUS_DEFAULT, (int)$g['id']]);
    return [];
});
