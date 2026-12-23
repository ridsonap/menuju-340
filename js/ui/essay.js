import { useEffect, useState } from 'preact/hooks';
import { loadEssays } from '../lib/bank.js';
import { CRITERIA, essayScore, finishEssay, isWriting, newEssay, rateEssay, request, words, writeEssay } from '../lib/essay.js';
import { clock, date } from '../lib/format.js';
import { html } from './html.js';
import { go, Loaded, store, useLoad, useStore } from './state.js';

// Percent of test takers below each score (ETS, July 2022 to June 2025).
const BELOW = { 6: 99, 5.5: 98, 5: 93, 4.5: 85, 4: 63, 3.5: 40, 3: 16, 2.5: 7, 2: 3 };
const points = n => String(n).replace('.', ',');

const Topic = ({ topic }) => html`<div class="topic" lang="en"><p class="statement">${topic.statement}</p><p>${topic.task}</p></div>`;

function Writing({ essay, topic }) {
  const [now, setNow] = useState(Date.now()), left = essay.deadline - now, open = isWriting(essay, now);
  useEffect(() => { const timer = setInterval(() => setNow(Date.now()), 500); return () => clearInterval(timer); }, []);
  const save = e => store.update(s => ({ ...s, essays: writeEssay(s.essays, essay.id, e.target.value, Date.now()) }));
  const finish = () => { store.update(s => ({ ...s, essays: finishEssay(s.essays, essay.id, Date.now()) })); go(`esai/nilai/${essay.id}`); };
  return html`<h1 class="small">Esai 30 menit</h1>
    <div class="writing-room">
      <${Topic} topic=${topic} />
      <div>
        <p class="run-top"><span class=${`pace ${left < 300_000 ? 'over' : ''}`} role="timer">${open ? `${clock(left)} tersisa` : 'Waktu habis'}</span><span class="muted">${words(essay.text)} kata</span></p>
        <label class="writing"><span class="sr">Esaimu</span><textarea lang="en" spellcheck="false" autocorrect="off" autocapitalize="off" autocomplete="off" data-gramm="false" readonly=${!open} value=${essay.text} onInput=${save}></textarea></label>
        <p class="actions"><button type="button" class="button" onClick=${finish}>${open ? 'Selesai dan nilai' : 'Nilai esai ini'}</button></p>
      </div>
    </div>`;
}

function Copy({ topic, essay }) {
  const [state, set] = useState(''), text = request(topic, essay.text);
  async function copy() {
    try {
      await navigator.clipboard.writeText(text); // no clipboard at all outside https
      set('ok');
    } catch {
      set('failed');
    }
  }
  return html`<div class="copy">
    <p><button type="button" class="button second" onClick=${copy}>Salin untuk dinilai Claude</button> <span role="status">${state === 'ok' ? 'Tersalin. Tempel di percakapan baru dengan Claude.' : ''}</span></p>
    ${state === 'failed' && html`<label class="writing">Browser menolak akses papan klip. Salin teks ini sendiri:<textarea readonly value=${text} onFocus=${e => e.target.select()}></textarea></label>`}
  </div>`;
}

function Rating({ essay, topic }) {
  const score = essayScore(essay.rating), rate = (id, n) => store.update(s => ({ ...s, essays: rateEssay(s.essays, essay.id, id, n) }));
  return html`<p class="back"><a href="#/esai">Kembali ke daftar esai</a></p>
    <h1>${score ? `Penilaianmu: ${points(score)} dari 6` : 'Nilai esaimu'}</h1>
    <p class="lead">${score ? (BELOW[score] ? `Skor ${points(score)} lebih tinggi daripada ${BELOW[score]}% peserta tes. Penilaian sendiri cenderung murah hati, jadi minta juga pendapat kedua.` : 'Mulai dari kriteria yang paling rendah.') : 'Baca ulang esaimu, lalu beri angka untuk kelima kriteria. Angka ganjil berarti di antara dua uraian.'}</p>
    <div class="columns even">
      <section><h2>Esai</h2><${Topic} topic=${topic} /><div class="essay-text" lang="en">${essay.text.trim() ? essay.text.split(/\n+/).map(p => html`<p>${p}</p>`) : html`<p class="muted" lang="id">Kosong.</p>`}</div><p class="muted">${words(essay.text)} kata, ${date(essay.at)}</p>
        <h3>Yang bisa ditimbang di topik ini</h3><ul class="angles">${topic.angles.map(a => html`<li key=${a}>${a}</li>`)}</ul></section>
      <section><h2>Kriteria</h2>
        ${CRITERIA.map(c => html`<fieldset key=${c.id} class="criterion"><legend>${c.name}</legend>
          <ul>${[6, 4, 2].map(n => html`<li key=${n}><b>${n}</b> ${c[n]}</li>`)}</ul>
          <div class="points">${[1, 2, 3, 4, 5, 6].map(n => html`<label key=${n}><input type="radio" name=${c.id} checked=${essay.rating?.[c.id] === n} onChange=${() => rate(c.id, n)} /><span>${n}</span></label>`)}</div>
        </fieldset>`)}
        <${Copy} topic=${topic} essay=${essay} />
      </section>
    </div>`;
}

function Overview({ topics, essays }) {
  function begin(prompt) {
    const now = Date.now(), id = String(now);
    store.update(s => ({ ...s, essays: [...s.essays, newEssay({ id, prompt, now })] }));
    go(`esai/tulis/${id}`);
  }
  const open = essays.find(e => isWriting(e, Date.now()));
  return html`<h1>Esai</h1>
    <p class="lead">Satu tugas, 30 menit, tanpa pemeriksa ejaan. Skornya 0 sampai 6 dan terpisah dari 340.</p>
    ${open && html`<p class="actions"><a class="button" href=${`#/esai/tulis/${open.id}`}>Lanjutkan esai yang berjalan</a></p>`}
    ${essays.length > 0 && html`<section><h2>Yang sudah kamu tulis</h2><ul class="misses">${[...essays].reverse().map(e => html`<li key=${e.id}><a href=${`#/esai/nilai/${e.id}`}>${topics.find(t => t.id === e.prompt)?.statement}</a><p class="muted">${date(e.at)}, ${words(e.text)} kata, ${essayScore(e.rating) ? `nilaimu ${points(essayScore(e.rating))}` : 'belum dinilai'}</p></li>`)}</ul></section>`}
    <section><h2>Topik</h2><p>Jam mulai berjalan begitu kamu memilih.</p>
      <ul class="topics">${topics.map(t => html`<li key=${t.id}><p class="statement" lang="en" id=${t.id}>${t.statement}</p><button type="button" class="button second" aria-describedby=${t.id} disabled=${!!open} onClick=${() => begin(t.id)}>Tulis topik ini</button></li>`)}</ul>
    </section>`;
}

export function Essay({ rest: [action, id] }) {
  const { essays } = useStore(), load = useLoad(loadEssays, 'essays'), essay = essays.find(e => e.id === id);
  if (action && !essay) return html`<h1>Esai ini tidak ada di browser ini</h1><p><a href="#/esai">Lihat daftar esai</a></p>`;
  return html`<${Loaded} load=${load} what="Topik esai">${topics => {
    const topic = topics.find(t => t.id === essay?.prompt);
    return action === 'tulis' ? html`<${Writing} essay=${essay} topic=${topic} />` : action ? html`<${Rating} essay=${essay} topic=${topic} />` : html`<${Overview} topics=${topics} essays=${essays} />`;
  }}<//>`;
}
