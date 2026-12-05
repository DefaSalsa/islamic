<?php
// Login, logout, dan profil akun yang sedang masuk.

api_aksi('masuk', [], function ($akun, array $in): array {
    $user = trim((string)($in['username'] ?? ''));
    $pass = (string)($in['password'] ?? '');
    $st = db()->prepare("SELECT id, role, is_admin, username, nama, password_hash FROM akun WHERE username = ? AND role IN ('guru', 'murid')");
    $st->execute([$user]);
    $a = $st->fetch();
    if (!$a || !password_verify($pass, $a['password_hash'])) {
        throw new ApiGalat('Username atau password salah.', 401);
    }
    return ['token' => token_buat((int)$a['id']), 'akun' => api_profil($a)];
});

api_aksi('keluar', [], function ($akun, array $in): array {
    token_cabut();
    return [];
});

// Dipanggil saat aplikasi dibuka: memastikan token masih berlaku dan mengambil profil terbaru
api_aksi('saya', ['murid', 'guru'], function (array $akun, array $in): array {
    return ['akun' => api_profil($akun)];
});

function api_profil(array $a): array {
    $kelas = null;
    if (($a['role'] ?? '') === 'murid') {
        $st = db()->prepare('SELECT kelas FROM murid WHERE akun_id = ?');
        $st->execute([(int)$a['id']]);
        $kelas = $st->fetchColumn() ?: null;
    }
    return [
        'id' => (int)$a['id'],
        'role' => $a['role'],
        'admin' => (int)$a['is_admin'] === 1,
        'username' => $a['username'],
        'nama' => $a['nama'],
        'kelas' => $kelas,
    ];
}
