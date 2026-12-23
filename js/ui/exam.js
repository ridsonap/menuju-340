// The running mock test, in English like the real one: directions, questions, review table, essay.
import { useEffect, useLayoutEffect, useRef, useState } from 'preact/hooks';
import { contextOf, loadEssays, loadPack } from '../lib/bank.js';
import { answer, bankKey, goTo, openReview, questions, remaining, start, submit, tick, toggleMark, write } from '../lib/exam.js';
import { clock } from '../lib/format.js';
import { finishExam } from '../lib/record.js';
import { SECTIONS, progress } from '../lib/score.js';
import { Trademark } from './app.js';
import { Calculator } from './calculator.js';
import { html } from './html.js';
import { Question } from './question.js';
import { Loaded, store, useLoad, useStore } from './state.js';

const TITLE = { w: 'Analytical Writing', v: 'Verbal Reasoning', q: 'Quantitative Reasoning' };
const FIVE_MINUTES = 5 * 60_000;
const measureOf = exam => SECTIONS[exam.plan[exam.at]].measure;

/** Applies a change to the running test; a test that is over is filed and opens its result. */
function change(pack, step) {
  const before = store.get().exam, exam = before && step(before);
  if (!exam || exam === before) return;
  if (exam.phase === 'done') {
    location.replace(`#/hasil/${exam.id}`);
    store.update(s => finishExam({ ...s, exam }, pack, Date.now()));
  } else {
    store.update(s => ({ ...s, exam }));
  }
}

function Clock({ exam }) {
  const [now, setNow] = useState(Date.now()), [hidden, setHidden] = useState(false);
  useEffect(() => { const timer = setInterval(() => setNow(Date.now()), 250); return () => clearInterval(timer); }, []);
  const left = remaining(exam, now), late = left <= FIVE_MINUTES, show = !hidden || late;
  return html`<div class=${`clock ${late ? 'late' : ''}`}>
    <span class="time" role="timer">${show ? clock(left) : 'Time hidden'}</span>
    ${!late && html`<button type="button" class="plain" onClick=${() => setHidden(!hidden)}>${hidden ? 'Show time' : 'Hide time'}</button>`}
    <span class="sr" role="status">${late ? 'Five minutes or less left in this section' : ''}</span>
  </div>`;
}

function Intro({ exam, begin }) {
  const { minutes, count, measure } = SECTIONS[exam.plan[exam.at]];
  return html`<main class="intro">
    <p>Section ${exam.at + 1} of ${exam.plan.length}</p>
    <h1>${TITLE[measure]}</h1>
    <p class="size">${measure === 'w' ? `One essay in ${minutes} minutes` : `${count} questions in ${minutes} minutes`}</p>
    <ul>
      ${measure === 'w' && html`<li>Read the statement and the task first. Take a few minutes to plan, and keep a few at the end to correct your text.</li><li>There is no spelling checker, as in the real test.</li>`}
      ${measure !== 'w' && html`<li>Move back and forth within the section as you like, and change any answer while time remains.</li><li>Wrong answers cost nothing, so leave no question empty.</li>`}
      ${measure === 'q' && html`<li>A calculator is available. Geometric figures are not necessarily drawn to scale; graphs of data and figures in the coordinate plane are.</li>`}
      <li>Once you exit the section, you cannot return to it.</li>
    </ul>
    <p>The clock starts when you press the button.</p>
    <p class="actions"><button type="button" class="button" onClick=${begin}>Start section ${exam.at + 1}</button> <a href="#/">Leave for now</a></p>
    <${Trademark} />
  </main>`;
}

const STATE = { none: 'Not answered', partial: 'Incomplete', full: 'Answered' };

function Review({ exam, list, open }) {
  return html`<main class="review" tabindex="-1">
    <h1>Review</h1>
    <p>Choose a question to return to it.</p>
    <table>
      <thead><tr><th scope="col">Question</th><th scope="col">Status</th><th scope="col">Marked</th></tr></thead>
      <tbody>${list.map((q, i) => {
        const state = progress(q, exam.answers[q.id]);
        return html`<tr key=${q.id} class=${state}><td><button type="button" class="plain" onClick=${() => open(i)}>Question ${i + 1}</button></td><td>${STATE[state]}</td><td>${exam.marks[q.id] ? html`<span class="flag">Marked</span>` : ''}</td></tr>`;
      })}</tbody>
    </table>
  </main>`;
}

/** Asks before leaving a section, because there is no way back. */
function ExitDialog({ empty, isEssay, onStay, onExit }) {
  const box = useRef(null);
  useLayoutEffect(() => box.current.showModal(), []);
  return html`<dialog ref=${box} aria-labelledby="exit-title" onCancel=${onStay} onClose=${onStay}>
    <h2 id="exit-title">Exit this section?</h2>
    <p>${isEssay ? 'Your essay is saved.' : empty ? `${empty} ${empty === 1 ? 'question is' : 'questions are'} not fully answered.` : 'Every question is answered.'} After this you cannot return to the section, and its remaining time is lost.</p>
    <p class="actions"><button type="button" class="button" onClick=${onStay}>Return to section</button><button type="button" class="button second" onClick=${onExit}>Exit section</button></p>
  </dialog>`;
}

function Essay({ exam, pack, onWrite }) {
  const load = useLoad(loadEssays, 'essays');
  return html`<main class="essay">
    <${Loaded} load=${load} what="Topik esai">${all => {
      const topic = all.find(e => e.id === pack.essay);
      return html`<div class="side"><h1 class="sr">Essay</h1><p class="statement">${topic.statement}</p><p>${topic.task}</p></div>`;
    }}<//>
    <div class="ask"><label class="writing"><span class="sr">Your essay</span><textarea spellcheck="false" autocorrect="off" autocapitalize="off" autocomplete="off" data-gramm="false" value=${exam.essay} onInput=${e => onWrite(e.target.value)}></textarea></label></div>
  </main>`;
}

function Running({ exam, pack }) {
  const [asking, setAsking] = useState(false), [calculator, setCalculator] = useState(false), body = useRef(null), moved = useRef(false);
  const list = questions(exam, pack), q = list[exam.pos], isEssay = measureOf(exam) === 'w', reviewing = exam.view === 'review';
  const act = step => change(pack, step), now = () => Date.now();
  const move = pos => act(e => goTo(e, pack, pos, now()));
  const place = `${exam.at}/${exam.view}/${exam.pos}`;
  // Layout effects move the focus at once; a later effect could take it from a box being filled in.
  useLayoutEffect(() => {
    if (moved.current) { body.current?.focus({ preventScroll: true }); body.current?.scrollTo(0, 0); }
    moved.current = true;
  }, [place]);
  const single = q?.type === 'ne' && !('den' in q.answer);

  return html`<div class="exam">
    <header>
      <div class="where"><b>${TITLE[measureOf(exam)]}</b><span>Section ${exam.at + 1} of ${exam.plan.length}${isEssay || reviewing ? '' : `, question ${exam.pos + 1} of ${list.length}`}</span></div>
      <${Clock} exam=${exam} />
      <div class="tools">
        <button type="button" class="tool" onClick=${() => setAsking(true)}>Exit section</button>
        ${measureOf(exam) === 'q' && html`<button type="button" class="tool" aria-pressed=${calculator} onClick=${() => setCalculator(!calculator)}>Calculator</button>`}
        ${!isEssay && html`
          <button type="button" class="tool" aria-pressed=${!!exam.marks[q.id]} disabled=${reviewing} onClick=${() => act(e => toggleMark(e, q.id))}>Mark</button>
          <button type="button" class="tool" disabled=${reviewing} onClick=${() => act(e => openReview(e, pack, now()))}>Review</button>
          <button type="button" class="tool" disabled=${!reviewing && exam.pos === 0} onClick=${() => move(reviewing ? exam.pos : exam.pos - 1)}>${reviewing ? 'Return' : 'Back'}</button>
          <button type="button" class="tool next" disabled=${reviewing} onClick=${() => (exam.pos === list.length - 1 ? act(e => openReview(e, pack, now())) : move(exam.pos + 1))}>Next</button>`}
      </div>
    </header>
    <div class="body" ref=${body} tabindex="-1">
      ${isEssay ? html`<${Essay} exam=${exam} pack=${pack} onWrite=${text => act(e => write(e, text))} />`
        : reviewing ? html`<${Review} exam=${exam} list=${list} open=${move} />`
        : html`<main><h1 class="sr">Question ${exam.pos + 1}</h1><${Question} key=${q.id} q=${q} ...${contextOf(q, pack)} r=${exam.answers[q.id]} onAnswer=${r => act(e => answer(e, q.id, r))} /></main>`}
    </div>
    ${calculator && html`<${Calculator} onClose=${() => setCalculator(false)} onTransfer=${single && !reviewing ? text => act(e => answer(e, q.id, text)) : undefined} />`}
    ${asking && html`<${ExitDialog} isEssay=${isEssay} empty=${list.filter(x => progress(x, exam.answers[x.id]) !== 'full').length} onStay=${() => setAsking(false)} onExit=${() => { setAsking(false); act(e => submit(e, pack, now())); }} />`}
  </div>`;
}

function Stage({ pack }) {
  const { exam } = useStore();
  useEffect(() => {
    const check = () => change(pack, e => tick(e, pack, Date.now())), timer = setInterval(check, 500);
    check();
    return () => clearInterval(timer);
  }, [pack]);
  if (!exam) return html`<p class="loading" role="status">Menghitung hasil…</p>`;
  return exam.phase === 'intro'
    ? html`<${Intro} exam=${exam} begin=${() => change(pack, e => start(e, Date.now()))} />`
    : html`<${Running} key=${bankKey(exam)} exam=${exam} pack=${pack} />`;
}

export function Exam() {
  const { exam } = store.get(), id = useRef(exam?.pack).current;
  const load = useLoad(() => (id ? loadPack(id) : Promise.resolve(null)), id);
  if (!id) return html`<main class="intro"><h1>Tidak ada tes yang berjalan</h1><p><a href="#/tes">Pilih tes</a></p></main>`;
  return html`<${Loaded} load=${load} what="Soal">${pack => html`<${Stage} pack=${pack} />`}<//>`;
}
