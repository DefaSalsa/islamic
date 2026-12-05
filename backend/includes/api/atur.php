<?php
// Admin: kelola akun guru dan murid (tambah, ubah, hapus, impor, unduh template).
require_once __DIR__ . '/../berkas.php';

function atur_tab(array $in): string {
    return ($in['tab'] ?? '') === 'murid' ? 'murid' : 'guru';
}

function atur_jumlah_admin(): int {
    return (int)db()->query("SELECT COUNT(*) FROM akun WHERE role = 'guru' AND is_admin = 1")->fetchColumn();
}

// Username dibuat dari nama: huruf kecil, tanpa spasi dan simbol. Jika sudah dipakai, diberi angka.
function atur_buat_username(string $nama, string $tab, int $abaikanId = 0): string {
    $dasar = substr((string)preg_replace('/[^a-z0-9]/', '', mb_strtolower($nama)), 0, 28);
    if (strlen($dasar) < 3) $dasar = $tab . $dasar;
    $cek = db()->prepare('SELECT 1 FROM akun WHERE username = ? AND id != ?');
    $u = $dasar;
    $n = 2;
    while (true) {
        $cek->execute([$u, $abaikanId]);
        if (!$cek->fetch()) return $u;
        $u = $dasar . $n++;
    }
}

// Ubah galat basis data / validasi menjadi pesan untuk pengguna
function atur_jaga(callable $fn) {
    try {
        return $fn();
    } catch (ApiGalat $e) {
        throw $e;
    } catch (InvalidArgumentException | RuntimeException $e) {
        throw new ApiGalat($e->getMessage(), 422);
    } catch (PDOException $e) {
        if (str_contains($e->getMessage(), 'UNIQUE')) throw new ApiGalat('Username sudah dipakai akun lain.', 422);
        error_log('atur: ' . $e->getMessage());
        throw new ApiGalat('Gagal menyimpan data.', 500);
    }
}

function atur_baris(array $r): array {
    return [
        'id' => (int)$r['id'],
        'username' => $r['username'],
        'nama' => $r['nama'],
        'is_admin' => (int)$r['is_admin'] === 1,
        'alamat' => $r['alamat'] ?? null,
        'lokasi_diatur' => $r['lat'] !== null,
        'kelas' => $r['kelas'] ?? null,
    ];
}

api_aksi('atur.daftar', ['admin'], function (array $akun, array $in): array {
    $tab = atur_tab($in);
    $st = db()->prepare(
        'SELECT a.id, a.username, a.nama, a.is_admin, g.alamat, g.lat, m.kelas
         FROM akun a
         LEFT JOIN guru g ON g.akun_id = a.id
         LEFT JOIN murid m ON m.akun_id = a.id
         WHERE a.role = ?
         ORDER BY a.is_admin DESC, a.nama'
    );
    $st->execute([$tab]);
    return ['tab' => $tab, 'saya' => (int)$akun['id'], 'daftar' => array_map('atur_baris', $st->fetchAll())];
});

api_aksi('atur.detail', ['admin'], function (array $akun, array $in): array {
    $tab = atur_tab($in);
    $st = db()->prepare(
        'SELECT a.id, a.username, a.nama, a.is_admin, g.alamat, g.lat, m.kelas
         FROM akun a LEFT JOIN guru g ON g.akun_id = a.id LEFT JOIN murid m ON m.akun_id = a.id
         WHERE a.id = ? AND a.role = ?'
    );
    $st->execute([(int)($in['id'] ?? 0), $tab]);
    $r = $st->fetch();
    if (!$r) throw new ApiGalat('Akun tidak ditemukan.', 404);
    return ['akun' => atur_baris($r)];
});

api_aksi('atur.simpan', ['admin'], function (array $akun, array $in): array {
    return atur_jaga(function () use ($in) {
        $tab = atur_tab($in);
        $id = (int)($in['id'] ?? 0);
        $nama = trim((string)($in['nama'] ?? ''));
        $password = (string)($in['password'] ?? '');
        if ($nama === '' || mb_strlen($nama) > 100) throw new InvalidArgumentException('Nama wajib diisi (maksimal 100 karakter).');
        if (($id === 0 || $password !== '') && strlen($password) < 6) throw new InvalidArgumentException('Password minimal 6 karakter.');
        $isAdmin = ($tab === 'guru' && !empty($in['is_admin'])) ? 1 : 0;
        $kelas = $tab === 'murid' ? mb_substr(trim((string)($in['kelas'] ?? '')), 0, 20) : '';

        $pdo = db();
        $pdo->beginTransaction();
        try {
            if ($id === 0) {
                $pdo->prepare('INSERT INTO akun (role, is_admin, username, password_hash, nama) VALUES (?, ?, ?, ?, ?)')
                    ->execute([$tab, $isAdmin, atur_buat_username($nama, $tab), password_hash($password, PASSWORD_DEFAULT), $nama]);
                $akunId = (int)$pdo->lastInsertId();
                if ($tab === 'guru') {
                    $pdo->prepare('INSERT INTO guru (akun_id, radius_m) VALUES (?, ?)')->execute([$akunId, RADIUS_DEFAULT]);
                } else {
                    $pdo->prepare('INSERT INTO murid (akun_id, kelas) VALUES (?, ?)')->execute([$akunId, $kelas]);
                }
            } else {
                $st = $pdo->prepare('SELECT id, is_admin, nama, username FROM akun WHERE id = ? AND role = ?');
                $st->execute([$id, $tab]);
                $lama = $st->fetch();
                if (!$lama) throw new InvalidArgumentException('Akun tidak ditemukan.');
                // Jangan sampai tidak ada admin tersisa
                if ($tab === 'guru' && $lama['is_admin'] && !$isAdmin && atur_jumlah_admin() <= 1) {
                    throw new InvalidArgumentException('Minimal harus ada satu guru yang bisa mengelola akun.');
                }
                // Username ikut berubah jika nama diubah
                $usernameBaru = $lama['nama'] === $nama ? $lama['username'] : atur_buat_username($nama, $tab, $id);
                $pdo->prepare('UPDATE akun SET username = ?, nama = ?, is_admin = ? WHERE id = ?')
                    ->execute([$usernameBaru, $nama, $isAdmin, $id]);
                if ($password !== '') {
                    $pdo->prepare('UPDATE akun SET password_hash = ? WHERE id = ?')
                        ->execute([password_hash($password, PASSWORD_DEFAULT), $id]);
                }
                if ($tab !== 'guru') $pdo->prepare('UPDATE murid SET kelas = ? WHERE akun_id = ?')->execute([$kelas, $id]);
            }
            $pdo->commit();
        } catch (Throwable $e) {
            $pdo->rollBack();
            throw $e;
        }
        return [];
    });
});

api_aksi('atur.hapus', ['admin'], function (array $akun, array $in): array {
    return atur_jaga(function () use ($akun, $in) {
        $tab = atur_tab($in);
        $id = (int)($in['id'] ?? 0);
        if ($id === (int)$akun['id']) throw new InvalidArgumentException('Tidak bisa menghapus akun yang sedang dipakai.');
        $st = db()->prepare('SELECT is_admin FROM akun WHERE id = ? AND role = ?');
        $st->execute([$id, $tab]);
        $target = $st->fetch();
        if (!$target) throw new InvalidArgumentException('Akun tidak ditemukan.');
        if ($target['is_admin'] && atur_jumlah_admin() <= 1) {
            throw new InvalidArgumentException('Minimal harus ada satu guru yang bisa mengelola akun. Beri akses ke guru lain dulu.');
        }
        // Guru/murid dan data kunjungannya ikut terhapus (cascade)
        db()->prepare('DELETE FROM akun WHERE id = ? AND role = ?')->execute([$id, $tab]);
        return [];
    });
});

// Hapus semua guru (kecuali akun yang sedang dipakai) atau semua murid.
api_aksi('atur.hapus_semua', ['admin'], function (array $akun, array $in): array {
    return atur_jaga(function () use ($akun, $in) {
        if (atur_tab($in) === 'guru') {
            $st = db()->prepare("DELETE FROM akun WHERE role = 'guru' AND id != ?");
            $st->execute([(int)$akun['id']]);
        } else {
            $st = db()->prepare("DELETE FROM akun WHERE role = 'murid'");
            $st->execute();
        }
        return ['jumlah' => $st->rowCount()];
    });
});

// Impor dari CSV/XLSX (multipart: tab, berkas). Kolom: nama (wajib), kelas (murid), password (wajib, min 6).
api_aksi('atur.impor', ['admin'], function (array $akun, array $in): array {
    return atur_jaga(function () use ($in) {
        $tab = atur_tab($in);
        $f = $_FILES['berkas'] ?? null;
        if (!$f || ($f['error'] ?? UPLOAD_ERR_NO_FILE) === UPLOAD_ERR_NO_FILE) {
            throw new InvalidArgumentException('Pilih berkas CSV atau XLSX terlebih dahulu.');
        }
        if ($f['error'] === UPLOAD_ERR_INI_SIZE || $f['error'] === UPLOAD_ERR_FORM_SIZE || $f['size'] > 2 * 1024 * 1024) {
            throw new InvalidArgumentException('Berkas maksimal 2 MB.');
        }
        if ($f['error'] !== UPLOAD_ERR_OK || !is_uploaded_file($f['tmp_name']) && !is_file($f['tmp_name'])) {
            throw new InvalidArgumentException('Berkas gagal diunggah.');
        }
        $rows = baca_berkas($f['tmp_name'], basename((string)$f['name']));
        if (!$rows) throw new InvalidArgumentException('Berkas kosong.');

        // Baris pertama dianggap header jika ada kolom "nama"
        $header = array_map(fn($x) => strtolower(trim((string)$x)), $rows[0]);
        $idxNama = array_search('nama', $header, true);
        if ($idxNama !== false) {
            $idxKelas = array_search('kelas', $header, true);
            $idxPass = array_search('password', $header, true);
            array_shift($rows);
        } else {
            $idxNama = 0;
            $idxKelas = $tab === 'murid' ? 1 : false;
            $idxPass = $tab === 'murid' ? 2 : 1;
        }

        $pdo = db();
        $pdo->beginTransaction();
        $hasil = [];
        try {
            foreach ($rows as $r) {
                $nama = mb_substr(trim((string)($r[$idxNama] ?? '')), 0, 100);
                if ($nama === '') continue;
                $kelas = $idxKelas !== false ? mb_substr(trim((string)($r[$idxKelas] ?? '')), 0, 20) : '';
                $pass = $idxPass !== false ? trim((string)($r[$idxPass] ?? '')) : '';
                if ($pass === '') {
                    throw new InvalidArgumentException('Password untuk "' . $nama . '" belum diisi. Isi kolom password (minimal 6 karakter).');
                } elseif (strlen($pass) < 6) {
                    throw new InvalidArgumentException('Password untuk "' . $nama . '" kurang dari 6 karakter.');
                }
                $username = atur_buat_username($nama, $tab);
                $pdo->prepare('INSERT INTO akun (role, is_admin, username, password_hash, nama) VALUES (?, 0, ?, ?, ?)')
                    ->execute([$tab, $username, password_hash($pass, PASSWORD_DEFAULT), $nama]);
                $akunId = (int)$pdo->lastInsertId();
                if ($tab === 'guru') {
                    $pdo->prepare('INSERT INTO guru (akun_id, radius_m) VALUES (?, ?)')->execute([$akunId, RADIUS_DEFAULT]);
                } else {
                    $pdo->prepare('INSERT INTO murid (akun_id, kelas) VALUES (?, ?)')->execute([$akunId, $kelas]);
                }
                $hasil[] = ['nama' => $nama, 'kelas' => $kelas, 'username' => $username, 'password' => $pass];
            }
            if (!$hasil) throw new InvalidArgumentException('Tidak ada baris nama di berkas.');
            $pdo->commit();
        } catch (Throwable $e) {
            $pdo->rollBack();
            throw $e;
        }
        return ['hasil' => $hasil];
    });
});

api_aksi('atur.template', ['admin'], function (array $akun, array $in): array {
    $tab = atur_tab($in);
    $format = ($in['format'] ?? '') === 'xlsx' ? 'xlsx' : 'csv';
    $rows = $tab === 'guru'
        ? [['nama', 'password'], ['Defa Anwar', '123456']]
        : [['nama', 'kelas', 'password'], ['Defa Anwar', 'XII IPA 1', '123456']];
    kirim_tabel($rows, $format, 'template-' . $tab);
    return [];
});

// Unduh hasil impor (username dan password baru). Daftar dikirim balik oleh klien karena server tidak menyimpannya.
api_aksi('atur.hasil', ['admin'], function (array $akun, array $in): array {
    $format = ($in['format'] ?? '') === 'xlsx' ? 'xlsx' : 'csv';
    $rows = [['Nama', 'Kelas', 'Username', 'Password']];
    foreach (array_slice(is_array($in['baris'] ?? null) ? $in['baris'] : [], 0, 5000) as $h) {
        if (!is_array($h)) continue;
        $rows[] = [(string)($h['nama'] ?? ''), (string)($h['kelas'] ?? ''), (string)($h['username'] ?? ''), (string)($h['password'] ?? '')];
    }
    if (count($rows) === 1) throw new ApiGalat('Tidak ada hasil impor untuk diunduh.', 422);
    kirim_tabel($rows, $format, 'akun-baru');
    return [];
});
