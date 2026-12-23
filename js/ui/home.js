import { loadWords } from '../lib/bank.js';
import { KINDS } from '../lib/kinds.js';
import { dueMistakes } from '../lib/practice.js';
import { byKind, latest, weakest } from '../lib/stats.js';
import { wordQueue } from '../lib/words.js';
import { html } from './html.js';
import { NAME, Pencil } from './scale.js';
import { useLoad, useStore } from './state.js';
import { RunningTest } from './tests.js';

function headline({ v, q }) {
  if (!v && !q) return ['Berapa jauh kamu dari 340?', html`Paket A mengukurnya dengan jumlah soal, waktu, dan jalur adaptif seperti tes GRE® yang asli. Skor penuhnya 170 Verbal ditambah 170 Quant.`];
  if (!v || !q) {
    const [has, no] = v ? ['v', 'q'] : ['q', 'v'], gap = 170 - (v ?? q).scaled;
    return [gap ? `${NAME[has]} kurang ${gap} poin lagi` : `${NAME[has]} sudah di 170`, `${NAME[no]} belum diukur. Kerjakan bagian ${NAME[no]} supaya jarak ke 340 kelihatan.`];
  }
  const [gapV, gapQ] = [170 - v.scaled, 170 - q.scaled];
  if (!(gapV + gapQ)) return ['Estimasimu 340', 'Pastikan dengan POWERPREP Online dari ETS, karena soalnya sudah diujikan ke peserta sungguhan.'];
  const title = `Kurang ${gapV + gapQ} poin lagi ke 340`;
  if (gapV === gapQ) return [title, `Verbal dan Quant sama-sama kurang ${gapV} poin.`];
  const [far, near] = gapV > gapQ ? [['Verbal', gapV], ['Quant', gapQ]] : [['Quant', gapQ], ['Verbal', gapV]];
  return [title, near[1] ? `${far[0]} kurang ${far[1]} poin, ${near[0]} kurang ${near[1]} poin.` : `Semuanya di ${far[0]}. ${near[0]} sudah 170.`];
}

const Task = ({ title, text, href, action, main }) => html`<li>
  <div><h3>${title}</h3><p>${text}</p></div>
  <a class=${`button ${main ? '' : 'second'}`} href=${href}>${action}</a>
</li>`;

function Today({ state, isNew }) {
  const now = Date.now(), load = useLoad(loadWords, 'words');
  const due = dueMistakes(state.mistakes, now).length, weak = weakest(byKind(state.attempts));
  const cards = load.data && wordQueue(load.data, state.words, now, state.settings.newPerDay);
  const waiting = cards && cards.due.length + cards.fresh.length;
  const tasks = [
    isNew && { title: 'Paket A', text: 'Mulai dari sini. Hasilnya menunjukkan bagian mana yang paling perlu dilatih.', href: '#/tes', action: 'Pilih bagian tes' },
    due > 0 && { title: `${due} soal salah`, text: 'Sudah waktunya diulang. Soal keluar dari daftar setelah dua kali benar.', href: '#/kesalahan', action: 'Ulangi soal' },
    waiting > 0 && { title: `${waiting} kata`, text: `${cards.due.length} untuk diulang, ${cards.fresh.length} baru.`, href: '#/kosakata', action: 'Buka kartu' },
    weak
      ? { title: KINDS[weak.kind].name, text: `Jenis terlemahmu sejauh ini: ${weak.ok} dari ${weak.n} benar.`, href: `#/latihan/${weak.kind}`, action: 'Latih jenis ini' }
      : { title: 'Latihan singkat', text: 'Pilih satu jenis soal. Pembahasannya muncul setelah tiap jawaban.', href: '#/latihan', action: 'Pilih jenis soal' },
  ].filter(Boolean);
  return html`<section class="today">
    <h2>Hari ini</h2>
    <ul>${tasks.map((t, i) => html`<${Task} key=${t.title} ...${t} main=${i === 0 && !state.exam} />`)}</ul>
    ${load.error && html`<p class="muted">Daftar kata gagal diunduh. <button type="button" class="plain" onClick=${load.retry}>Coba lagi</button></p>`}
    ${cards && !waiting && html`<p class="muted">Kosakata hari ini selesai.</p>`}
  </section>`;
}

export function Home() {
  const state = useStore(), scores = latest(state.attempts), [title, text] = headline(scores);
  return html`
    <div class="opening"><h1>${title}</h1><p class="lead">${text}</p></div>
    <${Pencil} ...${scores} />
    ${state.exam && html`<${RunningTest} exam=${state.exam} />`}
    <div class="columns">
      <${Today} state=${state} isNew=${!state.exam && !scores.v && !scores.q} />
      <section class="route">
        <h2>Urutan yang masuk akal</h2>
        <ol>
          <li><b>Ukur.</b> Paket A sekali duduk, dengan esainya.</li>
          <li><b>Latih yang lemah.</b> Tiap hari: kosakata, soal salah yang jatuh tempo, lalu satu latihan dari jenis terlemah.</li>
          <li><b>Ukur lagi.</b> Paket B setelah bank latihan habis.</li>
          <li><b>Cocokkan.</b> POWERPREP 2 dari ETS menjelang ujian, karena itu patokan yang paling bisa dipercaya.</li>
        </ol>
      </section>
    </div>`;
}
