<?php
// Dagangan takjil milik sendiri: menu saya, tambah menu, alamat dagangan, pesanan masuk, ubah status.
// Dipakai murid dan guru. Fungsi bantu bentuk JSON ada di takjil.php (dipanggil saat permintaan, bukan saat dimuat).
require_once __DIR__ . '/../takjil.php';

api_aksi('dagangan.saya', ['murid', 'guru'], function (array $akun, array $in): array {
    $id = (int)$akun['id'];
    $st = db()->prepare('SELECT t.id, t.akun_id, t.nama, t.harga, t.gambar, ' . takjil_sql_harga() . ' FROM takjil t WHERE t.akun_id = ? ORDER BY t.dibuat DESC, t.id DESC');
    $st->execute([$id]);
    return [
        'menu' => array_map('takjil_api_bentuk_menu', $st->fetchAll()),
        'lapak' => takjil_api_alamat(takjil_lapak_ambil($id)),
        'pesanan_baru' => takjil_pesanan_baru($id),
    ];
});

// Tambah menu (multipart; gambar wajib)
api_aksi('dagangan.tambah', ['murid', 'guru'], function (array $akun, array $in): array {
    $id = takjil_tambah((int)$akun['id'], $in, $_FILES['gambar'] ?? ['error' => UPLOAD_ERR_NO_FILE]);
    return ['id' => $id];
});

api_aksi('dagangan.alamat', ['murid', 'guru'], function (array $akun, array $in): array {
    return ['alamat' => takjil_api_alamat(takjil_lapak_ambil((int)$akun['id'])), 'pusat' => TAKJIL_PUSAT];
});

api_aksi('dagangan.alamat_simpan', ['murid', 'guru'], function (array $akun, array $in): array {
    takjil_lapak_simpan((int)$akun['id'], $in);
    return [];
});

api_aksi('dagangan.pesanan', ['murid', 'guru'], function (array $akun, array $in): array {
    return [
        'pesanan' => takjil_api_pesanan(takjil_pesanan_masuk((int)$akun['id']), 'masuk'),
        'baru' => takjil_pesanan_baru((int)$akun['id']),
    ];
});

api_aksi('dagangan.status', ['murid', 'guru'], function (array $akun, array $in): array {
    takjil_ubah_status((int)$akun['id'], (int)($in['id'] ?? 0), (string)($in['status'] ?? ''));
    return [];
});
