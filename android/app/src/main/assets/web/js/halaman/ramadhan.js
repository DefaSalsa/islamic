// Ramadhan murid: centang sholat, tadarus, tanda tangan (kanvas), dan tanggal mulai. Rute: /ramadhan?hari=1&tab=sholat
(() => {
  const INPUT = 'w-full rounded-xl border border-zinc-300 bg-white px-4 py-2.5 focus:outline-none focus:ring-2 focus:ring-teal-500 dark:border-zinc-800 dark:bg-zinc-900';
  const TOMBOL = 'btn-press rounded-xl bg-teal-600 px-4 py-2.5 font-bold text-white hover:bg-teal-700 dark:bg-teal-500 dark:text-black';

  Rute.daftar('/ramadhan', {
    peran: ['murid'],
    menu: 'ramadhan',
    judul: 'Ramadhan',
    render: async (ctx) => {
      const { html } = ctx;
      const q = ctx.query;
      const hari = Number.isFinite(Number(q.hari)) && q.hari !== undefined && q.hari !== '' ? Number(q.hari) : 1;
      const tab = q.tab === 'tadarus' ? 'tadarus' : 'sholat';
      const d = await ctx.api('ramadhan.data', { hari }, { simpan: true });
      const h = d.hari;
      const url = (t, n) => '#/ramadhan?tab=' + t + '&hari=' + n;
      const H1 = d.hari_min;

      // Form tanggal mulai
      if (d.mulai === null || (q.atur && !d.terkunci)) {
        return html`
  <section class="anim-fade-up space-y-4 rounded-2xl border border-teal-100 bg-white p-6 shadow-sm dark:border-teal-900 dark:bg-zinc-950">
    <div>
      <h1 class="text-2xl font-extrabold">Tanggal mulai Ramadhan</h1>
      <p class="text-sm text-zinc-500 dark:text-zinc-400">Isi tanggal hari pertama puasa Anda.</p>
    </div>
    <form id="formMulai" class="flex flex-wrap gap-2">
      <input id="tanggalMulai" name="tanggal" type="date" value="${d.mulai || ''}" class="rounded-xl border border-zinc-300 bg-white px-4 py-2.5 focus:outline-none focus:ring-2 focus:ring-teal-500 dark:border-zinc-800 dark:bg-zinc-900">
      <button type="submit" class="${TOMBOL}">Simpan</button>
      ${d.mulai ? html`<a href="${url(tab, h)}" class="rounded-xl border border-zinc-300 px-4 py-2.5 font-semibold dark:border-zinc-700">Batal</a>` : ''}
    </form>
  </section>`;
      }

      const det = d.detail;
      const belumTiba = det.belum_tiba;
      const tabKelas = on => 'flex-1 rounded-xl px-4 py-2 text-center font-bold ' + (on
        ? 'bg-white text-teal-700 shadow-sm dark:bg-zinc-950 dark:text-teal-300'
        : 'text-zinc-500 dark:text-zinc-400');

      const nav = d.daftar_hari.map(x => {
        const aktif = x.hari === h;
        const ada = x.sholat > 0 || x.tadarus > 0;
        const dasar = 'relative flex h-11 min-w-11 shrink-0 items-center justify-center rounded-xl border px-3 text-sm font-bold transition-colors ';
        const label = x.hari === H1 ? 'H-1' : x.hari;
        if (x.belum_tiba) {
          return html`<a aria-disabled="true" title="${x.tanggal}" class="${dasar}cursor-not-allowed border-zinc-200 bg-zinc-50 text-zinc-400 opacity-60 dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-500">${label}</a>`;
        }
        const warna = aktif
          ? 'border-teal-600 bg-teal-600 text-white dark:border-teal-500 dark:bg-teal-500 dark:text-black'
          : 'border-teal-100 bg-white text-teal-800 hover:bg-teal-50 dark:border-teal-900 dark:bg-zinc-950 dark:text-teal-300 dark:hover:bg-zinc-900';
        return html`<a href="${url(tab, x.hari)}" title="${x.tanggal}" class="${dasar}${warna}">${label}${ada && !aktif ? html`<span class="absolute right-1 top-1 h-1.5 w-1.5 rounded-full bg-teal-500"></span>` : ''}</a>`;
      });

      const tercatat = d.daftar_hari.find(x => x.hari === h);
      let isiTab;
      if (tab === 'sholat') {
        const grupList = [['Wajib', d.sholat_wajib], ['Sunnah', d.sholat_sunnah]].map(([judul, grupAsli]) => {
          const grup = Object.entries(grupAsli).filter(([k]) => h !== H1 || k === 'tarawih');
          if (!grup.length) return '';
          return html`
    <h2 class="mt-4 mb-1 text-sm font-bold uppercase tracking-wide text-zinc-500 dark:text-zinc-400">${judul}</h2>
    <ul class="divide-y divide-zinc-100 dark:divide-zinc-900">
      ${grup.map(([kode, label]) => {
        const s = det.sholat[kode] || { selesai: false, nama_imam: null };
        const perluTtd = d.ttd_wajib.includes(kode);
        return html`<li>
        <button type="button" data-sholat="${kode}" data-nama="${label}" data-selesai="${s.selesai ? 1 : 0}" ${belumTiba ? 'disabled' : ''} class="flex w-full items-center justify-between gap-3 py-3 text-left disabled:cursor-not-allowed disabled:opacity-40">
          <span class="min-w-0">
            <span class="font-semibold">${label}</span>
            ${perluTtd ? html`<span class="text-xs text-zinc-500 dark:text-zinc-400"> · perlu ttd imam</span>` : ''}
            ${s.selesai && s.nama_imam ? html`<span class="block text-xs text-zinc-500 dark:text-zinc-400">Imam: ${s.nama_imam}</span>` : ''}
          </span>
          <span class="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg border-2 ${s.selesai ? 'border-teal-600 bg-teal-600 text-white dark:border-teal-500 dark:bg-teal-500 dark:text-black' : 'border-zinc-300 dark:border-zinc-700'}">
            ${s.selesai ? html`<i class="fa-solid fa-check text-xs"></i>` : ''}
          </span>
        </button>
      </li>`;
      })}
    </ul>`;
        });
        isiTab = html`
  <section class="anim-fade-up rounded-2xl border border-teal-100 bg-white p-6 shadow-sm dark:border-teal-900 dark:bg-zinc-950">
    <p class="mb-4 text-sm text-zinc-500 dark:text-zinc-400">
      Tercatat <strong class="text-teal-700 dark:text-teal-300">${tercatat.sholat}</strong> dari ${h === H1 ? 1 : d.jumlah_sholat} sholat.
      Tarawih dan Witir harus ditandatangani imam.
    </p>
    ${grupList}
  </section>`;
      } else {
        const t = det.ttd_tadarus;
        isiTab = html`
<fieldset ${belumTiba ? 'disabled' : ''} class="contents">
  <section class="anim-fade-up space-y-4 rounded-2xl border border-teal-100 bg-white p-6 shadow-sm dark:border-teal-900 dark:bg-zinc-950">
    <div>
      <h2 class="text-lg font-bold">Surah yang dibaca hari ini</h2>
      <p class="text-sm text-zinc-500 dark:text-zinc-400">Tercatat ${det.tadarus.length} bagian bacaan.</p>
    </div>

    <div class="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-teal-100 bg-teal-50/50 p-4 dark:border-teal-900 dark:bg-teal-950/30">
      ${t ? html`
      <div class="flex min-w-0 items-center gap-3">
        <img src="${t.ttd}" alt="Tanda tangan tadarus" class="h-12 w-28 shrink-0 rounded-lg border border-zinc-200 bg-white object-contain dark:border-zinc-700">
        <div class="min-w-0 text-sm">
          <p class="font-bold">Sudah ditandatangani</p>
          <p class="truncate text-zinc-600 dark:text-zinc-300">${d.peran_ttd[t.peran] || ''}: ${t.nama}</p>
        </div>
      </div>
      <button type="button" data-hapus-ttd class="rounded-lg px-3 py-1.5 text-sm font-semibold text-red-600 hover:bg-red-50 dark:text-red-400 dark:hover:bg-zinc-900">Hapus tanda tangan</button>` : html`
      <p class="text-sm text-zinc-600 dark:text-zinc-300">Belum ada tanda tangan untuk hari ini.</p>
      <button type="button" data-ttd-tadarus class="${TOMBOL}"><i class="fa-solid fa-signature mr-1"></i> Tanda tangan</button>`}
    </div>

    <div class="grid grid-cols-2 gap-3 md:grid-cols-[1fr_auto_auto]">
      <select id="pilihSurah" class="col-span-2 min-w-0 md:col-span-1 ${INPUT}">
        ${d.surah.map(s => html`<option value="${s.no}" data-ayat="${s.ayat}">${s.no}. ${s.nama} (${s.ayat} ayat)</option>`)}
      </select>
      <label class="flex min-w-0 items-center gap-2 text-sm font-semibold">
        Dari
        <input id="ayatMulai" type="number" min="1" value="1" class="w-full min-w-0 md:w-20 rounded-xl border border-zinc-300 bg-white px-3 py-2.5 focus:outline-none focus:ring-2 focus:ring-teal-500 dark:border-zinc-800 dark:bg-zinc-900">
      </label>
      <label class="flex min-w-0 items-center gap-2 text-sm font-semibold">
        Sampai
        <input id="ayatSampai" type="number" min="1" value="7" class="w-full min-w-0 md:w-20 rounded-xl border border-zinc-300 bg-white px-3 py-2.5 focus:outline-none focus:ring-2 focus:ring-teal-500 dark:border-zinc-800 dark:bg-zinc-900">
      </label>
    </div>
    <button type="button" data-tambah-bacaan class="${TOMBOL}">Tambah bacaan</button>

    ${det.tadarus.length ? '' : html`<p class="py-6 text-center text-sm text-zinc-500 dark:text-zinc-400">Belum ada bacaan yang dicatat.</p>`}
    <ul class="divide-y divide-zinc-100 dark:divide-zinc-900">
      ${det.tadarus.map(b => {
        const s = d.surah[b.surah - 1];
        return html`<li class="flex items-center justify-between gap-3 py-3">
        <span class="font-semibold">${b.surah}. ${s ? s.nama : ''} <span class="font-normal text-zinc-500 dark:text-zinc-400">· ayat ${b.mulai}–${b.sampai}</span></span>
        <button type="button" data-hapus-bacaan data-surah="${b.surah}" data-mulai="${b.mulai}" class="rounded-lg px-3 py-1 text-sm font-semibold text-red-600 hover:bg-red-50 dark:text-red-400 dark:hover:bg-zinc-900">Hapus</button>
      </li>`;
      })}
    </ul>
  </section>
</fieldset>`;
      }

      return html`
  <div class="flex flex-wrap items-end justify-between gap-2">
    <div>
      <h1 class="text-3xl font-extrabold">Ramadhan</h1>
      <p class="text-sm text-zinc-500 dark:text-zinc-400">${h === H1 ? 'H-1, sebelum hari 1' : 'Hari ke-' + h + ' dari ' + d.hari_maks} · ${det.tanggal}</p>
    </div>
    ${d.terkunci ? '' : html`<a href="#/ramadhan?atur=1&tab=${tab}&hari=${h}" class="text-sm font-semibold text-teal-700 underline dark:text-teal-300">Ubah tanggal mulai</a>`}
  </div>

  <nav aria-label="Pilih hari" class="flex gap-2 overflow-x-auto pb-1">${nav}</nav>

  <div class="flex gap-2 rounded-2xl bg-zinc-100 p-1 dark:bg-zinc-900" role="tablist">
    <a role="tab" href="${url('sholat', h)}" aria-selected="${tab === 'sholat'}" class="${tabKelas(tab === 'sholat')}"><i class="fa-solid fa-mosque"></i> Sholat</a>
    <a role="tab" href="${url('tadarus', h)}" aria-selected="${tab === 'tadarus'}" class="${tabKelas(tab === 'tadarus')}"><i class="fa-solid fa-book-quran"></i> Tadarus</a>
  </div>

  ${belumTiba ? html`<p class="rounded-xl border border-zinc-200 bg-zinc-50 px-4 py-3 text-sm text-zinc-600 dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-300">Hari ini belum tiba.</p>` : ''}
  ${isiTab}

  <div id="modalTtd" class="fixed inset-0 z-50 hidden items-center justify-center bg-black/50 p-4" role="dialog" aria-modal="true" aria-labelledby="judulTtd">
    <div class="w-full max-w-md space-y-4 rounded-2xl bg-white p-6 shadow-xl dark:bg-zinc-950">
      <h2 id="judulTtd" class="text-lg font-bold">Tanda tangan imam</h2>
      <p id="judulSholatTtd" class="text-sm text-zinc-500 dark:text-zinc-400"></p>
      <div id="blokPeranTtd" class="hidden">
        <label class="block text-sm">
          <span class="mb-1 block font-semibold">Yang menandatangani</span>
          <select id="peranTtd" class="${INPUT}">
            ${Object.entries(d.peran_ttd).map(([k, v]) => html`<option value="${k}">${v}</option>`)}
          </select>
        </label>
      </div>
      <label class="block text-sm">
        <span id="labelNama" class="mb-1 block font-semibold">Nama imam</span>
        <input id="namaImam" maxlength="100" class="${INPUT}">
      </label>
      <div>
        <span class="mb-1 block text-sm font-semibold">Tanda tangan</span>
        <canvas id="kanvasTtd" class="block h-[200px] w-full touch-none rounded-xl border border-zinc-300 dark:border-zinc-700"></canvas>
      </div>
      <div class="flex flex-wrap justify-end gap-2">
        <button type="button" data-bersih-ttd class="rounded-xl border border-zinc-300 px-4 py-2 font-semibold dark:border-zinc-700">Hapus coretan</button>
        <button type="button" data-tutup-ttd class="rounded-xl border border-zinc-300 px-4 py-2 font-semibold dark:border-zinc-700">Batal</button>
        <button type="button" data-simpan-ttd class="${TOMBOL}">Simpan</button>
      </div>
    </div>
  </div>`;
    },

    mulai: (ctx) => {
      const el = id => ctx.isi.querySelector('#' + id);
      const hari = Number(new URLSearchParams(location.hash.split('?')[1] || '').get('hari'));
      const hariIni = Number.isFinite(hari) && location.hash.includes('hari=') ? hari : 1;

      // Kirim perubahan lalu muat ulang halaman; galat tampil sebagai pesan
      async function kirim(aksi, data) {
        try {
          await ctx.api(aksi, { hari: hariIni, ...data });
          await ctx.segarkan();
          return true;
        } catch (e) {
          ctx.info(e.pesan || 'Gagal menyimpan.', 'galat');
          return false;
        }
      }

      // Tanggal mulai
      ctx.form('#formMulai', async (fd) => {
        if (!fd.get('tanggal')) throw new Error('Pilih tanggal dulu.');
        await ctx.api('ramadhan.set_mulai', { tanggal: String(fd.get('tanggal')) });
        ctx.pergi('/ramadhan?hari=1&tab=sholat');
      });

      // Surah dan rentang ayat
      const pilihSurah = el('pilihSurah');
      const ayatMulai = el('ayatMulai');
      const ayatSampai = el('ayatSampai');
      function aturRentang() {
        const total = Number(pilihSurah.selectedOptions[0].dataset.ayat);
        ayatMulai.max = total; ayatSampai.max = total;
        ayatMulai.value = 1; ayatSampai.value = total;
      }
      if (pilihSurah) { aturRentang(); pilihSurah.addEventListener('change', aturRentang); }

      ctx.pada('click', '[data-tambah-bacaan]', () => kirim('ramadhan.tadarus_tambah', {
        surah: Number(pilihSurah.value), ayat_mulai: Number(ayatMulai.value), ayat_sampai: Number(ayatSampai.value),
      }));
      ctx.pada('click', '[data-hapus-bacaan]', (e, b) => kirim('ramadhan.tadarus_hapus', { surah: Number(b.dataset.surah), ayat_mulai: Number(b.dataset.mulai) }));
      ctx.pada('click', '[data-hapus-ttd]', () => { if (confirm('Hapus tanda tangan tadarus hari ini?')) kirim('ramadhan.tadarus_ttd_hapus', {}); });

      // Modal tanda tangan
      const modal = el('modalTtd');
      const kanvas = el('kanvasTtd');
      if (!modal || !kanvas) {
        ctx.pada('click', '[data-sholat]', () => {});
      }
      const c2 = kanvas ? kanvas.getContext('2d') : null;
      let kode = null, nama = '', mode = 'sholat', menggambar = false, adaCoretan = false;

      function bersihkan() {
        c2.fillStyle = '#ffffff';
        c2.fillRect(0, 0, kanvas.width, kanvas.height);
        adaCoretan = false;
      }
      function siapkan() {
        kanvas.width = kanvas.clientWidth || 300;
        kanvas.height = 200;
        bersihkan();
        c2.lineWidth = 2.5; c2.lineCap = 'round'; c2.lineJoin = 'round'; c2.strokeStyle = '#111111';
      }
      const posisi = e => { const r = kanvas.getBoundingClientRect(); return { x: e.clientX - r.left, y: e.clientY - r.top }; };
      if (kanvas) {
        kanvas.addEventListener('pointerdown', e => {
          menggambar = true;
          const p = posisi(e);
          c2.beginPath(); c2.moveTo(p.x, p.y);
          try { kanvas.setPointerCapture(e.pointerId); } catch (x) {}
        });
        kanvas.addEventListener('pointermove', e => {
          if (!menggambar) return;
          const p = posisi(e);
          c2.lineTo(p.x, p.y); c2.stroke();
          adaCoretan = true;
        });
        const selesai = () => { menggambar = false; };
        kanvas.addEventListener('pointerup', selesai);
        kanvas.addEventListener('pointercancel', selesai);
      }

      function buka(judul, m) {
        mode = m;
        el('judulSholatTtd').textContent = judul;
        el('namaImam').value = '';
        el('labelNama').textContent = m === 'tadarus' ? 'Nama penandatangan' : 'Nama imam';
        el('blokPeranTtd').classList.toggle('hidden', m !== 'tadarus');
        modal.classList.remove('hidden'); modal.classList.add('flex');
        siapkan();
      }
      function tutup() { modal.classList.add('hidden'); modal.classList.remove('flex'); kode = null; }

      ctx.pada('click', '[data-sholat]', async (e, b) => {
        const k = b.dataset.sholat;
        const sudah = b.dataset.selesai === '1';
        const perlu = ['tarawih'].includes(k);
        nama = b.dataset.nama;
        if (!perlu) return kirim('ramadhan.sholat', { kode: k, selesai: !sudah });
        if (sudah) {
          if (confirm('Batalkan ' + nama + ' dan hapus tanda tangan imam?')) kirim('ramadhan.sholat', { kode: k, selesai: false });
          return;
        }
        kode = k;
        buka(nama, 'sholat');
      });
      ctx.pada('click', '[data-ttd-tadarus]', () => buka('Tanda tangan tadarus hari ini', 'tadarus'));
      ctx.pada('click', '[data-bersih-ttd]', bersihkan);
      ctx.pada('click', '[data-tutup-ttd]', tutup);
      ctx.pada('click', '[data-simpan-ttd]', async () => {
        const n = el('namaImam').value.trim();
        if (!n) return ctx.info(mode === 'tadarus' ? 'Isi nama penandatangan dulu.' : 'Isi nama imam dulu.', 'galat');
        if (!adaCoretan) return ctx.info('Minta yang bersangkutan menandatangani dulu.', 'galat');
        const ttd = kanvas.toDataURL('image/png');
        if (mode === 'tadarus') await kirim('ramadhan.tadarus_ttd', { peran: el('peranTtd').value, nama: n, ttd });
        else await kirim('ramadhan.sholat', { kode, selesai: true, nama_imam: n, ttd });
      });
    },
  });
})();
