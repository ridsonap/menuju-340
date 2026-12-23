// One question of any type. While it is open, onAnswer receives the response in the shape that
// grade() expects; once `shown`, the same layout carries the key and the notes.
import { useState } from 'preact/hooks';
import { kindOf } from '../lib/kinds.js';
import { grade } from '../lib/score.js';
import { Figure } from './figure.js';
import { html, Inline, letter, Rich } from './html.js';

const ROMAN = ['i', 'ii', 'iii'];
const COMPARISON = ['Quantity A is greater.', 'Quantity B is greater.', 'The two quantities are equal.', 'The relationship cannot be determined from the information given.'];
const HOW = {
  se: 'Choose the two answers that both complete the sentence and give it the same meaning.',
  rc: 'Choose one answer.',
  rm: 'Choose every answer that is correct: one, two, or all three.',
  rs: 'Click the sentence in the passage.',
  qc: 'Compare the two quantities, then choose one answer.',
  mc: 'Choose one answer.',
  ma: 'Choose every answer that is correct.',
};
const how = q => {
  if (q.type === 'tc') return q.choices.length > 1 ? 'Choose one entry for each blank so that the text reads best as a whole.' : 'Choose the entry that best completes the sentence.';
  if (q.type === 'ne') return 'den' in q.answer ? 'Enter your answer as a fraction. It need not be in lowest terms.' : 'Enter your answer as a number. Equivalent forms, such as 2.5 and 2.50, are all correct.';
  return HOW[q.type];
};

const verdict = (isKey, isChosen) => (isKey ? (isChosen ? 'right' : 'missed') : isChosen ? 'wrong' : '');
const VERDICT = { right: 'Kunci, dan kamu memilihnya', missed: 'Kunci', wrong: 'Pilihanmu' };
const Verdict = ({ state }) => state && html`<span class=${`verdict ${state}`}>${VERDICT[state]}</span>`;

function Option({ name, many, chosen, shown, isKey, onPick, children, label, note, cell }) {
  const state = shown ? verdict(isKey, chosen) : '';
  return html`<li class=${`option ${cell ? 'cell' : ''} ${state}`}>
    <label>
      <input type=${many ? 'checkbox' : 'radio'} name=${name} checked=${chosen} disabled=${shown} onChange=${onPick} />
      ${!cell && html`<span class=${many ? 'bubble several' : 'bubble'} aria-hidden="true">${label}</span>`}
      <span class="words">${children}</span>
    </label>
    ${(state || note) && html`<div class="after"><${Verdict} state=${state} />${note && html`<${Inline} as="p" text=${note} />`}</div>`}
  </li>`;
}

function Choices({ q, r, onAnswer, shown }) {
  const many = ['se', 'rm', 'ma'].includes(q.type), chosen = r ?? [], list = q.choices ?? COMPARISON;
  const pick = i => onAnswer(!many ? [i] : chosen.includes(i) ? chosen.filter(x => x !== i) : [...chosen, i].sort((a, b) => a - b));
  return html`<fieldset class="choices">
    <legend class="sr">Answer choices</legend>
    <ul>${list.map((c, i) => html`<${Option} key=${i} name=${q.id} many=${many} label=${letter(i)} chosen=${chosen.includes(i)} shown=${shown} isKey=${q.key.includes(i)} note=${shown && q.notes?.[i]} onPick=${() => pick(i)}>
      <${Inline} text=${c} />
    <//>`)}</ul>
  </fieldset>`;
}

function Blanks({ q, r, onAnswer, shown }) {
  const chosen = r ?? q.choices.map(() => null);
  return html`<div class=${`blanks of-${q.choices.length}`}>${q.choices.map((list, b) => html`<fieldset key=${b}>
    <legend class=${q.choices.length > 1 ? '' : 'sr'}>${q.choices.length > 1 ? `Blank (${ROMAN[b]})` : 'Answer choices'}</legend>
    <ul>${list.map((c, i) => html`<${Option} key=${i} cell name=${`${q.id}-${b}`} chosen=${chosen[b] === i} shown=${shown} isKey=${q.key[b] === i} note=${shown && q.notes[b][i]} onPick=${() => onAnswer(chosen.map((x, k) => (k === b ? i : x)))}>
      <${Inline} text=${c} />
    <//>`)}</ul>
  </fieldset>`)}</div>`;
}

function Box({ label, value, onValue, disabled }) {
  const [hint, setHint] = useState('');
  function type(e) {
    const typed = e.target.value, clean = typed.replace(/[^\d.-]/g, '');
    // The hint stays while the number may still be wrong: 1,25 has just become 125.
    if (typed !== clean) setHint(typed.includes(',') ? 'Use a point for decimals, as in 2.5, and no commas in large numbers.' : 'Only digits, a decimal point and a minus sign can be typed here.');
    else if (!clean || clean.includes('.')) setHint('');
    e.target.value = clean;
    onValue(clean);
  }
  return html`<label class="box"><span class="box-label">${label}</span>
    <input type="text" inputmode="decimal" autocomplete="off" maxlength="12" value=${value} disabled=${disabled} onInput=${type} />
    <span class="hint" role="status">${hint}</span></label>`;
}

function Entry({ q, r, onAnswer, shown }) {
  const { answer } = q, ok = shown && grade(q, r);
  const right = 'den' in answer ? `${answer.num}/${answer.den}` : String(answer.value);
  const boxes = r ?? ['', ''];
  return html`<div class=${`entry ${shown ? (ok ? 'right' : 'wrong') : ''}`}>
    ${'den' in answer
      ? html`<div class="fraction"><${Box} label="Numerator" value=${boxes[0]} disabled=${shown} onValue=${x => onAnswer([x, boxes[1]])} /><${Box} label="Denominator" value=${boxes[1]} disabled=${shown} onValue=${x => onAnswer([boxes[0], x])} /></div>`
      : html`<${Box} label=${`Your answer${q.unit ? `, in ${q.unit}` : ''}`} value=${r ?? ''} disabled=${shown} onValue=${onAnswer} />`}
    ${shown && html`<p class="after"><span class=${`verdict ${ok ? 'right' : 'missed'}`}>${ok ? 'Benar' : 'Kunci'}: ${right}</span></p>`}
  </div>`;
}

const Comparison = ({ q }) => html`<div class="compare">
  ${q.given && html`<${Rich} class="given" text=${q.given} />`}
  <div class="quantities">
    <div><h2>Quantity A</h2><${Rich} text=${q.a} /></div>
    <div><h2>Quantity B</h2><${Rich} text=${q.b} /></div>
  </div>
</div>`;

/** The passage; for "select a sentence" each sentence is a control that may run over several lines. */
export function Passage({ text, q, r, onAnswer, shown }) {
  if (q?.type !== 'rs') return html`<${Rich} class="passage" text=${text} />`;
  let n = 0;
  const press = i => ({ onClick: () => onAnswer([i]), onKeyDown: e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); onAnswer([i]); } } });
  return html`<div class="passage selectable">${text.split('\n\n').map(p => html`<p>${p.split('¦').map(s => {
    const i = n++, chosen = !!r?.includes(i), state = shown ? verdict(q.key.includes(i), chosen) : '';
    return html`<${Inline} key=${i} class=${`sentence ${chosen && !shown ? 'chosen' : ''} ${state}`} text=${s.trim()} ...${shown ? {} : { role: 'button', tabindex: 0, 'aria-pressed': chosen, ...press(i) }} /> `;
  })}</p>`)}
  ${shown && html`<p class="after"><span class="verdict missed">Kunci: kalimat ke-${q.key[0] + 1}</span>${r?.length && !q.key.includes(r[0]) ? html` <span class="verdict wrong">Pilihanmu: kalimat ke-${r[0] + 1}</span>` : ''}</p>`}
  </div>`;
}

// Types that are answered in another way than with one list of choices; `rs` uses the passage itself.
const ANSWER = { tc: Blanks, ne: Entry, rs: null };

export function Question({ q, passage, figure, r, onAnswer, shown = false }) {
  const Answer = q.type in ANSWER ? ANSWER[q.type] : Choices, props = { q, r, onAnswer, shown };
  const isData = figure && kindOf(q) === 'di';
  return html`<article class=${`question ${passage || isData ? 'split' : ''}`}>
    ${passage && html`<div class="side"><${Passage} text=${passage} ...${props} /></div>`}
    ${isData && html`<div class="side"><${Figure} figure=${figure} /></div>`}
    <div class="ask">
      ${figure && !isData && html`<${Figure} figure=${figure} />`}
      ${q.type === 'qc' ? html`<${Comparison} q=${q} />` : html`<${Rich} class="stem" text=${q.stem} />`}
      ${!shown && html`<p class="how">${how(q)}</p>`}
      ${Answer && html`<${Answer} key=${q.id} ...${props} />`}
      ${shown && html`<div class="why"><h2>Pembahasan</h2><${Rich} text=${q.why} /></div>`}
    </div>
  </article>`;
}
