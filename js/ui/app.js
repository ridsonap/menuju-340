import { useEffect, useErrorBoundary, useLayoutEffect, useRef, useState } from 'preact/hooks';
import { About } from './about.js';
import { Drill } from './drill.js';
import { Essay } from './essay.js';
import { Exam } from './exam.js';
import { Home } from './home.js';
import { html } from './html.js';
import { Mistakes } from './mistakes.js';
import { Progress } from './progress.js';
import { Result } from './result.js';
import { store, useRoute, useStore } from './state.js';
import { Tests } from './tests.js';
import { Words } from './words.js';

const PAGES = {
  '': ['Menuju 340', Home],
  tes: ['Tes lengkap', Tests],
  ujian: ['Tes berjalan', Exam],
  hasil: ['Hasil', Result],
  latihan: ['Latihan per jenis soal', Drill],
  kesalahan: ['Buku kesalahan', Mistakes],
  kosakata: ['Kosakata', Words],
  esai: ['Esai', Essay],
  kemajuan: ['Kemajuan', Progress],
  tentang: ['Tentang skor dan soal', About],
};
const MENU = [['tes', 'Tes'], ['latihan', 'Latihan'], ['kesalahan', 'Kesalahan'], ['kosakata', 'Kosakata'], ['esai', 'Esai'], ['kemajuan', 'Kemajuan']];

export const Trademark = () => html`<p class="trademark">GRE® is a registered trademark of ETS. This product is not endorsed or approved by ETS.</p>`;

function Header({ at }) {
  const [open, setOpen] = useState(false);
  useEffect(() => setOpen(false), [at]);
  return html`<header class="top">
    <a class="brand" href="#/">Menuju 340</a>
    <button class="menu-button" type="button" aria-expanded=${open} aria-controls="menu" onClick=${() => setOpen(!open)}>Menu</button>
    <nav id="menu" class=${open ? 'open' : ''} aria-label="Menu utama">
      <ul>${MENU.map(([path, name]) => html`<li key=${path}><a href=${`#/${path}`} aria-current=${at === path ? 'page' : undefined}>${name}</a></li>`)}</ul>
    </nav>
    <button class="theme" type="button" onClick=${() => globalThis.toggleTheme()} title="Ganti tema terang atau gelap">
      <svg viewBox="0 0 20 20" width="20" height="20" aria-hidden="true"><circle cx="10" cy="10" r="7.5" fill="none" stroke="currentColor" stroke-width="2" /><path d="M10 2.5a7.5 7.5 0 0 1 0 15z" fill="currentColor" /></svg>
      <span class="sr">Ganti tema terang atau gelap</span>
    </button>
  </header>`;
}

const STATUS = {
  blocked: 'Browser ini menolak menyimpan data, jadi kemajuanmu hilang begitu halaman ditutup. Mode penyamaran atau memori yang penuh biasanya penyebabnya.',
  recovered: 'Data lama tidak bisa dibaca, jadi catatanmu mulai dari kosong. Salinan aslinya masih tersimpan di browser ini dengan nama menuju-340:rusak.',
};

function Failed({ reset }) {
  return html`<div class="notice" role="alert">
    <h1>Halaman ini gagal ditampilkan</h1>
    <p>Datamu tetap tersimpan. Muat ulang halaman, atau kembali ke beranda.</p>
    <p><a class="button" href="#/" onClick=${reset}>Ke beranda</a></p>
  </div>`;
}

export function App() {
  useStore();
  const [at = '', ...rest] = useRoute(), main = useRef(null), first = useRef(true);
  const [error, reset] = useErrorBoundary(e => console.error(e));
  const [title, Page] = PAGES[at] ?? ['Halaman tidak ada', null], path = [at, ...rest].join('/');

  useLayoutEffect(() => {
    document.title = at ? `${title} | Menuju 340` : title;
    if (first.current) { first.current = false; return; }
    scrollTo(0, 0);
    main.current?.focus({ preventScroll: true });
  }, [path]);

  const content = error ? html`<${Failed} reset=${reset} />` : Page ? html`<${Page} key=${at} rest=${rest} />` : html`<h1>Halaman ini tidak ada</h1><p><a href="#/">Kembali ke beranda</a></p>`;
  if (at === 'ujian') return html`<div class="exam-page">${content}</div>`;
  return html`
    <a class="skip" href="#isi" onClick=${e => { e.preventDefault(); main.current.focus(); }}>Lewati menu</a>
    <${Header} at=${at} />
    ${STATUS[store.status] && html`<p class="warning" role="status">${STATUS[store.status]}</p>`}
    <main id="isi" tabindex="-1" ref=${main}>${content}</main>
    <footer>
      <p><a href="#/tentang">Dari mana estimasi skor dan soalnya</a></p>
      <${Trademark} />
    </footer>`;
}
