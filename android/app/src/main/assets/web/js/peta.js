// Pemilih titik di peta (Leaflet + citra Esri + pencarian Nominatim), dipakai di Lokasi rumah, Alamat dagangan, dan Alamat pembeli.
// Pemakaian:
//   html`... ${PetaPilih.html({ lat, lng })} ...`           // kotak pencarian, peta, tombol GPS, isian lat/lng (name="lat"/"lng")
//   await PetaPilih.pasang(ctx, { lat, lng, radius })      // di dalam mulai(); mengembalikan objek peta
(() => {
  const PUSAT_DEFAULT = [-2.5333, 140.7167];
  const kotak = 'w-full rounded-xl border border-zinc-300 bg-white px-4 py-2.5 focus:outline-none focus:ring-2 focus:ring-teal-500 dark:border-zinc-800 dark:bg-zinc-900';

  const PetaPilih = {
    html({ lat = '', lng = '', tinggi = 'h-72 md:h-[30rem]' } = {}) {
      return html`
    <div class="space-y-1.5">
      <h3 class="text-sm font-semibold">Titik lokasi</h3>
      <div class="flex gap-2">
        <input data-cari placeholder="Cari alamat, lalu Enter" class="min-w-0 flex-1 ${kotak}">
        <button type="button" data-tombol-cari class="btn-press rounded-xl bg-teal-600 px-4 text-white hover:bg-teal-700 dark:bg-teal-500 dark:text-black dark:hover:bg-teal-400" aria-label="Cari"><i class="fa-solid fa-magnifying-glass"></i></button>
      </div>
    </div>
    <div data-peta class="isolate ${tinggi} w-full overflow-hidden rounded-2xl border border-teal-100 dark:border-teal-900"></div>
    <div class="flex flex-wrap items-center gap-3 text-sm">
      <button type="button" data-tombol-gps class="btn-press inline-flex items-center gap-2 rounded-xl border border-teal-600 px-4 py-2 font-bold text-teal-700 hover:bg-teal-50 dark:border-teal-500 dark:text-teal-400 dark:hover:bg-teal-950"><i class="fa-solid fa-location-crosshairs"></i> Pakai lokasi saya</button>
      <span class="text-zinc-500 dark:text-zinc-400">Klik peta atau geser penanda untuk memilih.</span>
    </div>
    <div class="grid gap-4 md:grid-cols-2">
      <label class="block text-sm"><span class="mb-1 block font-semibold">Latitude</span>
        <input data-lat name="lat" inputmode="decimal" value="${lat ?? ''}" class="${kotak}"></label>
      <label class="block text-sm"><span class="mb-1 block font-semibold">Longitude</span>
        <input data-lng name="lng" inputmode="decimal" value="${lng ?? ''}" class="${kotak}"></label>
    </div>`;
    },

    async pasang(ctx, { lat = null, lng = null, radius = 0 } = {}) {
      await ctx.muat('vendor/leaflet/leaflet.css');
      await ctx.muat('vendor/leaflet/leaflet.js');
      if (!ctx.aktif() || typeof L === 'undefined') return null;
      const akar = ctx.isi;
      const el = akar.querySelector('[data-peta]');
      const inLat = akar.querySelector('[data-lat]');
      const inLng = akar.querySelector('[data-lng]');
      const adaTitik = lat !== null && lng !== null && lat !== '' && lng !== '';
      const pusat = adaTitik ? [Number(lat), Number(lng)] : PUSAT_DEFAULT;

      const peta = L.map(el).setView(pusat, adaTitik ? 17 : 13);
      ctx.bersih(() => peta.remove());
      const esri = (jalur) => 'https://server.arcgisonline.com/ArcGIS/rest/services/' + jalur + '/MapServer/tile/{z}/{y}/{x}';
      const attr = 'Tiles &copy; Esri';
      const satelit = L.tileLayer(esri('World_Imagery'), { maxZoom: 19, attribution: 'Citra &copy; Esri, Maxar, Earthstar Geographics' });
      const jalanTeks = L.tileLayer(esri('Reference/World_Transportation'), { maxZoom: 19 });
      const namaTempat = L.tileLayer(esri('Reference/World_Boundaries_and_Places'), { maxZoom: 19 });
      satelit.addTo(peta);
      jalanTeks.addTo(peta);
      L.control.layers({
        'Satelit': satelit,
        'Peta jalan': L.tileLayer(esri('World_Street_Map'), { maxZoom: 19, attribution: attr }),
        'GTA V': L.tileLayer(esri('Canvas/World_Dark_Gray_Base'), { maxZoom: 19, maxNativeZoom: 16, attribution: attr }),
      }, { 'Jalan': jalanTeks, 'Nama tempat': namaTempat }, { position: 'topright' }).addTo(peta);
      setTimeout(() => peta.invalidateSize(), 250);

      const penanda = L.marker(pusat, { draggable: true });
      const area = radius ? L.circle(pusat, { radius, color: '#0d9488', fillOpacity: .12 }) : null;
      if (adaTitik) { penanda.addTo(peta); if (area) area.addTo(peta); }

      function titik(la, ln, geser = true) {
        la = Number(la.toFixed(7)); ln = Number(ln.toFixed(7));
        inLat.value = la; inLng.value = ln;
        penanda.setLatLng([la, ln]).addTo(peta);
        if (area) area.setLatLng([la, ln]).addTo(peta);
        if (geser) peta.panTo([la, ln]);
      }
      peta.on('click', (e) => titik(e.latlng.lat, e.latlng.lng));
      penanda.on('drag', (e) => {
        const p = e.target.getLatLng();
        inLat.value = p.lat.toFixed(7); inLng.value = p.lng.toFixed(7);
        if (area) area.setLatLng(p);
      });
      [inLat, inLng].forEach((i) => i.addEventListener('change', () => {
        const la = parseFloat(inLat.value), ln = parseFloat(inLng.value);
        if (isFinite(la) && isFinite(ln)) titik(la, ln);
      }));

      akar.querySelector('[data-tombol-gps]').addEventListener('click', async () => {
        try { const p = await lokasi({ timeout: 15000 }); titik(p.lat, p.lng); }
        catch (e) { Aplikasi.info(e.pesan || 'Lokasi tidak tersedia. Aktifkan GPS lalu coba lagi.', 'galat'); }
      });

      const cari = akar.querySelector('[data-cari]');
      async function cariAlamat() {
        const q = cari.value.trim();
        if (!q) return;
        try {
          const r = await fetch('https://nominatim.openstreetmap.org/search?format=json&limit=1&q=' + encodeURIComponent(q), { headers: { 'Accept-Language': 'id' } });
          const hasil = await r.json();
          if (!hasil.length) return Aplikasi.info('Alamat tidak ditemukan. Coba kata kunci lain, atau klik peta langsung.', 'galat');
          titik(parseFloat(hasil[0].lat), parseFloat(hasil[0].lon));
          peta.setZoom(17);
        } catch (e) { Aplikasi.info('Pencarian alamat gagal. Periksa koneksi, atau klik peta langsung.', 'galat'); }
      }
      akar.querySelector('[data-tombol-cari]').addEventListener('click', cariAlamat);
      cari.addEventListener('keydown', (e) => { if (e.key === 'Enter') { e.preventDefault(); cariAlamat(); } });
      return peta;
    },
  };
  window.PetaPilih = PetaPilih;
})();
