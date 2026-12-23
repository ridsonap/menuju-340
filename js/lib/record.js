// Turns a finished test or a checked drill question into progress: attempts, mistakes and essays.
import { report } from './exam.js';
import { dayNumber } from './days.js';
import { kindOf } from './kinds.js';
import { addMistake, reviewMistake } from './practice.js';
import { grade } from './score.js';

/** A miss enters the mistake book; a right answer counts there once the question is due again. */
function file(book, { id, ok }, now) {
  if (!ok) return addMistake(book, id, now);
  const old = book[id];
  return old && !old.cleared && old.due <= dayNumber(now) ? reviewMistake(book, id, true, now) : book;
}

export function finishExam(state, pack, now) {
  const { essay, ...attempt } = report(state.exam, pack);
  // A measure without any answer was skipped, not failed, so its questions stay out of the book.
  const taken = attempt.items.filter(i => attempt.scores[i.sec[0]]);
  return {
    ...state,
    exam: null,
    attempts: [...state.attempts, attempt],
    mistakes: taken.reduce((book, item) => file(book, item, now), state.mistakes),
    essays: essay?.trim() ? [...state.essays, { id: attempt.id, prompt: pack.essay, text: essay, at: now, rating: null }] : state.essays,
  };
}

export const newDrill = ({ id, source, ids, now }) => ({ id, source, ids, pos: 0, items: [], startedAt: now, since: now });
export const isChecked = drill => drill.items.length > drill.pos;
export const isOver = drill => drill.pos >= drill.ids.length;
export const nextQuestion = (drill, now) => ({ ...drill, pos: drill.pos + 1, since: now });

export function checkAnswer(state, q, r, now) {
  const { drill } = state;
  if (isChecked(drill)) return state;
  const item = { id: q.id, kind: kindOf(q), r, ok: grade(q, r), ms: now - drill.since };
  return { ...state, drill: { ...drill, items: [...drill.items, item] }, mistakes: file(state.mistakes, item, now) };
}

export function finishDrill(state, now) {
  const { id, source, startedAt, items } = state.drill;
  const attempts = items.length ? [...state.attempts, { id, kind: 'drill', source, startedAt, finishedAt: now, items }] : state.attempts;
  return { ...state, drill: null, attempts };
}
