import { html } from './html.js';

const ETS = 'https://www.ets.org';

export const About = () => html`
  <h1>Tentang skor dan soal</h1>
  <p class="lead">Apa yang bisa dan tidak bisa dipercaya dari angka di situs ini.</p>
  <div class="prose">
    <h2>Dari jawaban benar ke skor</h2>
    <p>ETS tidak menerbitkan tabel konversi untuk tes yang sekarang. Yang ada adalah satu contoh dalam <a href=${`${ETS}/s/research/pdf/gre_compendium.pdf`}>kumpulan studi ETS, bab 3.3</a>: grafik yang menghubungkan jumlah benar dengan skor untuk jalur sedang dan jalur sulit. Contohnya memakai 40 soal, jadi di sini jumlah benarmu dari 27 soal disetarakan dulu ke 40.</p>
    <p>Dari grafik yang sama terlihat dua hal. Jalur sulit terbuka sekitar 14 dari 20 benar di bagian pertama, yang setara kira-kira 8 dari 12. Jalur sedang berhenti di 159, seberapa pun baiknya kamu di Section 2.</p>
    <h2>Seberapa pasti angkanya</h2>
    <p>Rentang di sekitar skor memakai <a href=${`${ETS}/content/dam/ets-org/pdfs/gre/gre-guide-to-the-use-of-scores.pdf`}>galat baku resmi, tabel 4C</a>. Itu hanya kesalahan ukur tes yang asli. Soal di sini belum pernah diujikan ke banyak orang, jadi ketidakpastian sebenarnya lebih besar. Pakai angkanya untuk membandingkan dirimu dari waktu ke waktu, dan pakai <a href=${`${ETS}/gre/test-takers/general-test/prepare/powerprep.html`}>POWERPREP Online</a> yang gratis untuk tahu skormu.</p>
    <p>Persentilnya dari <a href=${`${ETS}/content/dam/ets-org/pdfs/gre/gre-guide-table-1a.pdf`}>tabel ETS untuk peserta Juli 2022 sampai Juni 2025</a>. Di periode itu skor 170 lebih tinggi daripada 99% peserta di Verbal dan 89% di Quant.</p>
    <h2>Soalnya</h2>
    <p>Semua soal, bacaan, dan pembahasan ditulis oleh AI (Claude) untuk situs ini, bukan diambil dari ETS atau buku lain. Kunci Quant dihitung ulang oleh program terpisah. Soal Verbal baru dikerjakan ulang oleh AI yang sama tanpa melihat kuncinya. Belum ada penulis soal profesional yang memeriksanya, jadi kalau sebuah kunci terasa janggal, bisa jadi memang kuncinya yang keliru.</p>
    <p>Jumlah soal dan waktunya mengikuti <a href=${`${ETS}/gre/test-takers/general-test/prepare/test-structure.html`}>struktur resmi</a>, dan kalkulatornya mengikuti <a href=${`${ETS}/content/dam/ets-org/pdfs/gre/on-screen-calculator-guidelines.pdf`}>pedoman ETS</a>. Urutan jenis soal di tiap bagian berasal dari cerita belasan peserta tes, bukan dari ETS.</p>
    <h2>Datamu</h2>
    <p>Tidak ada akun dan tidak ada yang dikirim ke mana pun. Jawaban, esai, dan jadwal kosakata tersimpan di browser ini. Unduh cadangannya di halaman <a href="#/kemajuan">Kemajuan</a>.</p>
  </div>`;
