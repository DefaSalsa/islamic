<?php
// Koneksi SQLite, sesi login, dan helper bersama. JANGAN dimasukkan ke dalam .apk.
declare(strict_types=1);

// Folder data bisa diganti lewat variabel lingkungan KL_DATA_DIR (dipakai saat pengujian, supaya tiap uji punya database sendiri)
define('DB_DIR', getenv('KL_DATA_DIR') ?: __DIR__ . '/../data');
define('DB_FILE', DB_DIR . '/sqlite.db');

const APP_SECRET = 'GANTI_DENGAN_STRING_ACAK_PANJANG';   // untuk token QR
const QR_BUCKET_SEC = 30;        // QR berganti tiap 30 detik
const RADIUS_DEFAULT = 100;      // meter
const MAX_AKURASI_M = 100;       // akurasi GPS di atas ini ditolak

// Akun admin awal. Hanya dibuat saat database pertama kali dibuat. Ganti passwordnya setelah login.
const ADMIN_AWAL_USER = 'admin';
const ADMIN_AWAL_PASS = 'admin123';

function db(): PDO {
    static $pdo = null;
    if ($pdo !== null) return $pdo;

    if (!is_dir(DB_DIR)) @mkdir(DB_DIR, 0755, true);
    if (!is_dir(DB_DIR) || !is_writable(DB_DIR)) {
        error_log('Kunjungan: folder database tidak bisa ditulis: ' . DB_DIR);
        http_response_code(500);
        exit('Server: database belum siap');
    }

    // Lindungi folder data dari akses browser
    $htaccess = DB_DIR . '/.htaccess';
    if (!file_exists($htaccess)) {
        file_put_contents($htaccess,
            "Options -Indexes\n" .
            "<IfModule mod_authz_core.c>\n  Require all denied\n</IfModule>\n" .
            "<IfModule !mod_authz_core.c>\n  Deny from all\n</IfModule>\n"
        );
    }

    $pdo = new PDO('sqlite:' . DB_FILE, null, null, [
        PDO::ATTR_ERRMODE => PDO::ERRMODE_EXCEPTION,
        PDO::ATTR_DEFAULT_FETCH_MODE => PDO::FETCH_ASSOC,
    ]);
    $pdo->exec('PRAGMA foreign_keys = ON');

    $ada = $pdo->query("SELECT name FROM sqlite_master WHERE type='table' AND name='akun'")->fetch();
    if (!$ada) buat_skema($pdo);
    // Migrasi: database lama belum punya kolom patokan
    $kolom = $pdo->query("PRAGMA table_info(guru)")->fetchAll();
    if (!in_array('patokan', array_column($kolom, 'name'), true)) {
        $pdo->exec("ALTER TABLE guru ADD COLUMN patokan TEXT");
    }
    // Fitur Ramadhan: sholat per hari dan surah tadarus per hari
    $pdo->exec("CREATE TABLE IF NOT EXISTS ramadhan_sholat (
        murid_id  INTEGER NOT NULL REFERENCES murid(id) ON DELETE CASCADE,
        hari      INTEGER NOT NULL,
        kode      TEXT NOT NULL,
        selesai   INTEGER NOT NULL DEFAULT 0,
        nama_imam TEXT,
        ttd       TEXT,
        PRIMARY KEY (murid_id, hari, kode)
    )");
    // Takjil: menu yang dijual murid atau guru
    $pdo->exec("CREATE TABLE IF NOT EXISTS takjil (
        id        INTEGER PRIMARY KEY AUTOINCREMENT,
        akun_id   INTEGER NOT NULL REFERENCES akun(id) ON DELETE CASCADE,
        nama      TEXT NOT NULL,
        harga     INTEGER NOT NULL,
        deskripsi TEXT,
        gambar    TEXT NOT NULL,
        alamat    TEXT,
        patokan   TEXT,
        lat       REAL,
        lng       REAL,
        varian    TEXT,
        dibuat    TEXT NOT NULL DEFAULT (datetime('now', 'localtime'))
    )");
    // Migrasi: tabel takjil yang lebih dulu dibuat belum punya alamat, patokan, titik peta, dan varian.
    // Varian disimpan satu per baris (dipisah newline).
    $kolomTakjil = array_column($pdo->query("PRAGMA table_info(takjil)")->fetchAll(), 'name');
    foreach (['alamat' => 'TEXT', 'patokan' => 'TEXT', 'lat' => 'REAL', 'lng' => 'REAL', 'varian' => 'TEXT'] as $k => $tipe) {
        if (!in_array($k, $kolomTakjil, true)) $pdo->exec("ALTER TABLE takjil ADD COLUMN $k $tipe");
    }
    // Varian menu takjil: tiap varian punya nama dan harga sendiri. Harga kosong = ikut harga menu.
    $pdo->exec("CREATE TABLE IF NOT EXISTS takjil_varian (
        id        INTEGER PRIMARY KEY AUTOINCREMENT,
        takjil_id INTEGER NOT NULL REFERENCES takjil(id) ON DELETE CASCADE,
        nama      TEXT NOT NULL,
        harga     INTEGER,
        urut      INTEGER NOT NULL DEFAULT 0
    )");
    $pdo->exec("CREATE INDEX IF NOT EXISTS idx_takjil_varian ON takjil_varian(takjil_id)");
    // Token login untuk aplikasi (APK). Yang disimpan hanya hash SHA-256 token, jadi isi database tidak bisa dipakai untuk login.
    $pdo->exec("CREATE TABLE IF NOT EXISTS token_login (
        hash      TEXT PRIMARY KEY,
        akun_id   INTEGER NOT NULL REFERENCES akun(id) ON DELETE CASCADE,
        dibuat    TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
        terakhir  INTEGER NOT NULL
    )");
    $pdo->exec("CREATE INDEX IF NOT EXISTS idx_token_akun ON token_login(akun_id)");
    // Versi awal menyimpan varian sebagai teks (satu per baris) di kolom takjil.varian. Pindahkan ke tabel varian.
    $varianLama = $pdo->query("SELECT id, varian FROM takjil WHERE varian IS NOT NULL AND varian != ''")->fetchAll();
    if ($varianLama) {
        $sisip = $pdo->prepare('INSERT INTO takjil_varian (takjil_id, nama, urut) VALUES (?, ?, ?)');
        foreach ($varianLama as $m) {
            $urut = 0;
            foreach (explode("\n", (string)$m['varian']) as $v) {
                $v = trim($v);
                if ($v !== '') $sisip->execute([(int)$m['id'], $v, $urut++]);
            }
        }
        $pdo->exec("UPDATE takjil SET varian = NULL WHERE varian IS NOT NULL");
    }
    // Tanggal mulai Ramadhan per murid (diatur sendiri oleh murid)
    $pdo->exec("CREATE TABLE IF NOT EXISTS ramadhan_pengaturan (
        murid_id     INTEGER PRIMARY KEY REFERENCES murid(id) ON DELETE CASCADE,
        tanggal_mulai TEXT NOT NULL
    )");
    // Tadarus: rentang ayat per surah. Versi lama (tanpa ayat) dibuang dan dibuat ulang.
    $kolomTadarus = array_column($pdo->query("PRAGMA table_info(ramadhan_tadarus)")->fetchAll(), 'name');
    if ($kolomTadarus && !in_array('ayat_mulai', $kolomTadarus, true)) {
        $pdo->exec("DROP TABLE ramadhan_tadarus");
    }
    $pdo->exec("CREATE TABLE IF NOT EXISTS ramadhan_tadarus (
        murid_id    INTEGER NOT NULL REFERENCES murid(id) ON DELETE CASCADE,
        hari        INTEGER NOT NULL,
        surah       INTEGER NOT NULL,
        ayat_mulai  INTEGER NOT NULL,
        ayat_sampai INTEGER NOT NULL,
        PRIMARY KEY (murid_id, hari, surah, ayat_mulai)
    )");
    // Tanda tangan tadarus: satu per murid per hari, dari ustadz atau orang tua
    $pdo->exec("CREATE TABLE IF NOT EXISTS ramadhan_tadarus_ttd (
        murid_id INTEGER NOT NULL REFERENCES murid(id) ON DELETE CASCADE,
        hari     INTEGER NOT NULL,
        peran    TEXT NOT NULL,
        nama     TEXT NOT NULL,
        ttd      TEXT NOT NULL,
        PRIMARY KEY (murid_id, hari)
    )");
    // Alamat dagangan takjil: satu per penjual (murid atau guru), berlaku untuk semua menunya
    $pdo->exec("CREATE TABLE IF NOT EXISTS takjil_lapak (
        akun_id INTEGER PRIMARY KEY REFERENCES akun(id) ON DELETE CASCADE,
        alamat  TEXT NOT NULL DEFAULT '',
        patokan TEXT,
        lat     REAL,
        lng     REAL
    )");
    // Alamat lama tersimpan di tiap menu. Ambil dari menu terbaru penjual yang belum punya alamat dagangan.
    $pdo->exec("INSERT OR IGNORE INTO takjil_lapak (akun_id, alamat, patokan, lat, lng)
        SELECT akun_id, alamat, patokan, lat, lng FROM takjil
        WHERE id IN (SELECT MAX(id) FROM takjil WHERE alamat IS NOT NULL AND alamat != '' AND lat IS NOT NULL GROUP BY akun_id)");
    // Pesanan takjil. Nama dan harga menu disalin supaya pesanan tetap terbaca kalau menunya dihapus.
    $pdo->exec("CREATE TABLE IF NOT EXISTS takjil_pesanan (
        id         INTEGER PRIMARY KEY AUTOINCREMENT,
        takjil_id  INTEGER REFERENCES takjil(id) ON DELETE SET NULL,
        pembeli_id INTEGER NOT NULL REFERENCES akun(id) ON DELETE CASCADE,
        penjual_id INTEGER NOT NULL REFERENCES akun(id) ON DELETE CASCADE,
        nama_menu  TEXT NOT NULL,
        harga      INTEGER NOT NULL,
        jumlah     INTEGER NOT NULL,
        catatan    TEXT,
        status     TEXT NOT NULL DEFAULT 'baru',
        dibuat     TEXT NOT NULL DEFAULT (datetime('now', 'localtime'))
    )");
    // Alamat pengantaran dan varian yang dipilih disalin ke pesanan saat dipesan. Pesanan dari versi lama tidak punya kolom ini.
    $kolomPesanan = array_column($pdo->query("PRAGMA table_info(takjil_pesanan)")->fetchAll(), 'name');
    foreach (['alamat' => 'TEXT', 'patokan' => 'TEXT', 'lat' => 'REAL', 'lng' => 'REAL', 'varian' => 'TEXT'] as $nama => $tipe) {
        if (!in_array($nama, $kolomPesanan, true)) $pdo->exec("ALTER TABLE takjil_pesanan ADD COLUMN $nama $tipe");
    }
    // Alamat tetap pembeli (murid atau guru), diisi sekali dan dipakai semua pesanannya
    $pdo->exec("CREATE TABLE IF NOT EXISTS takjil_alamat_beli (
        akun_id INTEGER PRIMARY KEY REFERENCES akun(id) ON DELETE CASCADE,
        alamat  TEXT NOT NULL DEFAULT '',
        patokan TEXT,
        lat     REAL,
        lng     REAL
    )");
    return $pdo;
}

function buat_skema(PDO $pdo): void {
    $pdo->exec("
        CREATE TABLE akun (
            id            INTEGER PRIMARY KEY AUTOINCREMENT,
            role          TEXT NOT NULL CHECK (role IN ('guru','murid')),
            is_admin      INTEGER NOT NULL DEFAULT 0,
            username      TEXT NOT NULL UNIQUE,
            password_hash TEXT NOT NULL,
            nama          TEXT NOT NULL
        )");
    $pdo->exec("
        CREATE TABLE guru (
            id        INTEGER PRIMARY KEY AUTOINCREMENT,
            akun_id   INTEGER NOT NULL UNIQUE REFERENCES akun(id) ON DELETE CASCADE,
            alamat    TEXT,
            patokan   TEXT,
            lat       REAL,
            lng       REAL,
            radius_m  INTEGER NOT NULL DEFAULT 100
        )");
    $pdo->exec("
        CREATE TABLE murid (
            id        INTEGER PRIMARY KEY AUTOINCREMENT,
            akun_id   INTEGER NOT NULL UNIQUE REFERENCES akun(id) ON DELETE CASCADE,
            kelas     TEXT
        )");
    $pdo->exec("
        CREATE TABLE kunjungan (
            id        INTEGER PRIMARY KEY AUTOINCREMENT,
            murid_id  INTEGER NOT NULL REFERENCES murid(id) ON DELETE CASCADE,
            guru_id   INTEGER NOT NULL REFERENCES guru(id) ON DELETE CASCADE,
            lat       REAL,
            lng       REAL,
            akurasi   REAL,
            jarak_m   INTEGER NOT NULL,
            waktu     TEXT NOT NULL,
            UNIQUE (murid_id, guru_id)
        )");
    // Admin adalah akun guru dengan is_admin = 1. Lokasi rumahnya bisa diisi lewat Atur Guru.
    $st = $pdo->prepare("INSERT INTO akun (role, is_admin, username, password_hash, nama) VALUES ('guru', 1, ?, ?, 'Admin')");
    $st->execute([ADMIN_AWAL_USER, password_hash(ADMIN_AWAL_PASS, PASSWORD_DEFAULT)]);
    $pdo->prepare('INSERT INTO guru (akun_id, lat, lng, radius_m) VALUES (?, NULL, NULL, ?)')
        ->execute([(int)$pdo->lastInsertId(), RADIUS_DEFAULT]);
}

// ---------- Token login ----------

const TOKEN_UMUR_DETIK = 60 * 86400; // token tidak dipakai 60 hari = kedaluwarsa

// Buat token baru untuk akun. Token mentah hanya dikirim sekali ke klien.
function token_buat(int $akunId): string {
    $token = bin2hex(random_bytes(32));
    db()->prepare('INSERT INTO token_login (hash, akun_id, terakhir) VALUES (?, ?, ?)')
        ->execute([hash('sha256', $token), $akunId, time()]);
    return $token;
}

// Token dikirim lewat header X-Token (header Authorization sering dibuang oleh hosting bersama).
function token_dari_permintaan(): string {
    $t = $_SERVER['HTTP_X_TOKEN'] ?? '';
    return is_string($t) ? trim($t) : '';
}

function akun_saat_ini(): ?array {
    static $cache = false;
    if ($cache !== false) return $cache;
    $token = token_dari_permintaan();
    if ($token === '') return $cache = null;
    $hash = hash('sha256', $token);
    $st = db()->prepare('SELECT a.id, a.role, a.is_admin, a.username, a.nama, t.terakhir
                         FROM token_login t JOIN akun a ON a.id = t.akun_id WHERE t.hash = ?');
    $st->execute([$hash]);
    $a = $st->fetch();
    if (!$a || time() - (int)$a['terakhir'] > TOKEN_UMUR_DETIK) return $cache = null;
    // Perpanjang umur token paling sering sekali per jam, supaya tidak menulis database di tiap permintaan
    if (time() - (int)$a['terakhir'] > 3600) {
        db()->prepare('UPDATE token_login SET terakhir = ? WHERE hash = ?')->execute([time(), $hash]);
    }
    unset($a['terakhir']);
    return $cache = $a;
}

function token_cabut(): void {
    $token = token_dari_permintaan();
    if ($token !== '') db()->prepare('DELETE FROM token_login WHERE hash = ?')->execute([hash('sha256', $token)]);
}

// Untuk API: kalau belum login atau peran tidak cocok, kirim JSON 401 atau 403
function wajib_api(array $peran): array {
    $a = akun_saat_ini();
    if (!$a) json_out(['ok' => false, 'pesan' => 'Belum login'], 401);
    if (!in_array($a['role'], $peran, true)) json_out(['ok' => false, 'pesan' => 'Tidak punya akses'], 403);
    return $a;
}

// ---------- Helper ----------

function esc(?string $s): string {
    return htmlspecialchars((string)$s, ENT_QUOTES, 'UTF-8');
}

function json_out(array $data, int $code = 200): void {
    http_response_code($code);
    header('Content-Type: application/json; charset=utf-8');
    echo json_encode($data, JSON_UNESCAPED_UNICODE);
    exit;
}

function body(): array {
    return json_decode(file_get_contents('php://input') ?: '[]', true) ?: [];
}

// Token QR: HMAC dari guru_id + nomor interval 30 detik
function make_token(int $guruId, int $bucket): string {
    return substr(hash_hmac('sha256', $guruId . '|' . $bucket, APP_SECRET), 0, 16);
}

// Token diterima jika berasal dari interval sekarang atau sebelumnya
function valid_token(int $guruId, string $token): bool {
    $b = intdiv(time(), QR_BUCKET_SEC);
    foreach ([$b, $b - 1] as $x) {
        if (hash_equals(make_token($guruId, $x), $token)) return true;
    }
    return false;
}

function haversine_m(float $lat1, float $lng1, float $lat2, float $lng2): float {
    $r = 6371000.0;
    $dLat = deg2rad($lat2 - $lat1);
    $dLng = deg2rad($lng2 - $lng1);
    $a = sin($dLat / 2) ** 2 + cos(deg2rad($lat1)) * cos(deg2rad($lat2)) * sin($dLng / 2) ** 2;
    return 2 * $r * asin(min(1.0, sqrt($a)));
}
