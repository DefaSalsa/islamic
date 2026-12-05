// Menyiapkan folder aset web. Dijalankan oleh GitHub Actions setelah `npm install` di folder tools/.
//   1. Membangun android/app/src/main/assets/web/app.css dengan Tailwind (memindai HTML dan JS di folder web)
//   2. Menyalin Font Awesome, font Plus Jakarta Sans, Leaflet, QR code, dan jsQR ke .../assets/web/vendor/
// Semuanya ikut di dalam APK, jadi aplikasi bisa dibuka tanpa internet.
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const alat = path.dirname(fileURLToPath(import.meta.url));
const akar = path.resolve(alat, '..');
const web = path.join(akar, 'android', 'app', 'src', 'main', 'assets', 'web');
const vendor = path.join(web, 'vendor');

const paket = (nama) => path.join(alat, 'node_modules', nama);
const salin = (dari, ke) => {
  if (!fs.existsSync(dari)) throw new Error(`File tidak ditemukan: ${dari}`);
  fs.mkdirSync(path.dirname(ke), { recursive: true });
  fs.copyFileSync(dari, ke);
};

fs.rmSync(vendor, { recursive: true, force: true });
fs.rmSync(path.join(web, 'app.css'), { force: true });
fs.mkdirSync(vendor, { recursive: true });

// 1. Tailwind
console.log('Membangun app.css');
execFileSync(process.execPath, [
  path.join(paket('tailwindcss'), 'lib', 'cli.js'),
  '-c', path.join(alat, 'tailwind.config.cjs'),
  '-i', path.join(alat, 'tailwind.css'),
  '-o', path.join(web, 'app.css'),
  '--minify',
], { stdio: 'inherit', cwd: alat });

// 2. Font Awesome (hanya yang dipakai: solid dan regular)
const fa = paket('@fortawesome/fontawesome-free');
salin(path.join(fa, 'css', 'all.min.css'), path.join(vendor, 'fontawesome', 'css', 'all.min.css'));
for (const f of ['fa-solid-900.woff2', 'fa-regular-400.woff2', 'fa-brands-400.woff2']) {
  salin(path.join(fa, 'webfonts', f), path.join(vendor, 'fontawesome', 'webfonts', f));
}

// Font Plus Jakarta Sans (subset latin, cukup untuk bahasa Indonesia)
const font = paket('@fontsource/plus-jakarta-sans');
let css = '';
for (const w of [400, 600, 700, 800]) {
  const nama = `plus-jakarta-sans-latin-${w}-normal.woff2`;
  salin(path.join(font, 'files', nama), path.join(vendor, 'fonts', nama));
  css += `@font-face{font-family:'Plus Jakarta Sans';font-style:normal;font-display:swap;font-weight:${w};` +
    `src:url(${nama}) format('woff2');` +
    `unicode-range:U+0000-00FF,U+0131,U+0152-0153,U+02BB-02BC,U+02C6,U+02DA,U+02DC,U+0304,U+0308,U+0329,U+2000-206F,U+2074,U+20AC,U+2122,U+2191,U+2193,U+2212,U+2215,U+FEFF,U+FFFD}\n`;
}
fs.writeFileSync(path.join(vendor, 'fonts', 'jakarta.css'), css);

// Leaflet beserta gambar penandanya
const leaflet = path.join(paket('leaflet'), 'dist');
salin(path.join(leaflet, 'leaflet.css'), path.join(vendor, 'leaflet', 'leaflet.css'));
salin(path.join(leaflet, 'leaflet.js'), path.join(vendor, 'leaflet', 'leaflet.js'));
for (const f of fs.readdirSync(path.join(leaflet, 'images'))) {
  salin(path.join(leaflet, 'images', f), path.join(vendor, 'leaflet', 'images', f));
}

// Pembuat QR (halaman guru) dan pembaca QR (halaman murid)
salin(path.join(paket('qrcodejs'), 'qrcode.min.js'), path.join(vendor, 'qrcode', 'qrcode.min.js'));
salin(path.join(paket('jsqr'), 'dist', 'jsQR.js'), path.join(vendor, 'jsqr', 'jsQR.js'));

const ukuran = (d) => fs.readdirSync(d, { recursive: true, withFileTypes: true })
  .filter((e) => e.isFile()).reduce((t, e) => t + fs.statSync(path.join(e.parentPath ?? e.path, e.name)).size, 0);
console.log(`Selesai. app.css ${(fs.statSync(path.join(web, 'app.css')).size / 1024).toFixed(0)} KB, vendor ${(ukuran(vendor) / 1024).toFixed(0)} KB`);
