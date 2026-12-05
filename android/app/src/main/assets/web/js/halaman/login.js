// Halaman masuk (guru dan murid satu pintu; peran diambil dari akun)
Rute.daftar('/login', {
  publik: true,
  judul: 'Masuk',
  kelas: 'mx-auto w-full flex-1 overflow-x-clip px-5 py-8 md:px-10',
  render: (ctx) => html`
  <div class="mx-auto mt-6 max-w-md">
  <div class="rounded-3xl border border-teal-100 bg-white p-8 shadow-lg dark:border-teal-900 dark:bg-zinc-950">
    <div class="mb-6 text-center">
      <div class="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-teal-600 text-2xl text-white dark:bg-teal-500 dark:text-black"><i class="fa-solid fa-lock"></i></div>
      <h1 class="mt-4 text-2xl font-extrabold">Masuk</h1>
      <p class="text-sm text-zinc-500 dark:text-zinc-400">Masuk dengan akunmu.</p>
    </div>
    ${ctx.query.habis ? html`<div class="mb-4 rounded-xl bg-amber-50 px-4 py-3 text-center text-sm font-semibold text-amber-800 dark:bg-amber-950/40 dark:text-amber-300">Sesi berakhir. Silakan masuk lagi.</div>` : ''}
    <form id="formMasuk" class="space-y-4">
      <div data-galat class="hidden"></div>
      <div>
        <label for="username" class="mb-1 block text-sm font-semibold">Username</label>
        <div class="relative">
          <i class="fa-solid fa-user absolute left-3 top-1/2 -translate-y-1/2 text-teal-600 dark:text-teal-400"></i>
          <input id="username" name="username" required autocomplete="username" autocapitalize="none" class="w-full rounded-xl border border-zinc-300 bg-white py-2.5 pl-10 pr-4 focus:outline-none focus:ring-2 focus:ring-teal-500 dark:border-zinc-800 dark:bg-zinc-900">
        </div>
      </div>
      <div>
        <label for="password" class="mb-1 block text-sm font-semibold">Password</label>
        <div class="relative">
          <i class="fa-solid fa-key absolute left-3 top-1/2 -translate-y-1/2 text-teal-600 dark:text-teal-400"></i>
          <input id="password" name="password" type="password" required autocomplete="current-password" class="w-full rounded-xl border border-zinc-300 bg-white py-2.5 pl-10 pr-4 focus:outline-none focus:ring-2 focus:ring-teal-500 dark:border-zinc-800 dark:bg-zinc-900">
        </div>
      </div>
      <button class="btn-press w-full rounded-xl bg-teal-600 py-3 font-bold text-white hover:bg-teal-700 dark:bg-teal-500 dark:text-black dark:hover:bg-teal-400"><i class="fa-solid fa-right-to-bracket mr-1"></i> Masuk</button>
    </form>
  </div>
  </div>`,
  mulai: (ctx) => {
    ctx.form('#formMasuk', (fd) => Aplikasi.masuk(String(fd.get('username')).trim(), String(fd.get('password'))));
  },
});
