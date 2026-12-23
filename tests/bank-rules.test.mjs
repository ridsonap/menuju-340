import assert from 'node:assert/strict';
import test from 'node:test';
import { checkOrder, checkQuestion, lopsided } from './bank-rules.mjs';

const holder = { passages: { p: { text: 'One.¦ Two.¦ Three.¦ Four.' } }, figures: { f: { kind: 'svg' } } };
const good = {
  tc: { id: 'x-1', type: 'tc', level: 3, skill: 'tc2', stem: 'It was [[1]] but [[2]].', choices: [['a', 'b', 'c'], ['d', 'e', 'f']], key: [0, 2], why: 'Karena.', notes: [['1', '2', '3'], ['4', '5', '6']] },
  se: { id: 'x-2', type: 'se', level: 2, skill: 'se', stem: 'It was [[1]].', choices: ['a', 'b', 'c', 'd', 'e', 'f'], key: [1, 4], why: 'Karena.', notes: ['1', '2', '3', '4', '5', '6'] },
  rc: { id: 'x-3', type: 'rc', level: 3, skill: 'main', passage: 'p', stem: 'Why?', choices: ['a', 'b', 'c', 'd', 'e'], key: [4], why: 'Karena.', notes: ['1', '2', '3', '4', '5'] },
  rs: { id: 'x-4', type: 'rs', level: 3, skill: 'detail', passage: 'p', stem: 'Select the sentence.', key: [2], why: 'Karena.' },
  qc: { id: 'x-5', type: 'qc', level: 3, skill: 'algebra', given: '`x > 0`', a: '`x`', b: '`1/x`', stem: '', key: [3], why: 'Karena.' },
  mc: { id: 'x-6', type: 'mc', level: 3, skill: 'data', figure: 'f', stem: 'How many?', choices: ['1', '2', '3', '4', '5'], key: [0], why: 'Karena.', notes: ['1', '2', '3', '4', '5'] },
  ne: { id: 'x-7', type: 'ne', level: 3, skill: 'arithmetic', stem: 'How many?', answer: { value: 3 }, why: 'Karena.' },
};
const problems = (type, change) => checkQuestion({ ...good[type], ...change }, holder);

test('well-formed questions of every shape pass', () => {
  for (const q of Object.values(good)) assert.deepEqual(checkQuestion(q, holder), [], q.type);
});

test('mistakes that would break a screen or a score are found', () => {
  const bad = [
    ['tc', { key: [0] }], ['tc', { key: [0, 3] }], ['tc', { stem: 'It was [[1]].' }], ['tc', { skill: 'tc3' }],
    ['se', { key: [1] }], ['se', { key: [1, 1] }], ['se', { choices: ['a', 'b', 'c', 'd', 'e'] }],
    ['rc', { passage: 'gone' }], ['rc', { passage: undefined }], ['rc', { choices: ['a', 'b', 'c', 'd', 'd'] }], ['rc', { key: [5] }], ['rc', { key: [0, 1] }],
    ['rc', { notes: ['1', '2', '3', '4'] }], ['rc', { notes: ['1', '2', '3', '4', ''] }], ['rc', { why: '' }], ['rc', { level: 1 }], ['rc', { skill: 'algebra' }],
    ['rs', { key: [4] }], ['qc', { b: undefined }], ['qc', { key: [4] }], ['qc', { a: '`(x`' }],
    ['mc', { figure: 'gone' }], ['mc', { choices: ['1', '3', '2', '4', '5'] }], ['mc', { choices: ['`1/2`', '0.5', '1', '2', '3'] }],
    ['ne', { answer: { value: NaN } }], ['ne', { answer: undefined }], ['ne', { answer: { num: 1, den: 0 } }],
  ];
  for (const [type, change] of bad) assert.notDeepEqual(problems(type, change), [], `${type} ${JSON.stringify(change)}`);
});

test('the order of a section is checked, with reading questions grouped by passage', () => {
  const q = (type, skill, passage) => ({ type, skill, passage });
  const list = [q('tc', 'tc1'), q('rc', 'main', 'a'), q('rs', 'detail', 'a'), q('rm', 'detail', 'b')];
  assert.equal(checkOrder(list), 'tc1 read2 read1');
  assert.equal(checkOrder([q('rc', 'argument', 'a'), { type: 'mc', figure: 'f', skill: 'data' }, { type: 'ne', figure: 'f', skill: 'data' }, { type: 'mc', figure: 'g', skill: 'geometry' }]), 'argument chart2 mc');
});

test('an answer position that is used too often is reported', () => {
  const mc = key => ({ type: 'mc', key: [key], choices: ['', '', '', '', ''] });
  assert.deepEqual(lopsided([0, 1, 2, 3, 4, 0, 1, 2, 3, 4].map(mc)), []);
  assert.equal(lopsided([0, 0, 0, 0, 0, 0, 1, 2, 3, 4].map(mc)).length, 1);
  assert.deepEqual(lopsided([0, 0, 0].map(mc)), []);
});
