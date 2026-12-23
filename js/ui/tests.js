import { PACKS } from '../lib/bank.js';
import { newExam } from '../lib/exam.js';
import { date } from '../lib/format.js';
import { useState } from 'preact/hooks';
import { html } from './html.js';
import { NAME } from './scale.js';
import { go, store, useStore } from './state.js';

const PARTS = [
  ['wvq', 'Lengkap dengan esai', '1 jam 58 menit'],
  ['vq', 'Verbal dan Quant tanpa esai', '1 jam 28 menit'],
  ['v', 'Verbal saja', '41 menit'],
  ['q', 'Quant saja', '47 menit'],
];
const ORDER = { a: ['v', 'q'], b: ['q', 'v'] };
const NOTE = { a: 'Verbal dulu, lalu Quant.', b: 'Quant dulu, lalu Verbal.' };

/** The running test, with a way to continue and a way to drop it. */
export function RunningTest({ exam }) {
  const name = PACKS.find(p => p.id === exam.pack).name;
  const drop = () => { if (confirm(`Hentikan ${name}? Jawaban tes ini dibuang dan tidak masuk hasil.`)) store.update(s => ({ ...s, exam: null })); };
  return html`<section class="running">
    <h2>${name} sedang berjalan</h2>
    <p>${exam.phase === 'running' ? `Jam Section ${exam.at + 1} dari ${exam.plan.length} terus berjalan, juga saat halaman ditutup.` : `Kamu berhenti sebelum Section ${exam.at + 1} dari ${exam.plan.length}. Jamnya belum jalan.`}</p>
    <p class="actions"><a class="button" href="#/ujian">Lanjutkan tes</a><button type="button" class="plain" onClick=${drop}>Hentikan tes</button></p>
  </section>`;
}

function Pack({ pack, last, main }) {
  const [parts, setParts] = useState('wvq');
  function begin(e) {
    e.preventDefault();
    const now = Date.now();
    store.update(s => ({ ...s, exam: newExam({ id: String(now), pack: { id: pack.id, order: ORDER[pack.id] }, parts: [...parts], now }) }));
    go('ujian');
  }
  return html`<form class="pack" onSubmit=${begin}>
    <h2>${pack.name}</h2>
    <p>${NOTE[pack.id]} ${last ? html`Terakhir dikerjakan ${date(last.finishedAt)}: <a href=${`#/hasil/${last.id}`}>${['v', 'q'].filter(m => last.scores[m]).map(m => `${NAME[m]} ${last.scores[m].scaled}`).join(', ') || 'lihat hasil'}</a>.` : 'Belum pernah dikerjakan.'}</p>
    <fieldset>
      <legend>Bagian yang dikerjakan</legend>
      ${PARTS.map(([value, name, time]) => html`<label key=${value} class="pick"><input type="radio" name=${`parts-${pack.id}`} value=${value} checked=${parts === value} onChange=${() => setParts(value)} /><span>${name}</span><small>${time}</small></label>`)}
    </fieldset>
    <button class=${`button ${main ? '' : 'second'}`}>Mulai ${pack.name}</button>
  </form>`;
}

export function Tests() {
  const { exam, attempts } = useStore();
  const last = Object.fromEntries(PACKS.map(p => [p.id, attempts.findLast(a => a.kind === 'mock' && a.pack === p.id)]));
  // Suggest the pack that was never taken, then the one taken longest ago.
  const next = [...PACKS].sort((a, b) => (last[a.id]?.finishedAt ?? 0) - (last[b.id]?.finishedAt ?? 0))[0];
  return html`
    <h1>Tes lengkap</h1>
    <p class="lead">Jumlah soal dan waktunya sama dengan tes asli. Section 2 yang sulit terbuka mulai 8 dari 12 benar di Section 1, taksiran dari data ETS. Layar ujiannya berbahasa Inggris.</p>
    ${exam && html`<${RunningTest} exam=${exam} />`}
    ${!exam && html`<div class="packs">${PACKS.map(p => html`<${Pack} key=${p.id} pack=${p} last=${last[p.id]} main=${p === next} />`)}</div>`}
    <section class="aside">
      <h2>Simpan POWERPREP 2 untuk patokan</h2>
      <p>Soal di sini ditulis untuk latihan dan belum pernah diujikan ke banyak orang. Patokan terbaik tetap dua tes gratis dari ETS: <a href="https://www.ets.org/gre/test-takers/general-test/prepare/powerprep.html">POWERPREP Online</a>. Kerjakan tes 1 untuk mengenal layarnya, dan tes 2 mendekati hari ujian.</p>
    </section>`;
}
