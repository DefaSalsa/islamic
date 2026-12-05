<?php
// Ramadhan murid: checklist sholat, tadarus, tanda tangan, dan tanggal mulai (H-1 sampai hari ke-30).
require_once __DIR__ . '/../ramadhan.php';

// Data satu halaman: tanggal mulai, daftar hari (ringkasan), rincian hari terpilih, dan daftar surah.
api_aksi('ramadhan.data', ['murid'], function (array $akun, array $in): array {
    $muridId = ramadhan_murid_id((int)$akun['id']);
    if (!$muridId) throw new ApiGalat('Data murid tidak ditemukan.', 404);

    $hari = min(RAMADHAN_HARI, max(RAMADHAN_HARI_MIN, (int)($in['hari'] ?? 1)));
    $mulai = ramadhan_tanggal_mulai($muridId);
    $surah = ramadhan_surah();
    $jumlah = ramadhan_jumlah_ayat();
    $daftarSurah = [];
    foreach ($surah as $no => $nama) $daftarSurah[] = ['no' => $no, 'nama' => $nama, 'ayat' => $jumlah[$no]];

    $hasil = [
        'mulai' => $mulai,
        'terkunci' => ramadhan_mulai_terkunci($mulai),
        'hari' => $hari,
        'hari_min' => RAMADHAN_HARI_MIN,
        'hari_maks' => RAMADHAN_HARI,
        'surah' => $daftarSurah,
        'sholat_wajib' => SHOLAT_WAJIB,
        'sholat_sunnah' => SHOLAT_SUNNAH,
        'ttd_wajib' => TTD_WAJIB,
        'peran_ttd' => TTD_TADARUS_PERAN,
        'jumlah_sholat' => count(SHOLAT_SEMUA),
    ];
    if ($mulai === null) return $hasil + ['daftar_hari' => [], 'detail' => null];

    $ringkas = ramadhan_ringkasan($muridId);
    $daftar = [];
    for ($h = RAMADHAN_HARI_MIN; $h <= RAMADHAN_HARI; $h++) {
        $daftar[] = [
            'hari' => $h,
            'tanggal' => ramadhan_format_tanggal(ramadhan_tanggal_hari($mulai, $h)),
            'belum_tiba' => ramadhan_jarak_hari($mulai, $h) >= 1,
            'sholat' => $ringkas[$h]['sholat'],
            'tadarus' => $ringkas[$h]['tadarus'],
        ];
    }
    $d = ramadhan_detail($muridId, $hari);
    $sholat = [];
    foreach ($d['sholat'] as $kode => $s) {
        $sholat[$kode] = ['selesai' => $s['selesai'], 'nama_imam' => $s['nama_imam']];
    }
    return $hasil + [
        'daftar_hari' => $daftar,
        'detail' => [
            'tanggal' => ramadhan_format_tanggal(ramadhan_tanggal_hari($mulai, $hari)),
            'belum_tiba' => ramadhan_jarak_hari($mulai, $hari) >= 1,
            'sholat' => (object)$sholat,
            'tadarus' => $d['tadarus'],
            'ttd_tadarus' => $d['ttd_tadarus'],
        ],
    ];
});

// Aksi yang mengubah data: semua aturan ada di ramadhan_tangani().
foreach ([
    'ramadhan.sholat' => 'ramadhan_sholat',
    'ramadhan.tadarus_tambah' => 'ramadhan_tadarus_tambah',
    'ramadhan.tadarus_hapus' => 'ramadhan_tadarus_hapus',
    'ramadhan.tadarus_ttd' => 'ramadhan_tadarus_ttd',
    'ramadhan.tadarus_ttd_hapus' => 'ramadhan_tadarus_ttd_hapus',
    'ramadhan.set_mulai' => 'ramadhan_set_mulai',
] as $nama => $lama) {
    api_aksi($nama, ['murid'], function (array $akun, array $in) use ($lama): array {
        ramadhan_tangani($akun, $in, $lama);
        return [];
    });
}
