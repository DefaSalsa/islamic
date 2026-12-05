// Lokasi rumah guru: alamat, patokan, dan titik di peta. Murid hanya bisa mencatat kunjungan dalam radius dari titik ini.
Rute.daftar('/rumah', {
  peran: ['guru'],
  menu: 'rumah',
  judul: 'Lokasi Rumah',
  render: async (ctx) => {
    const d = await api('rumah.ambil');
    ctx.data = d;
    const kotak = 'w-full rounded-xl border border-zinc-300 bg-white px-4 py-2.5 focus:outline-none focus:ring-2 focus:ring-teal-500 dark:border-zinc-800 dark:bg-zinc-900';
    return html`
  <div>
    <h1 class="text-3xl font-extrabold">Lokasi rumah</h1>
    <p class="text-sm text-zinc-500 dark:text-zinc-400">Atur alamat dan titik rumah Anda di peta. Murid hanya bisa mencatat kunjungan dalam radius ${d.radius_m} m dari titik ini.</p>
  </div>

  <form id="formRumah" class="space-y-5 rounded-2xl border border-teal-100 bg-white p-6 shadow-sm dark:border-teal-900 dark:bg-zinc-950">
    <div>
      <label class="mb-1 block text-sm font-semibold">Alamat</label>
      <input name="alamat" maxlength="255" placeholder="Jalan Yogyakarta, Arso IX" value="${d.alamat}" class="${kotak}">
    </div>
    <div>
      <label class="mb-1 block text-sm font-semibold">Patokan</label>
      <input name="patokan" maxlength="255" placeholder="Kios warna ungu" value="${d.patokan}" class="${kotak}">
    </div>
    ${PetaPilih.html({ lat: d.lat, lng: d.lng })}
    <button class="w-full rounded-xl bg-teal-600 py-2.5 font-bold text-white shadow hover:bg-teal-700 dark:bg-teal-500 dark:text-black dark:hover:bg-teal-400"><i class="fa-solid fa-floppy-disk mr-1"></i> Simpan lokasi</button>
  </form>`;
  },
  mulai: async (ctx) => {
    const d = ctx.data;
    ctx.form('#formRumah', async (fd) => {
      await api('rumah.simpan', Object.fromEntries(fd));
      Aplikasi.info('Lokasi rumah tersimpan.');
    });
    await PetaPilih.pasang(ctx, { lat: d.lat, lng: d.lng, radius: d.radius_m });
  },
});
