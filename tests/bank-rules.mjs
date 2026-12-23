// What every question in the bank must satisfy. Used by the tests only.
import { kindOf } from '../js/lib/kinds.js';
import { inline, rich, sentences } from '../js/lib/rich.js';

const READING = ['main', 'detail', 'inference', 'function', 'vocab', 'argument'];
const MATH = ['arithmetic', 'algebra', 'geometry', 'data'];
const SHAPE = {
  tc: { skills: ['tc1', 'tc2', 'tc3'] },
  se: { skills: ['se'], choices: [6, 6], keys: [2, 2] },
  rc: { skills: READING, choices: [5, 5], keys: [1, 1], passage: true },
  rm: { skills: READING, choices: [3, 3], keys: [1, 3], passage: true },
  rs: { skills: READING, passage: true },
  qc: { skills: MATH },
  mc: { skills: MATH, choices: [5, 5], keys: [1, 1] },
  ma: { skills: MATH, choices: [3, 9], keys: [1, 9] },
  ne: { skills: MATH },
};

const within = (n, [lo, hi]) => n >= lo && n <= hi;
const filled = list => Array.isArray(list) && list.every(x => typeof x === 'string' && x.trim());

/** The value of a choice that is only a number, a fraction, an amount or a percentage. */
function valueOf(choice) {
  const s = choice.replace(/[`$%,\s]/g, '');
  const m = /^(-?\d*\.?\d+)(?:\/(\d+))?$/.exec(s);
  return m ? Number(m[1]) / Number(m[2] ?? 1) : null;
}

function checkList(choices, notes, key, size, keys) {
  const out = [];
  if (!filled(choices) || !within(choices.length, size)) return ['wrong number of choices'];
  if (new Set(choices).size !== choices.length) out.push('the same choice twice');
  if (!filled(notes) || notes.length !== choices.length) out.push('notes do not match the choices');
  if (!within(key.length, keys) || new Set(key).size !== key.length || key.some(k => !(k in choices))) out.push('key does not fit the choices');
  const values = choices.map(valueOf);
  if (values.every(v => v != null) && values.some((v, i) => i && v <= values[i - 1])) out.push('numeric choices are not in ascending order');
  return out;
}

export function checkQuestion(q, { passages = {}, figures = {} }) {
  const out = [], shape = SHAPE[q.type];
  if (!shape) return [`unknown type ${q.type}`];
  if (!/^[a-z0-9-]+$/.test(q.id ?? '')) out.push('bad id');
  if (![2, 3].includes(q.level)) out.push('level must be 2 or 3');
  if (!shape.skills.includes(q.skill)) out.push(`skill ${q.skill} does not belong to ${q.type}`);
  if (typeof q.why !== 'string' || !q.why.trim()) out.push('no explanation');
  if (shape.passage && !passages[q.passage]) out.push('passage is missing');
  if (q.figure && !figures[q.figure]) out.push('figure is missing');

  const blanks = [...(q.stem ?? '').matchAll(/\[\[(\d)\]\]/g)].map(m => Number(m[1]));
  const expected = q.type === 'tc' ? Number(q.skill?.slice(2)) : q.type === 'se' ? 1 : 0;
  if (blanks.length !== expected || blanks.some((n, i) => n !== i + 1)) out.push('blanks are not numbered 1, 2, 3');

  if (q.type === 'tc') {
    const size = blanks.length === 1 ? [5, 5] : [3, 3];
    if (q.key?.length !== blanks.length || q.choices?.length !== blanks.length) out.push('one list and one key per blank');
    else blanks.forEach((_, i) => out.push(...checkList(q.choices[i], q.notes?.[i], [q.key[i]], size, [1, 1])));
  } else if (shape.choices) {
    out.push(...checkList(q.choices, q.notes, q.key ?? [], shape.choices, shape.keys));
  }
  if (q.type === 'rs' && !out.length && !(q.key?.length === 1 && q.key[0] in sentences(passages[q.passage].text))) out.push('key is not a sentence of the passage');
  if (q.type === 'qc' && !(filled([q.a, q.b]) && q.key?.length === 1 && [0, 1, 2, 3].includes(q.key[0]))) out.push('incomplete comparison');
  if (q.type === 'ne') {
    const { value, num, den } = q.answer ?? {};
    if (!(Number.isFinite(value) || (Number.isInteger(num) && Number.isInteger(den) && den > 0))) out.push('answer is not a number');
  }

  try {
    [q.stem, q.given, q.why].filter(Boolean).forEach(rich);
    [q.a, q.b, q.choices, q.notes].flat(2).filter(Boolean).forEach(inline);
  } catch (e) {
    out.push(e.message);
  }
  return out;
}

/** The section as a pattern such as 'tc1 tc2 read3 se', to compare with the blueprint. */
export function checkOrder(list) {
  const parts = [];
  let last = null;
  for (const q of list) {
    const set = q.passage ?? (kindOf(q) === 'di' ? q.figure : null);
    if (set && set === last) parts.at(-1).n++;
    else parts.push({ name: q.skill === 'argument' ? 'argument' : q.passage ? 'read' : set ? 'chart' : q.type === 'tc' ? q.skill : q.type, n: 1, set });
    last = set;
  }
  return parts.map(({ name, n, set }) => (set && name !== 'argument' ? name + n : name)).join(' ');
}

/** Answer positions used clearly more often than chance would, per type and number of choices. */
export function lopsided(questions) {
  const groups = new Map();
  const add = (name, n, k) => {
    const g = groups.get(name) ?? { n, picks: Array(n).fill(0) };
    g.picks[k]++;
    groups.set(name, g);
  };
  for (const { type, key, choices } of questions) {
    if (type === 'tc') key.forEach((k, i) => add(`tc of ${choices[i].length}`, choices[i].length, k));
    else if (type === 'qc') add('qc', 4, key[0]);
    else if (choices) key.forEach(k => add(`${type} of ${choices.length}`, choices.length, k));
  }
  return [...groups].flatMap(([name, { n, picks }]) => {
    const total = picks.reduce((a, b) => a + b), top = Math.max(...picks);
    return total >= 10 && top / total > 1.5 / n + 0.05 ? [`${name}: position ${picks.indexOf(top) + 1} has ${top} of ${total}`] : [];
  });
}

/** True when the right answers of reading questions stand out by their length: chance is 1 in 5 longest, and 2 shorter choices on average. */
export function wordy(questions) {
  const ranks = questions.filter(q => q.type === 'rc').map(q => q.choices.filter(c => c.length < q.choices[q.key[0]].length).length);
  const share = ranks.filter(r => r === 4).length / ranks.length, average = ranks.reduce((a, b) => a + b, 0) / ranks.length;
  return share > 0.35 || average > 2.9;
}
