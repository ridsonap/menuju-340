import { useLayoutEffect, useRef, useState } from 'preact/hooks';
import { loadWords } from '../lib/bank.js';
import { dayNumber } from '../lib/days.js';
import { nextWord, rateWord, wordQueue } from '../lib/words.js';
import { html, Inline } from './html.js';
import { Loaded, store, useLoad, useStore } from './state.js';

const RATINGS = [['lupa', 'Lupa', 'muncul lagi sebentar lagi'], ['ragu', 'Ragu', 'muncul besok'], ['ingat', 'Ingat', 'jedanya diperpanjang']];
const KNOWN_FROM = 4;

function Card({ words, state }) {
  const { newPerDay } = state.settings, [recent, setRecent] = useState([]), [open, setOpen] = useState(false), reveal = useRef(null), meaning = useRef(null), moved = useRef(false);
  const now = Date.now(), { due, fresh } = wordQueue(words, state.words, now, newPerDay), word = nextWord(words, state.words, now, newPerDay, recent);
  // Focus follows the card, so it can be worked through with the keyboard alone.
  useLayoutEffect(() => {
    if (moved.current) (open ? meaning : reveal).current?.focus();
    moved.current = true;
  }, [open, word?.w]);
  if (!word) return html`<div class="card done"><p>Kartu hari ini selesai.</p><p class="muted">Yang dijadwalkan kembali besok atau sesudahnya. Kalau masih kuat, naikkan jumlah kata baru per hari di bawah.</p></div>`;
  function rate(rating) {
    setRecent([...recent, word.w].slice(-3));
    setOpen(false);
    store.update(s => ({ ...s, words: rateWord(s.words, word.w, rating, Date.now()) }));
  }
  return html`<div class="card">
    <p class="muted">${due.length} untuk diulang, ${fresh.length} baru</p>
    <h2 lang="en">${word.w}</h2>
    <p class="muted"><i lang="en">${word.pos}</i></p>
    ${open
      ? html`<div class="meaning" tabindex="-1" ref=${meaning}><p class="gloss">${word.id}</p><p lang="en">${word.en}</p><${Inline} as="p" lang="en" class="example" text=${word.ex} /></div>
        <div class="ratings">${RATINGS.map(([key, name, effect]) => html`<button key=${key} type="button" class=${`button ${key === 'ingat' ? '' : 'second'}`} onClick=${() => rate(key)}>${name}<small>${effect}</small></button>`)}</div>`
      : html`<p class="actions"><button type="button" class="button" ref=${reveal} onClick=${() => setOpen(true)}>Lihat arti</button><span class="muted">Coba sebut artinya dulu.</span></p>`}
  </div>`;
}

const statusOf = (s, today) => (!s ? 'belum' : s.box >= KNOWN_FROM ? 'hafal' : s.due <= today ? 'diulang hari ini' : 'dipelajari');

function List({ words, state }) {
  const [find, setFind] = useState(''), today = dayNumber(Date.now()), needle = find.trim().toLowerCase();
  const hits = words.filter(w => !needle || [w.w, w.id, w.en, w.group].some(t => t.toLowerCase().includes(needle)));
  const groups = [...new Set(hits.map(w => w.group))];
  return html`<section class="lexicon">
    <h2>Semua kata</h2>
    <label class="field">Cari kata atau arti<input type="search" value=${find} onInput=${e => setFind(e.target.value)} /></label>
    <p class="muted" role="status">${hits.length} dari ${words.length} kata, dikelompokkan menurut makna karena Sentence Equivalence mencari pasangan yang searti.</p>
    ${!hits.length && html`<p>Tidak ada kata yang cocok dengan “${find}”. Coba sebagian katanya saja.</p>`}
    <div class="groups">${groups.map(g => html`<details key=${g} open=${!!needle}><summary>${g} <small>${hits.filter(w => w.group === g).length}</small></summary>
      <dl>${hits.filter(w => w.group === g).map(w => html`<div key=${w.w}><dt lang="en">${w.w} <small>${w.pos}</small></dt><dd>${w.id}<small>${statusOf(state.words[w.w], today)}</small></dd></div>`)}</dl></details>`)}</div>
  </section>`;
}

export function Words() {
  const state = useStore(), load = useLoad(loadWords, 'words');
  const known = Object.values(state.words).filter(s => s.box >= KNOWN_FROM).length;
  const setNew = e => store.update(s => ({ ...s, settings: { ...s.settings, newPerDay: Number(e.target.value) } }));
  return html`
    <h1>Kosakata</h1>
    <p class="lead">Kata yang kamu ingat kembali setelah 1, 3, 7, 16, 35, lalu 90 hari. Yang lupa kembali saat itu juga.</p>
    <${Loaded} load=${load} what="Daftar kata">${words => html`
      <${Card} words=${words} state=${state} />
      <p class="options"><label>Kata baru per hari <select value=${state.settings.newPerDay} onChange=${setNew}>${[5, 10, 20, 30].map(n => html`<option key=${n} value=${n}>${n}</option>`)}</select></label><span class="muted">${Object.keys(state.words).length} sudah dimulai, ${known} hafal, dari ${words.length}.</span></p>
      <${List} words=${words} state=${state} />`}<//>`;
}
