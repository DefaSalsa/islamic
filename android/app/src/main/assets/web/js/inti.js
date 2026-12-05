// Inti aplikasi: pemanggil API, router (hash), kerangka halaman (header + menu + footer), tema, dan helper bersama.
// File halaman di js/halaman/ cukup memanggil Rute.daftar(...). Lihat PANDUAN-HALAMAN.md untuk cara pakainya.
'use strict';

(function () {
  const Konfigurasi = { judul: 'Islamic MAN Keerom', logo: 'img/logo.png' };

  // ===== Util tampilan =====
  function esc(s) {
    return String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  }
  class Mentah { constructor(s) { this.s = s; } toString() { return this.s; } }
  const mentah = s => new Mentah(String(s));
  // Nilai yang disisipkan ke html`` otomatis di-escape, kecuali sudah Mentah (hasil html`` lain). Array digabung.
  function gabung(v) {
    if (v instanceof Mentah) return v.s;
    if (Array.isArray(v)) return v.map(gabung).join('');
    if (v === null || v === undefined || v === false || v === true) return '';
    return esc(v);
  }
  function html(strings, ...vals) {
    let out = '';
    strings.forEach((s, i) => { out += s; if (i < vals.length) out += gabung(vals[i]); });
    return new Mentah(out);
  }
  const rupiah = n => 'Rp ' + Number(n || 0).toLocaleString('id-ID');

  // ===== API =====
  class GalatApi extends Error {
    constructor(pesan, kode = 0) { super(pesan); this.pesan = pesan; this.kode = kode; }
  }
  // Halaman ada di <BACKEND_URL>/app/, jadi api.php dan uploads/ ada satu tingkat di atasnya
  const URL_API = new URL('../api.php', location.href).href;
  const URL_DASAR = new URL('../', location.href).href;
  const fotoUrl = jalur => URL_DASAR + String(jalur || '').replace(/^\/+/, '');

  const ambilToken = () => { try { return localStorage.getItem('token') || ''; } catch (e) { return ''; } };
  const simpanToken = t => { try { t ? localStorage.setItem('token', t) : localStorage.removeItem('token'); } catch (e) {} };

  function panggil(aksi, data) {
    const kepala = { 'X-Token': ambilToken() };
    let badan;
    if (data instanceof FormData) { data.set('aksi', aksi); badan = data; }
    else { kepala['Content-Type'] = 'application/json'; badan = JSON.stringify({ ...data, aksi }); }
    return fetch(URL_API, { method: 'POST', headers: kepala, body: badan, cache: 'no-store' });
  }

  // Hosting gratis kadang memberi halaman tantangan JavaScript (cookie __test) sebelum permintaan pertama.
  // Dibuka sekali di iframe tersembunyi supaya browser menyelesaikannya, lalu permintaan diulang.
  const tampakTantangan = teks => /<html/i.test(teks) && /__test|slowAES|aes\.js/i.test(teks);
  let tantangan = null;
  function selesaikanTantangan() {
    if (!tantangan) {
      tantangan = new Promise(selesai => {
        const f = document.createElement('iframe');
        f.style.display = 'none';
        f.src = URL_API;
        const tutup = () => { f.remove(); tantangan = null; selesai(); };
        f.onload = () => setTimeout(tutup, 1800);
        setTimeout(() => { if (f.isConnected) tutup(); }, 9000);
        document.body.appendChild(f);
      });
    }
    return tantangan;
  }

  // Cache baca: kalau opsi.simpan true, jawaban terakhir yang berhasil disimpan di HP dan dipakai saat tidak ada koneksi.
  function kunciCache(aksi, data) {
    if (data instanceof FormData) return null;
    return 'cache:' + (Aplikasi.akun ? Aplikasi.akun.id : 0) + ':' + aksi + ':' + JSON.stringify(data);
  }
  function bacaCache(kunci) { try { const t = localStorage.getItem(kunci); return t ? JSON.parse(t) : null; } catch (e) { return null; } }
  function tulisCache(kunci, nilai) {
    try { const t = JSON.stringify({ waktu: Date.now(), nilai }); if (t.length < 400000) localStorage.setItem(kunci, t); } catch (e) {}
  }

  async function api(aksi, data = {}, opsi = {}) {
    let resp;
    for (let coba = 0; coba < 2; coba++) {
      try { resp = await panggil(aksi, data); }
      catch (e) {
        const kunci = opsi.simpan ? kunciCache(aksi, data) : null;
        const ada = kunci ? bacaCache(kunci) : null;
        if (ada) { Aplikasi.dariCache = ada.waktu; return { ...ada.nilai, dariCache: true }; }
        throw new GalatApi('Tidak ada koneksi ke server. Periksa internet lalu coba lagi.', 0);
      }
      if (!(resp.headers.get('content-type') || '').includes('json')) {
        const teks = await resp.clone().text();
        if (coba === 0 && tampakTantangan(teks)) { await selesaikanTantangan(); continue; }
        throw new GalatApi('Jawaban server tidak dikenal (kode ' + resp.status + ').', resp.status);
      }
      break;
    }
    const j = await resp.json();
    if (resp.status === 401 && aksi !== 'masuk') { Aplikasi.sesiHabis(); throw new GalatApi(j.pesan || 'Sesi berakhir', 401); }
    if (!j.ok) throw new GalatApi(j.pesan || 'Terjadi kesalahan', resp.status);
    if (opsi.simpan) { const k = kunciCache(aksi, data); if (k) tulisCache(k, j); }
    return j;
  }

  // Unduh berkas hasil aksi API (XLSX, CSV). Di APK disimpan lewat jembatan Android; di browser lewat tautan unduh.
  function blobKeBase64(blob) {
    return new Promise((ok, gagal) => {
      const r = new FileReader();
      r.onload = () => ok(String(r.result).split(',')[1] || '');
      r.onerror = gagal;
      r.readAsDataURL(blob);
    });
  }
  async function unduh(aksi, data = {}, namaDefault = 'berkas') {
    let resp;
    try { resp = await panggil(aksi, data); } catch (e) { throw new GalatApi('Tidak ada koneksi ke server.', 0); }
    if ((resp.headers.get('content-type') || '').includes('json')) {
      const j = await resp.json();
      throw new GalatApi(j.pesan || 'Gagal mengunduh', resp.status);
    }
    const cd = resp.headers.get('content-disposition') || '';
    const m = /filename\*?=(?:UTF-8'')?"?([^";]+)"?/i.exec(cd);
    const nama = m ? decodeURIComponent(m[1]) : namaDefault;
    const blob = await resp.blob();
    if (window.Android && typeof window.Android.simpanBerkas === 'function') {
      window.Android.simpanBerkas(await blobKeBase64(blob), nama, blob.type || 'application/octet-stream');
    } else {
      const a = document.createElement('a');
      a.href = URL.createObjectURL(blob);
      a.download = nama;
      document.body.appendChild(a);
      a.click();
      setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 1000);
    }
    return nama;
  }

  // GPS: janji berisi {lat, lng, akurasi}
  function lokasi(opsi = {}) {
    return new Promise((ok, gagal) => {
      if (!navigator.geolocation) return gagal(new GalatApi('GPS tidak tersedia di perangkat ini.'));
      navigator.geolocation.getCurrentPosition(
        p => ok({ lat: p.coords.latitude, lng: p.coords.longitude, akurasi: p.coords.accuracy }),
        e => gagal(new GalatApi(e.code === 1 ? 'Izin lokasi ditolak. Aktifkan izin lokasi lalu coba lagi.' : 'Lokasi belum didapat. Coba lagi di tempat terbuka.')),
        { enableHighAccuracy: true, timeout: 20000, maximumAge: 0, ...opsi }
      );
    });
  }

  // Muat CSS atau JS tambahan sekali saja (Leaflet, qrcodejs, jsQR)
  const sudahMuat = new Set();
  function muatAset(url) {
    if (sudahMuat.has(url)) return Promise.resolve();
    sudahMuat.add(url);
    return new Promise(selesai => {
      const el = /\.css(\?|$)/.test(url)
        ? Object.assign(document.createElement('link'), { rel: 'stylesheet', href: url })
        : Object.assign(document.createElement('script'), { src: url });
      el.onload = el.onerror = () => selesai();
      document.head.appendChild(el);
    });
  }

  // ===== Menu =====
  const MENU_MURID = [
    ['beranda', '#/beranda', 'fa-house', 'Beranda'],
    ['scan', '#/scan', 'fa-qrcode', 'Scan QR'],
    ['lacak', '#/lacak', 'fa-map-location-dot', 'Lacak'],
    ['ramadhan', '#/ramadhan', 'fa-moon', 'Ramadhan'],
    ['takjil', '#/takjil', 'fa-bowl-food', 'Takjil'],
    ['riwayat', '#/kunjungan', 'fa-clock-rotate-left', 'Kunjungan'],
  ];
  const MENU_GURU = [
    ['ringkasan', '#/dashboard', 'fa-gauge', 'Dashboard'],
    ['rumah', '#/rumah', 'fa-map-location-dot', 'Rumah'],
    ['riwayat', '#/riwayat', 'fa-clock-rotate-left', 'Kunjungan'],
    ['takjil', '#/takjil', 'fa-bowl-food', 'Takjil'],
  ];
  const MENU_ADMIN = [
    ['guru', '#/atur/guru', 'fa-user-tie', 'Guru'],
    ['murid', '#/atur/murid', 'fa-user-graduate', 'Murid'],
    ['rekap', '#/rekap', 'fa-table-list', 'Rekap'],
  ];
  function menuUntuk(akun) {
    if (!akun) return [];
    if (akun.role === 'murid') return MENU_MURID;
    return akun.admin ? MENU_GURU.concat(MENU_ADMIN) : MENU_GURU;
  }
  const berandaUntuk = akun => (akun && akun.role === 'guru') ? '/dashboard' : '/beranda';

  // ===== Kerangka halaman =====
  function logoHtml() {
    return html`<img src="${Konfigurasi.logo}" alt="" data-logo class="h-9 w-9 shrink-0 rounded-xl object-contain">`;
  }
  function logoIkon() {
    const s = document.createElement('span');
    s.className = 'flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-teal-600 text-white dark:bg-teal-500 dark:text-black';
    s.innerHTML = '<i class="fa-solid fa-house-user"></i>';
    return s;
  }

  function bangunKerangka() {
    const app = document.getElementById('app');
    app.innerHTML = `
<header class="sticky top-0 z-40 border-b border-teal-100 dark:border-teal-900 bg-white dark:bg-black">
  <div class="mx-auto flex h-16 items-center gap-3 px-5 md:px-10">
    <a href="#/" class="flex shrink-0 items-center gap-2 text-lg font-extrabold text-teal-700 dark:text-teal-400">${logoHtml().s}<span class="hidden md:inline">${esc(Konfigurasi.judul)}</span></a>
    <div class="hidden flex-1 md:block"></div>
    <div id="menuHeader" class="contents"></div>
    <div id="infoAkun" class="min-w-0 flex-1 text-right leading-snug md:flex-none"></div>
    <button id="tombolKeluar" type="button" title="Keluar" aria-label="Keluar" class="btn-press hidden shrink-0 items-center gap-2 rounded-lg text-sm font-semibold text-zinc-600 hover:bg-zinc-100 dark:text-zinc-300 dark:hover:bg-zinc-900"><i class="fa-solid fa-right-from-bracket"></i><span>Keluar</span></button>
    <a id="tautanMasuk" href="#/login" title="Masuk" aria-label="Masuk" class="hidden shrink-0 items-center gap-2 rounded-lg px-2.5 py-2 text-sm font-semibold text-teal-700 hover:bg-teal-50 dark:text-teal-300 dark:hover:bg-teal-950 md:px-3"><i class="fa-solid fa-right-to-bracket"></i><span class="hidden md:inline">Masuk</span></a>
    <div class="relative shrink-0">
      <button id="themeToggle" type="button" aria-label="Pengaturan tema" aria-haspopup="true" aria-expanded="false" aria-controls="panelTema" class="flex h-10 w-10 items-center justify-center rounded-lg border border-teal-200 text-teal-700 hover:bg-teal-50 dark:border-teal-800 dark:text-teal-400 dark:hover:bg-zinc-900">
        <i class="fa-solid fa-moon dark:hidden"></i><i class="fa-solid fa-sun hidden dark:inline"></i>
      </button>
      <div id="panelTema" role="dialog" aria-label="Pengaturan tema" class="absolute right-0 top-12 z-50 w-72 rounded-2xl border border-teal-100 bg-white p-4 shadow-xl dark:border-teal-900 dark:bg-zinc-950">
        <p class="mb-2 text-xs font-bold uppercase tracking-wide text-zinc-500 dark:text-zinc-400">Mode</p>
        <div class="relative grid grid-cols-2 rounded-xl bg-zinc-100 p-1 text-sm font-semibold dark:bg-zinc-900">
          <span id="geserMode" class="absolute inset-y-1 left-1 w-[calc(50%-4px)] rounded-lg bg-white shadow transition-transform duration-300 dark:bg-zinc-800"></span>
          <button type="button" data-mode="terang" class="relative z-10 flex items-center justify-center gap-2 py-2"><i class="fa-solid fa-sun"></i>Terang</button>
          <button type="button" data-mode="gelap" class="relative z-10 flex items-center justify-center gap-2 py-2"><i class="fa-solid fa-moon"></i>Gelap</button>
        </div>
        <p class="mb-3 mt-4 text-xs font-bold uppercase tracking-wide text-zinc-500 dark:text-zinc-400">Warna aksen</p>
        <div id="gridAksen" class="grid grid-cols-6 gap-2.5 p-1"></div>
        <button id="aksenBawaan" type="button" class="mt-3 hidden text-xs font-semibold text-teal-700 hover:underline dark:text-teal-400">Kembalikan bawaan</button>
      </div>
    </div>
  </div>
</header>
<div id="wadahMenu"></div>
<main id="isiHalaman" class="${KELAS_ISI}"></main>
<footer id="kaki" class="border-t border-teal-100 py-6 text-center text-sm text-zinc-500 dark:border-teal-900 dark:text-zinc-400">&copy; ${new Date().getFullYear()} DS Tech &middot; Dibuat di Laptop Kentang RAM 4 GB</footer>`;
    const logo = app.querySelector('[data-logo]');
    if (logo) logo.addEventListener('error', () => logo.replaceWith(logoIkon()));
    document.getElementById('tombolKeluar').addEventListener('click', () => Aplikasi.keluar());
    pasangPanelTema();
    pasangFormHp();
    posisiPeringatan();
  }

  // Panel tema: mode terang/gelap dan warna aksen
  function pasangPanelTema() {
    const root = document.documentElement;
    const tombol = document.getElementById('themeToggle');
    const panel = document.getElementById('panelTema');
    const grid = document.getElementById('gridAksen');
    const bawaan = document.getElementById('aksenBawaan');
    const geser = document.getElementById('geserMode');
    const tombolMode = panel.querySelectorAll('[data-mode]');
    const kurangGerak = matchMedia('(prefers-reduced-motion: reduce)').matches;
    const AKSEN = window.AKSEN;
    let pilihan = null, waktu = null;
    try { pilihan = localStorage.getItem('aksen'); } catch (e) {}
    if (!AKSEN.palet[pilihan]) pilihan = null;
    const judul = n => n.charAt(0).toUpperCase() + n.slice(1);
    const warnaCentang = hex => {
      const r = parseInt(hex.slice(1, 3), 16), g = parseInt(hex.slice(3, 5), 16), b = parseInt(hex.slice(5, 7), 16);
      return (0.299 * r + 0.587 * g + 0.114 * b) > 160 ? '#000' : '#fff';
    };
    Object.keys(AKSEN.palet).forEach((nama, i) => {
      const hex = AKSEN.palet[nama][500];
      const k = document.createElement('button');
      k.type = 'button'; k.dataset.aksen = nama; k.title = judul(nama); k.setAttribute('aria-label', judul(nama));
      k.className = 'kotak-aksen flex h-8 w-8 items-center justify-center rounded-full text-xs';
      k.style.cssText = '--c:' + hex + ';--i:' + i + ';background:' + hex + ';color:' + warnaCentang(hex);
      k.innerHTML = '<i class="fa-solid fa-check centang"></i>';
      grid.appendChild(k);
    });
    function tampilkan() {
      const gelap = root.classList.contains('dark');
      const aktif = pilihan || (gelap ? AKSEN.gelap : AKSEN.terang);
      grid.querySelectorAll('.kotak-aksen').forEach(k => k.setAttribute('aria-pressed', k.dataset.aksen === aktif ? 'true' : 'false'));
      bawaan.classList.toggle('hidden', !pilihan);
      geser.classList.toggle('translate-x-full', gelap);
      tombolMode.forEach(t => {
        const on = (t.dataset.mode === 'gelap') === gelap;
        t.classList.toggle('text-teal-700', on); t.classList.toggle('dark:text-teal-300', on);
        t.classList.toggle('text-zinc-500', !on); t.classList.toggle('dark:text-zinc-400', !on);
      });
    }
    function animasi() {
      if (kurangGerak) return;
      root.classList.add('ganti-tema');
      clearTimeout(waktu);
      waktu = setTimeout(() => root.classList.remove('ganti-tema'), 450);
    }
    function aturMode(gelap) {
      animasi();
      root.classList.toggle('dark', gelap);
      try { localStorage.setItem('theme', gelap ? 'dark' : 'light'); } catch (e) {}
      window.terapkanAksen(pilihan);
      tampilkan();
    }
    function aturAksen(nama) {
      animasi();
      pilihan = nama;
      try { if (nama) localStorage.setItem('aksen', nama); else localStorage.removeItem('aksen'); } catch (e) {}
      window.terapkanAksen(nama);
      tampilkan();
    }
    const buka = ya => { panel.classList.toggle('buka', ya); tombol.setAttribute('aria-expanded', ya ? 'true' : 'false'); };
    tombol.addEventListener('click', () => buka(!panel.classList.contains('buka')));
    tombolMode.forEach(t => t.addEventListener('click', () => aturMode(t.dataset.mode === 'gelap')));
    grid.addEventListener('click', e => { const k = e.target.closest('.kotak-aksen'); if (k) aturAksen(k.dataset.aksen); });
    bawaan.addEventListener('click', () => aturAksen(null));
    document.addEventListener('click', e => { if (!panel.contains(e.target) && !tombol.contains(e.target)) buka(false); });
    document.addEventListener('keydown', e => { if (e.key === 'Escape') buka(false); });
    tampilkan();
  }

  // Form di HP tampil sebagai satu halaman: tombol [data-buka-form=ID] membuka, [data-tutup-form] menutup
  function pasangFormHp() {
    if (window.formHpAktif) return;
    window.formHpAktif = true;
    const kurva = 'cubic-bezier(.2,.8,.2,1)';
    const kurang = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
    let yAsal = 0;
    function bukaForm(f) {
      yAsal = window.scrollY;
      f.classList.add('buka');
      window.scrollTo({ top: 0, behavior: 'instant' });
      if (!kurang()) f.animate([{ opacity: 0, transform: 'translateX(40px)' }, { opacity: 1, transform: 'none' }], { duration: 320, easing: kurva });
    }
    function tutupForm(f) {
      const selesai = () => {
        f.classList.remove('buka');
        window.scrollTo({ top: yAsal, behavior: 'instant' });
        if (!kurang()) document.getElementById('isiHalaman').animate([{ opacity: 0, transform: 'translateX(-40px)' }, { opacity: 1, transform: 'none' }], { duration: 320, easing: kurva });
      };
      if (kurang()) { selesai(); return; }
      const a = f.animate([{ opacity: 1, transform: 'none' }, { opacity: 0, transform: 'translateX(40px)' }], { duration: 200, easing: 'ease-in', fill: 'forwards' });
      a.onfinish = () => { selesai(); a.cancel(); };
    }
    document.addEventListener('click', e => {
      const b = e.target.closest('[data-buka-form]');
      if (b) { const f = document.getElementById(b.dataset.bukaForm); if (f) bukaForm(f); return; }
      if (e.target.closest('[data-tutup-form]')) { const f = e.target.closest('.form-hp'); if (f) tutupForm(f); }
    });
    document.addEventListener('keydown', e => {
      if (e.key !== 'Escape') return;
      const f = document.querySelector('.form-hp.buka');
      if (f && window.innerWidth < 768) tutupForm(f);
    });
  }

  // Jarak pesan dari atas = tepi bawah header (dan menu admin di laptop)
  function posisiPeringatan() {
    const atur = () => {
      const header = document.querySelector('header');
      const menu = document.getElementById('menuBar');
      let bawah = header ? header.getBoundingClientRect().bottom : 64;
      if (menu && getComputedStyle(menu).display !== 'none') bawah = Math.max(bawah, menu.getBoundingClientRect().bottom);
      document.documentElement.style.setProperty('--atas-peringatan', (bawah + 8) + 'px');
    };
    atur();
    addEventListener('load', atur);
    addEventListener('resize', atur);
    window.aturAtasPeringatan = atur;
  }

  const AKTIF = 'bg-teal-600 text-white dark:bg-teal-500 dark:text-black';
  const BIASA = 'text-teal-700 hover:bg-teal-50 dark:text-teal-300 dark:hover:bg-teal-950';
  const BIASA_KAPSUL = 'text-zinc-600 dark:text-zinc-300';
  const setKelas = (a, on, biasa) => {
    AKTIF.split(' ').forEach(c => a.classList.toggle(c, on));
    biasa.split(' ').forEach(c => a.classList.toggle(c, !on));
  };

  let menuTerpasang = '';
  function pasangMenu(akun, aktif) {
    const wadah = document.getElementById('wadahMenu');
    const menu = akun ? menuUntuk(akun) : [];
    const murid = !!akun && akun.role === 'murid';
    const pengelola = !!akun; // semua peran (murid, guru, admin) memakai tampilan admin
    const el = id => document.getElementById(id);

    // Info akun dan tombol di header
    const kelas = murid && akun.kelas ? ` <span class="font-semibold text-teal-700 dark:text-teal-400">· Kelas ${esc(akun.kelas)}</span>` : '';
    el('infoAkun').innerHTML = akun ? `
      <div class="md:hidden"><p class="break-words text-sm font-bold">${esc(akun.nama || akun.username)}</p>${murid && akun.kelas ? `<p class="break-words text-xs text-zinc-500 dark:text-zinc-400">Kelas ${esc(akun.kelas)}</p>` : ''}</div>
      <p class="hidden text-sm text-zinc-500 dark:text-zinc-400 md:block"><i class="fa-solid fa-user-circle mr-1"></i>${esc(akun.nama || akun.username)}${kelas}</p>` : '';
    const keluar = el('tombolKeluar');
    keluar.className = 'btn-press shrink-0 items-center gap-2 rounded-lg text-sm font-semibold text-zinc-600 hover:bg-zinc-100 dark:text-zinc-300 dark:hover:bg-zinc-900 ' +
      (!akun ? 'hidden' : pengelola ? 'flex h-10 w-10 justify-center md:h-auto md:w-auto md:px-3 md:py-2' : 'hidden px-3 py-2 md:flex');
    keluar.querySelector('span').className = pengelola ? 'hidden md:inline' : '';
    el('tautanMasuk').className = 'shrink-0 items-center gap-2 rounded-lg px-2.5 py-2 text-sm font-semibold text-teal-700 hover:bg-teal-50 dark:text-teal-300 dark:hover:bg-teal-950 md:px-3 ' + (akun ? 'hidden' : 'flex');
    if (!akun) { el('infoAkun').innerHTML = ''; el('infoAkun').className = 'flex-1'; } else { el('infoAkun').className = 'min-w-0 flex-1 text-right leading-snug md:flex-none'; }

    const kaki = el('kaki');
    kaki.classList.toggle('pb-28', pengelola);
    kaki.classList.toggle('md:pb-6', pengelola);

    const tanda = akun ? akun.role + (akun.admin ? '+admin' : '') : '';
    if (!akun) { wadah.innerHTML = ''; el('menuHeader').innerHTML = ''; }
    if (akun && tanda !== menuTerpasang) {
      menuTerpasang = tanda;
      // Semua peran: bar menu (laptop) dan kapsul (HP)
      el('menuHeader').innerHTML = '';
      wadah.innerHTML = pengelola ? `
<div id="menuBar" class="sticky top-16 z-30 hidden border-b border-teal-100 bg-white dark:border-teal-900 dark:bg-black md:block">
  <nav aria-label="Menu" class="mx-auto flex items-center gap-1 overflow-x-auto whitespace-nowrap px-5 py-2 text-sm font-semibold md:px-10">
    ${menu.map(([k, href, ikon, nama]) => `<a data-menu="${k}" href="${href}" class="inline-flex shrink-0 items-center gap-2 rounded-lg px-3 py-2 transition-colors"><i class="fa-solid ${ikon}"></i>${esc(nama)}</a>`).join('')}
  </nav>
</div>
<nav id="menuKapsul" aria-label="Menu" class="fixed bottom-4 left-1/2 z-40 max-w-[calc(100vw-1.5rem)] -translate-x-1/2 overflow-hidden rounded-full border border-teal-100 bg-white/20 shadow-xl backdrop-blur-xl dark:border-teal-900 dark:bg-zinc-900/20 md:hidden">
  <div id="isiKapsul" class="no-scrollbar flex items-center gap-1 overflow-x-auto px-4 py-1.5">
    ${menu.map(([k, href, ikon, nama]) => `<a data-menu="${k}" href="${href}" class="flex min-w-[64px] shrink-0 flex-col items-center justify-center gap-0.5 rounded-full px-2.5 py-1.5 text-[10px] font-semibold leading-tight transition-colors duration-300"><i class="fa-solid ${ikon} text-base"></i><span class="whitespace-nowrap">${esc(nama)}</span></a>`).join('')}
  </div>
</nav>` : '';
      const isiKapsul = el('isiKapsul');
      if (isiKapsul) {
        const pudar = () => {
          const kiri = isiKapsul.scrollLeft > 4, kanan = isiKapsul.scrollLeft + isiKapsul.clientWidth < isiKapsul.scrollWidth - 4;
          const m = 'linear-gradient(to right, ' + (kiri ? 'transparent 0, #000 24px' : '#000 0') + ', ' + (kanan ? '#000 calc(100% - 24px), transparent 100%' : '#000 100%') + ')';
          isiKapsul.style.maskImage = m; isiKapsul.style.webkitMaskImage = m;
        };
        isiKapsul.addEventListener('scroll', pudar, { passive: true });
        addEventListener('resize', pudar);
        pudar();
      }
    }
    // Tandai menu aktif
    document.querySelectorAll('#menuBar [data-menu]').forEach(a => setKelas(a, a.dataset.menu === aktif, BIASA));
    document.querySelectorAll('#isiKapsul [data-menu]').forEach(a => setKelas(a, a.dataset.menu === aktif, BIASA_KAPSUL));
    const kapsulAktif = document.querySelector('#isiKapsul a.bg-teal-600');
    const ik = el('isiKapsul');
    if (kapsulAktif && ik) {
      const selisih = kapsulAktif.getBoundingClientRect().left - ik.getBoundingClientRect().left;
      ik.scrollTo({ left: Math.max(0, ik.scrollLeft + selisih - (ik.clientWidth - kapsulAktif.offsetWidth) / 2), behavior: 'smooth' });
    }
    if (window.aturAtasPeringatan) window.aturAtasPeringatan();
  }

  // ===== Router =====
  const daftarRute = [];
  const Rute = {
    // pola: '/takjil/:id'. def: { peran?, publik?, menu?, judul?, kelas?, render(ctx), mulai?(ctx) }
    daftar(pola, def) {
      const nama = [];
      const re = new RegExp('^' + pola.replace(/:([a-zA-Z_]+)/g, (_, n) => { nama.push(n); return '([^/]+)'; }) + '/?$');
      daftarRute.push({ pola, re, nama, def });
    },
  };
  const KELAS_ISI = 'mx-auto w-full flex-1 space-y-6 overflow-x-clip px-5 py-8 md:px-10';

  function uraiHash() {
    const h = location.hash.replace(/^#/, '') || '/';
    const [jalur, qs] = h.split('?');
    return { jalur: decodeURI(jalur), query: Object.fromEntries(new URLSearchParams(qs || '')) };
  }
  function cocokkan(jalur) {
    for (const r of daftarRute) {
      const m = r.re.exec(jalur);
      if (m) { const param = {}; r.nama.forEach((n, i) => { param[n] = decodeURIComponent(m[i + 1]); }); return { r, param }; }
    }
    return null;
  }
  function peranBoleh(akun, peran) {
    if (!peran) return true;
    if (peran.includes('admin')) return akun.role === 'guru' && akun.admin;
    return peran.includes(akun.role);
  }

  let nomorNavigasi = 0;
  let pembersih = [];
  function bersihkanHalaman() {
    const p = pembersih; pembersih = [];
    p.forEach(f => { try { f(); } catch (e) {} });
  }

  function animasiMasuk(isi, arah) {
    if (!isi.animate || matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    [...isi.children].forEach((el, i) => {
      el.animate([
        { transform: 'translateX(' + (arah * 60) + 'px)', opacity: 0, offset: 0, easing: 'cubic-bezier(.2,.8,.3,1)' },
        { transform: 'translateX(' + (arah * -6) + 'px)', opacity: 1, offset: 0.7, easing: 'cubic-bezier(.45,0,.55,1)' },
        { transform: 'translateX(0)', opacity: 1, offset: 1 },
      ], { duration: 420, delay: Math.min(i, 10) * 45, fill: 'backwards' });
    });
  }

  function formKirim(akar, pilih, fn) {
    const f = typeof pilih === 'string' ? akar.querySelector(pilih) : pilih;
    if (!f) return;
    f.addEventListener('submit', async e => {
      e.preventDefault();
      if (f.dataset.sibuk) return;
      f.dataset.sibuk = '1';
      const tombol = [...f.querySelectorAll('button[type=submit], button:not([type])')];
      tombol.forEach(b => { b.disabled = true; });
      tampilGalat(f, '');
      try { await fn(new FormData(f), f); }
      catch (err) { tampilGalat(f, err.pesan || err.message || 'Terjadi kesalahan'); }
      finally { delete f.dataset.sibuk; tombol.forEach(b => { b.disabled = false; }); }
    });
  }
  function tampilGalat(f, pesan) {
    let el = f.querySelector('[data-galat]');
    if (!el) { el = document.createElement('div'); el.setAttribute('data-galat', ''); f.prepend(el); }
    el.className = pesan ? 'anim-shake mb-4 rounded-xl bg-red-50 px-4 py-3 text-sm font-semibold text-red-700 dark:bg-red-950/40 dark:text-red-300' : 'hidden';
    el.textContent = pesan;
  }

  function kartuGalat(pesan, bisaUlang) {
    return html`<div class="rounded-2xl border border-red-200 bg-red-50 p-6 text-center dark:border-red-900 dark:bg-red-950/40">
      <i class="fa-solid fa-triangle-exclamation text-2xl text-red-600 dark:text-red-300"></i>
      <p class="mt-2 font-semibold text-red-700 dark:text-red-300">${pesan}</p>
      ${bisaUlang ? html`<button type="button" data-ulangi class="btn-press mt-4 rounded-xl bg-teal-600 px-5 py-2 font-bold text-white dark:bg-teal-500 dark:text-black"><i class="fa-solid fa-rotate-right"></i> Coba lagi</button>` : ''}
    </div>`.s;
  }

  let posisiRiwayat = 0, arahPaksa = 0, gantiBaru = false, indeksMenuSebelum = -1;
  async function arahkan(arah = 1) {
    const nomor = ++nomorNavigasi;
    bersihkanHalaman();
    Aplikasi.dariCache = 0;
    const { jalur, query } = uraiHash();
    if (jalur === '/') return Aplikasi.pergi(Aplikasi.akun || ambilToken() ? '/akun-awal' : '/login', true);

    const cocok = cocokkan(jalur);
    if (!cocok) { Aplikasi.pergi(Aplikasi.akun ? berandaUntuk(Aplikasi.akun) : '/login', true); return; }
    const def = cocok.r.def;

    // Autentikasi dan peran
    if (!def.publik) {
      if (!ambilToken()) return Aplikasi.pergi('/login', true);
      if (!Aplikasi.akun) {
        try { Aplikasi.akun = (await api('saya')).akun; }
        catch (e) { if (nomor !== nomorNavigasi) return; if (e.kode === 401) return; kerangkaSaja(); tampilIsi(kartuGalat(e.pesan, true), KELAS_ISI, true); return; }
        if (nomor !== nomorNavigasi) return;
      }
      if (!peranBoleh(Aplikasi.akun, def.peran)) return Aplikasi.pergi(berandaUntuk(Aplikasi.akun), true);
    } else if (def.publik && Aplikasi.akun && jalur === '/login') {
      return Aplikasi.pergi(berandaUntuk(Aplikasi.akun), true);
    }

    kerangkaSaja();
    pasangMenu(def.publik ? null : Aplikasi.akun, def.menu || '');
    document.title = (def.judul ? def.judul + ' · ' : '') + Konfigurasi.judul;

    const isi = tampilIsi('<div class="py-16 text-center text-teal-600 dark:text-teal-400"><i class="fa-solid fa-circle-notch fa-spin text-2xl"></i></div>', def.kelas || KELAS_ISI);
    const ctx = {
      param: cocok.param, query, akun: Aplikasi.akun, isi,
      html, esc, mentah, rupiah, api, unduh, lokasi, fotoUrl, muat: muatAset,
      info: Aplikasi.info, pergi: Aplikasi.pergi,
      // Pasang pendengar peristiwa pada elemen di dalam halaman (delegasi). selektor boleh kosong untuk seluruh halaman.
      pada(jenis, selektor, fn) {
        isi.addEventListener(jenis, e => {
          const target = selektor ? e.target.closest(selektor) : e.target;
          if (target && isi.contains(target)) fn(e, target);
        });
      },
      form(pilih, fn) { formKirim(isi, pilih, fn); },
      // Daftarkan fungsi pembersih (timer, kamera, peta) yang dijalankan saat pindah halaman
      bersih(fn) { pembersih.push(fn); },
      segarkan() { return arahkan(1); },
      aktif() { return nomor === nomorNavigasi; },
    };
    try {
      const hasil = await def.render(ctx);
      if (nomor !== nomorNavigasi) return;
      isi.innerHTML = hasil instanceof Mentah ? hasil.s : String(hasil ?? '');
      if (Aplikasi.dariCache) {
        const b = document.createElement('div');
        b.className = 'rounded-xl border border-amber-200 bg-amber-50 px-4 py-2 text-sm text-amber-800 dark:border-amber-900 dark:bg-amber-950/40 dark:text-amber-300';
        b.innerHTML = '<i class="fa-solid fa-wifi"></i> Tidak ada koneksi. Menampilkan data terakhir yang tersimpan.';
        isi.prepend(b);
      }
      isi.querySelectorAll('[data-ulangi]').forEach(t => t.addEventListener('click', () => arahkan(1)));
      if (def.mulai) await def.mulai(ctx);
      if (nomor !== nomorNavigasi) return;
      window.scrollTo(0, 0);
      // Pindah ke menu yang lebih kiri juga menggeser ke kiri
      const idxMenu = def.menu && Aplikasi.akun ? menuUntuk(Aplikasi.akun).findIndex(m => m[0] === def.menu) : -1;
      let arahAkhir = arah;
      if (arahAkhir === 1 && idxMenu !== -1 && indeksMenuSebelum !== -1 && idxMenu < indeksMenuSebelum) arahAkhir = -1;
      indeksMenuSebelum = idxMenu;
      animasiMasuk(isi, arahAkhir);
    } catch (e) {
      if (nomor !== nomorNavigasi) return;
      if (e instanceof GalatApi && e.kode === 401) return;
      console.error(e);
      isi.innerHTML = kartuGalat(e instanceof GalatApi ? e.pesan : 'Terjadi kesalahan: ' + (e.message || e), true);
      isi.querySelectorAll('[data-ulangi]').forEach(t => t.addEventListener('click', () => arahkan(1)));
    }
  }

  function kerangkaSaja() { if (!document.getElementById('isiHalaman')) bangunKerangka(); }
  // Ganti elemen main dengan yang baru supaya semua pendengar peristiwa halaman lama ikut hilang
  function tampilIsi(isiHtml, kelas, tanpaBaru) {
    const lama = document.getElementById('isiHalaman');
    const baru = document.createElement('main');
    baru.id = 'isiHalaman';
    baru.className = kelas;
    baru.innerHTML = isiHtml;
    lama.replaceWith(baru);
    if (tanpaBaru) baru.querySelectorAll('[data-ulangi]').forEach(t => t.addEventListener('click', () => arahkan(1)));
    return baru;
  }

  // ===== Objek aplikasi =====
  const Aplikasi = {
    akun: null,
    dariCache: 0,
    Konfigurasi,

    mulai() {
      bangunKerangka();
      try { history.replaceState({ i: 0 }, ''); } catch (e) {}
      window.addEventListener('hashchange', () => {
        // Arah animasi dari riwayat: mundur (tombol kembali) ke kiri, maju ke kanan
        const st = history.state;
        let a = 1;
        if (st && typeof st.i === 'number') { a = st.i < posisiRiwayat ? -1 : 1; posisiRiwayat = st.i; }
        else {
          if (!gantiBaru) posisiRiwayat++;
          try { history.replaceState({ i: posisiRiwayat }, ''); } catch (e) {}
        }
        gantiBaru = false;
        if (arahPaksa) { a = arahPaksa; arahPaksa = 0; }
        arahkan(a);
      });
      // Tautan "Kembali" (teks atau panah kiri) selalu menggeser ke kiri
      document.addEventListener('click', e => {
        const a = e.target.closest && e.target.closest('a[href^="#/"]');
        if (a && (/kembali/i.test(a.textContent) || a.querySelector('.fa-arrow-left, .fa-chevron-left, .fa-angle-left'))) {
          arahPaksa = -1;
          setTimeout(() => { arahPaksa = 0; }, 300);
        }
      }, true);
      arahkan(1);
    },
    pergi(jalur, ganti) {
      const baru = '#' + jalur;
      if (ganti) { gantiBaru = true; location.replace(location.pathname + location.search + baru); }
      else if (location.hash === baru) arahkan(1);
      else location.hash = baru;
    },
    async masuk(username, password) {
      const j = await api('masuk', { username, password });
      simpanToken(j.token);
      Aplikasi.akun = j.akun;
      Aplikasi.pergi(berandaUntuk(j.akun), true);
    },
    async keluar() {
      try { await api('keluar'); } catch (e) {}
      Aplikasi.sesiHabis(true);
    },
    sesiHabis(sengaja) {
      simpanToken('');
      Aplikasi.akun = null;
      menuTerpasang = '';
      Aplikasi.pergi('/login' + (sengaja ? '' : '?habis=1'), true);
    },
    // Pesan seperti pesan flash: kotak di bawah header, hilang sendiri
    info(pesan, jenis) {
      const galat = jenis === 'galat';
      const el = document.createElement('div');
      el.className = 'anim-pop fixed left-1/2 z-50 w-[calc(100vw-2.5rem)] max-w-xl -translate-x-1/2 rounded-xl border px-4 py-3 text-sm font-semibold shadow-lg ' +
        (galat
          ? 'border-red-200 bg-red-50 text-red-700 dark:border-red-900 dark:bg-red-950/40 dark:text-red-300'
          : 'border-teal-200 bg-teal-50 text-teal-800 dark:border-teal-800 dark:bg-teal-950/50 dark:text-teal-300');
      el.style.top = 'var(--atas-peringatan, 5rem)';
      el.innerHTML = `<i class="fa-solid ${galat ? 'fa-circle-exclamation' : 'fa-circle-check'} mr-2"></i>${esc(pesan)}`;
      document.body.appendChild(el);
      setTimeout(() => el.remove(), 3500);
    },
  };

  // Rute bawaan: '/akun-awal' mengarahkan ke beranda sesuai peran
  Rute.daftar('/akun-awal', {
    render: async () => { const j = await api('saya'); Aplikasi.akun = j.akun; Aplikasi.pergi(berandaUntuk(j.akun), true); return ''; },
  });

  Object.assign(window, { Aplikasi, Rute, api, unduh, html, esc, mentah, rupiah, GalatApi, lokasi, fotoUrl, muatAset });
})();
