// // Warna teal memakai variabel CSS dari css/gaya.css, jadi ganti warna aksen cukup di sana.
const teal = {};
for (const n of [50, 100, 200, 300, 400, 500, 600, 700, 800, 900, 950]) {
  teal[n] = `rgb(var(--teal-${n}) / <alpha-value>)`;
}

module.exports = {
  // Class Tailwind dipindai dari HTML dan JS di dalam APK
  content: ['../android/app/src/main/assets/web/**/*.{html,js}'],
  darkMode: 'class',
  theme: { extend: { colors: { teal } } },
};
