// Kunjungan murid: rumah guru yang sudah dan belum dikunjungi.
Rute.daftar('/kunjungan', {
  peran: ['murid'],
  menu: 'riwayat',
  judul: 'Kunjungan',
  render: async (ctx) => {
    const d = await ctx.api('kunjungan.daftar', {}, { simpan: true });
    const { html } = ctx;
    const fmt = (w) => {
      const t = new Date(w);
      if (isNaN(t)) return '';
      const p = n => String(n).padStart(2, '0');
      return p(t.getDate()) + ' ' + t.toLocaleString('id-ID', { month: 'short' }) + ' ' + p(t.getHours()) + ':' + p(t.getMinutes());
    };
    return html`
  <div>
    <h1 class="text-3xl font-extrabold">Kunjungan</h1>
    <p class="text-sm text-zinc-500 dark:text-zinc-400">Rumah guru yang sudah dan belum kamu kunjungi.</p>
  </div>

  <div class="grid items-start gap-6 md:grid-cols-2">
    <section class="anim-fade-up rounded-2xl border border-teal-100 bg-white p-6 shadow-sm dark:border-teal-900 dark:bg-zinc-950">
      <h2 class="mb-4 flex items-center gap-2 text-lg font-bold">
        <i class="fa-solid fa-circle-check text-teal-600 dark:text-teal-400"></i> Sudah dikunjungi
        <span class="rounded-lg bg-teal-100 px-2 py-0.5 text-xs font-bold text-teal-800 dark:bg-teal-900/60 dark:text-teal-300">${d.sudah.length}</span>
      </h2>
      ${d.sudah.length ? '' : html`<p class="py-6 text-center text-sm text-zinc-500 dark:text-zinc-400">Belum ada.</p>`}
      <ul class="stagger divide-y divide-zinc-100 dark:divide-zinc-900">
        ${d.sudah.map(r => html`
        <li class="flex items-start justify-between gap-3 py-3">
          <div class="min-w-0">
            <p class="font-semibold">${r.nama}</p>
            ${r.alamat ? html`<p class="text-xs text-zinc-500 dark:text-zinc-400">${r.alamat}</p>` : ''}
          </div>
          <span class="shrink-0 text-xs text-zinc-500 dark:text-zinc-400">${fmt(r.waktu)}</span>
        </li>`)}
      </ul>
    </section>

    <section class="anim-fade-up rounded-2xl border border-teal-100 bg-white p-6 shadow-sm dark:border-teal-900 dark:bg-zinc-950">
      <h2 class="mb-4 flex items-center gap-2 text-lg font-bold">
        <i class="fa-regular fa-circle text-zinc-400"></i> Belum dikunjungi
        <span class="rounded-lg bg-zinc-100 px-2 py-0.5 text-xs font-bold text-zinc-700 dark:bg-zinc-800 dark:text-zinc-300">${d.belum.length}</span>
      </h2>
      ${d.belum.length ? '' : html`<p class="py-6 text-center text-sm text-zinc-500 dark:text-zinc-400">Semua rumah sudah dikunjungi.</p>`}
      <ul class="stagger divide-y divide-zinc-100 dark:divide-zinc-900">
        ${d.belum.map(r => html`
        <li class="py-3">
          <p class="font-semibold">${r.nama}</p>
          ${r.alamat ? html`<p class="text-xs text-zinc-500 dark:text-zinc-400">${r.alamat}</p>` : ''}
        </li>`)}
      </ul>
    </section>
  </div>`;
  },
});
