import assert from 'node:assert/strict';
import test from 'node:test';
import { SECTIONS, estimate, grade, progress, routeLevel } from '../js/lib/score.js';

test('sections have the official size and time', () => {
  const size = k => [SECTIONS[k].count, SECTIONS[k].minutes];
  assert.deepEqual(size('w'), [1, 30]);
  assert.deepEqual(size('v1'), [12, 18]);
  assert.deepEqual(size('v2'), [15, 23]);
  assert.deepEqual(size('q1'), [12, 21]);
  assert.deepEqual(size('q2'), [15, 26]);
});

test('eight of twelve opens the hard second section', () => {
  assert.equal(routeLevel(7), 'm');
  assert.equal(routeLevel(8), 'h');
});

test('a perfect hard route scores 170 and a perfect medium route stops at 159', () => {
  assert.equal(estimate('v', 27, 'h').scaled, 170);
  assert.equal(estimate('q', 27, 'h').scaled, 170);
  assert.equal(estimate('v', 22, 'm').scaled, 159);
  for (let raw = 0; raw <= 27; raw++) assert.ok(estimate('q', raw, 'm').scaled <= 159);
});

test('the published ETS points survive the rescaling from 40 to 27 questions', () => {
  const at = (n, level) => estimate('v', n * 27 / 40, level).scaled;
  assert.equal(at(20, 'm'), 149);
  assert.equal(at(20, 'h'), 153);
  assert.equal(at(33, 'm'), 159);
  assert.equal(at(38, 'h'), 167);
  assert.equal(at(39, 'h'), 169);
});

test('more correct answers never lower the score, and the hard route pays more for the same count', () => {
  for (const level of ['m', 'h']) {
    for (let raw = 1; raw <= 27; raw++) assert.ok(estimate('v', raw, level).scaled >= estimate('v', raw - 1, level).scaled);
  }
  for (let raw = 8; raw <= 22; raw++) assert.ok(estimate('v', raw, 'h').scaled > estimate('v', raw, 'm').scaled);
});

test('the score never leaves the 130 to 170 scale', () => {
  assert.ok(estimate('v', 0, 'm').scaled >= 130);
  const top = estimate('q', 27, 'h'), bottom = estimate('v', 0, 'm');
  assert.equal(top.hi, 170);
  assert.equal(bottom.lo, 130);
});

test('the range is one published standard error on each side', () => {
  // Table 4C: verbal 2.5 at 160, quantitative 1.2 at 170.
  const v = estimate('v', 20, 'h');
  assert.equal(v.scaled, 160);
  assert.deepEqual([v.lo, v.hi], [157, 163]);
  assert.equal(estimate('q', 27, 'h').lo, 169);
});

test('percentiles come from the official table, and mean different things per measure', () => {
  assert.equal(estimate('q', 27, 'h').percentile, 89);
  assert.equal(estimate('v', 27, 'h').percentile, 99);
  const at165 = m => [23, 24, 25].map(raw => estimate(m, raw, 'h')).find(e => e.scaled === 165).percentile;
  assert.equal(at165('v'), 95);
  assert.equal(at165('q'), 67);
});

const tc = { type: 'tc', key: [1, 0, 2] }, se = { type: 'se', key: [1, 4] }, rm = { type: 'rm', key: [0, 2] }, mc = { type: 'mc', key: [3] };

test('text completion needs every blank', () => {
  assert.equal(grade(tc, [1, 0, 2]), true);
  assert.equal(grade(tc, [1, 0, 1]), false);
  assert.equal(grade(tc, [1, null, 2]), false);
});

test('choice sets must match exactly, in any order', () => {
  assert.equal(grade(se, [4, 1]), true);
  assert.equal(grade(se, [1]), false);
  assert.equal(grade(se, [1, 4, 5]), false);
  assert.equal(grade(rm, [2, 0]), true);
  assert.equal(grade(rm, [0, 1, 2]), false);
  assert.equal(grade(mc, [3]), true);
  assert.equal(grade(mc, [2]), false);
});

test('an unanswered question is wrong', () => {
  for (const q of [tc, se, rm, mc, { type: 'ne', answer: { value: 0 } }]) assert.equal(grade(q, undefined), false);
});

test('numeric entry accepts equivalent forms and nothing that is not a number', () => {
  const half = { type: 'ne', answer: { value: 0.5 } }, zero = { type: 'ne', answer: { value: 0 } };
  for (const r of ['0.5', '.5', '0.50', ' 0.5 ', '00.5']) assert.equal(grade(half, r), true, r);
  for (const r of ['', '-', '.', '0,5', '1/2', '0.51', 'abc', '-0.5']) assert.equal(grade(half, r), false, r);
  for (const r of ['', ' ', '-']) assert.equal(grade(zero, r), false, `"${r}" is not zero`);
  assert.equal(grade(zero, '0'), true);
  assert.equal(grade({ type: 'ne', answer: { value: -12 } }, '-12'), true);
});

test('a decimal answer is not lost to floating point', () => {
  assert.equal(grade({ type: 'ne', answer: { value: 0.1 + 0.2 } }, '0.3'), true);
  assert.equal(grade({ type: 'ne', answer: { value: 14.25 } }, '14.250'), true);
});

test('fraction answers need not be reduced', () => {
  const q = { type: 'ne', answer: { num: 1, den: 2 } };
  assert.equal(grade(q, ['1', '2']), true);
  assert.equal(grade(q, ['2', '4']), true);
  assert.equal(grade(q, ['-1', '-2']), true);
  assert.equal(grade(q, ['2', '1']), false);
  assert.equal(grade(q, ['0', '0']), false);
  assert.equal(grade(q, ['1', '']), false);
});

test('progress tells the review table what is still missing', () => {
  assert.equal(progress(tc, undefined), 'none');
  assert.equal(progress(tc, [null, null, null]), 'none');
  assert.equal(progress(tc, [1, null, null]), 'partial');
  assert.equal(progress(tc, [1, 0, 0]), 'full');
  assert.equal(progress(se, [2]), 'partial');
  assert.equal(progress(se, [2, 3]), 'full');
  assert.equal(progress(se, [1, 2, 3]), 'partial');
  assert.equal(progress(rm, [1]), 'full');
  assert.equal(progress(mc, []), 'none');
  const ne = { type: 'ne', answer: { value: 3 } }, fr = { type: 'ne', answer: { num: 1, den: 3 } };
  assert.equal(progress(ne, ''), 'none');
  assert.equal(progress(ne, '-'), 'partial');
  assert.equal(progress(ne, '7'), 'full');
  assert.equal(progress(fr, ['1', '']), 'partial');
  assert.equal(progress(fr, ['', '']), 'none');
  assert.equal(progress(fr, ['1', '3']), 'full');
});
