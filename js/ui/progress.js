import { useState } from 'preact/hooks';
import { date } from '../lib/format.js';
import { byKind, trend } from '../lib/stats.js';
import { html } from './html.js';
import { KindTable, titleOf } from './result.js';
import { NAME, Track } from './scale.js';
import { store, useStore } from './state.js';

const LOW = 130, HEIGHT = 120, y = score => HEIGHT - (score - LOW) * HEIGHT / 40;

/** One measure over the tests taken. Points carry their score; a long run names only its ends, which stay inside the frame. */
function Line({ measure, rows }) {
  const points = rows.filter(r => r[measure]), last = points.length - 1, x = i => 4 + i * 92 / Math.max(1, last), named = i => last < 8 || i === 0 || i === last;
  if (points.length < 2) return html`<p>${NAME[measure]}: grafik muncul setelah dua tes.</p>`;
  return html`<figure class="line">
    <figcaption>${NAME[measure]}</figcaption>
    <svg height=${HEIGHT + 34} role="img" aria-label=${`${NAME[measure]}: ${points.map(p => `${p[measure]} pada ${date(p.at)}`).join(', ')}`}>
      ${[130, 150, 170].map(n => html`<g key=${n}><line class="grid" x1="0" x2="100%" y1=${y(n) + 16} y2=${y(n) + 16} /><text class="edge" x="100%" dx="8" y=${y(n) + 20}>${n}</text></g>`)}
      ${points.slice(1).map((p, i) => html`<line key=${p.at} class="path" x1=${`${x(i)}%`} y1=${y(points[i][measure]) + 16} x2=${`${x(i + 1)}%`} y2=${y(p[measure]) + 16} />`)}
      ${points.map((p, i) => html`<g key=${p.at}><circle cx=${`${x(i)}%`} cy=${y(p[measure]) + 16} r="5" />${named(i) && html`<text x=${`${x(i)}%`} dx=${i === 0 ? -5 : i === last ? 5 : 0} y=${y(p[measure]) + 4} text-anchor=${i === 0 ? 'start' : i === last ? 'end' : 'middle'}>${p[measure]}</text>`}</g>`)}
    </svg>
  </figure>`;
}

function Data() {
  const [message, say] = useState(null);
  function save() {
    // Swedish writes the local date as 2026-12-23.
    const url = URL.createObjectURL(new Blob([store.exportText()], { type: 'application/json' }));
    Object.assign(document.createElement('a'), { href: url, download: `menuju-340-${new Date().toLocaleDateString('sv')}.json` }).click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
    say(['ok', 'Cadangan diunduh.']);
  }
  async function restore(e) {
    const [file] = e.target.files;
    e.target.value = '';
    if (!file || !confirm('Ganti semua catatan di browser ini dengan isi berkas cadangan?')) return;
    try {
      store.importText(await file.text());
      say(['ok', 'Catatan dari berkas cadangan sudah dipasang.']);
    } catch {
      say(['bad', 'Berkas ini bukan cadangan Menuju 340, jadi tidak ada yang berubah. Pilih berkas .json yang diunduh dari halaman ini.']);
    }
  }
  function clear() {
    if (!confirm('Hapus semua hasil, buku kesalahan, kosakata, dan esai dari browser ini? Tidak bisa dikembalikan tanpa berkas cadangan.')) return;
    store.reset();
    say(['ok', 'Semua catatan dihapus.']);
  }
  return html`<section><h2>Catatanmu</h2>
    <p>Semuanya tersimpan di browser ini saja. Unduh cadangannya kalau mau pindah perangkat atau membersihkan data browser.</p>
    <p class="actions"><button type="button" class="button second" onClick=${save}>Unduh cadangan</button>
      <label class="button second file">Pulihkan dari berkas<input type="file" accept="application/json,.json" onChange=${restore} /></label>
      <button type="button" class="plain" onClick=${clear}>Hapus semua catatan</button></p>
    <p role="status" class=${message?.[0] === 'bad' ? 'failed' : ''}>${message?.[1]}</p>
  </section>`;
}

export function Progress() {
  const { attempts } = useStore(), rows = trend(attempts);
  if (!attempts.length) return html`<h1>Kemajuan</h1><p class="lead">Belum ada tes atau latihan yang selesai, jadi belum ada yang bisa dibandingkan.</p><p><a class="button" href="#/tes">Kerjakan Paket A</a></p><${Data} />`;
  return html`<h1>Kemajuan</h1>
    ${rows.length > 0 && html`<section><h2>Estimasi dari tes ke tes</h2><div class="lines">${['v', 'q'].map(m => html`<${Line} key=${m} measure=${m} rows=${rows} />`)}</div></section>`}
    <section><h2>Semua jawaban per jenis soal</h2><${KindTable} rows=${byKind(attempts)} /></section>
    <section><h2>Riwayat</h2><ul class="history">${[...attempts].reverse().map(a => html`<li key=${a.id}><a href=${`#/hasil/${a.id}`}>${titleOf(a)}</a><span class="muted">${date(a.finishedAt)}</span>
      ${a.kind === 'mock' ? html`<span class="tracks">${['v', 'q'].filter(m => a.parts.includes(m)).map(m => html`<span key=${m}>${NAME[m]} <${Track} estimate=${a.scores[m]} /></span>`)}</span>` : html`<span>${a.items.filter(i => i.ok).length} benar</span>`}</li>`)}</ul></section>
    <${Data} />`;
}
