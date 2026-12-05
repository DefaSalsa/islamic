<?php
// Server pengembangan untuk menguji aplikasi di browser tanpa APK. Memetakan /app/* ke aset di dalam APK,
// meniru yang dilakukan MainActivity. Cara pakai (dari folder utama repo):
//   php -S 127.0.0.1:8950 -t backend tools/dev-router.php
$web = realpath(__DIR__ . '/../android/app/src/main/assets/web');
$path = parse_url($_SERVER['REQUEST_URI'], PHP_URL_PATH);
if ($path === '/app' ) { header('Location: /app/'); exit; }
if (str_starts_with($path, '/app/')) {
    $rel = substr($path, 5) ?: 'index.html';
    $file = realpath($web . '/' . $rel);
    if (!$file || !str_starts_with($file, $web . DIRECTORY_SEPARATOR) || !is_file($file)) { http_response_code(404); echo 'tidak ada'; return true; }
    $tipe = ['html' => 'text/html', 'js' => 'application/javascript', 'css' => 'text/css', 'png' => 'image/png', 'woff2' => 'font/woff2', 'svg' => 'image/svg+xml'];
    header('Content-Type: ' . ($tipe[pathinfo($file, PATHINFO_EXTENSION)] ?? 'application/octet-stream') . '; charset=utf-8');
    readfile($file);
    return true;
}
return false; // sisanya ditangani PHP built-in server (api.php, uploads/)
