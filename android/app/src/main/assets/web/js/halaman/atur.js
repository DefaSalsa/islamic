// Kelola akun guru dan murid (admin). Rute: /atur/guru dan /atur/murid, mode lewat query: ?baru=1, ?edit=ID, ?impor=1
(() => {
  const kotak = 'w-full rounded-xl border border-zinc-300 dark:border-zinc-800 bg-white dark:bg-zinc-900 px-4 py-2.5 focus:outline-none focus:ring-2 focus:ring-teal-500';
  const kotakKecil = 'w-full rounded-xl border border-zinc-300 bg-white px-3 py-2 text-sm text-zinc-900 dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-100';
  const kartu = 'rounded-2xl border border-teal-100 bg-white p-6 shadow-sm dark:border-teal-900 dark:bg-zinc-950';
  const lencana = 'rounded-lg bg-teal-100 px-2 py-1 text-xs font-bold text-teal-800 dark:bg-teal-900/60 dark:text-teal-300';
  // Hasil impor terakhir. Password hanya ada di sini, hilang saat aplikasi ditutup.
  let hasilImpor = null;

  const usernameDari = (nama) => nama.toLowerCase().replace(/[^a-z0-9]/g, '');

  for (const tabRute of ['guru', 'murid']) Rute.daftar('/atur/' + tabRute, {
    peran: ['admin'],
    menu: tabRute,
    judul: 'Kelola Akun',
    render: async (ctx) => {
      const tab = tabRute;
      const label = tab;
      const d = await api('atur.daftar', { tab }, { simpan: true });
      const daftar = d.daftar;
      const q = ctx.query;
      const edit = q.edit ? daftar.find((r) => r.id === Number(q.edit)) : null;
      const modeForm = !!(edit || q.baru);
      const modeImpor = !!q.impor;
            const dasar = '#/atur/' + tab;
      const f = edit || { id: 0, nama: '', username: '', is_admin: false, kelas: '' };
      const adaHapus = daftar.length > (tab === 'guru' ? 1 : 0);
      const kelasAda = [...new Set(daftar.map((r) => r.kelas).filter(Boolean))].sort();
      ctx.data = { tab, daftar, hasil: hasilImpor };

      return html`
  <div class="flex flex-wrap items-end justify-between gap-3">
    <div>
      <h1 class="text-3xl font-extrabold">Akun ${label}</h1>
      <p class="text-sm text-zinc-500 dark:text-zinc-400">Total ${daftar.length} ${label}.</p>
    </div>
    <button id="hapusSemua" type="button" ${adaHapus ? '' : 'disabled'} class="inline-flex items-center gap-2 rounded-xl border border-red-300 px-4 py-2 text-sm font-semibold text-red-600 hover:bg-red-50 disabled:cursor-not-allowed disabled:opacity-40 dark:border-red-900 dark:text-red-400 dark:hover:bg-red-950"><i class="fa-solid fa-trash"></i> Hapus semua ${label}</button>
  </div>

  <div class="space-y-3 md:hidden">
      <button type="button" data-buka-form="wadahAkun" class="w-full rounded-xl bg-teal-600 py-3 font-bold text-white shadow hover:bg-teal-700 dark:bg-teal-500 dark:text-black dark:hover:bg-teal-400 md:hidden"><i class="fa-solid fa-user-plus mr-1"></i> Tambah ${label}</button>
      <button type="button" data-buka-form="wadahImpor" class="w-full rounded-xl bg-teal-600 py-3 font-bold text-white shadow hover:bg-teal-700 dark:bg-teal-500 dark:text-black dark:hover:bg-teal-400 md:hidden"><i class="fa-solid fa-file-excel mr-1"></i> Impor dari Excel</button>
  </div>

  <div class="grid gap-6 md:grid-cols-[360px_1fr]">
    <div class="flex h-fit flex-col gap-6">
      <div id="wadahAkun" class="form-hp ${modeForm ? 'buka' : ''} ${kartu}">
      <button type="button" data-tutup-form class="mb-4 inline-flex items-center gap-2 text-sm font-semibold text-teal-700 dark:text-teal-400 md:hidden"><i class="fa-solid fa-arrow-left"></i> Kembali</button>
      <h2 class="mb-4 text-lg font-bold"><i class="fa-solid fa-user-plus mr-1 text-teal-600 dark:text-teal-400"></i> ${f.id ? 'Ubah ' : 'Tambah '}${label}</h2>
      <form id="formAkun" class="space-y-4">
        <input type="hidden" name="id" value="${f.id}">
        <div>
          <label class="mb-1 block text-sm font-semibold">Nama</label>
          <input name="nama" required maxlength="100" value="${f.nama}" class="${kotak}">
        </div>
        <div>
          <label class="mb-1 block text-sm font-semibold">Username</label>
          <p id="prevUser" class="rounded-xl bg-zinc-50 px-4 py-2.5 font-mono text-sm text-zinc-600 dark:bg-zinc-900 dark:text-zinc-300">${f.id ? f.username : '(otomatis dari nama)'}</p>
          <p class="mt-1 text-xs text-zinc-500 dark:text-zinc-400">Otomatis dari nama: huruf kecil, tanpa spasi. Ikut berubah jika nama diubah.</p>
        </div>
        <div>
          <label class="mb-1 block text-sm font-semibold">Password ${f.id ? html`<span class="font-normal text-zinc-500">(kosongkan jika tidak diubah)</span>` : ''}</label>
          <input name="password" type="password" ${f.id ? '' : 'required'} minlength="6" autocomplete="new-password" class="${kotak}">
          <p class="mt-1 text-xs text-zinc-500 dark:text-zinc-400">Minimal 6 karakter.</p>
        </div>
        ${tab === 'guru'
          ? html`<label class="flex items-center gap-2 text-sm">
              <input type="checkbox" name="is_admin" value="1" ${f.is_admin ? 'checked' : ''} class="h-4 w-4 accent-teal-600 dark:accent-teal-500"> Jadikan admin <span class="text-xs text-zinc-500">(bisa mengelola akun)</span>
            </label>`
          : html`<div>
              <label class="mb-1 block text-sm font-semibold">Kelas</label>
              <input name="kelas" maxlength="20" value="${f.kelas || ''}" placeholder="Contoh: XII IPA 1" class="${kotak}">
            </div>`}
        <button class="w-full rounded-xl bg-teal-600 py-2.5 font-bold text-white shadow hover:bg-teal-700 dark:bg-teal-500 dark:text-black dark:hover:bg-teal-400"><i class="fa-solid fa-floppy-disk mr-1"></i> Simpan</button>
      </form>
      </div>

      <section id="wadahImpor" class="form-hp ${modeImpor ? 'buka' : ''} space-y-4 ${kartu}">
        <button type="button" data-tutup-form class="inline-flex items-center gap-2 text-sm font-semibold text-teal-700 dark:text-teal-400 md:hidden"><i class="fa-solid fa-arrow-left"></i> Kembali</button>
        <h2 class="text-lg font-bold"><i class="fa-solid fa-file-excel mr-1 text-teal-600 dark:text-teal-400"></i> Impor ${label} dari CSV / XLSX</h2>
        <p class="text-sm text-zinc-500 dark:text-zinc-400">
          File harus punya baris header berisi kolom <code class="font-mono">nama</code>${tab === 'guru' ? '' : html`, <code class="font-mono">kelas</code>`}, dan <code class="font-mono">password</code>. Urutan kolom bebas. Username dibuat otomatis dari nama. Password wajib diisi, minimal 6 karakter.
        </p>
        <form id="formImpor" class="space-y-4">
          <input type="file" name="berkas" id="berkasInput" accept=".csv,.xlsx,text/csv,text/comma-separated-values,application/csv,application/vnd.ms-excel,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" class="block w-full text-sm file:mr-3 file:rounded-lg file:border-0 file:bg-teal-600 file:px-4 file:py-2 file:font-semibold file:text-white hover:file:bg-teal-700 dark:file:bg-teal-500 dark:file:text-black">
          <button class="w-full rounded-xl border border-teal-600 py-2.5 font-bold text-teal-700 hover:bg-teal-50 dark:border-teal-500 dark:text-teal-400 dark:hover:bg-teal-950"><i class="fa-solid fa-upload mr-1"></i> Impor ${label}</button>
        </form>
        <div class="flex flex-col gap-2 text-sm">
          <button type="button" data-template="xlsx" class="inline-flex items-center gap-2 font-semibold text-teal-700 hover:underline dark:text-teal-400"><i class="fa-solid fa-download"></i> Unduh template XLSX</button>
          <button type="button" data-template="csv" class="inline-flex items-center gap-2 font-semibold text-teal-700 hover:underline dark:text-teal-400"><i class="fa-solid fa-download"></i> Unduh template CSV</button>
        </div>
      </section>

      ${hasilImpor ? html`
      <section class="anim-fade-up space-y-3 ${kartu}">
        <h2 class="text-lg font-bold">${hasilImpor.length} ${label} berhasil diimpor</h2>
        <p class="text-xs font-semibold text-red-600 dark:text-red-400">Unduh atau catat sekarang. Password hanya tampil di sini.</p>
        <div class="max-h-64 overflow-auto rounded-xl border border-teal-100 dark:border-teal-900">
          <table class="min-w-full text-left text-xs">
            <thead class="bg-teal-50 text-teal-800 dark:bg-teal-950/60 dark:text-teal-300"><tr><th class="px-3 py-2 font-bold">Nama</th><th class="px-3 py-2 font-bold">Username</th><th class="px-3 py-2 font-bold">Password</th></tr></thead>
            <tbody class="divide-y divide-zinc-100 dark:divide-zinc-900">
              ${hasilImpor.map((h) => html`<tr><td class="px-3 py-2">${h.nama}</td><td class="px-3 py-2 font-mono">${h.username}</td><td class="px-3 py-2 font-mono">${h.password}</td></tr>`)}
            </tbody>
          </table>
        </div>
        <div class="flex gap-2 text-xs">
          <button type="button" data-hasil="xlsx" class="rounded-lg bg-teal-600 px-3 py-2 font-bold text-white dark:bg-teal-500 dark:text-black">Unduh XLSX</button>
          <button type="button" data-hasil="csv" class="rounded-lg border border-teal-600 px-3 py-2 font-bold text-teal-700 dark:border-teal-500 dark:text-teal-400">Unduh CSV</button>
        </div>
      </section>` : ''}
    </div>

    <div class="min-w-0">
      <div class="mb-4 flex flex-wrap items-end justify-center gap-3 rounded-2xl border border-teal-100 bg-white p-4 shadow-sm dark:border-teal-900 dark:bg-zinc-950 md:grid md:grid-cols-4">
        <label class="col-span-2 w-full space-y-1 text-xs font-semibold text-zinc-500 dark:text-zinc-400 md:w-auto">Cari
          <input id="cariAtur" type="search" placeholder="Nama atau username" aria-label="Cari" class="${kotakKecil}">
        </label>
        ${tab === 'murid'
          ? html`<label class="col-span-2 w-full space-y-1 text-xs font-semibold text-zinc-500 dark:text-zinc-400 md:col-span-1 md:w-auto">Kelas
              <select id="filterAtur" class="${kotakKecil}"><option value="">Semua</option>${kelasAda.map((k) => html`<option value="${k}">${k}</option>`)}</select>
            </label>`
          : html`<label class="col-span-2 w-full space-y-1 text-xs font-semibold text-zinc-500 dark:text-zinc-400 md:col-span-1 md:w-auto">Lokasi
              <select id="filterAtur" class="${kotakKecil}"><option value="">Semua</option><option value="sudah">Sudah diatur</option><option value="belum">Belum diatur</option></select>
            </label>`}
        <span id="jumlahAtur" class="col-span-2 w-full whitespace-nowrap text-sm text-zinc-500 dark:text-zinc-400 md:col-span-1 md:w-auto">${daftar.length} ${label}</span>
      </div>

      <div class="overflow-x-auto rounded-2xl border border-teal-100 bg-white shadow-sm dark:border-teal-900 dark:bg-zinc-950">
        <table class="min-w-full text-sm">
          <thead class="bg-teal-50 text-left text-teal-800 dark:bg-teal-950/60 dark:text-teal-300">
            <tr>
              <th class="px-4 py-3 font-bold">Nama</th>
              <th class="px-4 py-3 font-bold">${tab === 'guru' ? 'Lokasi' : 'Kelas'}</th>
              <th class="px-4 py-3 font-bold">Username</th>
              <th class="px-4 py-3 text-right font-bold">Aksi</th>
            </tr>
          </thead>
          <tbody class="divide-y divide-zinc-100 dark:divide-zinc-900">
            ${daftar.length ? '' : html`<tr><td colspan="4" class="px-4 py-10 text-center text-zinc-500">Belum ada data.</td></tr>`}
            <tr id="kosongAtur" class="hidden"><td colspan="4" class="px-4 py-10 text-center text-zinc-500">Tidak ada yang cocok dengan filter.</td></tr>
            ${daftar.map((r) => html`
            <tr class="baris-atur hover:bg-zinc-50 dark:hover:bg-zinc-900/60"
                data-filter="${tab === 'guru' ? (r.lokasi_diatur ? 'sudah' : 'belum') : (r.kelas || '')}"
                data-cari="${(r.nama + ' ' + r.username).toLowerCase()}">
              <td class="px-4 py-3 font-semibold">
                ${r.nama}
                ${tab === 'guru' && r.is_admin ? html`<span class="ml-1 rounded bg-teal-600 px-1.5 py-0.5 text-[10px] font-bold text-white">ADMIN</span>` : ''}
                ${r.id === d.saya ? html`<span class="ml-1 text-[10px] text-zinc-500">(Anda)</span>` : ''}
              </td>
              <td class="px-4 py-3">
                ${tab === 'guru'
                  ? html`${r.lokasi_diatur
                      ? html`<span class="${lencana}">Sudah diatur</span>`
                      : html`<span class="rounded-lg bg-amber-100 px-2 py-1 text-xs font-bold text-amber-800 dark:bg-amber-900/50 dark:text-amber-300">Belum diatur</span>`}
                    ${r.alamat ? html`<p class="mt-1 text-xs text-zinc-500 dark:text-zinc-400">${r.alamat}</p>` : ''}`
                  : (r.kelas ? html`<span class="${lencana}">${r.kelas}</span>` : html`<span class="text-zinc-400">-</span>`)}
              </td>
              <td class="px-4 py-3 font-mono text-zinc-600 dark:text-zinc-300">${r.username}</td>
              <td class="px-4 py-3">
                <div class="flex justify-end gap-1">
                  <a href="${dasar}?edit=${r.id}" title="Ubah" aria-label="Ubah" class="flex h-9 w-9 items-center justify-center rounded-lg border border-teal-300 text-teal-700 hover:bg-teal-50 dark:border-teal-800 dark:text-teal-400 dark:hover:bg-teal-950"><i class="fa-solid fa-pen"></i></a>
                  ${r.id !== d.saya ? html`<button type="button" data-hapus="${r.id}" title="Hapus" aria-label="Hapus" class="flex h-9 w-9 items-center justify-center rounded-lg border border-red-200 text-red-600 hover:bg-red-50 dark:border-red-900 dark:text-red-400 dark:hover:bg-red-950"><i class="fa-solid fa-trash"></i></button>` : ''}
                </div>
              </td>
            </tr>`)}
          </tbody>
        </table>
      </div>
    </div>
  </div>`;
    },

    mulai: (ctx) => {
      const { tab } = ctx.data;
      const dasar = '/atur/' + tab;
      const el = (s) => ctx.isi.querySelector(s);

      // Pratinjau username saat mengetik nama
      const nama = el('#formAkun [name=nama]');
      const prev = el('#prevUser');
      nama.addEventListener('input', () => {
        prev.textContent = usernameDari(nama.value) || '(otomatis dari nama)';
      });

      ctx.form('#formAkun', async (fd) => {
        const data = Object.fromEntries(fd);
        data.tab = tab;
        data.is_admin = fd.get('is_admin') ? 1 : 0;
        await api('atur.simpan', data);
        Aplikasi.info(data.id && data.id !== '0' ? 'Akun diperbarui.' : 'Akun ditambahkan.');
        ctx.pergi(dasar);
      });

      ctx.form('#formImpor', async (fd, form) => {
        const file = form.querySelector('#berkasInput').files[0];
        if (!file) throw new GalatApi('Pilih berkas CSV atau XLSX terlebih dahulu.', 422);
        if (file.size > 2 * 1024 * 1024) throw new GalatApi('Berkas maksimal 2 MB.', 422);
        fd.set('tab', tab);
        const j = await api('atur.impor', fd);
        hasilImpor = j.hasil;
        Aplikasi.info(j.hasil.length + ' akun diimpor.');
        if (ctx.query.impor) ctx.pergi(dasar, true); else await ctx.segarkan();
      });

      ctx.pada('click', '[data-tutup-form]', () => { if (ctx.query.edit || ctx.query.baru || ctx.query.impor) setTimeout(() => ctx.pergi(dasar, true), 340); });
      ctx.pada('click', '[data-template]', (e, t) => {
        unduh('atur.template', { tab, format: t.dataset.template }, 'template-' + tab).catch((x) => Aplikasi.info(x.pesan || x.message));
      });
      ctx.pada('click', '[data-hasil]', (e, t) => {
        unduh('atur.hasil', { tab, format: t.dataset.hasil, baris: hasilImpor || [] }, 'akun-baru').catch((x) => Aplikasi.info(x.pesan || x.message));
      });

      ctx.pada('click', '[data-hapus]', async (e, t) => {
        if (!confirm('Hapus akun ini? Data kunjungan terkait ikut terhapus.')) return;
        try {
          await api('atur.hapus', { tab, id: Number(t.dataset.hapus) });
          Aplikasi.info('Akun dihapus.');
          await ctx.segarkan();
        } catch (x) { Aplikasi.info(x.pesan || x.message); }
      });

      el('#hapusSemua').addEventListener('click', async () => {
        const ket = tab === 'guru' ? 'guru (kecuali akun Anda)' : 'murid';
        if (!confirm('Hapus SEMUA ' + ket + '? Data kunjungan terkait ikut terhapus dan tidak bisa dikembalikan.')) return;
        try {
          await api('atur.hapus_semua', { tab });
          Aplikasi.info('Semua ' + ket + ' dihapus.');
          await ctx.segarkan();
        } catch (x) { Aplikasi.info(x.pesan || x.message); }
      });

      // Filter realtime
      const q = el('#cariAtur'), saring = el('#filterAtur'), jumlah = el('#jumlahAtur'), kosong = el('#kosongAtur');
      const baris = [...ctx.isi.querySelectorAll('.baris-atur')];
      const terapkan = () => {
        const kata = q.value.trim().toLowerCase();
        let n = 0;
        baris.forEach((b) => {
          const ok = (!kata || b.dataset.cari.includes(kata)) && (!saring.value || b.dataset.filter === saring.value);
          b.classList.toggle('hidden', !ok);
          if (ok) n++;
        });
        jumlah.textContent = n + ' ' + tab;
        kosong.classList.toggle('hidden', n > 0 || baris.length === 0);
      };
      q.addEventListener('input', terapkan);
      saring.addEventListener('change', terapkan);
    },
  });
})();
