// Takjil: daftar menu, detail + pesan, ubah/hapus menu, pesanan saya, alamat pembeli.
// Komponen bersama (form menu, daftar pesanan, form alamat) diekspor ke window.Takjil untuk dagangan.js.
(() => {
  const VARIAN_MAKS = 10;
  const kotak = 'w-full rounded-xl border border-zinc-300 bg-white px-4 py-2.5 font-normal focus:outline-none focus:ring-2 focus:ring-teal-500 dark:border-zinc-800 dark:bg-zinc-900';
  const kotakKecil = 'min-w-0 rounded-xl border border-zinc-300 bg-white px-3 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-teal-500 dark:border-zinc-800 dark:bg-zinc-900';
  const tombolUtama = 'w-full rounded-xl bg-teal-600 py-2.5 font-bold text-white shadow hover:bg-teal-700 dark:bg-teal-500 dark:text-black dark:hover:bg-teal-400';
  const tombolTepi = 'inline-flex items-center justify-center gap-2 rounded-xl border border-teal-600 px-4 py-2.5 font-bold text-teal-700 hover:bg-teal-50 dark:border-teal-500 dark:text-teal-400 dark:hover:bg-teal-950';
  const tautanKembali = (href) => html`<a href="${href}" class="inline-flex items-center gap-2 text-sm font-bold text-teal-700 hover:underline dark:text-teal-400"><i class="fa-solid fa-arrow-left"></i> Kembali</a>`;
  const gambar = (nama) => fotoUrl('uploads/takjil/' + nama);

  // ---------- Komponen bersama ----------

  function barisVarian(nama = '', harga = '') {
    return html`
      <div class="baris-varian grid grid-cols-[minmax(0,1fr)_minmax(0,1fr)_auto] items-center gap-2">
        <input name="varian_nama[]" maxlength="40" placeholder="Nama varian" value="${nama}" class="${kotakKecil}">
        <input name="varian_harga[]" type="number" inputmode="numeric" min="1" placeholder="Harga (Rp)" value="${harga ?? ''}" class="${kotakKecil}">
        <button type="button" data-hapus-varian class="rounded-xl px-3 py-2.5 text-zinc-500 hover:bg-red-50 hover:text-red-600 dark:hover:bg-red-950" aria-label="Hapus varian"><i class="fa-solid fa-xmark"></i></button>
      </div>`;
  }

  // Form tambah/ubah menu. menu = null untuk tambah.
  function formMenu(menu = null) {
    const ubah = !!menu;
    return html`
<form id="formMenu" enctype="multipart/form-data" class="space-y-4 rounded-2xl border border-teal-100 bg-white p-6 shadow-sm dark:border-teal-900 dark:bg-zinc-950">
  <h2 class="text-lg font-bold"><i class="fa-solid fa-bowl-food mr-1 text-teal-600 dark:text-teal-400"></i> ${ubah ? 'Ubah menu takjil' : 'Tambah menu takjil'}</h2>
  <div data-galat class="hidden"></div>
  <label class="block space-y-1 text-sm font-semibold">
    Gambar makanan
    ${ubah ? html`
    <img src="${gambar(menu.gambar)}" alt="Gambar sekarang" class="mb-1 h-32 w-32 rounded-xl border border-zinc-200 bg-zinc-100 object-cover dark:border-zinc-800 dark:bg-zinc-900">
    <span class="block text-xs font-normal text-zinc-500 dark:text-zinc-400">Pilih gambar baru hanya kalau ingin menggantinya.</span>` : ''}
    <input type="file" name="gambar" accept="image/*" ${ubah ? '' : 'required'} class="block w-full text-sm file:mr-3 file:rounded-lg file:border-0 file:bg-teal-600 file:px-3 file:py-2 file:font-bold file:text-white dark:file:bg-teal-500 dark:file:text-black">
  </label>
  <label class="block space-y-1 text-sm font-semibold">
    Nama makanan
    <input name="nama" maxlength="100" required value="${menu ? menu.nama : ''}" class="${kotak}">
  </label>
  <label class="block space-y-1 text-sm font-semibold">
    Harga (Rp)
    <input name="harga" type="number" inputmode="numeric" min="1" required value="${menu ? menu.harga : ''}" class="${kotak}">
  </label>
  <label class="block space-y-1 text-sm font-semibold">
    Deskripsi <span class="font-normal text-zinc-500">(opsional)</span>
    <textarea name="deskripsi" maxlength="1000" rows="3" class="${kotak}">${menu ? menu.deskripsi : ''}</textarea>
  </label>
  <div class="space-y-2">
    <div class="flex items-center justify-between gap-2">
      <h3 class="text-sm font-semibold">Varian <span class="font-normal text-zinc-500">(opsional)</span></h3>
      <button type="button" id="tambahVarian" class="rounded-xl border border-teal-600 px-3 py-1.5 text-sm font-bold text-teal-700 hover:bg-teal-50 disabled:cursor-not-allowed disabled:opacity-40 dark:border-teal-500 dark:text-teal-400 dark:hover:bg-teal-950"><i class="fa-solid fa-plus"></i> Tambah varian</button>
    </div>
    <p class="text-xs text-zinc-500 dark:text-zinc-400">Contoh: rasa Coklat atau Stroberi. Harga yang dikosongkan sama dengan harga menu. Maksimal ${VARIAN_MAKS} varian.</p>
    <div id="barisVarian" class="space-y-2">${(menu ? menu.varian : []).map((v) => barisVarian(v.nama, v.harga_asli))}</div>
  </div>
  <button class="${tombolUtama}"><i class="fa-solid fa-floppy-disk mr-1"></i> ${ubah ? 'Simpan perubahan' : 'Simpan'}</button>
</form>`;
  }

  // Pasang perilaku tambah/hapus baris varian
  function pasangFormMenu(ctx) {
    const wadah = ctx.isi.querySelector('#barisVarian');
    const tombol = ctx.isi.querySelector('#tambahVarian');
    const perbarui = () => { tombol.disabled = wadah.children.length >= VARIAN_MAKS; };
    tombol.addEventListener('click', () => {
      if (wadah.children.length >= VARIAN_MAKS) return;
      wadah.insertAdjacentHTML('beforeend', barisVarian().s);
      wadah.lastElementChild.querySelector('input').focus();
      perbarui();
    });
    ctx.pada('click', '[data-hapus-varian]', (e, b) => { b.closest('.baris-varian').remove(); perbarui(); });
    perbarui();
  }

  // Form alamat. beli = alamat pembeli (tujuan antar); selain itu alamat dagangan penjual.
  function formAlamat({ beli, alamat }) {
    return html`
<form id="formAlamat" class="space-y-4 rounded-2xl border border-teal-100 bg-white p-6 shadow-sm dark:border-teal-900 dark:bg-zinc-950">
  <h2 class="text-lg font-bold"><i class="fa-solid fa-location-dot mr-1 text-teal-600 dark:text-teal-400"></i> ${beli ? 'Alamat saya' : 'Alamat dagangan'}</h2>
  ${beli ? html`<p class="text-sm text-zinc-600 dark:text-zinc-300">Diisi sekali. Alamat ini dipakai semua pesanan Anda sebagai tujuan pengantaran.</p>` : ''}
  <div data-galat class="hidden"></div>
  <label class="block space-y-1 text-sm font-semibold">
    ${beli ? 'Alamat pengantaran' : 'Alamat penjual'}
    <input name="alamat" maxlength="255" required placeholder="Jalan Yogyakarta, Arso IX" value="${alamat.alamat}" class="${kotak}">
  </label>
  <label class="block space-y-1 text-sm font-semibold">
    Patokan <span class="font-normal text-zinc-500">(opsional)</span>
    <input name="patokan" maxlength="255" placeholder="Kios warna ungu" value="${alamat.patokan}" class="${kotak}">
  </label>
  <div class="space-y-3">${PetaPilih.html({ lat: alamat.lat, lng: alamat.lng, tinggi: 'h-72 md:h-96' })}</div>
  <button class="${tombolUtama}"><i class="fa-solid fa-floppy-disk mr-1"></i> Simpan alamat</button>
</form>`;
  }

  const WARNA = {
    baru: 'bg-amber-100 text-amber-800 dark:bg-amber-950 dark:text-amber-300',
    diproses: 'bg-sky-100 text-sky-800 dark:bg-sky-950 dark:text-sky-300',
    selesai: 'bg-teal-100 text-teal-800 dark:bg-teal-950 dark:text-teal-300',
    batal: 'bg-zinc-200 text-zinc-600 dark:bg-zinc-800 dark:text-zinc-400',
  };

  // Daftar pesanan. mode 'masuk' = penjual (ubah status, tautan peta), 'dibeli' = pembeli (batalkan selama baru).
  function daftarPesanan(baris, mode) {
    if (!baris.length) return html`<p class="py-10 text-center text-sm text-zinc-500 dark:text-zinc-400">Belum ada pesanan.</p>`;
    return html`<div class="space-y-3">${baris.map((p) => html`
  <article class="space-y-2 rounded-2xl border border-teal-100 bg-white p-4 shadow-sm dark:border-teal-900 dark:bg-zinc-950">
    <div class="flex items-start justify-between gap-3">
      <div class="min-w-0">
        <p class="font-bold">${p.nama_menu} <span class="font-normal text-zinc-500 dark:text-zinc-400">× ${p.jumlah}</span></p>
        ${p.varian ? html`<p class="text-sm text-zinc-600 dark:text-zinc-300">Varian: <span class="font-semibold">${p.varian}</span></p>` : ''}
        <p class="font-bold text-teal-700 dark:text-teal-400">${p.total_label}</p>
        <p class="text-sm text-zinc-600 dark:text-zinc-300">${mode === 'masuk' ? 'Pembeli' : 'Penjual'}: ${p.lawan}</p>
      </div>
      <span class="shrink-0 rounded-lg px-2.5 py-1 text-xs font-bold ${WARNA[p.status] || WARNA.batal}">${p.status_label}</span>
    </div>
    ${p.catatan ? html`<p class="whitespace-pre-line text-sm text-zinc-600 dark:text-zinc-300">Catatan: ${p.catatan}</p>` : ''}
    ${p.alamat ? html`
    <div class="space-y-0.5 rounded-xl bg-zinc-50 px-3 py-2 text-sm dark:bg-zinc-900">
      <p class="font-semibold">Diantar ke</p>
      <p><i class="fa-solid fa-location-dot text-teal-600 dark:text-teal-400"></i> ${p.alamat}</p>
      ${p.patokan ? html`<p class="text-zinc-600 dark:text-zinc-300">Patokan: ${p.patokan}</p>` : ''}
      ${mode === 'masuk' && p.lat !== null && p.lng !== null ? html`<p><a href="https://www.openstreetmap.org/?mlat=${p.lat}&amp;mlon=${p.lng}#map=18/${p.lat}/${p.lng}" target="_blank" rel="noopener" class="font-bold text-teal-700 hover:underline dark:text-teal-400"><i class="fa-solid fa-map-location-dot"></i> Lihat di peta</a></p>` : ''}
    </div>` : ''}
    <p class="text-xs text-zinc-500 dark:text-zinc-400">Dipesan ${p.dibuat}</p>
    ${mode === 'masuk' && p.lanjut.length ? html`<div class="flex flex-wrap gap-2 pt-1">${p.lanjut.map((l) => html`
      <button type="button" data-status-pesanan="${l.status}" data-id="${p.id}" class="rounded-xl px-4 py-2 text-sm font-bold ${l.status === 'batal'
        ? 'border border-red-300 text-red-600 hover:bg-red-50 dark:border-red-800 dark:text-red-400 dark:hover:bg-red-950'
        : 'bg-teal-600 text-white hover:bg-teal-700 dark:bg-teal-500 dark:text-black dark:hover:bg-teal-400'}">${l.label}</button>`)}</div>` : ''}
    ${mode === 'dibeli' && p.bisa_batal ? html`<div class="pt-1"><button type="button" data-batal-pesanan="${p.id}" class="rounded-xl border border-red-300 px-4 py-2 text-sm font-bold text-red-600 hover:bg-red-50 dark:border-red-800 dark:text-red-400 dark:hover:bg-red-950">Batalkan</button></div>` : ''}
  </article>`)}</div>`;
  }

  // Tombol ubah status / batal pada daftar pesanan
  function pasangPesanan(ctx) {
    ctx.pada('click', '[data-status-pesanan]', async (e, b) => {
      try { await api('dagangan.status', { id: Number(b.dataset.id), status: b.dataset.statusPesanan }); Aplikasi.info('Status pesanan diubah.'); }
      catch (err) { Aplikasi.info(err.pesan, 'galat'); }
      ctx.segarkan();
    });
    ctx.pada('click', '[data-batal-pesanan]', async (e, b) => {
      if (!confirm('Batalkan pesanan ini?')) return;
      try { await api('takjil.batal', { id: Number(b.dataset.batalPesanan) }); Aplikasi.info('Pesanan dibatalkan.'); }
      catch (err) { Aplikasi.info(err.pesan, 'galat'); }
      ctx.segarkan();
    });
  }

  // Peta kecil di detail menu: titik penjual + lokasi pengunjung
  async function petaDetail(ctx, titik, judul) {
    await ctx.muat('vendor/leaflet/leaflet.css');
    await ctx.muat('vendor/leaflet/leaflet.js');
    const el = ctx.isi.querySelector('#petaDetail');
    if (!el || !ctx.aktif() || typeof L === 'undefined') return;
    const status = ctx.isi.querySelector('#statusLokasi');
    const peta = L.map(el).setView(titik, 17);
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
    L.marker(titik).addTo(peta).bindPopup(judul);
    setTimeout(() => peta.invalidateSize(), 250);

    // Lokasi pengunjung: titik biru, peta disesuaikan agar titik menu dan lokasi Anda terlihat
    try {
      status.textContent = 'Mengambil lokasi Anda...';
      const p = await lokasi({ timeout: 15000 });
      if (!ctx.aktif()) return;
      const saya = [p.lat, p.lng];
      L.circleMarker(saya, { radius: 8, color: '#fff', weight: 2, fillColor: '#2563eb', fillOpacity: 1 }).bindPopup('Lokasi Anda').addTo(peta);
      peta.fitBounds([titik, saya], { padding: [30, 30], maxZoom: 17 });
      status.textContent = 'Lokasi Anda ditampilkan (akurasi ±' + Math.round(p.akurasi) + ' m).';
    } catch (e) {
      if (ctx.aktif()) status.textContent = 'Lokasi tidak tersedia. Aktifkan GPS dan izinkan lokasi untuk melihat posisi Anda.';
    }
  }

  window.Takjil = { VARIAN_MAKS, kotak, tombolUtama, tombolTepi, tautanKembali, gambar, formMenu, pasangFormMenu, formAlamat, daftarPesanan, pasangPesanan, petaDetail };

  // ---------- Rute ----------

  const tombolPesananSaya = html`<a href="#/takjil/pesanan" class="${tombolTepi}"><i class="fa-solid fa-receipt"></i> Pesanan saya</a>`;
  const tombolDagangan = html`<a href="#/dagangan" class="flex items-center justify-center gap-2 rounded-xl bg-teal-600 px-4 py-2.5 font-bold text-white hover:bg-teal-700 dark:bg-teal-500 dark:text-black dark:hover:bg-teal-400"><i class="fa-solid fa-store"></i> Dagangan saya</a>`;

  // Daftar menu (+ ?penjual=ID untuk menu satu penjual)
  Rute.daftar('/takjil', {
    menu: 'takjil',
    judul: 'Takjil',
    render: async (ctx) => {
      const idPenjual = Number(ctx.query.penjual || 0);
      const d = await api('takjil.daftar', idPenjual ? { penjual: idPenjual } : {}, { simpan: true });
      const daftar = d.daftar;
      return html`
  <div class="flex flex-wrap items-end justify-between gap-3">
    <div>
      <h1 class="text-3xl font-extrabold">${d.nama_penjual !== null ? 'Menu dari ' + d.nama_penjual : 'Takjil'}</h1>
      <p class="text-sm text-zinc-500 dark:text-zinc-400">${daftar.length} menu</p>
    </div>
    ${idPenjual
      ? html`<a href="#/takjil" class="hidden items-center gap-2 rounded-xl border border-teal-600 px-4 py-2.5 font-bold text-teal-700 md:flex dark:border-teal-500 dark:text-teal-400"><i class="fa-solid fa-arrow-left"></i> Kembali</a>`
      : html`<div class="hidden shrink-0 items-center gap-2 md:flex">${tombolPesananSaya}${tombolDagangan}</div>`}
  </div>
  ${idPenjual
    ? html`<a href="#/takjil" class="md:hidden flex items-center justify-center gap-2 rounded-xl border border-teal-600 py-2.5 font-bold text-teal-700 dark:border-teal-500 dark:text-teal-400"><i class="fa-solid fa-arrow-left"></i> Kembali</a>`
    : html`<div class="grid grid-cols-2 gap-2 md:hidden">${tombolPesananSaya}${tombolDagangan}</div>`}

  <div class="relative">
    <i class="fa-solid fa-magnifying-glass pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-zinc-400"></i>
    <input type="search" id="cariTakjil" placeholder="Cari nama takjil" autocomplete="off" class="w-full rounded-xl border border-zinc-300 bg-white py-2.5 pl-10 pr-4 focus:outline-none focus:ring-2 focus:ring-teal-500 dark:border-zinc-800 dark:bg-zinc-900">
  </div>
  ${daftar.length ? '' : html`<p class="py-10 text-center text-sm text-zinc-500 dark:text-zinc-400">Belum ada menu takjil.</p>`}
  <p id="kosongCari" class="hidden py-10 text-center text-sm text-zinc-500 dark:text-zinc-400">Tidak ada menu yang cocok.</p>

  <div id="daftarTakjil" class="grid grid-cols-2 gap-3 md:grid-cols-4 md:gap-4">
    ${daftar.map((t) => html`
    <article data-nama="${t.nama.toLowerCase()}" class="overflow-hidden rounded-2xl border border-teal-100 bg-white shadow-sm dark:border-teal-900 dark:bg-zinc-950">
      <a href="#/takjil/${t.id}" class="block">
        <img src="${gambar(t.gambar)}" alt="${t.nama}" loading="lazy" class="aspect-square w-full bg-zinc-100 object-cover dark:bg-zinc-900">
        <div class="space-y-1 p-3">
          <h2 class="line-clamp-2 font-bold leading-snug">${t.nama}</h2>
          <p class="font-bold text-teal-700 dark:text-teal-400">${t.harga_label}</p>
        </div>
      </a>
    </article>`)}
  </div>

  ${d.admin && daftar.length && !idPenjual ? html`
  <div class="pt-2">
    <button type="button" id="hapusSemua" class="rounded-xl border border-red-300 px-4 py-2 font-bold text-red-600 hover:bg-red-50 dark:border-red-800 dark:text-red-400 dark:hover:bg-red-950"><i class="fa-solid fa-trash-can mr-1"></i> Hapus semua menu</button>
  </div>` : ''}`;
    },
    mulai: (ctx) => {
      const input = ctx.isi.querySelector('#cariTakjil');
      const kartu = [...ctx.isi.querySelectorAll('#daftarTakjil > article')];
      const kosong = ctx.isi.querySelector('#kosongCari');
      input.addEventListener('input', () => {
        const q = input.value.trim().toLowerCase();
        let cocok = 0;
        kartu.forEach((k) => {
          const ya = !q || k.dataset.nama.includes(q);
          k.classList.toggle('hidden', !ya);
          if (ya) cocok++;
        });
        kosong.classList.toggle('hidden', cocok > 0 || kartu.length === 0);
      });
      ctx.pada('click', '#hapusSemua', async () => {
        if (!confirm('Hapus SEMUA menu takjil milik semua penjual? Tindakan ini tidak bisa dibatalkan.')) return;
        try { const j = await api('takjil.hapus_semua'); Aplikasi.info(j.jumlah + ' menu dihapus.'); }
        catch (e) { Aplikasi.info(e.pesan, 'galat'); }
        ctx.segarkan();
      });
    },
  });

  // Pesanan saya (sebagai pembeli) + kartu alamat
  Rute.daftar('/takjil/pesanan', {
    menu: 'takjil',
    judul: 'Pesanan saya',
    render: async (ctx) => {
      const d = await api('takjil.pesanan_saya', {}, { simpan: true });
      const a = d.alamat;
      return html`
  ${tautanKembali('#/takjil')}
  <div>
    <h1 class="text-3xl font-extrabold">Pesanan saya</h1>
    <p class="text-sm text-zinc-500 dark:text-zinc-400">${d.pesanan.length} pesanan</p>
  </div>
  <section class="flex items-start justify-between gap-3 rounded-2xl border border-teal-100 bg-white p-5 shadow-sm dark:border-teal-900 dark:bg-zinc-950">
    <div class="min-w-0 space-y-1 text-sm">
      <h2 class="text-sm font-bold uppercase tracking-wide text-zinc-500 dark:text-zinc-400">Alamat</h2>
      ${a.alamat ? html`
      <p><i class="fa-solid fa-location-dot text-teal-600 dark:text-teal-400"></i> ${a.alamat}</p>
      ${a.patokan ? html`<p class="text-zinc-600 dark:text-zinc-300">Patokan: ${a.patokan}</p>` : ''}`
      : html`<p class="text-zinc-500 dark:text-zinc-400">Belum diisi. Alamat ini dipakai sebagai tujuan pengantaran semua pesanan Anda.</p>`}
    </div>
    <a href="#/takjil/alamat" class="shrink-0 rounded-xl border border-teal-600 px-3 py-1.5 text-sm font-bold text-teal-700 hover:bg-teal-50 dark:border-teal-500 dark:text-teal-400 dark:hover:bg-teal-950"><i class="fa-solid fa-pen"></i> ${a.alamat ? 'Ubah' : 'Isi'}</a>
  </section>
  ${daftarPesanan(d.pesanan, 'dibeli')}`;
    },
    mulai: (ctx) => pasangPesanan(ctx),
  });

  // Alamat pembeli (tetap, diisi sekali). ?dari=ID kembali ke detail menu setelah simpan.
  Rute.daftar('/takjil/alamat', {
    menu: 'takjil',
    judul: 'Alamat saya',
    render: async (ctx) => {
      const d = await api('takjil.alamat');
      ctx.data = d.alamat;
      const dari = Number(ctx.query.dari || 0);
      ctx.balik = dari ? '/takjil/' + dari : '/takjil/pesanan';
      return html`${tautanKembali('#' + ctx.balik)}<div class="w-full">${formAlamat({ beli: true, alamat: d.alamat })}</div>`;
    },
    mulai: async (ctx) => {
      ctx.form('#formAlamat', async (fd) => {
        await api('takjil.alamat_simpan', Object.fromEntries(fd));
        Aplikasi.info('Alamat disimpan.');
        ctx.pergi(ctx.balik);
      });
      await PetaPilih.pasang(ctx, { lat: ctx.data.lat, lng: ctx.data.lng });
    },
  });

  // Detail menu: info, varian, peta penjual, form pesan, dan ubah/hapus bila berhak
  Rute.daftar('/takjil/:id', {
    menu: 'takjil',
    judul: 'Takjil',
    render: async (ctx) => {
      const d = await api('takjil.detail', { id: Number(ctx.param.id) }, { simpan: true });
      const m = d.menu;
      ctx.data = d;
      const adaAlamatBeli = !!d.alamat_beli.alamat;
      return html`
  ${tautanKembali('#/takjil')}
  <article class="anim-zoom-in overflow-hidden rounded-2xl border border-teal-100 bg-white shadow-sm dark:border-teal-900 dark:bg-zinc-950">
    <img src="${gambar(m.gambar)}" alt="${m.nama}" class="max-h-96 w-full bg-zinc-100 object-contain dark:bg-zinc-900">
    <div class="space-y-4 p-5 md:p-6">
      <p class="text-xl font-bold text-teal-700 dark:text-teal-400">${m.harga_label}</p>
      <h1 class="text-2xl font-extrabold">${m.nama}</h1>
      <p class="text-sm">
        Penjual:
        <a href="#/takjil?penjual=${m.akun_id}" class="font-bold text-teal-700 hover:underline dark:text-teal-400">${m.penjual}</a>
      </p>
      ${m.deskripsi ? html`
      <div>
        <h2 class="mb-1 text-sm font-bold uppercase tracking-wide text-zinc-500 dark:text-zinc-400">Deskripsi</h2>
        <p class="whitespace-pre-line text-sm leading-relaxed">${m.deskripsi}</p>
      </div>` : ''}
      ${m.varian.length ? html`
      <div>
        <h2 class="mb-1 text-sm font-bold uppercase tracking-wide text-zinc-500 dark:text-zinc-400">Varian</h2>
        <div class="flex flex-wrap gap-2">
          ${m.varian.map((v) => html`<span class="rounded-lg bg-teal-50 px-3 py-1 text-sm font-semibold text-teal-800 dark:bg-teal-950 dark:text-teal-300">${v.nama} · ${v.harga_label}</span>`)}
        </div>
      </div>` : ''}
      ${m.lapak.alamat ? html`
      <div class="text-sm">
        <p><i class="fa-solid fa-location-dot text-teal-600 dark:text-teal-400"></i> ${m.lapak.alamat}</p>
        ${m.lapak.patokan ? html`<p class="mt-1 text-zinc-600 dark:text-zinc-300">Patokan: ${m.lapak.patokan}</p>` : ''}
      </div>` : ''}
      ${m.lapak.lat !== null && m.lapak.lng !== null ? html`
      <div id="petaDetail" class="isolate h-72 w-full overflow-hidden rounded-2xl border border-teal-100 shadow-sm md:h-[28rem] dark:border-teal-900"></div>
      <p id="statusLokasi" class="text-xs text-zinc-500 dark:text-zinc-400">Mengambil lokasi Anda...</p>` : ''}
      <p class="text-xs text-zinc-500 dark:text-zinc-400">Ditambahkan ${m.dibuat}</p>

      ${d.milik_saya ? '' : (adaAlamatBeli ? html`
      <form id="formPesan" class="space-y-3 rounded-2xl border border-teal-100 bg-teal-50/40 p-4 dark:border-teal-900 dark:bg-teal-950/20">
        <h2 class="text-sm font-bold uppercase tracking-wide text-zinc-500 dark:text-zinc-400">Pesan menu ini</h2>
        <div class="flex items-start justify-between gap-3 rounded-xl bg-white px-3 py-2 text-sm dark:bg-zinc-900">
          <div class="min-w-0">
            <p class="font-semibold">Diantar ke</p>
            <p><i class="fa-solid fa-location-dot text-teal-600 dark:text-teal-400"></i> ${d.alamat_beli.alamat}</p>
            ${d.alamat_beli.patokan ? html`<p class="text-zinc-600 dark:text-zinc-300">Patokan: ${d.alamat_beli.patokan}</p>` : ''}
          </div>
          <a href="#/takjil/alamat?dari=${m.id}" class="shrink-0 font-bold text-teal-700 hover:underline dark:text-teal-400">Ubah</a>
        </div>
        <div data-galat class="hidden"></div>
        ${m.varian.length ? html`
        <fieldset class="text-sm font-semibold">
          <legend class="mb-1">Pilih varian</legend>
          <div class="flex flex-wrap gap-2">
            ${m.varian.map((v) => html`
            <label class="cursor-pointer">
              <input type="radio" name="varian" value="${v.nama}" required class="peer sr-only">
              <span class="block rounded-xl border border-zinc-300 bg-white px-4 py-2 font-semibold transition peer-checked:border-teal-600 peer-checked:bg-teal-600 peer-checked:text-white peer-focus-visible:ring-2 peer-focus-visible:ring-teal-500 dark:border-zinc-700 dark:bg-zinc-900">
                ${v.nama}
                <span class="block text-xs font-normal opacity-80">${v.harga_label}</span>
              </span>
            </label>`)}
          </div>
        </fieldset>` : ''}
        <label class="block space-y-1 text-sm font-semibold">
          Jumlah
          <input name="jumlah" type="number" inputmode="numeric" min="1" max="99" value="1" required class="${kotak}">
        </label>
        <label class="block space-y-1 text-sm font-semibold">
          Catatan <span class="font-normal text-zinc-500">(opsional)</span>
          <textarea name="catatan" maxlength="300" rows="2" placeholder="Contoh: kurangi manis, diambil jam 5 sore" class="${kotak}"></textarea>
        </label>
        <button class="${tombolUtama}"><i class="fa-solid fa-cart-shopping mr-1"></i> Pesan</button>
      </form>` : html`
      <div class="space-y-3 rounded-2xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-900 dark:border-amber-900 dark:bg-amber-950/30 dark:text-amber-200">
        <h2 class="text-sm font-bold uppercase tracking-wide">Pesan menu ini</h2>
        <p>Isi alamat Anda dulu supaya penjual tahu ke mana pesanan diantar. Alamat cukup diisi sekali.</p>
        <a href="#/takjil/alamat?dari=${m.id}" class="inline-flex items-center gap-2 rounded-xl bg-teal-600 px-4 py-2 font-bold text-white hover:bg-teal-700 dark:bg-teal-500 dark:text-black dark:hover:bg-teal-400"><i class="fa-solid fa-location-dot"></i> Isi alamat saya</a>
      </div>`)}

      ${d.boleh_kelola ? html`
      <div class="flex flex-wrap gap-2">
        <a href="#/takjil/${m.id}/ubah" class="${tombolTepi}"><i class="fa-solid fa-pen"></i> Ubah menu</a>
        <button type="button" id="hapusMenu" class="rounded-xl border border-red-300 px-4 py-2 font-bold text-red-600 hover:bg-red-50 dark:border-red-800 dark:text-red-400 dark:hover:bg-red-950"><i class="fa-solid fa-trash-can mr-1"></i> ${d.milik_saya ? 'Hapus menu saya' : 'Hapus menu'}</button>
      </div>` : ''}
    </div>
  </article>`;
    },
    mulai: async (ctx) => {
      const m = ctx.data.menu;
      ctx.form('#formPesan', async (fd) => {
        await api('takjil.pesan', { id: m.id, jumlah: Number(fd.get('jumlah')), catatan: String(fd.get('catatan') || ''), varian: String(fd.get('varian') || '') });
        Aplikasi.info('Pesanan dikirim ke penjual.');
        ctx.pergi('/takjil/pesanan');
      });
      ctx.pada('click', '#hapusMenu', async () => {
        if (!confirm('Hapus menu ini? Tindakan ini tidak bisa dibatalkan.')) return;
        try { await api('takjil.hapus', { id: m.id }); Aplikasi.info('Menu dihapus.'); ctx.pergi('/takjil'); }
        catch (e) { Aplikasi.info(e.pesan, 'galat'); }
      });
      if (m.lapak.lat !== null && m.lapak.lng !== null) await petaDetail(ctx, [m.lapak.lat, m.lapak.lng], m.nama);
    },
  });

  // Ubah menu (pemilik; guru boleh semua menu)
  Rute.daftar('/takjil/:id/ubah', {
    menu: 'takjil',
    judul: 'Ubah menu',
    render: async (ctx) => {
      const id = Number(ctx.param.id);
      const d = await api('takjil.detail', { id });
      if (!d.boleh_kelola) { Aplikasi.info('Anda hanya bisa mengubah menu milik sendiri.', 'galat'); ctx.pergi('/takjil/' + id); return ''; }
      ctx.id = id;
      return html`${tautanKembali('#/takjil/' + id)}<div class="w-full">${formMenu(d.menu)}</div>`;
    },
    mulai: (ctx) => {
      if (!ctx.id) return;
      pasangFormMenu(ctx);
      ctx.form('#formMenu', async (fd) => {
        fd.set('id', String(ctx.id));
        await api('takjil.ubah', fd);
        Aplikasi.info('Menu diperbarui.');
        ctx.pergi('/takjil/' + ctx.id);
      });
    },
  });
})();
