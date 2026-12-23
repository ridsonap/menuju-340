// Spaced repetition for the word list: a remembered word moves to a box with a longer wait.
import { dayNumber } from './days.js';

const WAIT = [1, 3, 7, 16, 35, 90];

export function rateWord(state, word, rating, now) {
  const today = dayNumber(now), old = state[word] ?? { box: 0, seen: 0, lapses: 0, first: today };
  const box = rating === 'ingat' ? Math.min(old.box + 1, WAIT.length) : rating === 'ragu' ? old.box : 0;
  const due = today + (rating === 'ingat' ? WAIT[box - 1] : rating === 'ragu' ? 1 : 0);
  return { ...state, [word]: { ...old, box, due, last: now, seen: old.seen + 1, lapses: old.lapses + (rating === 'lupa' ? 1 : 0) } };
}

export function wordQueue(words, state, now, newPerDay) {
  const today = dayNumber(now), started = Object.values(state).filter(s => s.first === today).length;
  return {
    due: words.filter(({ w }) => state[w]?.due <= today).sort((a, b) => state[a.w].due - state[b.w].due || state[a.w].last - state[b.w].last),
    fresh: words.filter(({ w }) => !state[w]).slice(0, Math.max(0, newPerDay - started)),
  };
}

/** The next card, avoiding the ones just shown (`recent`) while anything else is waiting. */
export function nextWord(words, state, now, newPerDay, recent) {
  const { due, fresh } = wordQueue(words, state, now, newPerDay);
  return due.find(({ w }) => !recent.includes(w)) ?? fresh[0] ?? due[0] ?? null;
}
