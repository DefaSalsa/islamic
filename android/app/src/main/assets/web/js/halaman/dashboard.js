// Dashboard guru: QR kunjungan dinamis (berganti tiap 30 detik), murid yang sudah datang, dan angka ringkas untuk admin.
(() => {
  const tgl = (w) => new Date(w).toLocaleString('id-ID', { day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit' }).replace('.', ':');

  const barisTamu = (t) => html`
        <li class="flex items-center justify-between gap-3 py-3">
          <span class="font-semibold"><i class="fa-solid fa-user-check mr-1 text-teal-600 dark:text-teal-400"></i>${t.nama}</span>
          <span class="flex shrink-0 items-center gap-2 text-xs text-zinc-500 dark:text-zinc-400">
            ${t.kelas ? html`<span class="rounded-lg bg-teal-100 px-2 py-1 font-bold text-teal-800 dark:bg-teal-900/60 dark:text-teal-300">${t.kelas}</span>` : ''}
            ${tgl(t.waktu)}
          </span>
        </li>`;
  const kartuAngka = (nama, ikon, nilai) => html`
    <div class="rounded-2xl border border-teal-100 bg-white p-3 shadow-sm md:p-5 dark:border-teal-900 dark:bg-zinc-950">
      <div class="flex items-center justify-between"><span class="text-xs font-semibold text-zinc-500 dark:text-zinc-400 md:text-sm">${nama}</span><span class="flex h-10 w-10 items-center justify-center rounded-xl bg-teal-50 text-teal-600 dark:bg-teal-950 dark:text-teal-400"><i class="fa-solid ${ikon}"></i></span></div>
      <p class="mt-2 text-2xl font-extrabold md:mt-3 md:text-3xl text-teal-600 dark:text-teal-400">${nilai}</p>
    </div>`;

  Rute.daftar('/dashboard', {
    peran: ['guru'],
    menu: 'ringkasan',
    judul: 'Dashboard',
    render: async (ctx) => {
      const d = await api('dashboard.ringkasan', {}, { simpan: true });
      return html`
  <div>
    <h1 class="text-3xl font-extrabold">Dashboard</h1>
    <p class="text-sm text-zinc-500 dark:text-zinc-400">Halo, ${d.nama}. Selamat datang di halaman utama guru.</p>
  </div>

  ${d.punya_lokasi ? '' : html`
  <section class="anim-fade-up rounded-2xl border border-dashed border-amber-300 p-10 text-center dark:border-amber-700">
    <i class="fa-solid fa-map-location-dot text-3xl text-amber-500"></i>
    <p class="mt-2 font-semibold">Lokasi rumah belum diatur</p>
    <p class="text-sm text-zinc-500 dark:text-zinc-400">QR belum bisa ditampilkan. <a href="#/rumah" class="font-bold text-teal-700 hover:underline dark:text-teal-400">Atur lokasi rumah Anda</a>.</p>
  </section>`}

  ${d.punya_lokasi ? html`
    <section class="anim-fade-up rounded-2xl border border-teal-100 bg-white p-6 text-center shadow-sm dark:border-teal-900 dark:bg-zinc-950">
      <h2 class="text-lg font-bold">QR kunjungan</h2>
      <p class="mt-1 text-sm text-zinc-500 dark:text-zinc-400">Tunjukkan QR ini kepada murid. Berganti setiap 30 detik.</p>
      <div class="mx-auto my-5 flex w-fit justify-center rounded-xl bg-white p-3 shadow-md"><div id="qr"></div></div>
      <p class="text-sm">Berganti dalam <span id="hitung" class="inline-block font-bold tabular-nums">--</span> detik</p>
      <p id="status" class="mt-2 text-xs"></p>
    </section>` : ''}

  ${d.admin ? html`
  <div class="stagger grid grid-cols-3 gap-3">
    ${kartuAngka('Guru', 'fa-user-tie', d.jumlah_guru)}
    ${kartuAngka('Murid', 'fa-user-graduate', d.jumlah_murid)}
    ${kartuAngka('Kunjungan', 'fa-clipboard-check', d.jumlah_kunjungan)}
  </div>` : ''}

  ${d.punya_lokasi ? html`
    <section class="anim-fade-up rounded-2xl border border-teal-100 bg-white p-6 shadow-sm dark:border-teal-900 dark:bg-zinc-950">
      <h2 class="mb-4 flex items-center gap-2 text-lg font-bold">
        <i class="fa-solid fa-house-user text-teal-600 dark:text-teal-400"></i> Murid yang sudah datang
        <span id="jumlahTamu" class="rounded-lg bg-teal-100 px-2 py-0.5 text-xs font-bold text-teal-800 dark:bg-teal-900/60 dark:text-teal-300">${d.jumlah_tamu}</span>
      </h2>
      <p id="kosongTamu" class="${d.tamu.length ? 'hidden ' : ''}py-6 text-center text-sm text-zinc-500 dark:text-zinc-400">Belum ada kunjungan.</p>
      <ul id="daftarTamu" class="stagger divide-y divide-zinc-100 dark:divide-zinc-900">${d.tamu.map(barisTamu)}</ul>
    </section>` : ''}`;
    },
    mulai: async (ctx) => {
      if (!ctx.isi.querySelector('#qr')) return;
      await ctx.muat('vendor/qrcode/qrcode.min.js');
      const el = ctx.isi.querySelector('#qr');
      const status = ctx.isi.querySelector('#status');
      const hitung = ctx.isi.querySelector('#hitung');
      let sisa = 0;
      let timer = null;

      async function muatQr() {
        try {
          const d = await api('dashboard.token');
          el.innerHTML = '';
          // Isi QR dibaca halaman scan murid: KL1|id guru|token
          new QRCode(el, { text: 'KL1|' + d.guru_id + '|' + d.token, width: 230, height: 230 });
          sisa = d.berlaku_detik;
          status.innerHTML = '<i class="fa-solid fa-circle-check"></i> Terhubung';
          status.className = 'mt-2 text-xs text-teal-600 dark:text-teal-400';
        } catch (e) {
          status.textContent = 'Gagal memuat QR: ' + (e.pesan || e.message);
          status.className = 'mt-2 text-xs text-red-600 dark:text-red-400';
          sisa = 10;
        }
        hitung.textContent = Math.max(sisa, 0);
      }
      await muatQr();
      timer = setInterval(() => {
        sisa--;
        hitung.textContent = Math.max(sisa, 0);
        if (sisa <= 0) muatQr();
      }, 1000);

      // Daftar murid yang sudah datang disegarkan tiap 10 detik
      const timerTamu = setInterval(async () => {
        try {
          const d = await api('dashboard.ringkasan');
          ctx.isi.querySelector('#daftarTamu').innerHTML = d.tamu.map(barisTamu).map(String).join('');
          ctx.isi.querySelector('#jumlahTamu').textContent = d.jumlah_tamu;
          ctx.isi.querySelector('#kosongTamu').classList.toggle('hidden', d.tamu.length > 0);
        } catch (e) { /* koneksi putus: coba lagi di putaran berikutnya */ }
      }, 10000);
      ctx.bersih(() => { clearInterval(timer); clearInterval(timerTamu); });
    },
  });
})();
