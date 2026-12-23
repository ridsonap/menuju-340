// Choosing drill questions, and the mistake book.
import { dayNumber } from './days.js';
import { kindOf } from './kinds.js';

/**
 * Questions never seen come first, then those missed most often. Questions that share a passage
 * or a chart are taken together, so the result may run a little past `count`.
 */
export function pickDrill(questions, { kinds, skill, level, count }, seen, rng = Math.random) {
  const sets = new Map();
  for (const q of questions) {
    if (!kinds.includes(kindOf(q)) || (skill && q.skill !== skill) || (level && q.level !== level)) continue;
    const key = q.passage ?? q.figure ?? q.id;
    sets.set(key, [...(sets.get(key) ?? []), q]);
  }
  const share = q => (seen[q.id] ? 1 + seen[q.id].ok / seen[q.id].n : 0);
  const ranked = [...sets.values()]
    .map(set => ({ set, rank: Math.min(...set.map(share)), tie: rng() }))
    .sort((a, b) => a.rank - b.rank || a.tie - b.tie);
  const picked = [];
  for (const { set } of ranked) {
    if (picked.length >= count) break;
    picked.push(...set);
  }
  return picked;
}

const NEXT_AFTER_RIGHT = 3;

export function addMistake(book, id, now) {
  const old = book[id];
  return { ...book, [id]: { cause: null, ...old, wrong: (old?.wrong ?? 0) + 1, streak: 0, cleared: false, last: now, due: dayNumber(now) + 1 } };
}

/** Two correct answers in a row finish a mistake; a wrong one starts it over. */
export function reviewMistake(book, id, ok, now) {
  if (!book[id]) return book;
  if (!ok) return addMistake(book, id, now);
  const streak = book[id].streak + 1;
  return { ...book, [id]: { ...book[id], streak, last: now, cleared: streak >= 2, due: dayNumber(now) + NEXT_AFTER_RIGHT } };
}

export const setCause = (book, id, cause) => ({ ...book, [id]: { ...book[id], cause } });

export function dueMistakes(book, now) {
  const today = dayNumber(now);
  return Object.keys(book)
    .filter(id => !book[id].cleared && book[id].due <= today)
    .sort((a, b) => book[a].due - book[b].due || book[b].wrong - book[a].wrong);
}
