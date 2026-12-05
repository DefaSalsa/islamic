// Riwayat kunjungan guru: semua murid, sudah atau belum datang ke rumah guru ini. Filter realtime di klien.
(() => {
  const tgl = (w) => new Date(w).toLocaleString('id-ID', { day: '2-digit', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' }).replace('.', ':');
  const kotak = 'w-full rounded-xl border border-zinc-300 bg-white px-3 py-2 text-sm text-zinc-900 dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-100';

  Rute.daftar('/riwayat', {
    peran: ['guru'],
    menu: 'riwayat',
    judul: 'Kunjungan',
    render: async (ctx) => {
      const d = await api('riwayat.daftar', {}, { simpan: true });
      const semua = d.daftar;
      const sudah = semua.filter((r) => r.waktu).length;
      return html`
  <div class="flex flex-wrap items-end justify-between gap-3">
    <div>
      <h1 class="text-3xl font-extrabold">Kunjungan</h1>
      <p class="text-sm text-zinc-500 dark:text-zinc-400"><span>${sudah}</span> sudah datang, <span>${semua.length - sudah}</span> belum datang, dari ${semua.length} murid</p>
    </div>
  </div>

  <div class="flex flex-wrap items-end justify-center gap-3 rounded-2xl border border-teal-100 bg-white p-4 shadow-sm dark:border-teal-900 dark:bg-zinc-950 md:grid md:grid-cols-5">
    <label class="col-span-2 w-full space-y-1 text-xs font-semibold text-zinc-500 dark:text-zinc-400 md:w-auto">Cari
      <input id="cariRiwayat" type="search" placeholder="Nama atau username" class="${kotak}">
    </label>
    <label class="w-[calc(50%-.375rem)] space-y-1 text-xs font-semibold text-zinc-500 dark:text-zinc-400 md:w-auto">Status
      <select id="filterStatus" class="${kotak}">
        <option value="">Semua</option>
        <option value="sudah">Sudah datang</option>
        <option value="belum">Belum datang</option>
      </select>
    </label>
    <label class="w-[calc(50%-.375rem)] space-y-1 text-xs font-semibold text-zinc-500 dark:text-zinc-400 md:w-auto">Kelas
      <select id="filterKelas" class="${kotak}">
        <option value="">Semua</option>
        ${d.kelas.map((k) => html`<option value="${k}">${k}</option>`)}
      </select>
    </label>
    <span id="jumlahTampil" class="col-span-2 w-full whitespace-nowrap text-sm text-zinc-500 dark:text-zinc-400 md:col-span-1 md:w-auto">${semua.length} murid</span>
  </div>

  <div class="overflow-x-auto rounded-2xl border border-teal-100 bg-white shadow-sm dark:border-teal-900 dark:bg-zinc-950">
    <table class="min-w-full text-sm">
      <thead class="bg-teal-50 text-left text-teal-800 dark:bg-teal-950/60 dark:text-teal-300">
        <tr>
          <th class="px-4 py-3 font-bold">Nama</th>
          <th class="px-4 py-3 font-bold">Kelas</th>
          <th class="px-4 py-3 font-bold">Username</th>
          <th class="px-4 py-3 font-bold">Status</th>
          <th class="px-4 py-3 font-bold">Waktu</th>
        </tr>
      </thead>
      <tbody class="divide-y divide-zinc-100 dark:divide-zinc-900">
        ${semua.length ? '' : html`<tr><td colspan="5" class="px-4 py-10 text-center text-zinc-500">Belum ada murid.</td></tr>`}
        <tr id="kosongRiwayat" class="hidden"><td colspan="5" class="px-4 py-10 text-center text-zinc-500">Tidak ada murid yang cocok dengan filter.</td></tr>
        ${semua.map((r) => html`
        <tr class="baris-riwayat hover:bg-zinc-50 dark:hover:bg-zinc-900/60"
            data-status="${r.waktu ? 'sudah' : 'belum'}" data-kelas="${r.kelas}"
            data-cari="${(r.nama + ' ' + r.username).toLowerCase()}">
          <td class="px-4 py-3 font-semibold">${r.nama}</td>
          <td class="px-4 py-3">${r.kelas
            ? html`<span class="rounded-lg bg-teal-100 px-2 py-1 text-xs font-bold text-teal-800 dark:bg-teal-900/60 dark:text-teal-300">${r.kelas}</span>`
            : html`<span class="text-zinc-400">-</span>`}</td>
          <td class="px-4 py-3 font-mono text-zinc-600 dark:text-zinc-300">${r.username}</td>
          <td class="px-4 py-3">${r.waktu
            ? html`<span class="rounded-lg bg-teal-100 px-2 py-1 text-xs font-bold text-teal-800 dark:bg-teal-900/60 dark:text-teal-300"><i class="fa-solid fa-circle-check mr-1"></i>Sudah datang</span>`
            : html`<span class="rounded-lg bg-zinc-100 px-2 py-1 text-xs font-bold text-zinc-600 dark:bg-zinc-800 dark:text-zinc-300"><i class="fa-regular fa-circle mr-1"></i>Belum datang</span>`}</td>
          <td class="px-4 py-3 text-zinc-600 dark:text-zinc-300">${r.waktu ? tgl(r.waktu) : html`<span class="text-zinc-400">-</span>`}</td>
        </tr>`)}
      </tbody>
    </table>
  </div>`;
    },
    mulai: (ctx) => {
      const q = ctx.isi.querySelector('#cariRiwayat');
      const status = ctx.isi.querySelector('#filterStatus');
      const kelas = ctx.isi.querySelector('#filterKelas');
      const jumlah = ctx.isi.querySelector('#jumlahTampil');
      const kosong = ctx.isi.querySelector('#kosongRiwayat');
      const baris = [...ctx.isi.querySelectorAll('.baris-riwayat')];
      const terapkan = () => {
        const kata = q.value.trim().toLowerCase();
        let n = 0;
        baris.forEach((b) => {
          const ok = (!kata || b.dataset.cari.includes(kata))
            && (!status.value || b.dataset.status === status.value)
            && (!kelas.value || b.dataset.kelas === kelas.value);
          b.classList.toggle('hidden', !ok);
          if (ok) n++;
        });
        jumlah.textContent = n + ' murid';
        kosong.classList.toggle('hidden', n > 0 || baris.length === 0);
      };
      q.addEventListener('input', terapkan);
      status.addEventListener('change', terapkan);
      kelas.addEventListener('change', terapkan);
    },
  });
})();
