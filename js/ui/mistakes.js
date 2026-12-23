import { contextOf, loadIndex } from '../lib/bank.js';
import { dayNumber } from '../lib/days.js';
import { KINDS, kindOf } from '../lib/kinds.js';
import { dueMistakes } from '../lib/practice.js';
import { plain } from '../lib/rich.js';
import { beginDrill } from './drill.js';
import { html } from './html.js';
import { Question } from './question.js';
import { CAUSES, Cause } from './result.js';
import { Loaded, useLoad, useStore } from './state.js';

const LIMIT = 10;

const excerpt = q => { const text = plain(q.stem || q.given || `${q.a} vs ${q.b}`); return text.length > 110 ? `${text.slice(0, 108).trimEnd()}…` : text; };

function when(due, today) {
  const days = due - today;
  return days <= 0 ? 'hari ini' : days === 1 ? 'besok' : `${days} hari lagi`;
}

/** How often each cause was picked, most frequent first. */
function Causes({ entries }) {
  const rows = Object.entries(CAUSES).map(([key, [, name]]) => ({ name, n: entries.filter(e => e.cause === key).length })).filter(r => r.n).sort((a, b) => b.n - a.n);
  if (!rows.length) return html`<p class="muted">Tandai penyebabnya di pembahasan tiap soal, nanti di sini kelihatan mana yang paling sering.</p>`;
  return html`<ul class="tally">${rows.map(({ name, n }) => html`<li key=${name}><span>${name}</span><span class="meter" aria-hidden="true"><i style=${`width:${n / rows[0].n * 100}%`}></i></span><b>${n}</b></li>`)}</ul>`;
}

function List({ index, book, open, today }) {
  return html`<ul class="misses">${open.map(id => {
    const q = index.get(id)?.q, e = book[id];
    return q && html`<li key=${id}><a href=${`#/kesalahan/${id}`}>${excerpt(q)}</a><p class="muted">${KINDS[kindOf(q)].name}, salah ${e.wrong} kali${e.streak ? ', sekali benar' : ''}, diulang ${when(e.due, today)}${e.cause ? `. ${CAUSES[e.cause][1]}` : ''}</p></li>`;
  })}</ul>`;
}

function One({ id, index, entry }) {
  const found = index.get(id);
  if (!found) return html`<h1>Soal ini tidak ada di bank soal</h1>`;
  return html`<h1 class="small">${KINDS[kindOf(found.q)].name}</h1>
    <${Question} q=${found.q} ...${contextOf(found.q, found.holder)} r=${undefined} shown />
    <${Cause} id=${id} kind=${kindOf(found.q)} entry=${entry} />`;
}

export function Mistakes({ rest: [id] }) {
  const { mistakes: book, drill } = useStore(), now = Date.now(), today = dayNumber(now), load = useLoad(() => loadIndex(), 'all');
  if (id) return html`<p class="back"><a href="#/kesalahan">Kembali ke buku kesalahan</a></p><${Loaded} load=${load} what="Soal">${index => html`<${One} id=${id} index=${index} entry=${book[id]} />`}<//>`;
  const open = Object.keys(book).filter(k => !book[k].cleared).sort((a, b) => book[a].due - book[b].due || book[b].wrong - book[a].wrong);
  const due = dueMistakes(book, now), done = Object.keys(book).length - open.length;
  if (!open.length) {
    return html`<h1>Buku kesalahan</h1>
      <p class="lead">${done ? `Kosong. ${done} soal yang pernah salah sudah kamu jawab benar dua kali.` : 'Masih kosong. Tiap soal yang salah di tes atau latihan masuk ke sini, lalu kembali sampai kamu menjawabnya benar dua kali.'}</p>
      <p><a class="button" href="#/latihan">Pilih latihan</a></p>`;
  }
  return html`
    <h1>Buku kesalahan</h1>
    <p class="lead">${open.length} soal belum tuntas${done ? `, ${done} sudah` : ''}. Satu soal tuntas setelah dua kali benar, dengan jeda tiga hari.</p>
    ${drill ? html`<p class="actions"><a class="button" href="#/latihan">Lanjutkan latihan yang berjalan</a></p>`
      : due.length ? html`<p class="actions"><button type="button" class="button" onClick=${() => beginDrill('mistakes', due.slice(0, LIMIT))}>Ulangi ${Math.min(due.length, LIMIT)} soal</button>${due.length > LIMIT ? html`<span class="muted">dari ${due.length} yang jatuh tempo</span>` : ''}</p>`
      : html`<p>Tidak ada yang jatuh tempo hari ini. Yang terdekat ${when(book[open[0]].due, today)}.</p>`}
    <div class="columns">
      <section><h2>Belum tuntas</h2><${Loaded} load=${load} what="Soal">${index => html`<${List} index=${index} book=${book} open=${open} today=${today} />`}<//></section>
      <section><h2>Penyebab</h2><${Causes} entries=${Object.values(book)} /></section>
    </div>`;
}
