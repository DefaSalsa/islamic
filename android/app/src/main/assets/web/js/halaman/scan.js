// Scan QR guru (kamera + jsQR) lalu catat kunjungan dengan GPS.
Rute.daftar('/scan', {
  peran: ['murid'],
  menu: 'scan',
  judul: 'Scan QR',
  render: async (ctx) => ctx.html`
<style>
  .scan-wrap { position:relative; overflow:hidden; border-radius:1.75rem; }
  .scan-line { position:absolute; z-index:2; top:0; left:0; right:0; height:3px; will-change:transform; pointer-events:none; background:#14b8a6; animation: sweep 2.2s linear infinite; }
  @keyframes sweep { 0% { transform:translateY(0); opacity:0 } 10%,90% { opacity:1 } 100% { transform:translateY(var(--tinggi-bingkai, 300px)); opacity:0 } }
  .scan-corner { position:absolute; z-index:2; width:44px; height:44px; pointer-events:none; border:0 solid #14b8a6; transition:border-color .4s ease; }
  .scan-corner.tl { top:16px; left:16px; border-top-width:4px; border-left-width:4px; border-top-left-radius:28px; }
  .scan-corner.tr { top:16px; right:16px; border-top-width:4px; border-right-width:4px; border-top-right-radius:28px; }
  .scan-corner.bl { bottom:16px; left:16px; border-bottom-width:4px; border-left-width:4px; border-bottom-left-radius:28px; }
  .scan-corner.br { bottom:16px; right:16px; border-bottom-width:4px; border-right-width:4px; border-bottom-right-radius:28px; }
  .scan-ok .scan-corner { border-color:#22c55e; }
  .scan-ok .scan-line { display:none; }
</style>
  <div>
    <h1 class="text-3xl font-extrabold">Scan QR</h1>
    <p class="text-sm text-zinc-500 dark:text-zinc-400">Catat kunjungan ke rumah guru.</p>
  </div>

  <div class="grid items-start gap-6 md:grid-cols-2">
    <div class="space-y-4">
      <div id="bingkai" class="anim-zoom-in scan-wrap relative bg-black shadow-lg">
        <video id="video" class="relative z-0 block w-full" playsinline muted></video>
        <span class="scan-corner tl"></span><span class="scan-corner tr"></span>
        <span class="scan-corner bl"></span><span class="scan-corner br"></span>
        <span class="scan-line"></span>
      </div>
      <canvas id="canvas" class="hidden"></canvas>
    </div>

    <div class="space-y-4">
      <p id="petunjuk" class="anim-fade-up rounded-xl border border-teal-100 bg-white px-4 py-3 text-sm dark:border-teal-900 dark:bg-zinc-950">Arahkan kamera ke QR di rumah guru.</p>

      <section id="kartuKirim" class="hidden anim-slide-r space-y-4 rounded-2xl border border-teal-100 bg-white p-6 shadow-sm dark:border-teal-900 dark:bg-zinc-950">
        <p id="gps" class="text-sm text-zinc-500 dark:text-zinc-400"><i class="fa-solid fa-location-crosshairs"></i> Mengambil lokasi...</p>
        <button id="tombolKirim" disabled class="btn-press w-full rounded-xl bg-teal-600 py-2.5 font-bold text-white shadow hover:bg-teal-700 disabled:opacity-40 dark:bg-teal-500 dark:text-black dark:hover:bg-teal-400">Catat Kunjungan</button>
      </section>

      <p id="pesan" class="text-center text-sm"></p>
    </div>
  </div>`,
  mulai: async (ctx) => {
    const $ = (id) => ctx.isi.querySelector('#' + id);
    const video = $('video'), canvas = $('canvas'), bingkai = $('bingkai'), tombol = $('tombolKirim');
    const cv = canvas.getContext('2d', { willReadFrequently: true });
    const JEDA_PINDAI_MS = 500;      // jsQR dijalankan 2x per detik
    const LEBAR_PINDAI_MAKS = 640;   // frame diperkecil supaya ringan di HP
    let qrData = null, lokasi = null, frameTerakhir = 0, berhenti = false, aliran = null;

    ctx.bersih(() => { berhenti = true; if (aliran) aliran.getTracks().forEach(t => t.stop()); });

    function tampilPesan(teks, ok) {
      const el = $('pesan');
      el.textContent = teks;
      el.className = 'text-center text-sm font-medium ' + (ok ? 'text-teal-600 dark:text-teal-400' : 'text-red-600 dark:text-red-400');
      el.classList.remove('anim-pop', 'anim-shake');
      void el.offsetWidth;
      el.classList.add(ok ? 'anim-pop' : 'anim-shake');
    }

    // Dipakai saat QR terbaca (juga bisa dipicu manual untuk pengujian: window.__kunjunganQR)
    function qrTerbaca(data) {
      const bagian = String(data).split('|');
      if (bagian[0] !== 'KL1' || !bagian[1] || !bagian[2]) return false;
      qrData = { g: bagian[1], t: bagian[2] };
      bingkai.classList.add('scan-ok');
      $('petunjuk').innerHTML = '<i class="fa-solid fa-circle-check text-teal-600 dark:text-teal-400"></i> QR terbaca.';
      try { video.pause(); } catch (e) {}
      $('kartuKirim').classList.remove('hidden');
      ambilLokasi();
      return true;
    }
    window.__kunjunganQR = qrTerbaca;
    ctx.bersih(() => { delete window.__kunjunganQR; });

    async function ambilLokasi() {
      try {
        lokasi = await ctx.lokasi({ timeout: 15000 });
        $('gps').innerHTML = '<i class="fa-solid fa-location-dot text-teal-600 dark:text-teal-400"></i> Lokasi terkunci (akurasi ±' + Math.round(lokasi.akurasi) + ' m)';
        tombol.disabled = false;
      } catch (e) {
        $('gps').textContent = 'Lokasi tidak tersedia. Aktifkan GPS lalu muat ulang.';
      }
    }

    function pindai(waktu) {
      if (qrData || berhenti) return;
      if (waktu - frameTerakhir < JEDA_PINDAI_MS) { requestAnimationFrame(pindai); return; }
      frameTerakhir = waktu;
      if (video.readyState === video.HAVE_ENOUGH_DATA && video.videoWidth && window.jsQR) {
        const skala = Math.min(1, LEBAR_PINDAI_MAKS / video.videoWidth);
        canvas.width = Math.round(video.videoWidth * skala);
        canvas.height = Math.round(video.videoHeight * skala);
        cv.drawImage(video, 0, 0, canvas.width, canvas.height);
        const img = cv.getImageData(0, 0, canvas.width, canvas.height);
        const hasil = window.jsQR(img.data, img.width, img.height);
        if (hasil && qrTerbaca(hasil.data)) return;
      }
      requestAnimationFrame(pindai);
    }

    tombol.addEventListener('click', async () => {
      if (!qrData || !lokasi) return;
      tombol.disabled = true;
      tombol.innerHTML = '<i class="fa-solid fa-spinner fa-spin"></i> Mengirim...';
      try {
        await ctx.api('kunjungan.kirim', {
          guru_id: Number(qrData.g), token: qrData.t,
          lat: lokasi.lat, lng: lokasi.lng, akurasi: lokasi.akurasi,
        });
        tampilPesan('Kunjungan tercatat. Selamat Idul Fitri! 🌙', true);
        tombol.innerHTML = '<i class="fa-solid fa-check"></i> Tercatat';
        tombol.classList.add('anim-zoom-in', 'anim-glow');
        bingkai.classList.add('anim-ring-pulse');
      } catch (e) {
        tampilPesan(e.pesan || 'Terjadi kesalahan', false);
        tombol.disabled = false;
        tombol.textContent = 'Catat Kunjungan';
      }
    });

    await ctx.muat('vendor/jsqr/jsQR.js');
    if (berhenti || !ctx.aktif()) return;
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'environment' } });
      if (berhenti) { stream.getTracks().forEach(t => t.stop()); return; }
      aliran = stream;
      video.srcObject = stream;
      await video.play();
      bingkai.style.setProperty('--tinggi-bingkai', bingkai.clientHeight + 'px');
      requestAnimationFrame(pindai);
    } catch (e) {
      tampilPesan('Kamera tidak bisa dibuka. Periksa izin kamera.', false);
    }
  },
});
