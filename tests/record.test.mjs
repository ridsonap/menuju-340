import assert from 'node:assert/strict';
import test from 'node:test';
import { answer, newExam, questions, start, submit, write } from '../js/lib/exam.js';
import { checkAnswer, finishDrill, finishExam, isChecked, isOver, newDrill, nextQuestion } from '../js/lib/record.js';
import { seen } from '../js/lib/stats.js';

const at = (d, h = 12) => new Date(2027, 0, d, h).getTime();
const section = (name, n) => Array.from({ length: n }, (_, i) => ({ id: `${name}-${i + 1}`, type: 'mc', key: [0] }));
const pack = {
  id: 'x', order: ['v', 'q'], essay: 'issue-09',
  sections: { v1: section('v1', 12), v2m: section('v2m', 15), v2h: section('v2h', 15), q1: section('q1', 12), q2m: section('q2m', 15), q2h: section('q2h', 15) },
};
const blank = { exam: null, drill: null, attempts: [], mistakes: {}, essays: [], words: {}, settings: {} };

function sit(parts, right, essay) {
  let exam = newExam({ id: 'e1', pack, parts, now: at(5) });
  while (exam.phase !== 'done') {
    exam = start(exam, at(5));
    if (exam.plan[exam.at] === 'w') exam = write(exam, essay);
    questions(exam, pack).forEach((q, i) => { if (right != null) exam = answer(exam, q.id, [i < right ? 0 : 1]); });
    exam = submit(exam, pack, at(5) + 1000);
  }
  return finishExam({ ...blank, exam }, pack, at(5));
}

test('a finished test is filed once, with its misses in the mistake book', () => {
  const s = sit(['v'], 11);
  assert.equal(s.exam, null);
  assert.equal(s.attempts.length, 1);
  assert.deepEqual(Object.keys(s.mistakes), ['v1-12', 'v2h-12', 'v2h-13', 'v2h-14', 'v2h-15']);
});

test('a measure that was never answered does not flood the mistake book', () => {
  const s = sit(['v', 'q'], null);
  assert.deepEqual(s.mistakes, {});
  assert.equal(s.attempts[0].scores.v, null);
});

test('the essay of a test can be rated later, an empty one is not kept', () => {
  assert.deepEqual(sit(['w', 'v'], 3, 'My view').essays.map(e => [e.id, e.prompt, e.text, e.rating]), [['e1', 'issue-09', 'My view', null]]);
  assert.deepEqual(sit(['w', 'v'], 3, '  ').essays, []);
});

const [a, b] = section('d', 2);
const begin = (source = 'drill') => ({ ...blank, drill: newDrill({ id: 'd1', source, ids: [a.id, b.id], now: at(5) }) });

test('a drill shows feedback after each question and files a miss at once', () => {
  let s = begin();
  assert.equal(isChecked(s.drill), false);
  s = checkAnswer(s, a, [1], at(5) + 40_000);
  assert.equal(isChecked(s.drill), true);
  assert.deepEqual(s.drill.items, [{ id: 'd-1', kind: 'ps', r: [1], ok: false, ms: 40_000 }]);
  assert.equal(s.mistakes['d-1'].wrong, 1);
  s = { ...s, drill: nextQuestion(s.drill, at(5) + 60_000) };
  s = checkAnswer(s, b, [0], at(5) + 90_000);
  assert.equal(s.drill.items[1].ms, 30_000);
  assert.ok(!s.mistakes['d-2']);
  assert.equal(isOver(s.drill), false);
  assert.equal(isOver(nextQuestion(s.drill, at(5))), true);
});

test('pressing check twice does not count twice', () => {
  const s = checkAnswer(begin(), a, [1], at(5));
  assert.equal(checkAnswer(s, a, [0], at(5)), s);
});

test('a drill that stops early keeps the questions already checked', () => {
  const s = finishDrill(checkAnswer(begin(), a, [0], at(5)), at(5));
  assert.equal(s.drill, null);
  assert.deepEqual(s.attempts.map(x => [x.kind, x.source, x.items.length]), [['drill', 'drill', 1]]);
  assert.deepEqual(finishDrill(begin(), at(5)).attempts, []);
});

test('a right answer counts for the mistake book only once the question is due', () => {
  let s = checkAnswer(begin(), a, [1], at(5));
  s = checkAnswer({ ...s, drill: begin().drill }, a, [0], at(5, 20));
  assert.equal(s.mistakes['d-1'].streak, 0);
  s = checkAnswer({ ...s, drill: begin('mistakes').drill }, a, [0], at(6));
  assert.equal(s.mistakes['d-1'].streak, 1);
  s = checkAnswer({ ...s, drill: begin('mistakes').drill }, a, [0], at(9));
  assert.equal(s.mistakes['d-1'].cleared, true);
});

test('earlier answers tell the next drill what has been seen', () => {
  const attempts = [{ items: [{ id: 'q1', ok: true }, { id: 'q2', ok: false }] }, { items: [{ id: 'q1', ok: false }] }];
  assert.deepEqual(seen(attempts), { q1: { n: 2, ok: 1 }, q2: { n: 1, ok: 0 } });
});
