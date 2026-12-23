import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import { SECTIONS } from '../js/lib/score.js';
import { checkOrder, checkQuestion, lopsided, wordy } from './bank-rules.mjs';

const read = name => JSON.parse(readFileSync(new URL(`../bank/${name}.json`, import.meta.url), 'utf8'));
const packs = ['a', 'b'].map(id => read(`pack-${id}`));
const banks = packs.map(p => ({ ...p, questions: Object.values(p.sections).flat() }));
const all = banks.flatMap(b => b.questions);

const ORDER = {
  v1: 'tc1 tc2 tc3 read2 se se se se read3',
  v2: 'tc1 tc2 tc3 tc3 read2 read3 se se se argument read2',
  q1: 'qc qc qc qc ma chart3 mc mc mc ne',
  q2: 'qc qc qc qc qc mc mc mc mc mc ma mc mc ne ma',
};

test('every question is complete and well formed', () => {
  for (const bank of banks) for (const q of bank.questions) assert.deepEqual(checkQuestion(q, bank), [], q.id);
});

test('ids are unique', () => {
  assert.equal(new Set(all.map(q => q.id)).size, all.length);
});

test('no passage or figure is left unused', () => {
  for (const bank of banks) {
    const used = new Set(bank.questions.flatMap(q => [q.passage, q.figure]));
    assert.deepEqual([...Object.keys(bank.passages), ...Object.keys(bank.figures)].filter(k => !used.has(k)), []);
  }
});

test('every section of a mock test has the official length and the usual order', () => {
  for (const pack of packs) {
    assert.deepEqual(Object.keys(pack.sections).sort(), ['q1', 'q2h', 'q2m', 'v1', 'v2h', 'v2m']);
    for (const [name, list] of Object.entries(pack.sections)) {
      const slot = name.slice(0, 2);
      assert.equal(list.length, SECTIONS[slot].count, `${pack.id} ${name}`);
      assert.equal(checkOrder(list), ORDER[slot], `${pack.id} ${name}`);
      if (name.endsWith('h')) assert.ok(list.every(q => q.level === 3), `${pack.id} ${name} is the hard section`);
      if (name.endsWith('m')) assert.ok(list.every(q => q.level === 2), `${pack.id} ${name} is the medium section`);
    }
  }
});

test('no answer position is a good guess', () => {
  assert.deepEqual(lopsided(all), []);
});

test('the longest reading choice is no good guess either', () => {
  for (const bank of banks) assert.equal(wordy(bank.questions), false, bank.id);
});
