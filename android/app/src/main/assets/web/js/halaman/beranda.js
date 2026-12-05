// Beranda murid. Contoh pola halaman: ambil data lewat api(), render dengan html``, pasang kejadian di mulai().
Rute.daftar('/beranda', {
  peran: ['murid'],
  menu: 'beranda',
  judul: 'Beranda',
  render: async (ctx) => {
    const d = await api('beranda.murid', {}, { simpan: true });
    const sholat = d.tampil_sholat;
    const nilai = sholat ? d.sholat_selesai : d.sudah_kunjungan;
    const batas = sholat ? d.sholat_total : d.total_rumah;
    const pct = batas > 0 ? Math.min(100, Math.round(nilai / batas * 100)) : 0;
    const kartu = [
      ['#/scan', 'fa-qrcode', 'Scan QR', 'Catat kunjungan'],
      ['#/lacak', 'fa-map-location-dot', 'Lacak rumah', 'Guru terdekat'],
      ['#/kunjungan', 'fa-clock-rotate-left', 'Kunjungan', 'Sudah dan belum berkunjung'],
      ['#/ramadhan', 'fa-moon', 'Ramadhan', 'Sholat dan tadarus'],
    ];
    return html`
  <div>
    <h1 class="text-3xl font-extrabold">Beranda</h1>
    <p class="text-sm text-zinc-500 dark:text-zinc-400">Halo, ${d.nama}${d.kelas ? ' · Kelas ' + d.kelas : ''}</p>
  </div>

  <section class="anim-zoom-in rounded-2xl border border-teal-100 bg-white p-6 shadow-sm dark:border-teal-900 dark:bg-zinc-950">
    <p class="text-sm text-zinc-500 dark:text-zinc-400">${sholat ? 'Sholat hari ini · Ramadhan hari ke-' + d.hari_ramadhan : 'Sudah berkunjung ke'}</p>
    <p data-progres class="anim-count-up mt-1 text-4xl font-extrabold text-teal-600 dark:text-teal-400">${nilai} <span class="text-lg font-semibold text-zinc-500 dark:text-zinc-400">/ ${batas} ${sholat ? 'sholat' : 'rumah guru'}</span></p>
    <div class="mt-4 h-3 w-full overflow-hidden rounded-full bg-teal-100 dark:bg-teal-950">
      <div class="h-full rounded-full bg-teal-600 transition-all dark:bg-teal-500" style="width: ${pct}%"></div>
    </div>
  </section>

  <nav class="stagger grid grid-cols-2 gap-4 md:grid-cols-4 md:gap-5">
    ${kartu.map(([href, ikon, judul, ket]) => html`
    <a href="${href}" class="btn-press group flex flex-col items-center rounded-2xl border border-teal-100 bg-white p-4 text-center shadow-sm transition hover:-translate-y-1 hover:border-teal-400 dark:border-teal-900 dark:bg-zinc-950">
      <div class="flex h-12 w-12 items-center justify-center rounded-xl bg-teal-50 text-xl text-teal-600 transition group-hover:bg-teal-600 group-hover:text-white dark:bg-teal-950 dark:text-teal-400"><i class="fa-solid ${ikon}"></i></div>
      <h2 class="mt-3 text-lg font-bold md:mt-4 md:text-xl">${judul}</h2>
      <p class="mt-1 text-sm text-zinc-500 dark:text-zinc-400">${ket}</p>
    </a>`)}
  </nav>`;
  },
});
