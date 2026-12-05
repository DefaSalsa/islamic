<?php
// Beranda murid: progres kunjungan atau progres sholat hari ini.
require_once __DIR__ . '/../ramadhan.php';

api_aksi('beranda.murid', ['murid'], function (array $akun, array $in): array {
    $st = db()->prepare('SELECT id, kelas FROM murid WHERE akun_id = ?');
    $st->execute([(int)$akun['id']]);
    $murid = $st->fetch();
    if (!$murid) throw new ApiGalat('Data murid tidak ditemukan.', 404);
    $muridId = (int)$murid['id'];

    $total = (int)db()->query('SELECT COUNT(*) FROM guru WHERE lat IS NOT NULL')->fetchColumn();
    $st = db()->prepare('SELECT COUNT(*) FROM kunjungan WHERE murid_id = ?');
    $st->execute([$muridId]);
    $sudah = (int)$st->fetchColumn();

    // Progres sholat tampil selama tanggal mulai sudah diisi dan murid belum pernah scan.
    // Begitu murid scan pertama kali, progres langsung berganti ke kunjungan.
    $hariRamadhan = null;
    $sholatHariIni = 0;
    $mulai = ramadhan_tanggal_mulai($muridId);
    if ($mulai) {
        $selisih = (int)floor((strtotime(date('Y-m-d')) - strtotime($mulai)) / 86400);
        if ($selisih >= 0) $hariRamadhan = $selisih + 1;
    }
    if ($hariRamadhan) {
        $detail = ramadhan_detail($muridId, $hariRamadhan);
        foreach (array_intersect_key($detail['sholat'], SHOLAT_SEMUA) as $s) {
            if ($s['selesai']) $sholatHariIni++;
        }
    }
    return [
        'nama' => $akun['nama'],
        'kelas' => $murid['kelas'] ?? '',
        'total_rumah' => $total,
        'sudah_kunjungan' => $sudah,
        'tampil_sholat' => $hariRamadhan !== null && $sudah === 0,
        'hari_ramadhan' => $hariRamadhan,
        'sholat_selesai' => $sholatHariIni,
        'sholat_total' => count(SHOLAT_SEMUA),
    ];
});
