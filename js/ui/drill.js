// Practice by question kind, with the explanation right after each answer.
import { useEffect, useLayoutEffect, useRef, useState } from 'preact/hooks';
import { contextOf, loadDrills, loadIndex } from '../lib/bank.js';
import { clock, duration } from '../lib/format.js';
import { KINDS, PACE, kindOf } from '../lib/kinds.js';
import { pickDrill } from '../lib/practice.js';
import { checkAnswer, finishDrill, isChecked, isOver, newDrill, nextQuestion } from '../lib/record.js';
import { progress } from '../lib/score.js';
import { byKind, seen } from '../lib/stats.js';
import { Calculator } from './calculator.js';
import { html } from './html.js';
import { Question } from './question.js';
import { Cause } from './result.js';
import { NAME } from './scale.js';
import { go, Loaded, store, useLoad, useStore } from './state.js';

export function beginDrill(source, ids) {
  const now = Date.now();
  store.update(s => ({ ...s, drill: newDrill({ id: String(now), source, ids, now }) }));
  go('latihan');
}

function endDrill() {
  const { id, items } = store.get().drill;
  store.update(s => finishDrill(s, Date.now()));
  go(items.length ? `hasil/${id}` : 'latihan');
}

function Chooser({ first, bank }) {
  const { attempts } = useStore(), rows = byKind(attempts);
  const [kinds, setKinds] = useState(KINDS[first] ? [first] : []), [level, setLevel] = useState(0), [count, setCount] = useState(10);
  const toggle = kind => setKinds(kinds.includes(kind) ? kinds.filter(k => k !== kind) : [...kinds, kind]);
  const available = kind => bank.questions.filter(q => kindOf(q) === kind && (!level || q.level === level)).length;
  const chosen = kinds.filter(k => available(k) > 0), total = chosen.reduce((sum, k) => sum + available(k), 0);
  function begin(e) {
    e.preventDefault();
    beginDrill('drill', pickDrill(bank.questions, { kinds: chosen, level, count }, seen(attempts)).map(q => q.id));
  }
  return html`<form class="chooser" onSubmit=${begin}>
    ${['v', 'q'].map(m => html`<fieldset key=${m}><legend>${NAME[m]}</legend>
      ${Object.entries(KINDS).filter(([, k]) => k.measure === m).map(([kind, { name }]) => {
        const row = rows.find(r => r.kind === kind), n = available(kind);
        return html`<label key=${kind} class="pick"><input type="checkbox" checked=${kinds.includes(kind)} disabled=${!n} onChange=${() => toggle(kind)} /><span>${name}</span><small>${n} soal${row ? `, ${row.ok} dari ${row.n} jawabanmu benar` : ''}</small></label>`;
      })}
    </fieldset>`)}
    <div class="options">
      <label>Tingkat <select value=${level} onChange=${e => setLevel(Number(e.target.value))}><option value="0">Sedang dan sulit</option><option value="2">Sedang</option><option value="3">Sulit</option></select></label>
      <label>Jumlah <select value=${count} onChange=${e => setCount(Number(e.target.value))}>${[5, 10, 20].map(n => html`<option key=${n} value=${n}>${n} soal</option>`)}</select></label>
      <button class="button" disabled=${!total}>${total ? `Mulai ${Math.min(count, total)} soal` : 'Pilih jenis soal dulu'}</button>
    </div>
    <p class="muted">Soal yang belum pernah kamu lihat keluar lebih dulu, lalu yang paling sering salah. Soal bacaan dan grafik keluar satu set, jadi jumlahnya bisa lebih sedikit atau lebih banyak satu dua soal.</p>
  </form>`;
}

function Timer({ since, pace }) {
  const [now, setNow] = useState(Date.now());
  useEffect(() => { const timer = setInterval(() => setNow(Date.now()), 500); return () => clearInterval(timer); }, []);
  const spent = Math.max(0, now - since);
  return html`<span class=${`pace ${spent > pace ? 'over' : ''}`} role="timer">${clock(spent)} <small>${spent > pace ? 'lewat dari' : 'dari'} ${clock(pace)}</small></span>`;
}

function Runner({ drill, index }) {
  const { mistakes } = useStore(), [r, setR] = useState(undefined), [calculator, setCalculator] = useState(false), result = useRef(null), top = useRef(null);
  const id = drill.ids[drill.pos], { q, holder } = index.get(id) ?? {}, checked = isChecked(drill), item = drill.items[drill.pos];
  useLayoutEffect(() => { if (checked) result.current?.focus(); }, [checked]);
  if (!q) return html`<div class="notice"><p>Soal ini sudah diganti di bank soal.</p><button type="button" class="button" onClick=${endDrill}>Akhiri latihan</button></div>`;
  const kind = kindOf(q), { measure, name } = KINDS[kind], pace = PACE[measure] * 1000, last = drill.pos === drill.ids.length - 1;
  const check = answer => store.update(s => checkAnswer(s, q, answer, Date.now()));
  function next() {
    if (last) { endDrill(); return; }
    setR(undefined);
    setCalculator(false);
    store.update(s => ({ ...s, drill: nextQuestion(s.drill, Date.now()) }));
    scrollTo(0, 0);
    top.current.focus({ preventScroll: true });
  }
  return html`
    <div class="run-top">
      <h1 class="small" tabindex="-1" ref=${top}>Soal ${drill.pos + 1} dari ${drill.ids.length}: ${name}</h1>
      ${!checked && html`<${Timer} key=${id} since=${drill.since} pace=${pace} />`}
      <button type="button" class="plain" onClick=${endDrill}>Akhiri latihan</button>
    </div>
    ${checked && html`<p class=${`outcome ${item.ok ? 'right' : 'wrong'}`} tabindex="-1" ref=${result}><b>${item.ok ? 'Benar' : item.r == null ? 'Dilewati' : 'Salah'}.</b> Waktumu ${duration(item.ms)}, jatah rata-ratanya ${duration(pace)}.${item.ok ? '' : ' Soal ini kembali besok lewat buku kesalahan.'}</p>`}
    <${Question} key=${id} q=${q} ...${contextOf(q, holder)} r=${checked ? item.r : r} onAnswer=${setR} shown=${checked} />
    ${checked && !item.ok && html`<${Cause} id=${id} kind=${kind} entry=${mistakes[id]} />`}
    <div class="run-bottom">
      ${checked
        ? html`<button type="button" class="button" onClick=${next}>${last ? 'Lihat ringkasan' : 'Soal berikutnya'}</button>`
        : html`<button type="button" class="button" disabled=${progress(q, r) !== 'full'} onClick=${() => check(r)}>Periksa jawaban</button>
          <button type="button" class="plain" onClick=${() => check(null)}>Tidak tahu, lihat kuncinya</button>
          ${measure === 'q' && html`<button type="button" class="button second" aria-pressed=${calculator} onClick=${() => setCalculator(!calculator)}>Kalkulator</button>`}`}
    </div>
    ${calculator && !checked && html`<${Calculator} onClose=${() => setCalculator(false)} onTransfer=${q.type === 'ne' && !('den' in q.answer) ? setR : undefined} />`}`;
}

export function Drill({ rest: [first] }) {
  const { drill } = useStore(), running = drill && !isOver(drill);
  const load = useLoad(running ? loadIndex : loadDrills, running ? 'index' : 'drills');
  if (running) return html`<${Loaded} load=${load} what="Soal">${data => (data instanceof Map ? html`<${Runner} drill=${drill} index=${data} />` : null)}<//>`;
  return html`
    <h1>Latihan per jenis soal</h1>
    <p class="lead">Jawab satu soal, langsung lihat kenapa kuncinya benar dan kenapa pilihan lain salah.</p>
    <${Loaded} load=${load} what="Bank latihan">${data => (data instanceof Map ? null : html`<${Chooser} key=${first} first=${first} bank=${data} />`)}<//>`;
}
