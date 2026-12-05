<?php
// Helper fitur Ramadhan: sholat (checklist) dan tadarus (daftar surah), selama 30 hari.

const RAMADHAN_HARI = 30;
// Hari ke-0 adalah H-1, hari sebelum hari 1. Di H-1 hanya tarawih (dengan witir) dan tadarus yang bisa diisi.
const RAMADHAN_HARI_MIN = 0;

const SHOLAT_WAJIB = [
    'subuh' => 'Subuh', 'dzuhur' => 'Dzuhur', 'ashar' => 'Ashar', 'maghrib' => 'Maghrib', 'isya' => 'Isya',
];
const SHOLAT_SUNNAH = [
    'tarawih' => 'Tarawih & Witir', 'tahajud' => 'Tahajud', 'dhuha' => 'Dhuha', 'rawatib' => 'Rawatib',
];
const SHOLAT_SEMUA = SHOLAT_WAJIB + SHOLAT_SUNNAH;

// Sholat yang harus ditandatangani imam saat dicentang (Tarawih sekaligus Witir)
const TTD_WAJIB = ['tarawih'];

// Tabel dibuat di db() lewat CREATE TABLE IF NOT EXISTS, jadi database lama ikut mendapatkannya.
function ramadhan_murid_id(int $akunId): int {
    $st = db()->prepare('SELECT id FROM murid WHERE akun_id = ?');
    $st->execute([$akunId]);
    return (int)$st->fetchColumn();
}

// Jumlah sholat dan surah yang tercatat per hari: [hari => ['sholat' => n, 'tadarus' => n]]
function ramadhan_ringkasan(int $muridId): array {
    $hasil = [];
    for ($h = RAMADHAN_HARI_MIN; $h <= RAMADHAN_HARI; $h++) $hasil[$h] = ['sholat' => 0, 'tadarus' => 0];

    $daftar = implode(',', array_fill(0, count(SHOLAT_SEMUA), '?'));
    $st = db()->prepare("SELECT hari, COUNT(*) AS n FROM ramadhan_sholat WHERE murid_id = ? AND selesai = 1 AND kode IN ($daftar) GROUP BY hari");
    $st->execute([$muridId, ...array_keys(SHOLAT_SEMUA)]);
    foreach ($st->fetchAll() as $r) $hasil[(int)$r['hari']]['sholat'] = (int)$r['n'];

    $st = db()->prepare('SELECT hari, COUNT(*) AS n FROM ramadhan_tadarus WHERE murid_id = ? GROUP BY hari');
    $st->execute([$muridId]);
    foreach ($st->fetchAll() as $r) $hasil[(int)$r['hari']]['tadarus'] = (int)$r['n'];

    return $hasil;
}

// Rincian satu hari: sholat per kode dan daftar nomor surah yang dibaca
function ramadhan_detail(int $muridId, int $hari): array {
    $sholat = [];
    $st = db()->prepare('SELECT kode, selesai, nama_imam, ttd FROM ramadhan_sholat WHERE murid_id = ? AND hari = ?');
    $st->execute([$muridId, $hari]);
    foreach ($st->fetchAll() as $r) {
        $sholat[$r['kode']] = ['selesai' => (bool)$r['selesai'], 'nama_imam' => $r['nama_imam'], 'ttd' => $r['ttd']];
    }

    $tadarus = [];
    $st = db()->prepare('SELECT surah, ayat_mulai, ayat_sampai FROM ramadhan_tadarus WHERE murid_id = ? AND hari = ? ORDER BY surah, ayat_mulai');
    $st->execute([$muridId, $hari]);
    foreach ($st->fetchAll() as $r) {
        $tadarus[] = ['surah' => (int)$r['surah'], 'mulai' => (int)$r['ayat_mulai'], 'sampai' => (int)$r['ayat_sampai']];
    }

    $st = db()->prepare('SELECT peran, nama, ttd FROM ramadhan_tadarus_ttd WHERE murid_id = ? AND hari = ?');
    $st->execute([$muridId, $hari]);
    $ttdTadarus = $st->fetch() ?: null;

    return ['sholat' => $sholat, 'tadarus' => $tadarus, 'ttd_tadarus' => $ttdTadarus];
}

// Label penandatangan tadarus
const TTD_TADARUS_PERAN = ['ustadz' => 'Ustadz', 'ortu' => 'Orang tua'];

// Daftar 114 surah, indeks 1 sampai 114
function ramadhan_surah(): array {
    return [
        1 => 'Al-Fatihah', 2 => 'Al-Baqarah', 3 => "Ali 'Imran", 4 => "An-Nisa'", 5 => "Al-Ma'idah",
        6 => "Al-An'am", 7 => "Al-A'raf", 8 => 'Al-Anfal', 9 => 'At-Taubah', 10 => 'Yunus',
        11 => 'Hud', 12 => 'Yusuf', 13 => "Ar-Ra'd", 14 => 'Ibrahim', 15 => 'Al-Hijr',
        16 => 'An-Nahl', 17 => "Al-Isra'", 18 => 'Al-Kahf', 19 => 'Maryam', 20 => 'Taha',
        21 => "Al-Anbiya'", 22 => 'Al-Hajj', 23 => "Al-Mu'minun", 24 => 'An-Nur', 25 => 'Al-Furqan',
        26 => "Asy-Syu'ara'", 27 => 'An-Naml', 28 => 'Al-Qasas', 29 => "Al-'Ankabut", 30 => 'Ar-Rum',
        31 => 'Luqman', 32 => 'As-Sajdah', 33 => 'Al-Ahzab', 34 => "Saba'", 35 => 'Fatir',
        36 => 'Yasin', 37 => 'As-Saffat', 38 => 'Sad', 39 => 'Az-Zumar', 40 => 'Ghafir',
        41 => 'Fussilat', 42 => 'Asy-Syura', 43 => 'Az-Zukhruf', 44 => 'Ad-Dukhan', 45 => 'Al-Jasiyah',
        46 => 'Al-Ahqaf', 47 => 'Muhammad', 48 => 'Al-Fath', 49 => 'Al-Hujurat', 50 => 'Qaf',
        51 => 'Az-Zariyat', 52 => 'At-Tur', 53 => 'An-Najm', 54 => 'Al-Qamar', 55 => 'Ar-Rahman',
        56 => "Al-Waqi'ah", 57 => 'Al-Hadid', 58 => 'Al-Mujadilah', 59 => 'Al-Hasyr', 60 => 'Al-Mumtahanah',
        61 => 'As-Saff', 62 => "Al-Jumu'ah", 63 => 'Al-Munafiqun', 64 => 'At-Taghabun', 65 => 'At-Talaq',
        66 => 'At-Tahrim', 67 => 'Al-Mulk', 68 => 'Al-Qalam', 69 => 'Al-Haqqah', 70 => "Al-Ma'arij",
        71 => 'Nuh', 72 => 'Al-Jinn', 73 => 'Al-Muzzammil', 74 => 'Al-Muddassir', 75 => 'Al-Qiyamah',
        76 => 'Al-Insan', 77 => 'Al-Mursalat', 78 => "An-Naba'", 79 => "An-Nazi'at", 80 => "'Abasa",
        81 => 'At-Takwir', 82 => 'Al-Infitar', 83 => 'Al-Muthaffifin', 84 => 'Al-Insyiqaq', 85 => 'Al-Buruj',
        86 => 'At-Tariq', 87 => "Al-A'la", 88 => 'Al-Gasyiyah', 89 => 'Al-Fajr', 90 => 'Al-Balad',
        91 => 'Asy-Syams', 92 => 'Al-Lail', 93 => 'Ad-Duha', 94 => 'Asy-Syarh', 95 => 'At-Tin',
        96 => "Al-'Alaq", 97 => 'Al-Qadr', 98 => 'Al-Bayyinah', 99 => 'Az-Zalzalah', 100 => "Al-'Adiyat",
        101 => "Al-Qari'ah", 102 => 'At-Takasur', 103 => "Al-'Asr", 104 => 'Al-Humazah', 105 => 'Al-Fil',
        106 => 'Quraisy', 107 => "Al-Ma'un", 108 => 'Al-Kautsar', 109 => 'Al-Kafirun', 110 => 'An-Nasr',
        111 => 'Al-Lahab', 112 => 'Al-Ikhlas', 113 => 'Al-Falaq', 114 => 'An-Nas',
    ];
}

// Jumlah ayat tiap surah, indeks 1 sampai 114
function ramadhan_jumlah_ayat(): array {
    return [
        1 => 7, 2 => 286, 3 => 200, 4 => 176, 5 => 120, 6 => 165, 7 => 206, 8 => 75, 9 => 129, 10 => 109,
        11 => 123, 12 => 111, 13 => 43, 14 => 52, 15 => 99, 16 => 128, 17 => 111, 18 => 110, 19 => 98, 20 => 135,
        21 => 112, 22 => 78, 23 => 118, 24 => 64, 25 => 77, 26 => 227, 27 => 93, 28 => 88, 29 => 69, 30 => 60,
        31 => 34, 32 => 30, 33 => 73, 34 => 54, 35 => 45, 36 => 83, 37 => 182, 38 => 88, 39 => 75, 40 => 85,
        41 => 54, 42 => 53, 43 => 89, 44 => 59, 45 => 37, 46 => 35, 47 => 38, 48 => 29, 49 => 18, 50 => 45,
        51 => 60, 52 => 49, 53 => 62, 54 => 55, 55 => 78, 56 => 96, 57 => 29, 58 => 22, 59 => 24, 60 => 13,
        61 => 14, 62 => 11, 63 => 11, 64 => 18, 65 => 12, 66 => 12, 67 => 30, 68 => 52, 69 => 52, 70 => 44,
        71 => 28, 72 => 28, 73 => 20, 74 => 56, 75 => 40, 76 => 31, 77 => 50, 78 => 40, 79 => 46, 80 => 42,
        81 => 29, 82 => 19, 83 => 36, 84 => 25, 85 => 22, 86 => 17, 87 => 19, 88 => 26, 89 => 30, 90 => 20,
        91 => 15, 92 => 21, 93 => 11, 94 => 8, 95 => 8, 96 => 19, 97 => 5, 98 => 8, 99 => 8, 100 => 11,
        101 => 11, 102 => 8, 103 => 3, 104 => 9, 105 => 5, 106 => 4, 107 => 7, 108 => 3, 109 => 6, 110 => 3,
        111 => 5, 112 => 4, 113 => 5, 114 => 6,
    ];
}

// Tanggal mulai Ramadhan milik murid (format Y-m-d), null kalau belum diisi
function ramadhan_tanggal_mulai(int $muridId): ?string {
    $st = db()->prepare('SELECT tanggal_mulai FROM ramadhan_pengaturan WHERE murid_id = ?');
    $st->execute([$muridId]);
    $t = $st->fetchColumn();
    return $t ?: null;
}

// Tanggal kalender untuk hari ke-$hari, berdasarkan tanggal mulai
function ramadhan_tanggal_hari(string $tanggalMulai, int $hari): string {
    $selisih = $hari - 1; // hari 0 (H-1) jatuh sehari sebelum tanggal mulai
    return date('Y-m-d', strtotime($tanggalMulai . ' ' . ($selisih < 0 ? '' : '+') . $selisih . ' days'));
}

// Sholat yang boleh ditampilkan dan diisi untuk hari tertentu. H-1 hanya tarawih.
function ramadhan_sholat_untuk_hari(int $hari, array $grup): array {
    return $hari === RAMADHAN_HARI_MIN ? array_intersect_key($grup, ['tarawih' => true]) : $grup;
}

function ramadhan_sholat_boleh(int $hari, string $kode): bool {
    return $hari !== RAMADHAN_HARI_MIN || $kode === 'tarawih';
}

// Berapa hari hari tersebut setelah hari ini (zona waktu Papua). 0 = hari ini atau sudah lewat.
// 1 = besok: hanya tarawih dan witir yang boleh diisi. 2 atau lebih = belum bisa diisi sama sekali.
function ramadhan_jarak_hari(?string $tanggalMulai, int $hari): int {
    if (!$tanggalMulai) return 0;
    $zona = new DateTimeZone('Asia/Jayapura');
    $hariIni = new DateTime('today', $zona);
    $tanggal = new DateTime(ramadhan_tanggal_hari($tanggalMulai, $hari), $zona);
    return max(0, (int)$hariIni->diff($tanggal)->format('%r%a'));
}

// Tanggal mulai terkunci begitu hari 1 sudah tiba, supaya tidak bisa diundur untuk membuka hari yang lewat
function ramadhan_mulai_terkunci(?string $tanggalMulai): bool {
    return $tanggalMulai !== null && ramadhan_jarak_hari($tanggalMulai, 1) === 0;
}

// Format tanggal Indonesia, misalnya "12 Mar 2027"
function ramadhan_format_tanggal(string $ymd): string {
    $bulan = ['Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun', 'Jul', 'Agu', 'Sep', 'Okt', 'Nov', 'Des'];
    $t = strtotime($ymd);
    return date('j', $t) . ' ' . $bulan[(int)date('n', $t) - 1] . ' ' . date('Y', $t);
}

// Aksi Ramadhan (khusus murid yang login), dipanggil dari includes/api/ramadhan.php dengan nama aksi berawalan ramadhan_.
// Galat validasi dilempar sebagai RuntimeException (jadi pesan 422 di API).
function ramadhan_tangani(array $akun, array $in, string $aksi): void {
    $muridId = ramadhan_murid_id((int)$akun['id']);
    if (!$muridId) throw new RuntimeException('Data murid tidak ditemukan');


    $hari = (int)($in['hari'] ?? 0);
    if ($aksi !== 'ramadhan_set_mulai' && ($hari < RAMADHAN_HARI_MIN || $hari > RAMADHAN_HARI)) {
        throw new RuntimeException('Hari harus H-1 sampai ' . RAMADHAN_HARI);
    }

    // Hari yang belum tiba tidak bisa diisi. Di H-1 hanya tarawih dan tadarus.
    $jarak = ramadhan_jarak_hari(ramadhan_tanggal_mulai($muridId), $hari);
    if ($aksi !== 'ramadhan_set_mulai' && $jarak >= 1) {
        throw new RuntimeException('Hari ini belum tiba.');
    }
    if ($aksi === 'ramadhan_sholat' && !ramadhan_sholat_boleh($hari, (string)($in['kode'] ?? ''))) {
        throw new RuntimeException('Untuk H-1 hanya tarawih dan witir yang bisa diisi.');
    }

    $db = db();

    switch ($aksi) {

        case 'ramadhan_sholat': {
            $kode = (string)($in['kode'] ?? '');
            if (!array_key_exists($kode, SHOLAT_SEMUA)) throw new RuntimeException('Sholat tidak dikenal');

            $selesai = !empty($in['selesai']);
            $namaImam = null;
            $ttd = null;

            if ($selesai && in_array($kode, TTD_WAJIB, true)) {
                $namaImam = mb_substr(trim((string)($in['nama_imam'] ?? '')), 0, 100);
                $ttd = (string)($in['ttd'] ?? '');
                if ($namaImam === '') throw new RuntimeException('Isi nama imam dulu');
                if (!str_starts_with($ttd, 'data:image/png;base64,') || strlen($ttd) > 400000) {
                    throw new RuntimeException('Tanda tangan imam belum valid');
                }
            }

            $db->prepare(
                'INSERT INTO ramadhan_sholat (murid_id, hari, kode, selesai, nama_imam, ttd) VALUES (?, ?, ?, ?, ?, ?)
                 ON CONFLICT(murid_id, hari, kode) DO UPDATE SET
                   selesai = excluded.selesai, nama_imam = excluded.nama_imam, ttd = excluded.ttd'
            )->execute([$muridId, $hari, $kode, $selesai ? 1 : 0, $namaImam, $ttd]);
            break;
        }

        case 'ramadhan_tadarus_tambah': {
            $surah = (int)($in['surah'] ?? 0);
            $mulai = (int)($in['ayat_mulai'] ?? 0);
            $sampai = (int)($in['ayat_sampai'] ?? 0);
            $jumlah = ramadhan_jumlah_ayat();
            if (!isset($jumlah[$surah])) throw new RuntimeException('Surah tidak dikenal');
            if ($mulai < 1 || $sampai > $jumlah[$surah] || $mulai > $sampai) {
                throw new RuntimeException('Rentang ayat tidak valid. Surah ini punya ' . $jumlah[$surah] . ' ayat.');
            }
            $db->prepare('INSERT OR REPLACE INTO ramadhan_tadarus (murid_id, hari, surah, ayat_mulai, ayat_sampai) VALUES (?, ?, ?, ?, ?)')
                ->execute([$muridId, $hari, $surah, $mulai, $sampai]);
            break;
        }

        case 'ramadhan_tadarus_hapus': {
            $surah = (int)($in['surah'] ?? 0);
            $mulai = (int)($in['ayat_mulai'] ?? 0);
            $db->prepare('DELETE FROM ramadhan_tadarus WHERE murid_id = ? AND hari = ? AND surah = ? AND ayat_mulai = ?')
                ->execute([$muridId, $hari, $surah, $mulai]);
            break;
        }

        case 'ramadhan_tadarus_ttd': {
            $peran = (string)($in['peran'] ?? '');
            if (!array_key_exists($peran, TTD_TADARUS_PERAN)) throw new RuntimeException('Pilih ustadz atau orang tua');
            $nama = mb_substr(trim((string)($in['nama'] ?? '')), 0, 100);
            if ($nama === '') throw new RuntimeException('Isi nama penandatangan dulu');
            $ttd = (string)($in['ttd'] ?? '');
            if (!str_starts_with($ttd, 'data:image/png;base64,') || strlen($ttd) > 400000) {
                throw new RuntimeException('Tanda tangan belum valid');
            }
            $db->prepare(
                'INSERT INTO ramadhan_tadarus_ttd (murid_id, hari, peran, nama, ttd) VALUES (?, ?, ?, ?, ?)
                 ON CONFLICT(murid_id, hari) DO UPDATE SET peran = excluded.peran, nama = excluded.nama, ttd = excluded.ttd'
            )->execute([$muridId, $hari, $peran, $nama, $ttd]);
            break;
        }

        case 'ramadhan_tadarus_ttd_hapus': {
            $db->prepare('DELETE FROM ramadhan_tadarus_ttd WHERE murid_id = ? AND hari = ?')
                ->execute([$muridId, $hari]);
            break;
        }

        case 'ramadhan_set_mulai': {
            $tanggal = (string)($in['tanggal'] ?? '');
            $dt = DateTime::createFromFormat('Y-m-d', $tanggal);
            if (!$dt || $dt->format('Y-m-d') !== $tanggal) throw new RuntimeException('Tanggal tidak valid');
            if (ramadhan_mulai_terkunci(ramadhan_tanggal_mulai($muridId))) {
                throw new RuntimeException('Tanggal mulai sudah dikunci karena hari 1 sudah tiba.');
            }
            $db->prepare(
                'INSERT INTO ramadhan_pengaturan (murid_id, tanggal_mulai) VALUES (?, ?)
                 ON CONFLICT(murid_id) DO UPDATE SET tanggal_mulai = excluded.tanggal_mulai'
            )->execute([$muridId, $tanggal]);
            break;
        }

    }


}
