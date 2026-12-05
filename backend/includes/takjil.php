<?php
// Helper takjil: gambar, harga, alamat dagangan, dan pesanan.
const TAKJIL_MAKS_BYTE = 5242880; // 5 MB

// Folder gambar takjil. uploads/ dikunci dari eksekusi PHP lewat .htaccess.
function takjil_folder(): string {
    $induk = dirname(__DIR__) . '/uploads';
    $dir = $induk . '/takjil';
    if (!is_dir($dir)) @mkdir($dir, 0755, true);
    $ht = $induk . '/.htaccess';
    if (!file_exists($ht)) {
        file_put_contents($ht,
            "Options -Indexes\n" .
            '<FilesMatch "\.(php|phtml|phar)$">' . "\n  Require all denied\n</FilesMatch>\n"
        );
    }
    return $dir;
}

// Simpan gambar yang diunggah. Mengembalikan nama file baru, atau melempar RuntimeException dengan pesan untuk pengguna.
function takjil_simpan_gambar(array $f): string {
    if (!function_exists('imagecreatetruecolor')) {
        throw new RuntimeException('Server belum mendukung pengolahan gambar (GD).');
    }
    if (($f['error'] ?? UPLOAD_ERR_NO_FILE) !== UPLOAD_ERR_OK) {
        throw new RuntimeException('Pilih gambar makanan dulu.');
    }
    if ((int)$f['size'] > TAKJIL_MAKS_BYTE) {
        throw new RuntimeException('Ukuran gambar maksimal 5 MB.');
    }
    $info = @getimagesize($f['tmp_name']);
    if (!$info) throw new RuntimeException('File yang dipilih bukan gambar.');

    $sumber = match ($info[2]) {
        IMAGETYPE_JPEG => @imagecreatefromjpeg($f['tmp_name']),
        IMAGETYPE_PNG => @imagecreatefrompng($f['tmp_name']),
        IMAGETYPE_WEBP => function_exists('imagecreatefromwebp') ? @imagecreatefromwebp($f['tmp_name']) : false,
        default => false,
    };
    if (!$sumber) throw new RuntimeException('Format gambar harus JPG, PNG, atau WEBP.');

    // Resolusi asli dipertahankan
    $w = imagesx($sumber);
    $h = imagesy($sumber);

    // Latar putih supaya PNG transparan tidak jadi hitam saat disimpan sebagai JPEG
    $tujuan = imagecreatetruecolor($w, $h);
    imagefilledrectangle($tujuan, 0, 0, $w, $h, imagecolorallocate($tujuan, 255, 255, 255));
    imagecopy($tujuan, $sumber, 0, 0, 0, 0, $w, $h);

    // Utamakan WebP kualitas 100. Kalau GD tidak mendukungnya, pakai JPEG kualitas 100.
    $basis = bin2hex(random_bytes(8));
    $ekstensi = 'webp';
    $tujuanFile = takjil_folder() . '/' . $basis . '.webp';
    $ok = function_exists('imagewebp') ? imagewebp($tujuan, $tujuanFile, 100) : false;
    if (!$ok) {
        $ekstensi = 'jpg';
        $tujuanFile = takjil_folder() . '/' . $basis . '.jpg';
        $ok = imagejpeg($tujuan, $tujuanFile, 100);
    }
    imagedestroy($sumber);
    imagedestroy($tujuan);
    if (!$ok) throw new RuntimeException('Gagal menyimpan gambar. Coba lagi.');

    // Kalau hasil konversi lebih besar dari foto asli, pakai foto asli apa adanya
    if (filesize($tujuanFile) >= (int)$f['size']) {
        @unlink($tujuanFile);
        $ekstensi = match ($info[2]) {
            IMAGETYPE_JPEG => 'jpg',
            IMAGETYPE_PNG => 'png',
            IMAGETYPE_WEBP => 'webp',
        };
        $tujuanFile = takjil_folder() . '/' . $basis . '.' . $ekstensi;
        if (!copy($f['tmp_name'], $tujuanFile)) throw new RuntimeException('Gagal menyimpan gambar. Coba lagi.');
    }
    return $basis . '.' . $ekstensi;
}

function takjil_hapus_gambar(string $nama): void {
    if (preg_match('/^[a-f0-9]{16}\.(jpg|png|webp)$/', $nama)) @unlink(takjil_folder() . '/' . $nama);
}

function takjil_rupiah(int $harga): string {
    return 'Rp ' . number_format($harga, 0, ',', '.');
}

// Titik awal peta (sama dengan lokasi rumah default)
const TAKJIL_PUSAT = [-2.5333, 140.7167];

const TAKJIL_VARIAN_MAKS = 10;

// Baca dan periksa isian dasar menu (nama, harga, deskripsi). Melempar RuntimeException dengan pesan untuk pengguna.
function takjil_baca_menu(array $in): array {
    $nama = mb_substr(trim((string)($in['nama'] ?? '')), 0, 100);
    $harga = (int)preg_replace('/\D/', '', (string)($in['harga'] ?? ''));
    $deskripsi = mb_substr(trim((string)($in['deskripsi'] ?? '')), 0, 1000);
    if ($nama === '') throw new RuntimeException('Isi nama makanan dulu.');
    if ($harga <= 0) throw new RuntimeException('Isi harga yang valid.');
    return [$nama, $harga, $deskripsi];
}

// ---------- Varian ----------

// SQL tambahan untuk daftar menu: jumlah varian dan rentang harganya (harga varian kosong = ikut harga menu).
// Dipasang di SELECT yang memakai alias t untuk tabel takjil.
function takjil_sql_harga(): string {
    return '(SELECT COUNT(*) FROM takjil_varian v WHERE v.takjil_id = t.id) AS jml_varian,
            (SELECT MIN(COALESCE(v.harga, t.harga)) FROM takjil_varian v WHERE v.takjil_id = t.id) AS harga_min,
            (SELECT MAX(COALESCE(v.harga, t.harga)) FROM takjil_varian v WHERE v.takjil_id = t.id) AS harga_maks';
}

// Teks harga untuk kartu dan judul menu: satu harga, atau "Mulai Rp ..." kalau harga varian berbeda-beda.
function takjil_harga_label(array $t): string {
    if ((int)($t['jml_varian'] ?? 0) > 0) {
        $min = (int)$t['harga_min'];
        return $min === (int)$t['harga_maks'] ? takjil_rupiah($min) : 'Mulai ' . takjil_rupiah($min);
    }
    return takjil_rupiah((int)$t['harga']);
}

// Varian satu menu: nama, harga (sudah mengikuti harga menu kalau kosong), dan harga_asli (kosong kalau ikut menu)
function takjil_varian_ambil(int $takjilId): array {
    $st = db()->prepare(
        'SELECT v.nama, COALESCE(v.harga, t.harga) AS harga, v.harga AS harga_asli
         FROM takjil_varian v JOIN takjil t ON t.id = v.takjil_id
         WHERE v.takjil_id = ? ORDER BY v.urut, v.id'
    );
    $st->execute([$takjilId]);
    return $st->fetchAll();
}

// Baca varian dari form: dua daftar sejajar varian_nama[] dan varian_harga[]. Baris tanpa nama dilewati.
// Mengembalikan [['nama' => ..., 'harga' => int|null], ...]. Melempar RuntimeException kalau tidak valid.
function takjil_varian_dari_input(array $in): array {
    $nama = is_array($in['varian_nama'] ?? null) ? array_values($in['varian_nama']) : [];
    $harga = is_array($in['varian_harga'] ?? null) ? array_values($in['varian_harga']) : [];
    $hasil = [];
    foreach ($nama as $i => $n) {
        $n = mb_substr(trim((string)$n), 0, 40);
        if ($n === '') continue;
        foreach ($hasil as $ada) {
            if (mb_strtolower($ada['nama']) === mb_strtolower($n)) {
                throw new RuntimeException('Nama varian "' . $n . '" dipakai dua kali.');
            }
        }
        $h = preg_replace('/\D/', '', (string)($harga[$i] ?? ''));
        if ($h !== '' && (int)$h <= 0) throw new RuntimeException('Harga varian "' . $n . '" tidak valid.');
        $hasil[] = ['nama' => $n, 'harga' => $h === '' ? null : (int)$h];
    }
    if (count($hasil) > TAKJIL_VARIAN_MAKS) throw new RuntimeException('Varian maksimal ' . TAKJIL_VARIAN_MAKS . '.');
    return $hasil;
}

// Ganti seluruh varian satu menu dengan daftar baru (hasil takjil_varian_dari_input)
function takjil_varian_simpan(int $takjilId, array $varian): void {
    db()->prepare('DELETE FROM takjil_varian WHERE takjil_id = ?')->execute([$takjilId]);
    $sisip = db()->prepare('INSERT INTO takjil_varian (takjil_id, nama, harga, urut) VALUES (?, ?, ?, ?)');
    foreach ($varian as $i => $v) $sisip->execute([$takjilId, $v['nama'], $v['harga'], $i]);
}

// ---------- Tambah dan ubah menu ----------

// Tambah menu takjil dari data form. Melempar RuntimeException dengan pesan untuk pengguna.
function takjil_tambah(int $akunId, array $in, array $file): int {
    [$nama, $harga, $deskripsi] = takjil_baca_menu($in);
    $varian = takjil_varian_dari_input($in); // diperiksa sebelum gambar disimpan

    // Alamat tidak diisi per menu. Alamat dagangan diatur sekali di halaman dagangan.
    $gambar = takjil_simpan_gambar($file);
    db()->prepare('INSERT INTO takjil (akun_id, nama, harga, deskripsi, gambar) VALUES (?, ?, ?, ?, ?)')
        ->execute([$akunId, $nama, $harga, $deskripsi, $gambar]);
    $id = (int)db()->lastInsertId();
    takjil_varian_simpan($id, $varian);
    return $id;
}

// Ubah menu takjil. Gambar baru opsional: kalau tidak dipilih, gambar lama tetap dipakai.
// Siapa yang boleh mengubah diperiksa di halaman pemanggil.
function takjil_ubah(int $takjilId, array $in, array $file): void {
    $st = db()->prepare('SELECT gambar FROM takjil WHERE id = ?');
    $st->execute([$takjilId]);
    $gambarLama = $st->fetchColumn();
    if ($gambarLama === false) throw new RuntimeException('Menu tidak ditemukan.');

    [$nama, $harga, $deskripsi] = takjil_baca_menu($in);
    $varian = takjil_varian_dari_input($in);

    $gambar = (string)$gambarLama;
    if (($file['error'] ?? UPLOAD_ERR_NO_FILE) !== UPLOAD_ERR_NO_FILE) {
        $gambar = takjil_simpan_gambar($file);
    }
    db()->prepare('UPDATE takjil SET nama = ?, harga = ?, deskripsi = ?, gambar = ? WHERE id = ?')
        ->execute([$nama, $harga, $deskripsi, $gambar, $takjilId]);
    takjil_varian_simpan($takjilId, $varian);
    if ($gambar !== (string)$gambarLama) takjil_hapus_gambar((string)$gambarLama);
}

// ---------- Alamat dagangan ----------

// Jenis alamat: 'lapak' = alamat dagangan penjual, 'beli' = alamat pengantaran pembeli.
// Keduanya bentuknya sama (alamat, patokan, titik peta), jadi memakai fungsi yang sama.
function takjil_tabel_alamat(string $jenis): string {
    return $jenis === 'beli' ? 'takjil_alamat_beli' : 'takjil_lapak';
}

// Alamat satu akun. Kosong kalau belum pernah diisi.
function takjil_lapak_ambil(int $akunId, string $jenis = 'lapak'): array {
    $st = db()->prepare('SELECT alamat, patokan, lat, lng FROM ' . takjil_tabel_alamat($jenis) . ' WHERE akun_id = ?');
    $st->execute([$akunId]);
    return $st->fetch() ?: ['alamat' => '', 'patokan' => '', 'lat' => null, 'lng' => null];
}

// Simpan alamat dari data form. Melempar RuntimeException dengan pesan untuk pengguna.
function takjil_lapak_simpan(int $akunId, array $in, string $jenis = 'lapak'): void {
    $alamat = mb_substr(trim((string)($in['alamat'] ?? '')), 0, 255);
    $patokan = mb_substr(trim((string)($in['patokan'] ?? '')), 0, 255);
    $lat = filter_var($in['lat'] ?? '', FILTER_VALIDATE_FLOAT);
    $lng = filter_var($in['lng'] ?? '', FILTER_VALIDATE_FLOAT);

    if ($alamat === '') throw new RuntimeException('Isi alamat dulu.');
    if ($lat === false || $lng === false || $lat < -90 || $lat > 90 || $lng < -180 || $lng > 180) {
        throw new RuntimeException('Titik di peta belum valid. Klik peta atau isi latitude dan longitude.');
    }

    db()->prepare(
        'INSERT INTO ' . takjil_tabel_alamat($jenis) . ' (akun_id, alamat, patokan, lat, lng) VALUES (?, ?, ?, ?, ?)
         ON CONFLICT(akun_id) DO UPDATE SET alamat = excluded.alamat, patokan = excluded.patokan, lat = excluded.lat, lng = excluded.lng'
    )->execute([$akunId, $alamat, $patokan, round($lat, 7), round($lng, 7)]);
}

// ---------- Pesanan ----------

const TAKJIL_STATUS = ['baru' => 'Baru', 'diproses' => 'Diproses', 'selesai' => 'Selesai', 'batal' => 'Dibatalkan'];
// Perpindahan status yang boleh dilakukan penjual: status sekarang => [status tujuan => label tombol]
const TAKJIL_STATUS_LANJUT = [
    'baru' => ['diproses' => 'Proses', 'batal' => 'Tolak'],
    'diproses' => ['selesai' => 'Selesai', 'batal' => 'Batalkan'],
];

// Buat pesanan. Siapa saja (murid atau guru) boleh memesan, kecuali menu miliknya sendiri.
function takjil_pesan(int $pembeliId, int $takjilId, int $jumlah, string $catatan, string $varian = ''): int {
    $st = db()->prepare('SELECT id, akun_id, nama, harga, varian FROM takjil WHERE id = ?');
    $st->execute([$takjilId]);
    $t = $st->fetch();
    if (!$t) throw new RuntimeException('Menu tidak ditemukan.');
    if ((int)$t['akun_id'] === $pembeliId) throw new RuntimeException('Menu ini milik Anda sendiri.');
    if ($jumlah < 1 || $jumlah > 99) throw new RuntimeException('Jumlah pesanan harus 1 sampai 99.');

    // Menu yang punya varian: pembeli wajib memilih salah satunya. Menu tanpa varian: pilihan diabaikan.
    // Harga satuan pesanan mengikuti harga varian yang dipilih (atau harga menu kalau tanpa varian).
    $hargaSatuan = (int)$t['harga'];
    $daftarVarian = takjil_varian_ambil((int)$t['id']);
    if ($daftarVarian) {
        $varian = trim($varian);
        if ($varian === '') throw new RuntimeException('Pilih varian dulu.');
        $dipilih = null;
        foreach ($daftarVarian as $v) {
            if ($v['nama'] === $varian) $dipilih = $v;
        }
        if ($dipilih === null) throw new RuntimeException('Varian yang dipilih tidak tersedia.');
        $hargaSatuan = (int)$dipilih['harga'];
    } else {
        $varian = '';
    }

    // Alamat pembeli disalin ke pesanan, supaya penjual tetap tahu tujuannya walau pembeli mengubah alamat nanti
    $alamat = takjil_lapak_ambil($pembeliId, 'beli');
    if (trim((string)$alamat['alamat']) === '') throw new RuntimeException('Isi alamat Anda dulu sebelum memesan.');

    $catatan = mb_substr(trim($catatan), 0, 300);
    db()->prepare('INSERT INTO takjil_pesanan (takjil_id, pembeli_id, penjual_id, nama_menu, harga, jumlah, catatan, alamat, patokan, lat, lng, varian) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)')
        ->execute([(int)$t['id'], $pembeliId, (int)$t['akun_id'], $t['nama'], $hargaSatuan, $jumlah, $catatan,
                   $alamat['alamat'], $alamat['patokan'], $alamat['lat'], $alamat['lng'], $varian !== '' ? $varian : null]);
    return (int)db()->lastInsertId();
}

// Pesanan yang masuk ke penjual. Yang baru dan sedang diproses ditaruh di atas.
function takjil_pesanan_masuk(int $penjualId): array {
    $st = db()->prepare(
        "SELECT p.*, a.nama AS lawan FROM takjil_pesanan p JOIN akun a ON a.id = p.pembeli_id
         WHERE p.penjual_id = ?
         ORDER BY CASE p.status WHEN 'baru' THEN 0 WHEN 'diproses' THEN 1 ELSE 2 END, p.id DESC"
    );
    $st->execute([$penjualId]);
    return $st->fetchAll();
}

// Pesanan yang dibuat pembeli sendiri
function takjil_pesanan_dibeli(int $pembeliId): array {
    $st = db()->prepare(
        'SELECT p.*, a.nama AS lawan FROM takjil_pesanan p JOIN akun a ON a.id = p.penjual_id
         WHERE p.pembeli_id = ? ORDER BY p.id DESC'
    );
    $st->execute([$pembeliId]);
    return $st->fetchAll();
}

function takjil_pesanan_baru(int $penjualId): int {
    $st = db()->prepare("SELECT COUNT(*) FROM takjil_pesanan WHERE penjual_id = ? AND status = 'baru'");
    $st->execute([$penjualId]);
    return (int)$st->fetchColumn();
}

// Penjual mengubah status pesanannya. Melempar RuntimeException kalau perpindahannya tidak boleh.
function takjil_ubah_status(int $penjualId, int $id, string $status): void {
    $st = db()->prepare('SELECT status FROM takjil_pesanan WHERE id = ? AND penjual_id = ?');
    $st->execute([$id, $penjualId]);
    $sekarang = $st->fetchColumn();
    if ($sekarang === false) throw new RuntimeException('Pesanan tidak ditemukan.');
    if (!isset(TAKJIL_STATUS_LANJUT[$sekarang][$status])) throw new RuntimeException('Status pesanan ini tidak bisa diubah ke itu.');
    db()->prepare('UPDATE takjil_pesanan SET status = ? WHERE id = ? AND penjual_id = ?')->execute([$status, $id, $penjualId]);
}

// Pembeli membatalkan pesanannya, hanya selama masih baru
function takjil_batalkan_pembeli(int $pembeliId, int $id): bool {
    $st = db()->prepare("UPDATE takjil_pesanan SET status = 'batal' WHERE id = ? AND pembeli_id = ? AND status = 'baru'");
    $st->execute([$id, $pembeliId]);
    return $st->rowCount() > 0;
}
