import assert from 'node:assert/strict';
import test from 'node:test';
import { answer, bankKey, goTo, newExam, openReview, questions, remaining, report, start, submit, tick, toggleMark, write } from '../js/lib/exam.js';

const MIN = 60_000, T0 = 1_000_000;
const section = (name, n) => Array.from({ length: n }, (_, i) => ({ id: `${name}-${i + 1}`, type: 'mc', key: [0] }));
const pack = {
  id: 'x', order: ['v', 'q'],
  sections: { v1: section('v1', 12), v2m: section('v2m', 15), v2h: section('v2h', 15), q1: section('q1', 12), q2m: section('q2m', 15), q2h: section('q2h', 15) },
};
const begin = parts => newExam({ id: 'e1', pack, parts, now: T0 });

/** Answers the first `right` questions of the running section correctly and the rest wrongly. */
function fill(exam, right) {
  questions(exam, pack).forEach((q, i) => { exam = answer(exam, q.id, [i < right ? 0 : 1]); });
  return exam;
}
const play = (exam, right, now = T0) => submit(fill(start(exam, now), right), pack, now + MIN);

test('the sections follow the pack order, essay first', () => {
  assert.deepEqual(begin(['w', 'v', 'q']).plan, ['w', 'v1', 'q1', 'v2', 'q2']);
  assert.deepEqual(begin(['v']).plan, ['v1', 'v2']);
  assert.deepEqual(begin(['q']).plan, ['q1', 'q2']);
  assert.deepEqual(newExam({ id: 'e', pack: { ...pack, order: ['q', 'v'] }, parts: ['q', 'v'], now: T0 }).plan, ['q1', 'v1', 'q2', 'v2']);
});

test('the clock starts with the section, not with its directions', () => {
  const exam = begin(['v']);
  assert.equal(exam.phase, 'intro');
  assert.equal(exam.deadline, null);
  const later = T0 + 40 * MIN, running = start(exam, later);
  assert.equal(running.phase, 'running');
  assert.equal(remaining(running, later), 18 * MIN);
  assert.equal(remaining(running, later + 20 * MIN), 0);
});

test('eight right answers lead to the hard section, seven to the medium one', () => {
  assert.equal(bankKey(play(begin(['v']), 8)), 'v2h');
  assert.equal(bankKey(play(begin(['v']), 7)), 'v2m');
});

test('one measure does not decide the level of the other', () => {
  let exam = play(begin(['v', 'q']), 12);
  assert.equal(bankKey(exam), 'q1');
  exam = play(exam, 2);
  assert.equal(bankKey(exam), 'v2h');
  assert.equal(bankKey(play(exam, 0)), 'q2m');
});

test('time adds up over several visits to a question and leaves out the review table', () => {
  let exam = start(begin(['v']), T0);
  exam = goTo(exam, pack, 1, T0 + 10_000);
  exam = goTo(exam, pack, 0, T0 + 25_000);
  exam = openReview(exam, pack, T0 + 30_000);
  exam = goTo(exam, pack, 1, T0 + 90_000);
  exam = submit(exam, pack, T0 + 95_000);
  assert.equal(exam.spent['v1-1'], 15_000);
  assert.equal(exam.spent['v1-2'], 20_000);
});

test('positions outside the section are ignored', () => {
  const exam = start(begin(['v']), T0);
  assert.equal(goTo(exam, pack, 12, T0), exam);
  assert.equal(goTo(exam, pack, -1, T0), exam);
});

test('nothing changes until the time is up, then the section is handed in', () => {
  const exam = start(begin(['v']), T0), end = T0 + 18 * MIN;
  assert.equal(tick(exam, pack, end - 1), exam);
  const over = tick(exam, pack, end);
  assert.equal(over.phase, 'intro');
  assert.equal(over.plan[over.at], 'v2');
  assert.equal(over.log[0].reason, 'time');
  assert.equal(tick(over, pack, end + 60 * MIN), over);
});

test('a test closed and reopened after the deadline keeps its answers and waits at the next directions', () => {
  const saved = JSON.stringify(fill(start(begin(['v', 'q']), T0), 9));
  const reopened = tick(JSON.parse(saved), pack, T0 + 300 * MIN);
  assert.equal(reopened.phase, 'intro');
  assert.equal(reopened.plan[reopened.at], 'q1');
  assert.equal(reopened.level.v, 'h');
  assert.equal(reopened.log[0].endedAt, T0 + 18 * MIN);
  assert.equal(reopened.spent['v1-1'], 18 * MIN);
});

test('marks can be set and cleared', () => {
  const exam = toggleMark(start(begin(['v']), T0), 'v1-3');
  assert.equal(exam.marks['v1-3'], true);
  assert.equal(toggleMark(exam, 'v1-3').marks['v1-3'], undefined);
});

test('the report scores both sections of a measure together', () => {
  const done = play(play(begin(['v']), 12), 15);
  assert.equal(done.phase, 'done');
  const r = report(done, pack);
  assert.equal(r.kind, 'mock');
  assert.equal(r.items.length, 27);
  assert.deepEqual([r.scores.v.raw, r.scores.v.total, r.scores.v.level, r.scores.v.scaled], [27, 27, 'h', 170]);
  assert.ok(!('q' in r.scores));
});

test('questions left empty count as wrong, and an untouched measure has no score', () => {
  let exam = begin(['v', 'q']);
  exam = play(exam, 12);
  exam = submit(start(exam, T0), pack, T0 + MIN);
  exam = play(exam, 15);
  exam = submit(start(exam, T0), pack, T0 + MIN);
  const r = report(exam, pack);
  assert.equal(r.scores.v.raw, 27);
  assert.equal(r.scores.q, null);
  const untouched = r.items.find(i => i.id === 'q1-1');
  assert.deepEqual([untouched.ok, untouched.r, untouched.sec], [false, null, 'q1']);
});

test('the essay is part of the report only when it was part of the test', () => {
  let exam = write(start(begin(['w', 'v']), T0), 'My essay');
  exam = submit(exam, pack, T0 + 30 * MIN);
  assert.equal(exam.plan[exam.at], 'v1');
  const r = report(play(play(exam, 0), 0), pack);
  assert.equal(r.essay, 'My essay');
  assert.ok(!('essay' in report(play(play(begin(['v']), 0), 0), pack)));
});

test('an answer that was picked and then cleared counts as not answered', () => {
  let exam = start(begin(['v']), T0);
  exam = submit(answer(exam, 'v1-1', []), pack, T0 + MIN);
  exam = submit(answer(start(exam, T0), 'v2m-1', []), pack, T0 + MIN);
  const r = report(exam, pack);
  assert.equal(r.scores.v, null);
  assert.equal(r.items[0].r, null);
  assert.equal(r.items[0].kind, 'ps');
});
