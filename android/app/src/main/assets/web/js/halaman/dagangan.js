// Dagangan saya: menu milik sendiri, tambah menu, alamat dagangan, dan pesanan masuk. Dipakai murid dan guru.
// Memakai komponen bersama dari takjil.js (window.Takjil), yang dimuat lebih dulu.
(() => {
  const T = window.Takjil;

  Rute.daftar('/dagangan', {
    menu: 'takjil',
    judul: 'Dagangan',
    render: async (ctx) => {
      const d = await api('dagangan.saya', {}, { simpan: true });
      const l = d.lapak;
      const tombolPesanan = html`<a href="#/dagangan/pesanan" class="relative flex items-center justify-center gap-2 rounded-xl border border-teal-600 px-4 py-2.5 font-bold text-teal-700 hover:bg-teal-50 dark:border-teal-500 dark:text-teal-400 dark:hover:bg-teal-950"><i class="fa-solid fa-receipt"></i> Pesanan${d.pesanan_baru ? html` <span class="rounded-full bg-amber-500 px-2 py-0.5 text-xs font-bold text-white">${d.pesanan_baru}</span>` : ''}</a>`;
      const tombolTambah = html`<a href="#/dagangan/baru" class="flex items-center justify-center gap-2 rounded-xl bg-teal-600 px-4 py-2.5 font-bold text-white hover:bg-teal-700 dark:bg-teal-500 dark:text-black dark:hover:bg-teal-400"><i class="fa-solid fa-plus"></i> Tambah takjil</a>`;
      return html`
  ${T.tautanKembali('#/takjil')}
  <div class="flex flex-wrap items-end justify-between gap-3">
    <div>
      <h1 class="text-3xl font-extrabold">Dagangan saya</h1>
      <p class="text-sm text-zinc-500 dark:text-zinc-400">${d.menu.length} menu</p>
    </div>
    <div class="hidden shrink-0 items-center gap-2 md:flex">${tombolPesanan}${tombolTambah}</div>
  </div>
  <div class="grid grid-cols-2 gap-2 md:hidden">${tombolPesanan}${tombolTambah}</div>

  <section class="space-y-3 rounded-2xl border border-teal-100 bg-white p-5 shadow-sm dark:border-teal-900 dark:bg-zinc-950">
    <div class="flex items-start justify-between gap-3">
      <div class="min-w-0 space-y-1 text-sm">
        <h2 class="text-sm font-bold uppercase tracking-wide text-zinc-500 dark:text-zinc-400">Alamat dagangan</h2>
        ${l.alamat ? html`
        <p><i class="fa-solid fa-location-dot text-teal-600 dark:text-teal-400"></i> ${l.alamat}</p>
        ${l.patokan ? html`<p class="text-zinc-600 dark:text-zinc-300">Patokan: ${l.patokan}</p>` : ''}
        ${l.lat !== null && l.lng !== null ? html`<p><a href="https://www.openstreetmap.org/?mlat=${l.lat}&amp;mlon=${l.lng}#map=18/${l.lat}/${l.lng}" target="_blank" rel="noopener" class="font-bold text-teal-700 hover:underline dark:text-teal-400"><i class="fa-solid fa-map-location-dot"></i> Lihat di peta</a></p>` : ''}`
        : html`<p class="text-zinc-500 dark:text-zinc-400">Belum diisi. Pembeli memakai alamat ini untuk menemukan dagangan Anda.</p>`}
      </div>
      <a href="#/dagangan/alamat" class="shrink-0 rounded-xl border border-teal-600 px-3 py-1.5 text-sm font-bold text-teal-700 hover:bg-teal-50 dark:border-teal-500 dark:text-teal-400 dark:hover:bg-teal-950"><i class="fa-solid fa-pen"></i> ${l.alamat ? 'Ubah' : 'Isi'}</a>
    </div>
  </section>

  ${d.menu.length ? '' : html`<p class="py-10 text-center text-sm text-zinc-500 dark:text-zinc-400">Belum ada menu. Tekan Tambah takjil untuk mulai berjualan.</p>`}
  <div class="grid grid-cols-2 gap-3 md:grid-cols-4 md:gap-4">
    ${d.menu.map((t) => html`
    <article class="overflow-hidden rounded-2xl border border-teal-100 bg-white shadow-sm dark:border-teal-900 dark:bg-zinc-950">
      <a href="#/takjil/${t.id}" class="block">
        <img src="${T.gambar(t.gambar)}" alt="${t.nama}" loading="lazy" class="aspect-square w-full bg-zinc-100 object-cover dark:bg-zinc-900">
        <div class="space-y-1 p-3">
          <h2 class="line-clamp-2 font-bold leading-snug">${t.nama}</h2>
          <p class="font-bold text-teal-700 dark:text-teal-400">${t.harga_label}</p>
        </div>
      </a>
    </article>`)}
  </div>`;
    },
  });

  Rute.daftar('/dagangan/baru', {
    menu: 'takjil',
    judul: 'Tambah takjil',
    render: () => html`${T.tautanKembali('#/dagangan')}<div class="w-full">${T.formMenu(null)}</div>`,
    mulai: (ctx) => {
      T.pasangFormMenu(ctx);
      ctx.form('#formMenu', async (fd) => {
        await api('dagangan.tambah', fd);
        Aplikasi.info('Menu takjil ditambahkan.');
        ctx.pergi('/dagangan');
      });
    },
  });

  Rute.daftar('/dagangan/alamat', {
    menu: 'takjil',
    judul: 'Alamat dagangan',
    render: async (ctx) => {
      const d = await api('dagangan.alamat');
      ctx.data = d.alamat;
      return html`${T.tautanKembali('#/dagangan')}<div class="w-full">${T.formAlamat({ beli: false, alamat: d.alamat })}</div>`;
    },
    mulai: async (ctx) => {
      ctx.form('#formAlamat', async (fd) => {
        await api('dagangan.alamat_simpan', Object.fromEntries(fd));
        Aplikasi.info('Alamat dagangan disimpan.');
        ctx.pergi('/dagangan');
      });
      await PetaPilih.pasang(ctx, { lat: ctx.data.lat, lng: ctx.data.lng });
    },
  });

  Rute.daftar('/dagangan/pesanan', {
    menu: 'takjil',
    judul: 'Pesanan masuk',
    render: async (ctx) => {
      const d = await api('dagangan.pesanan', {}, { simpan: true });
      return html`
  ${T.tautanKembali('#/dagangan')}
  <div>
    <h1 class="text-3xl font-extrabold">Pesanan masuk</h1>
    <p class="text-sm text-zinc-500 dark:text-zinc-400">${d.pesanan.length} pesanan${d.baru ? ', ' + d.baru + ' baru' : ''}</p>
  </div>
  ${T.daftarPesanan(d.pesanan, 'masuk')}`;
    },
    mulai: (ctx) => T.pasangPesanan(ctx),
  });
})();
