// What a finished test or drill says, and a review of every question in it.
import { loadIndex, contextOf, PACKS } from '../lib/bank.js';
import { clock, date, duration } from '../lib/format.js';
import { KINDS, PACE } from '../lib/kinds.js';
import { setCause } from '../lib/practice.js';
import { byKind } from '../lib/stats.js';
import { html } from './html.js';
import { Question } from './question.js';
import { NAME, Pencil } from './scale.js';
import { Loaded, store, useLoad, useStore } from './state.js';

export const CAUSES = {
  baca: ['vq', 'Salah baca soal'], kata: ['v', 'Katanya belum kenal'], konsep: ['q', 'Konsepnya belum kuasai'],
  hitung: ['q', 'Salah hitung'], jebakan: ['vq', 'Terpancing jebakan'], waktu: ['vq', 'Kehabisan waktu'],
};

const DRILL = { drill: 'Latihan', mistakes: 'Ulangan soal salah' };
export const titleOf = a => (a.kind === 'mock' ? PACKS.find(p => p.id === a.pack)?.name ?? 'Tes' : `${DRILL[a.source]}, ${a.items.length} soal`);
const stateOf = item => (item.ok ? 'right' : item.r == null ? 'empty' : 'wrong');
const STATE = { right: ['✓', 'benar'], wrong: ['✕', 'salah'], empty: ['–', 'tidak dijawab'] };

/** Why a question was missed; the mistake book adds these up. */
export function Cause({ id, kind, entry }) {
  if (!entry) return null;
  const { measure } = KINDS[kind];
  return html`<fieldset class="cause"><legend>Kenapa salah?</legend>
    ${Object.entries(CAUSES).filter(([, [m]]) => m.includes(measure)).map(([key, [, name]]) => html`<label key=${key}><input type="radio" name=${`cause-${id}`} checked=${entry.cause === key} onChange=${() => store.update(s => ({ ...s, mistakes: setCause(s.mistakes, id, key) }))} /><span>${name}</span></label>`)}
  </fieldset>`;
}

export function KindTable({ rows }) {
  return html`<div class="wide"><table class="kinds">
    <thead><tr><th scope="col">Jenis soal</th><th scope="col">Benar</th><th scope="col">Waktu</th><th scope="col">Jatah</th></tr></thead>
    <tbody>${Object.keys(KINDS).map(kind => rows.find(r => r.kind === kind)).filter(Boolean).map(({ kind, n, ok, medianMs }) => {
      const pace = PACE[KINDS[kind].measure] * 1000;
      return html`<tr key=${kind}><th scope="row">${KINDS[kind].name}</th>
        <td><span class="meter" aria-hidden="true"><i style=${`width:${ok / n * 100}%`}></i></span> ${ok} dari ${n}</td>
        <td>${clock(medianMs)}${medianMs > pace * 1.1 ? html` <small>lambat</small>` : ''}</td><td>${clock(pace)}</td></tr>`;
    })}</tbody>
  </table></div>
  <p class="muted">Waktu adalah nilai tengah per soal. Jatah adalah rata-rata yang tersedia di tes asli.</p>`;
}

function Sheet({ attempt, from, items }) {
  return html`<ol class="answers">${items.map((item, i) => {
    const [glyph, name] = STATE[stateOf(item)], n = from + i + 1;
    return html`<li key=${item.id}><a class=${stateOf(item)} href=${`#/hasil/${attempt.id}/${n}`} aria-label=${`Soal ${i + 1}, ${name}`}><b>${i + 1}</b><span aria-hidden="true">${glyph}</span></a></li>`;
  })}</ol>`;
}

function Measure({ attempt, measure }) {
  const score = attempt.scores[measure];
  if (!score) return html`<section class="measure"><h2>${NAME[measure]}</h2><p>Tidak ada soal yang dijawab, jadi tidak ada estimasi dan soalnya tidak masuk buku kesalahan.</p></section>`;
  const parts = [1, 2].map(n => attempt.items.filter(i => i.sec.startsWith(measure + n)));
  const [first, second] = parts.map(items => `${items.filter(i => i.ok).length} dari ${items.length}`), missing = 8 - parts[0].filter(i => i.ok).length;
  return html`<section class="measure">
    <h2>${NAME[measure]} ${score.scaled}</h2>
    <p>Kira-kira antara ${score.lo} dan ${score.hi}. Skor ${score.scaled} lebih tinggi daripada ${score.percentile}% peserta tes.</p>
    <p>${score.level === 'h'
      ? `Section 1 benar ${first}, jadi Section 2 yang kamu terima tingkat sulit: ${second} benar.`
      : `Section 1 benar ${first}, jadi Section 2 yang kamu terima tingkat sedang: ${second} benar. Jalur ini berhenti di 159. Dengan ${missing} jawaban benar lagi di Section 1, jalur sulit terbuka.`}</p>
    <${KindTable} rows=${byKind([{ items: parts.flat() }])} />
    ${parts.map((items, i) => html`<h3 key=${i}>Section ${i + 1}</h3><${Sheet} attempt=${attempt} from=${attempt.items.indexOf(items[0])} items=${items} />`)}
  </section>`;
}

const Legend = () => html`<p class="muted key">✓ benar, ✕ salah, – tidak dijawab. Buka nomornya untuk melihat pembahasan.</p>`;

function Summary({ attempt, essay }) {
  const missed = attempt.items.findIndex(i => !i.ok), right = attempt.items.filter(i => i.ok).length;
  const review = missed >= 0 && html`<a class="button" href=${`#/hasil/${attempt.id}/${missed + 1}`}>Bahas soal yang salah</a>`;
  if (attempt.kind === 'drill') {
    return html`<h1>${right} dari ${attempt.items.length} benar</h1>
      <p class="lead">${titleOf(attempt)}, ${date(attempt.finishedAt)}. ${missed >= 0 ? 'Soal yang salah masuk buku kesalahan dan kembali mulai besok.' : 'Tidak ada yang salah.'}</p>
      <p class="actions">${review}<a class=${`button ${missed >= 0 ? 'second' : ''}`} href="#/latihan">Latihan lagi</a></p>
      <${KindTable} rows=${byKind([attempt])} />
      <h2>Per soal</h2><${Sheet} attempt=${attempt} from=${0} items=${attempt.items} /><${Legend} />`;
  }
  return html`<h1>Hasil ${titleOf(attempt)}</h1>
    <p class="lead">${date(attempt.finishedAt)}. Angkanya estimasi, bukan skor resmi. <a href="#/tentang">Cara menghitungnya</a></p>
    <${Pencil} v=${attempt.scores.v} q=${attempt.scores.q} />
    <p class="actions">${review}${essay && html`<a class="button second" href=${`#/esai/nilai/${essay.id}`}>${essay.rating ? 'Lihat nilai esai' : 'Nilai esai'}</a>`}</p>
    <div class="measures">${['v', 'q'].filter(m => attempt.parts.includes(m)).map(m => html`<${Measure} key=${m} attempt=${attempt} measure=${m} />`)}</div>
    <${Legend} />`;
}

function Review({ attempt, n }) {
  const { mistakes } = useStore(), load = useLoad(() => loadIndex(attempt.pack), attempt.pack ?? 'all');
  const item = attempt.items[n - 1], total = attempt.items.length, open = k => `#/hasil/${attempt.id}/${k}`;
  const nextMiss = attempt.items.findIndex((i, k) => k >= n && !i.ok) + 1;
  const pace = PACE[KINDS[item.kind].measure] * 1000;
  return html`
    <p class="back"><a href=${`#/hasil/${attempt.id}`}>Kembali ke hasil</a></p>
    <h1 class="small">Soal ${n} dari ${total}: ${KINDS[item.kind].name}</h1>
    <p class=${`outcome ${stateOf(item)}`}><b>${{ right: 'Benar', wrong: 'Salah', empty: 'Tidak dijawab' }[stateOf(item)]}.</b> Waktumu ${duration(item.ms)}, jatah rata-ratanya ${duration(pace)}.</p>
    <${Loaded} load=${load} what="Soal">${index => {
      const found = index.get(item.id);
      return found ? html`<${Question} key=${item.id} q=${found.q} ...${contextOf(found.q, found.holder)} r=${item.r} shown />` : html`<p>Soal ini sudah diganti di bank soal, jadi pembahasannya tidak ada lagi.</p>`;
    }}<//>
    ${!item.ok && html`<${Cause} id=${item.id} kind=${item.kind} entry=${mistakes[item.id]} />`}
    <nav class="pager" aria-label="Soal lain">
      ${n > 1 && html`<a class="button second" href=${open(n - 1)}>Sebelumnya</a>`}
      ${n < total && html`<a class="button second" href=${open(n + 1)}>Berikutnya</a>`}
      ${nextMiss > 0 && html`<a class="button" href=${open(nextMiss)}>Salah berikutnya</a>`}
    </nav>`;
}

export function Result({ rest: [id, n] }) {
  const { attempts, essays } = useStore(), attempt = attempts.find(a => a.id === id), at = Number(n);
  if (!attempt) return html`<h1>Hasil ini tidak ada di browser ini</h1><p>Riwayat hanya tersimpan di browser tempat tesnya dikerjakan. Kalau kamu punya berkas cadangannya, <a href="#/kemajuan">pulihkan di halaman Kemajuan</a>.</p>`;
  return attempt.items[at - 1] ? html`<${Review} key=${n} attempt=${attempt} n=${at} />` : html`<${Summary} attempt=${attempt} essay=${essays.find(e => e.id === id)} />`;
}
