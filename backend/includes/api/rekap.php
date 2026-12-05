<?php
// Rekap admin: daftar murid, rekap Lebaran + Ramadhan per murid, ekspor, dan hapus semua.
require_once __DIR__ . '/../berkas.php';
require_once __DIR__ . '/../ramadhan.php';

api_aksi('rekap.daftar', ['admin'], function (array $akun, array $in): array {
    $st = db()->query(
        'SELECT m.id, a.nama, a.username, m.kelas,
                (SELECT COUNT(*) FROM kunjungan k WHERE k.murid_id = m.id) AS jml_kunjungan
         FROM murid m JOIN akun a ON a.id = m.akun_id
         ORDER BY m.kelas, a.nama'
    );
    $murid = [];
    foreach ($st->fetchAll() as $m) {
        $murid[] = ['id' => (int)$m['id'], 'nama' => $m['nama'], 'username' => $m['username'], 'kelas' => (string)($m['kelas'] ?? ''), 'jml_kunjungan' => (int)$m['jml_kunjungan']];
    }
    $kelas = db()->query("SELECT DISTINCT kelas FROM murid WHERE kelas IS NOT NULL AND kelas != '' ORDER BY kelas")->fetchAll(PDO::FETCH_COLUMN);
    return ['murid' => $murid, 'kelas' => array_map('strval', $kelas)];
});

api_aksi('rekap.murid', ['admin'], function (array $akun, array $in): array {
    $id = (int)($in['murid_id'] ?? 0);
    $st = db()->prepare('SELECT m.id, a.nama, a.username, m.kelas FROM murid m JOIN akun a ON a.id = m.akun_id WHERE m.id = ?');
    $st->execute([$id]);
    $m = $st->fetch();
    if (!$m) throw new ApiGalat('Murid tidak ditemukan', 404);

    $st = db()->prepare(
        'SELECT ag.nama AS guru, g.alamat, k.jarak_m, k.waktu
         FROM kunjungan k JOIN guru g ON g.id = k.guru_id JOIN akun ag ON ag.id = g.akun_id
         WHERE k.murid_id = ? ORDER BY k.waktu'
    );
    $st->execute([$id]);
    $sudah = array_map(fn($k) => ['guru' => $k['guru'], 'alamat' => (string)($k['alamat'] ?? ''), 'jarak_m' => (int)$k['jarak_m'], 'waktu' => $k['waktu']], $st->fetchAll());

    $st = db()->prepare(
        'SELECT ag.nama AS guru, g.alamat FROM guru g JOIN akun ag ON ag.id = g.akun_id
         WHERE g.lat IS NOT NULL AND g.id NOT IN (SELECT guru_id FROM kunjungan WHERE murid_id = ?)
         ORDER BY ag.nama'
    );
    $st->execute([$id]);
    $belum = array_map(fn($g) => ['guru' => $g['guru'], 'alamat' => (string)($g['alamat'] ?? '')], $st->fetchAll());

    $mulai = ramadhan_tanggal_mulai($id);
    $surah = ramadhan_surah();
    $hari = [];
    $hariAdaTadarus = 0;
    $totalAyat = 0;
    for ($h = RAMADHAN_HARI_MIN; $h <= RAMADHAN_HARI; $h++) {
        $d = ramadhan_detail($id, $h);
        $sholat = [];
        foreach (SHOLAT_SEMUA as $kode => $label) {
            $s = $d['sholat'][$kode] ?? null;
            $sholat[$kode] = ['selesai' => (bool)($s['selesai'] ?? false), 'nama_imam' => $s['nama_imam'] ?? null, 'ttd' => $s['ttd'] ?? null];
        }
        $tadarus = [];
        foreach ($d['tadarus'] as $b) {
            $tadarus[] = ['surah' => $b['surah'], 'nama' => $surah[$b['surah']] ?? '', 'mulai' => $b['mulai'], 'sampai' => $b['sampai']];
            $totalAyat += $b['sampai'] - $b['mulai'] + 1;
        }
        if ($tadarus && $h >= 1) $hariAdaTadarus++;
        $t = $d['ttd_tadarus'];
        $hari[] = [
            'hari' => $h,
            'tanggal' => $mulai ? ramadhan_format_tanggal(ramadhan_tanggal_hari($mulai, $h)) : '',
            'sholat' => $sholat,
            'tadarus' => $tadarus,
            'ttd_tadarus' => $t ? ['peran' => TTD_TADARUS_PERAN[$t['peran']] ?? '', 'nama' => $t['nama'], 'ttd' => $t['ttd']] : null,
        ];
    }
    $st = db()->prepare('SELECT kode, COUNT(*) AS n FROM ramadhan_sholat WHERE murid_id = ? AND selesai = 1 GROUP BY kode');
    $st->execute([$id]);
    $perKode = [];
    foreach ($st->fetchAll() as $r) $perKode[$r['kode']] = (int)$r['n'];
    $jenis = [];
    foreach (SHOLAT_SEMUA as $kode => $label) $jenis[] = ['kode' => $kode, 'label' => $label, 'jumlah' => $perKode[$kode] ?? 0];

    return [
        'murid' => ['id' => (int)$m['id'], 'nama' => $m['nama'], 'username' => $m['username'], 'kelas' => (string)($m['kelas'] ?? '')],
        'lebaran' => ['sudah' => $sudah, 'belum' => $belum],
        'ramadhan' => [
            'mulai' => $mulai ? ramadhan_format_tanggal($mulai) : null,
            'hari_total' => RAMADHAN_HARI,
            'hari_min' => RAMADHAN_HARI_MIN,
            'sholat_tercatat' => array_sum($perKode),
            'sholat_mungkin' => RAMADHAN_HARI * count(SHOLAT_SEMUA),
            'hari_ada_tadarus' => $hariAdaTadarus,
            'total_ayat' => $totalAyat,
            'jenis' => $jenis,
            'hari' => $hari,
        ],
    ];
});

// Ekspor untuk murid yang sedang tampil di klien (ids). jenis: lebaran | ramadhan. format: xlsx | csv.
api_aksi('rekap.ekspor', ['admin'], function (array $akun, array $in): never {
    $format = ($in['format'] ?? '') === 'xlsx' ? 'xlsx' : 'csv';
    $jenis = ($in['jenis'] ?? '') === 'ramadhan' ? 'ramadhan' : 'lebaran';
    $ids = $in['ids'] ?? [];
    if (is_string($ids)) $ids = explode(',', $ids);
    if (!is_array($ids)) $ids = [];
    $idPilihan = array_values(array_unique(array_filter(array_map('intval', $ids))));

    $st = db()->query('SELECT m.id, a.nama, a.username, m.kelas FROM murid m JOIN akun a ON a.id = m.akun_id ORDER BY m.kelas, a.nama');
    $daftarUnduh = array_values(array_filter($st->fetchAll(), fn($m) => in_array((int)$m['id'], $idPilihan, true)));
    $idUnduh = array_map(fn($m) => (int)$m['id'], $daftarUnduh);
    $tandaUnduh = $idUnduh ? implode(',', array_fill(0, count($idUnduh), '?')) : '';
    $kelas = trim((string)($in['kelas'] ?? ''));
    $suffixKelas = $kelas !== '' ? '-kelas-' . preg_replace('/[^A-Za-z0-9]/', '', $kelas) : '';

    if ($jenis === 'lebaran') {
        $rows = [['Nama Murid', 'Kelas', 'Username', 'Nama Guru', 'Alamat Guru', 'Jarak (m)', 'Waktu']];
        if ($idUnduh) {
            $st = db()->prepare(
                "SELECT a.nama AS murid, m.kelas, a.username, ag.nama AS guru, g.alamat, k.jarak_m, k.waktu
                 FROM kunjungan k
                 JOIN murid m ON m.id = k.murid_id
                 JOIN akun a ON a.id = m.akun_id
                 JOIN guru g ON g.id = k.guru_id
                 JOIN akun ag ON ag.id = g.akun_id
                 WHERE m.id IN ($tandaUnduh)
                 ORDER BY m.kelas, a.nama, k.waktu"
            );
            $st->execute($idUnduh);
            foreach ($st->fetchAll() as $r) {
                $rows[] = [$r['murid'], $r['kelas'] ?? '', $r['username'], $r['guru'], $r['alamat'] ?? '', (string)$r['jarak_m'], date('Y-m-d H:i', strtotime($r['waktu']))];
            }
        }
        kirim_tabel(['Lebaran' => $rows], $format, 'lebaran' . $suffixKelas);
    }

    $mulaiPer = [];
    $sholatPer = [];
    $tadarusPer = [];
    $ttdTadarusPer = [];
    if ($idUnduh) {
        $st = db()->prepare("SELECT murid_id, tanggal_mulai FROM ramadhan_pengaturan WHERE murid_id IN ($tandaUnduh)");
        $st->execute($idUnduh);
        foreach ($st->fetchAll() as $r) $mulaiPer[(int)$r['murid_id']] = $r['tanggal_mulai'];

        $st = db()->prepare("SELECT murid_id, hari, kode, selesai, nama_imam FROM ramadhan_sholat WHERE murid_id IN ($tandaUnduh)");
        $st->execute($idUnduh);
        foreach ($st->fetchAll() as $r) $sholatPer[(int)$r['murid_id']][(int)$r['hari']][$r['kode']] = $r;

        $st = db()->prepare("SELECT murid_id, hari, surah, ayat_mulai, ayat_sampai FROM ramadhan_tadarus WHERE murid_id IN ($tandaUnduh) ORDER BY surah, ayat_mulai");
        $st->execute($idUnduh);
        foreach ($st->fetchAll() as $r) $tadarusPer[(int)$r['murid_id']][(int)$r['hari']][] = $r;

        $st = db()->prepare("SELECT murid_id, hari, peran, nama FROM ramadhan_tadarus_ttd WHERE murid_id IN ($tandaUnduh)");
        $st->execute($idUnduh);
        foreach ($st->fetchAll() as $r) $ttdTadarusPer[(int)$r['murid_id']][(int)$r['hari']] = $r;
    }

    $namaSurah = ramadhan_surah();
    $header = ['Nama Murid', 'Kelas', 'Username', 'Hari', 'Tanggal'];
    foreach (SHOLAT_SEMUA as $label) $header[] = $label . ' (1/0)';
    $header[] = 'Nama Imam (Tarawih & Witir)';
    $header[] = 'Tadarus';
    $header[] = 'Penandatangan Tadarus';
    $rows = [$header];

    foreach ($daftarUnduh as $m) {
        $id = (int)$m['id'];
        for ($h = RAMADHAN_HARI_MIN; $h <= RAMADHAN_HARI; $h++) {
            if (!isset($sholatPer[$id][$h]) && empty($tadarusPer[$id][$h]) && !isset($ttdTadarusPer[$id][$h])) continue;

            $tanggal = isset($mulaiPer[$id]) ? ramadhan_format_tanggal(ramadhan_tanggal_hari($mulaiPer[$id], $h)) : '';
            $row = [$m['nama'], $m['kelas'] ?? '', $m['username'], (string)$h, $tanggal];
            foreach (array_keys(SHOLAT_SEMUA) as $kode) {
                $r = $sholatPer[$id][$h][$kode] ?? null;
                $row[] = ($r && (int)$r['selesai']) ? '1' : '0';
            }
            $row[] = $sholatPer[$id][$h]['tarawih']['nama_imam'] ?? '';
            $bagian = [];
            foreach ($tadarusPer[$id][$h] ?? [] as $b) {
                $bagian[] = $b['surah'] . '. ' . $namaSurah[$b['surah']] . ' ayat ' . $b['ayat_mulai'] . '-' . $b['ayat_sampai'];
            }
            $row[] = implode('; ', $bagian);
            $t = $ttdTadarusPer[$id][$h] ?? null;
            $row[] = $t ? (TTD_TADARUS_PERAN[$t['peran']] ?? '') . ': ' . $t['nama'] : '';
            $rows[] = $row;
        }
    }
    kirim_tabel(['Ramadhan' => $rows], $format, 'ramadhan' . $suffixKelas);
});

api_aksi('rekap.hapus_semua', ['admin'], function (array $akun, array $in): array {
    $db = db();
    $jumlah = $db->exec('DELETE FROM kunjungan');
    $db->exec('DELETE FROM ramadhan_sholat');
    $db->exec('DELETE FROM ramadhan_tadarus');
    $db->exec('DELETE FROM ramadhan_tadarus_ttd');
    $db->exec('DELETE FROM ramadhan_pengaturan');
    return ['dihapus' => (int)$jumlah, 'pesan' => 'Semua data dihapus: ' . $jumlah . ' kunjungan, catatan sholat dan tadarus Ramadhan, serta tanggal mulai.'];
});
