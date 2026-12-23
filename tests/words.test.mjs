import assert from 'node:assert/strict';
import test from 'node:test';
import { nextWord, rateWord, wordQueue } from '../js/lib/words.js';

const at = (d, h = 12, m = 0) => new Date(2027, 0, d, h, m).getTime();
const words = ['abate', 'banal', 'candid', 'dearth', 'eclectic', 'fervent'].map(w => ({ w }));
const due = (state, now) => wordQueue(words, state, now, 0).due.map(x => x.w);

test('a remembered word waits 1, 3, 7, 16, 35 and then 90 days', () => {
  let state = {}, day = 1;
  for (const wait of [1, 3, 7, 16, 35, 90, 90]) {
    state = rateWord(state, 'abate', 'ingat', at(day));
    assert.deepEqual(due(state, at(day + wait - 1)), [], `too early after ${wait}`);
    assert.deepEqual(due(state, at(day + wait)), ['abate']);
    day += wait;
  }
});

test('a word studied just before midnight is due the next calendar day', () => {
  const state = rateWord({}, 'abate', 'ingat', at(5, 23, 50));
  assert.deepEqual(due(state, at(6, 0, 10)), ['abate']);
});

test('a forgotten word starts over and stays in today\'s queue', () => {
  let state = rateWord(rateWord({}, 'abate', 'ingat', at(1)), 'abate', 'ingat', at(2));
  state = rateWord(state, 'abate', 'lupa', at(5));
  assert.deepEqual(due(state, at(5, 13)), ['abate']);
  assert.equal(state.abate.lapses, 1);
  state = rateWord(state, 'abate', 'ingat', at(5, 14));
  assert.deepEqual(due(state, at(6)), ['abate']);
});

test('a doubtful word comes back tomorrow without losing its place', () => {
  let state = rateWord(rateWord({}, 'abate', 'ingat', at(1)), 'abate', 'ingat', at(2));
  state = rateWord(state, 'abate', 'ragu', at(5));
  assert.deepEqual(due(state, at(6)), ['abate']);
  state = rateWord(state, 'abate', 'ingat', at(6));
  assert.deepEqual(due(state, at(12)), []);
  assert.deepEqual(due(state, at(13)), ['abate']);
});

test('new words stop at the daily limit and start again the next day', () => {
  let state = {};
  assert.deepEqual(wordQueue(words, state, at(1), 2).fresh.map(x => x.w), ['abate', 'banal']);
  state = rateWord(state, 'abate', 'ingat', at(1));
  assert.deepEqual(wordQueue(words, state, at(1), 2).fresh.map(x => x.w), ['banal']);
  state = rateWord(state, 'banal', 'lupa', at(1));
  assert.deepEqual(wordQueue(words, state, at(1), 2).fresh, []);
  assert.deepEqual(wordQueue(words, state, at(2), 2).fresh.map(x => x.w), ['candid', 'dearth']);
});

test('a forgotten word does not come straight back while others are waiting', () => {
  let state = {};
  assert.equal(nextWord(words, state, at(1), 3, []).w, 'abate');
  state = rateWord(state, 'abate', 'lupa', at(1));
  assert.equal(nextWord(words, state, at(1), 3, ['abate']).w, 'banal');
  state = rateWord(state, 'banal', 'ingat', at(1));
  state = rateWord(state, 'candid', 'ingat', at(1));
  assert.equal(nextWord(words, state, at(1), 3, ['candid', 'banal', 'abate']).w, 'abate');
  state = rateWord(state, 'abate', 'ingat', at(1));
  assert.equal(nextWord(words, state, at(1), 3, []), null);
});
