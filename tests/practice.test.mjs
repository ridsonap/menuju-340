import assert from 'node:assert/strict';
import test from 'node:test';
import { dayNumber } from '../js/lib/days.js';
import { kindOf } from '../js/lib/kinds.js';
import { addMistake, dueMistakes, pickDrill, reviewMistake, setCause } from '../js/lib/practice.js';

const at = (d, h = 12, m = 0) => new Date(2027, 0, d, h, m).getTime();
const q = (id, type, extra = {}) => ({ id, type, level: 3, skill: 'algebra', ...extra });
const first = () => 0;                       // a random source that keeps the bank order on ties

test('a day is a local calendar day', () => {
  assert.equal(dayNumber(at(5, 23, 50)) + 1, dayNumber(at(6, 0, 10)));
  assert.equal(dayNumber(at(5, 0, 1)), dayNumber(at(5, 23, 59)));
});

test('reading questions are one kind, and charts are not plain problem solving', () => {
  assert.deepEqual(['tc', 'se', 'rc', 'rm', 'rs', 'qc', 'mc', 'ma', 'ne'].map(t => kindOf(q('x', t))), ['tc', 'se', 'rc', 'rc', 'rc', 'qc', 'ps', 'ps', 'ne']);
  assert.equal(kindOf(q('x', 'ne', { figure: 'f1', skill: 'data' })), 'di');
  assert.equal(kindOf(q('x', 'mc', { figure: 'f1', skill: 'geometry' })), 'ps');
});

test('a drill takes only what was asked for', () => {
  const bank = [q('a', 'qc'), q('b', 'mc', { skill: 'geometry' }), q('c', 'qc', { level: 2 }), q('d', 'qc', { skill: 'geometry' })];
  const ids = o => pickDrill(bank, { count: 9, ...o }, {}, first).map(x => x.id);
  assert.deepEqual(ids({ kinds: ['qc'] }), ['a', 'c', 'd']);
  assert.deepEqual(ids({ kinds: ['qc', 'ps'], skill: 'geometry' }), ['b', 'd']);
  assert.deepEqual(ids({ kinds: ['qc'], level: 3 }), ['a', 'd']);
  assert.equal(pickDrill(bank, { kinds: ['qc'], count: 2 }, {}, first).length, 2);
});

test('questions never seen come first, then those missed most often', () => {
  const bank = ['a', 'b', 'c', 'd'].map(id => q(id, 'qc'));
  const seen = { a: { n: 2, ok: 2 }, b: { n: 2, ok: 0 }, c: { n: 2, ok: 1 } };
  assert.deepEqual(pickDrill(bank, { kinds: ['qc'], count: 4 }, seen, first).map(x => x.id), ['d', 'b', 'c', 'a']);
});

test('questions on one passage stay together, even past the number asked for', () => {
  const set = ['p1', 'p2', 'p3', 'p4'].map(id => q(id, 'rc', { passage: 'P', skill: 'main' }));
  const bank = [set[0], set[1], set[2], set[3], q('z', 'rc', { passage: 'Z', skill: 'main' })];
  const picked = pickDrill(bank, { kinds: ['rc'], count: 3 }, {}, first);
  assert.deepEqual(picked.map(x => x.id), ['p1', 'p2', 'p3', 'p4']);
  assert.ok(picked.every(x => x.passage === 'P'));
});

test('a missed question returns the next day', () => {
  const book = addMistake({}, 'a', at(5));
  assert.deepEqual(dueMistakes(book, at(5, 23)), []);
  assert.deepEqual(dueMistakes(book, at(6, 0, 10)), ['a']);
});

test('it is finished after two correct reviews, the second three days later', () => {
  let book = addMistake({}, 'a', at(5));
  book = reviewMistake(book, 'a', true, at(6));
  assert.deepEqual(dueMistakes(book, at(8)), []);
  assert.deepEqual(dueMistakes(book, at(9)), ['a']);
  book = reviewMistake(book, 'a', true, at(9));
  assert.equal(book.a.cleared, true);
  assert.deepEqual(dueMistakes(book, at(30)), []);
});

test('another miss starts it over, also after it was finished', () => {
  let book = addMistake({}, 'a', at(5));
  book = reviewMistake(book, 'a', true, at(6));
  book = reviewMistake(book, 'a', false, at(9));
  assert.deepEqual([book.a.streak, book.a.wrong], [0, 2]);
  book = reviewMistake(reviewMistake(book, 'a', true, at(10)), 'a', true, at(13));
  assert.equal(book.a.cleared, true);
  book = addMistake(book, 'a', at(20));
  assert.equal(book.a.cleared, false);
  assert.deepEqual(dueMistakes(book, at(21)), ['a']);
});

test('the cause is kept when the question is missed again', () => {
  const book = addMistake(setCause(addMistake({}, 'a', at(5)), 'a', 'baca'), 'a', at(7));
  assert.equal(book.a.cause, 'baca');
});

test('reviewing a question that is not in the book changes nothing', () => {
  const book = {};
  assert.equal(reviewMistake(book, 'a', true, at(5)), book);
});
