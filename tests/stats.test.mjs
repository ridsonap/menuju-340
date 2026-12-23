import assert from 'node:assert/strict';
import test from 'node:test';
import { byKind, trend, weakest } from '../js/lib/stats.js';

const index = { a: 'tc', b: 'tc', c: 'se', d: 'qc' };
const item = (id, ok, ms) => ({ id, ok, ms, r: [0] });

test('accuracy and median time are grouped by kind over all attempts', () => {
  const rows = byKind([{ items: [item('a', true, 60), item('c', false, 90)] }, { items: [item('b', false, 100), item('a', true, 80)] }], id => index[id]);
  assert.deepEqual(rows.find(r => r.kind === 'tc'), { kind: 'tc', n: 3, ok: 2, medianMs: 80 });
  assert.deepEqual(rows.find(r => r.kind === 'se'), { kind: 'se', n: 1, ok: 0, medianMs: 90 });
});

test('an even count takes the middle of the two central times', () => {
  assert.equal(byKind([{ items: [item('a', true, 60), item('b', true, 100)] }], id => index[id])[0].medianMs, 80);
});

test('questions that left the bank are skipped', () => {
  assert.deepEqual(byKind([{ items: [item('gone', true, 60)] }], id => index[id]), []);
});

test('the weakest kind needs enough answers to count', () => {
  const rows = [{ kind: 'tc', n: 10, ok: 6 }, { kind: 'se', n: 3, ok: 0 }, { kind: 'qc', n: 8, ok: 7 }];
  assert.equal(weakest(rows).kind, 'tc');
  assert.equal(weakest([rows[1]]), null);
});

test('the trend lists mock tests in order of time', () => {
  const mock = (finishedAt, v, q) => ({ kind: 'mock', finishedAt, scores: { ...(v && { v: { scaled: v } }), ...(q && { q: { scaled: q } }) }, items: [] });
  assert.deepEqual(trend([mock(20, 160, 165), { kind: 'drill', finishedAt: 15, items: [] }, mock(10, 155)]), [{ at: 10, v: 155, q: null }, { at: 20, v: 160, q: 165 }]);
  assert.deepEqual(trend([{ kind: 'mock', finishedAt: 5, scores: { v: null }, items: [] }]), []);
});
