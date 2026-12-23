// The state of one mock test. Every function is pure: it takes the state, the pack and the current
// time, and returns the next state, so a saved test continues exactly where it was.
import { kindOf } from './kinds.js';
import { SECTIONS, estimate, grade, progress, routeLevel } from './score.js';

const measureOf = sec => SECTIONS[sec].measure;

export function newExam({ id, pack, parts, now }) {
  const order = pack.order.filter(m => parts.includes(m));
  const plan = [...(parts.includes('w') ? ['w'] : []), ...order.map(m => `${m}1`), ...order.map(m => `${m}2`)];
  return {
    id, pack: pack.id, parts, plan, at: 0, phase: 'intro', level: { v: null, q: null },
    startedAt: now, deadline: null, pos: 0, view: 'question', since: null,
    answers: {}, marks: {}, spent: {}, essay: '', log: [],
  };
}

/** Where the running section lives in the pack: 'v1', 'v2m', 'v2h', ... */
export function bankKey(exam) {
  const sec = exam.plan[exam.at];
  return sec.endsWith('2') ? sec + exam.level[measureOf(sec)] : sec;
}
export const questions = (exam, pack) => pack.sections[bankKey(exam)] ?? [];
export const remaining = (exam, now) => Math.max(0, exam.deadline - now);

export function start(exam, now) {
  const { minutes } = SECTIONS[exam.plan[exam.at]];
  return { ...exam, phase: 'running', deadline: now + minutes * 60_000, sectionStart: now, pos: 0, view: 'question', since: now };
}

/** Books the time since the question came on screen. */
function book(exam, pack, now) {
  const q = exam.view === 'question' && questions(exam, pack)[exam.pos];
  if (!q) return exam;
  return { ...exam, since: now, spent: { ...exam.spent, [q.id]: (exam.spent[q.id] ?? 0) + Math.max(0, now - exam.since) } };
}

export function goTo(exam, pack, pos, now) {
  if (pos < 0 || pos >= questions(exam, pack).length) return exam;
  return { ...book(exam, pack, now), pos, view: 'question', since: now };
}
export const openReview = (exam, pack, now) => ({ ...book(exam, pack, now), view: 'review' });

export const answer = (exam, qid, r) => ({ ...exam, answers: { ...exam.answers, [qid]: r } });
export const write = (exam, essay) => ({ ...exam, essay });
export function toggleMark(exam, qid) {
  const { [qid]: marked, ...rest } = exam.marks;
  return { ...exam, marks: marked ? rest : { ...rest, [qid]: true } };
}

export function submit(exam, pack, now, reason = 'submit') {
  const sec = exam.plan[exam.at], measure = measureOf(sec), booked = book(exam, pack, now);
  const right = questions(exam, pack).filter(q => grade(q, exam.answers[q.id])).length;
  const last = exam.at === exam.plan.length - 1;
  return {
    ...booked,
    level: sec === `${measure}1` ? { ...exam.level, [measure]: routeLevel(right) } : exam.level,
    log: [...exam.log, { sec: bankKey(exam), startedAt: exam.sectionStart, endedAt: now, reason }],
    at: last ? exam.at : exam.at + 1,
    phase: last ? 'done' : 'intro',
    ...(last && { finishedAt: now }),
    deadline: null, pos: 0, view: 'question', since: null,
  };
}

/** Hands the section in once its time is over; otherwise returns the same object. */
export function tick(exam, pack, now) {
  return exam.phase === 'running' && now >= exam.deadline ? submit(exam, pack, exam.deadline, 'time') : exam;
}

export function report(exam, pack) {
  const items = exam.log.flatMap(({ sec }) => (pack.sections[sec] ?? []).map(q => {
    const r = exam.answers[q.id];
    return { id: q.id, kind: kindOf(q), sec, r: progress(q, r) === 'none' ? null : r, ok: grade(q, r), ms: exam.spent[q.id] ?? 0, marked: !!exam.marks[q.id] };
  }));
  const scores = {};
  for (const measure of ['v', 'q'].filter(m => exam.parts.includes(m))) {
    const mine = items.filter(i => i.sec[0] === measure), raw = mine.filter(i => i.ok).length;
    scores[measure] = mine.some(i => i.r != null)
      ? { raw, total: mine.length, level: exam.level[measure], ...estimate(measure, raw, exam.level[measure]) }
      : null;
  }
  return {
    id: exam.id, kind: 'mock', pack: exam.pack, parts: exam.parts, startedAt: exam.startedAt, finishedAt: exam.finishedAt,
    items, scores, ...(exam.parts.includes('w') && { essay: exam.essay }),
  };
}
