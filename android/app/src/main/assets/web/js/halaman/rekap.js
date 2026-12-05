// Rekap murid (admin): daftar murid, rekap Lebaran + Ramadhan per murid, ekspor, hapus semua. Rute: /rekap?murid=ID
(() => {
  const kartu = 'min-w-0 rounded-2xl border border-teal-100 bg-white p-6 shadow-sm dark:border-teal-900 dark:bg-zinc-950';
  const h4 = 'mb-1 text-sm font-bold uppercase tracking-wide text-zinc-500 dark:text-zinc-400';
  const abu = 'text-xs text-zinc-500 dark:text-zinc-400';
  const tgl = (w) => new Date(w).toLocaleString('id-ID', { day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit' }).replace('.', ':');
  const tombol = (jenis, label) => html`
      <div class="flex w-full items-center gap-2 rounded-2xl border border-teal-100 p-1.5 md:w-auto dark:border-teal-900">
        <span class="w-24 shrink-0 px-2 text-sm font-bold text-zinc-600 dark:text-zinc-300">${label}</span>
        <div class="flex flex-1 gap-2 md:flex-none">
          <button type="button" data-ekspor="${jenis}" data-format="xlsx" class="btn-press flex-1 md:w-28 md:flex-none inline-flex items-center justify-center gap-2 rounded-xl bg-teal-600 px-3 py-2 text-sm font-bold text-white dark:bg-teal-500 dark:text-black"><i class="fa-solid fa-file-excel"></i> XLSX</button>
          <button type="button" data-ekspor="${jenis}" data-format="csv" class="btn-press flex-1 md:w-28 md:flex-none inline-flex items-center justify-center gap-2 rounded-xl border border-teal-600 px-3 py-2 text-sm font-bold text-teal-700 dark:border-teal-500 dark:text-teal-400"><i class="fa-solid fa-file-csv"></i> CSV</button>
        </div>
      </div>`;

  const detail = (r) => {
    const l = r.lebaran, ra = r.ramadhan;
    return html`
      <section class="${kartu}">
        <h3 class="mb-4 flex items-center gap-2 text-lg font-bold">
          <i class="fa-solid fa-house-circle-check text-teal-600 dark:text-teal-400"></i> Lebaran
          <span class="rounded-lg bg-teal-100 px-2 py-0.5 text-xs font-bold text-teal-800 dark:bg-teal-900/60 dark:text-teal-300">${l.sudah.length} sudah · ${l.belum.length} belum</span>
        </h3>
        <h4 class="${h4}">Sudah dikunjungi</h4>
        ${l.sudah.length ? '' : html`<p class="mb-4 text-sm ${abu}">Belum ada.</p>`}
        <ul class="mb-4 divide-y divide-zinc-100 dark:divide-zinc-900">
          ${l.sudah.map((k) => html`<li class="flex items-start justify-between gap-3 py-2">
            <div class="min-w-0"><p class="font-semibold">${k.guru}</p>${k.alamat ? html`<p class="${abu}">${k.alamat}</p>` : ''}</div>
            <span class="shrink-0 ${abu}">${k.jarak_m} m · ${tgl(k.waktu)}</span></li>`)}
        </ul>
        <h4 class="${h4}">Belum dikunjungi</h4>
        ${l.belum.length ? '' : html`<p class="text-sm ${abu}">Semua rumah sudah dikunjungi.</p>`}
        <ul class="divide-y divide-zinc-100 dark:divide-zinc-900">
          ${l.belum.map((g) => html`<li class="py-2"><p class="font-semibold">${g.guru}</p>${g.alamat ? html`<p class="${abu}">${g.alamat}</p>` : ''}</li>`)}
        </ul>
      </section>

      <section class="${kartu}">
        <h3 class="mb-1 flex items-center gap-2 text-lg font-bold"><i class="fa-solid fa-moon text-teal-600 dark:text-teal-400"></i> Ramadhan</h3>
        <p class="mb-4 text-sm ${abu}">${ra.mulai ? 'Mulai ' + ra.mulai : 'Murid belum mengisi tanggal mulai'}</p>
        <div class="mb-6 grid gap-3 md:grid-cols-3">
          <div class="rounded-xl bg-zinc-50 p-4 dark:bg-zinc-900"><p class="${abu}">Sholat tercatat</p><p class="text-2xl font-extrabold">${ra.sholat_tercatat} <span class="text-sm font-normal text-zinc-500">/ ${ra.sholat_mungkin}</span></p></div>
          <div class="rounded-xl bg-zinc-50 p-4 dark:bg-zinc-900"><p class="${abu}">Hari ada tadarus</p><p class="text-2xl font-extrabold">${ra.hari_ada_tadarus} <span class="text-sm font-normal text-zinc-500">/ ${ra.hari_total}</span></p></div>
          <div class="rounded-xl bg-zinc-50 p-4 dark:bg-zinc-900"><p class="${abu}">Total ayat dibaca</p><p class="text-2xl font-extrabold">${ra.total_ayat}</p></div>
        </div>
        <h4 class="mb-2 ${h4}">Sholat per jenis (dari ${ra.hari_total} hari)</h4>
        <div class="mb-6 grid gap-2 md:grid-cols-2">
          ${ra.jenis.map((j) => html`<div class="flex items-center justify-between rounded-lg border border-zinc-100 px-3 py-2 text-sm dark:border-zinc-900"><span class="font-semibold">${j.label}</span><span class="text-zinc-600 dark:text-zinc-300">${j.jumlah} / ${ra.hari_total}</span></div>`)}
        </div>
        <h4 class="mb-2 ${h4}">Catatan per hari</h4>
        <div class="overflow-x-auto">
          <table class="w-full min-w-[44rem] text-left text-sm">
            <thead class="text-xs text-zinc-500 dark:text-zinc-400"><tr>
              <th class="py-2 pr-3 font-semibold">Hari</th><th class="py-2 pr-3 font-semibold whitespace-nowrap">Tanggal</th>
              ${ra.jenis.map((j) => html`<th class="py-2 px-2 text-center font-semibold whitespace-nowrap">${j.label}</th>`)}
              <th class="py-2 font-semibold">Tadarus</th></tr></thead>
            <tbody class="divide-y divide-zinc-100 dark:divide-zinc-900">
              ${ra.hari.map((d) => html`<tr class="align-top">
                <td class="py-2 pr-3 font-semibold">${d.hari === ra.hari_min ? 'H-1' : d.hari}</td>
                <td class="py-2 pr-3 whitespace-nowrap ${abu}">${d.tanggal || '-'}</td>
                ${ra.jenis.map((j) => { const s = d.sholat[j.kode] || {}; return html`<td class="py-2 px-2 text-center">
                  ${s.selesai
                    ? html`<span class="inline-flex h-5 w-5 items-center justify-center rounded border-2 border-teal-600 bg-teal-600 text-white dark:border-teal-500 dark:bg-teal-500 dark:text-black"><i class="fa-solid fa-check text-[10px]"></i></span>
                      ${s.ttd ? html`<img src="${s.ttd}" alt="Tanda tangan imam" class="mx-auto mt-1 h-10 w-28 rounded border border-zinc-200 bg-white object-contain dark:border-zinc-700">` : ''}
                      ${s.nama_imam ? html`<span class="mt-0.5 block whitespace-nowrap text-[11px] ${abu}">Imam: ${s.nama_imam}</span>` : ''}`
                    : html`<span class="inline-block h-5 w-5 rounded border-2 border-zinc-300 dark:border-zinc-700"></span>`}</td>`; })}
                <td class="py-2">
                  ${d.tadarus.length ? '' : html`<span class="text-zinc-400">-</span>`}
                  ${d.tadarus.map((b) => html`<div>${b.surah}. ${b.nama} · ayat ${b.mulai}–${b.sampai}</div>`)}
                  ${d.ttd_tadarus ? html`<div class="mt-1.5"><img src="${d.ttd_tadarus.ttd}" alt="Tanda tangan tadarus" class="h-10 w-28 rounded border border-zinc-200 bg-white object-contain dark:border-zinc-700"><span class="block whitespace-nowrap text-[11px] ${abu}">${d.ttd_tadarus.peran}: ${d.ttd_tadarus.nama}</span></div>` : ''}
                </td></tr>`)}
            </tbody>
          </table>
        </div>
      </section>`;
  };

  Rute.daftar('/rekap', {
    peran: ['admin'],
    menu: 'rekap',
    judul: 'Rekap Murid',
    render: async (ctx) => {
      const d = await api('rekap.daftar', {}, { simpan: true });
      const pilih = Number(ctx.query.murid || 0);
      const r = pilih ? await api('rekap.murid', { murid_id: pilih }) : null;
      ctx.data = d;
      return html`
  <div class="flex flex-wrap items-end justify-between gap-3">
    <div class="flex flex-wrap items-center gap-3">
      <div><h1 class="text-3xl font-extrabold">Rekap murid</h1><p class="text-sm ${abu}">${d.murid.length} murid</p></div>
      <button id="hapusSemua" type="button" class="inline-flex items-center gap-2 rounded-xl border border-red-300 px-4 py-2 text-sm font-semibold text-red-600 hover:bg-red-50 dark:border-red-900 dark:text-red-400 dark:hover:bg-red-950"><i class="fa-solid fa-trash"></i> Hapus semua data</button>
    </div>
    <div class="flex w-full flex-col gap-3 md:w-auto md:flex-row">${tombol('lebaran', 'Lebaran')}${tombol('ramadhan', 'Ramadhan')}</div>
  </div>

  <div class="grid items-start gap-6 md:grid-cols-[20rem_minmax(0,1fr)]">
    <section class="min-w-0 overflow-hidden rounded-2xl border border-teal-100 bg-white shadow-sm dark:border-teal-900 dark:bg-zinc-950">
      <div class="space-y-2 border-b border-zinc-100 p-4 dark:border-zinc-900">
        <select id="filterKelas" class="w-full rounded-xl border border-zinc-300 bg-white px-3 py-2 text-sm dark:border-zinc-800 dark:bg-zinc-900">
          <option value="">Semua kelas</option>${d.kelas.map((k) => html`<option value="${k}">${k}</option>`)}
        </select>
        <input id="cari" type="search" placeholder="Cari nama murid" class="w-full rounded-xl border border-zinc-300 bg-white px-3 py-2 text-sm dark:border-zinc-800 dark:bg-zinc-900">
      </div>
      ${d.murid.length ? '' : html`<p class="px-6 py-10 text-center text-sm ${abu}">Belum ada murid.</p>`}
      <ul id="daftar" class="max-h-[32rem] divide-y divide-zinc-100 overflow-y-auto dark:divide-zinc-900">
        ${d.murid.map((m) => html`<li class="baris" data-id="${m.id}" data-kelas="${m.kelas}" data-cari="${(m.nama + ' ' + m.username).toLowerCase()}">
          <a href="#/rekap?murid=${m.id}" class="flex items-center justify-between gap-3 px-4 py-3 ${m.id === pilih ? 'bg-teal-50 dark:bg-teal-950' : 'hover:bg-zinc-50 dark:hover:bg-zinc-900/60'}">
            <span class="min-w-0"><span class="block truncate font-semibold">${m.nama}</span><span class="${abu}">${m.kelas || '-'}</span></span>
            <span class="shrink-0 rounded-lg bg-zinc-100 px-2 py-0.5 text-xs font-bold text-zinc-700 dark:bg-zinc-800 dark:text-zinc-300">${m.jml_kunjungan} rumah</span>
          </a></li>`)}
      </ul>
    </section>
    <div class="min-w-0 space-y-6">
      ${r ? detail(r) : html`<section class="rounded-2xl border border-dashed border-teal-200 bg-white p-10 text-center text-sm ${abu} dark:border-teal-900 dark:bg-zinc-950"><i class="fa-solid fa-user-graduate mb-2 text-2xl text-teal-500"></i><p>Pilih murid di daftar sebelah kiri untuk melihat rekap Lebaran dan Ramadhan.</p></section>`}
    </div>
  </div>`;
    },
    mulai: (ctx) => {
      const q = ctx.isi.querySelector('#cari'), k = ctx.isi.querySelector('#filterKelas');
      const baris = [...ctx.isi.querySelectorAll('#daftar .baris')];
      const terapkan = () => {
        const kata = q.value.trim().toLowerCase();
        baris.forEach((li) => li.classList.toggle('hidden', !((!kata || li.dataset.cari.includes(kata)) && (!k.value || li.dataset.kelas === k.value))));
      };
      q.addEventListener('input', terapkan);
      k.addEventListener('change', terapkan);
      // Ekspor hanya murid yang sedang tampil
      ctx.pada('click', '[data-ekspor]', (e, t) => {
        const ids = baris.filter((li) => !li.classList.contains('hidden')).map((li) => li.dataset.id).join(',');
        unduh('rekap.ekspor', { jenis: t.dataset.ekspor, format: t.dataset.format, ids, kelas: k.value }, t.dataset.ekspor)
          .catch((x) => Aplikasi.info(x.pesan || x.message));
      });
      ctx.isi.querySelector('#hapusSemua').addEventListener('click', async () => {
        if (!confirm('Hapus SEMUA data semua murid: kunjungan Lebaran dan seluruh catatan Ramadhan? Tindakan ini tidak bisa dikembalikan.')) return;
        try {
          const j = await api('rekap.hapus_semua', {});
          Aplikasi.info(j.pesan);
          ctx.pergi('/rekap', true);
          await ctx.segarkan();
        } catch (x) { Aplikasi.info(x.pesan || x.message); }
      });
    },
  });
})();
