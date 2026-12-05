// Lacak rumah guru terdekat dari posisi murid, dengan peta Leaflet.
(() => {
  const PUSAT = [-2.5333, 140.7167];
  const jarakM = (lat1, lng1, lat2, lng2) => {
    const r = 6371000, rad = d => d * Math.PI / 180;
    const dLat = rad(lat2 - lat1), dLng = rad(lng2 - lng1);
    const a = Math.sin(dLat / 2) ** 2 + Math.cos(rad(lat1)) * Math.cos(rad(lat2)) * Math.sin(dLng / 2) ** 2;
    return 2 * r * Math.asin(Math.min(1, Math.sqrt(a)));
  };

  Rute.daftar('/lacak', {
    peran: ['murid'],
    menu: 'lacak',
    judul: 'Lacak Rumah',
    render: async (ctx) => {
      ctx.data = await ctx.api('kunjungan.lacak', {}, { simpan: true });
      return ctx.html`
  <div>
    <h1 class="text-3xl font-extrabold">Lacak rumah</h1>
    <p class="text-sm text-zinc-500 dark:text-zinc-400">Rumah guru terdekat dari posisi kamu.</p>
  </div>

  <div class="grid gap-6 md:grid-cols-[1fr_360px]">
  <p id="status" class="anim-fade-up self-start rounded-xl border border-teal-100 bg-white px-4 py-3 text-center text-sm md:col-start-2 md:row-start-1 dark:border-teal-900 dark:bg-zinc-950"><i class="fa-solid fa-location-crosshairs"></i> Mengambil lokasi Anda...</p>

  <div id="peta" class="isolate h-72 w-full overflow-hidden rounded-2xl border border-teal-100 shadow-sm md:col-start-1 md:row-span-2 md:row-start-1 md:h-[36rem] dark:border-teal-900"></div>

  <section class="rounded-2xl border border-teal-100 bg-white p-6 shadow-sm md:col-start-2 md:row-start-2 dark:border-teal-900 dark:bg-zinc-950">
    <h2 class="mb-4 flex items-center gap-2 text-lg font-bold"><i class="fa-solid fa-house text-teal-600 dark:text-teal-400"></i> Rumah guru terdekat</h2>
    <ul id="daftar" class="stagger divide-y divide-zinc-100 dark:divide-zinc-900"></ul>
  </section>
  </div>`;
    },
    mulai: async (ctx) => {
      const { html, esc } = ctx;
      const GURU = (ctx.data && ctx.data.guru) || [];
      const $ = (id) => ctx.isi.querySelector('#' + id);
      let peta = null;
      const markerGuru = {};
      ctx.bersih(() => { if (peta) { try { peta.remove(); } catch (e) {} peta = null; } });

      await ctx.muat('vendor/leaflet/leaflet.css');
      await ctx.muat('vendor/leaflet/leaflet.js');
      if (!ctx.aktif()) return;

      const L = window.L;
      if (L) {
        peta = L.map($('peta')).setView(PUSAT, 13);
        // Peta satelit saja. Jalan dan nama tempat ditumpuk di atasnya dan bisa dimatikan lewat tombol lapisan.
        const esri = (jalur) => 'https://server.arcgisonline.com/ArcGIS/rest/services/' + jalur + '/MapServer/tile/{z}/{y}/{x}';
        const atribusiEsri = 'Tiles &copy; Esri';
        const satelit = L.tileLayer(esri('World_Imagery'), { maxZoom: 19, attribution: 'Citra &copy; Esri, Maxar, Earthstar Geographics' });
        const jalanTeks = L.tileLayer(esri('Reference/World_Transportation'), { maxZoom: 19 });
        const namaTempat = L.tileLayer(esri('Reference/World_Boundaries_and_Places'), { maxZoom: 19 });
        satelit.addTo(peta);
        jalanTeks.addTo(peta);
        const dasar = {
          'Satelit': satelit,
          'Peta jalan': L.tileLayer(esri('World_Street_Map'), { maxZoom: 19, attribution: atribusiEsri }),
          'GTA V': L.tileLayer(esri('Canvas/World_Dark_Gray_Base'), { maxZoom: 19, maxNativeZoom: 16, attribution: atribusiEsri }),
        };
        L.control.layers(dasar, { 'Jalan': jalanTeks, 'Nama tempat': namaTempat }, { position: 'topright' }).addTo(peta);
        setTimeout(() => { if (peta) peta.invalidateSize(); }, 250);

        GURU.forEach(g => {
          const warna = g.sudah ? '#64748b' : '#0d9488';
          markerGuru[g.id] = L.circleMarker([g.lat, g.lng], { radius: 9, color: '#fff', weight: 2, fillColor: warna, fillOpacity: 1 })
            .bindPopup('<b>' + esc(g.nama) + '</b><br>' + (g.sudah ? 'Sudah dikunjungi' : 'Belum dikunjungi'))
            .addTo(peta);
          L.circle([g.lat, g.lng], { radius: g.radius, color: warna, weight: 1, fillOpacity: .08 }).addTo(peta);
        });
      }

      function tampilDaftar(pos) {
        const urut = GURU
          .map(g => ({ ...g, jarak: pos ? jarakM(pos.lat, pos.lng, g.lat, g.lng) : null }))
          .sort((a, b) => (a.jarak ?? 0) - (b.jarak ?? 0));
        const ul = $('daftar');
        if (!urut.length) {
          ul.innerHTML = '<li class="py-2 opacity-60">Belum ada rumah guru yang terdaftar.</li>';
          return;
        }
        ul.innerHTML = urut.map((g, i) => {
          const jarak = g.jarak === null ? '' : (g.jarak >= 1000 ? (g.jarak / 1000).toFixed(1) + ' km' : Math.round(g.jarak) + ' m');
          return html`
    <li data-guru="${g.id}" class="flex cursor-pointer items-center justify-between gap-2 py-2 transition hover:translate-x-1 hover:text-teal-600 dark:hover:text-teal-400">
      <span>
        ${i === 0 && pos ? html`<span class="mr-1 rounded bg-teal-600 px-1 text-[10px] text-white dark:bg-teal-600">Terdekat</span>` : ''}
        ${g.nama}
        ${g.alamat ? html`<br><span class="text-xs opacity-60">${g.alamat}</span>` : ''}
      </span>
      <span class="shrink-0 text-right text-xs">
        ${jarak ? html`<span class="font-semibold">${jarak}</span><br>` : ''}
        <span class="${g.sudah ? 'opacity-50' : 'text-teal-600 dark:text-teal-400'}">${g.sudah ? 'Sudah' : 'Belum'}</span>
      </span>
    </li>`.toString();
        }).join('');
      }

      ctx.pada('click', '[data-guru]', (e, el) => {
        const g = GURU.find(x => String(x.id) === el.dataset.guru);
        if (g && peta) { peta.setView([g.lat, g.lng], 17); markerGuru[g.id].openPopup(); }
      });

      const status = $('status');
      if (!GURU.length) { status.textContent = 'Belum ada rumah guru yang terdaftar.'; tampilDaftar(null); return; }
      try {
        const pos = await ctx.lokasi({ timeout: 15000, maximumAge: 60000 });
        if (!ctx.aktif()) return;
        status.innerHTML = '<i class="fa-solid fa-circle-check text-teal-600 dark:text-teal-400"></i> Lokasi terkunci (akurasi ±' + Math.round(pos.akurasi) + ' m)';
        if (peta) {
          L.circleMarker([pos.lat, pos.lng], { radius: 8, color: '#fff', weight: 2, fillColor: '#2563eb', fillOpacity: 1 }).bindPopup('Lokasi Anda').addTo(peta);
          peta.fitBounds([[pos.lat, pos.lng], ...GURU.map(g => [g.lat, g.lng])], { padding: [30, 30], maxZoom: 16 });
        }
        tampilDaftar(pos);
      } catch (e) {
        if (!ctx.aktif()) return;
        status.textContent = e.pesan && /GPS tidak tersedia/.test(e.pesan) ? 'Perangkat tidak mendukung GPS.' : 'Lokasi tidak tersedia. Aktifkan GPS lalu muat ulang.';
        tampilDaftar(null);
      }
    },
  });
})();
