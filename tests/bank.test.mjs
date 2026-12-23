import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import test from 'node:test';
import { KINDS, kindOf } from '../js/lib/kinds.js';
import { inline } from '../js/lib/rich.js';
import { SECTIONS } from '../js/lib/score.js';
import { checkOrder, checkQuestion, lopsided, wordy } from './bank-rules.mjs';

const read = name => JSON.parse(readFileSync(new URL(`../bank/${name}.json`, import.meta.url), 'utf8'));
const packs = ['a', 'b'].map(id => read(`pack-${id}`));
const drills = ['verbal', 'quant'].map(id => ({ id: `drills-${id}`, ...read(`drills-${id}`) }));
const banks = [...packs.map(p => ({ ...p, questions: Object.values(p.sections).flat() })), ...drills];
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
  for (const bank of banks.filter(b => b.questions.some(q => q.type === 'rc'))) assert.equal(wordy(bank.questions), false, bank.id);
});

test('the drills cover every kind of question, mostly at the hard level', () => {
  const count = {};
  for (const q of drills.flatMap(d => d.questions)) count[kindOf(q)] = (count[kindOf(q)] ?? 0) + 1;
  assert.deepEqual(count, { tc: 24, se: 24, rc: 32, qc: 26, ps: 34, ne: 10, di: 10 });
  assert.deepEqual(Object.keys(count).sort(), Object.keys(KINDS).sort());
  assert.ok(drills.every(d => d.questions.filter(q => q.level === 3).length > d.questions.length / 2));
});

test('the text for screen readers names every value of a chart', () => {
  const values = f => [f.series?.map(s => s.values), f.slices?.map(s => s.value), f.boxes?.map(b => b.values), f.points, f.trend].flat(Infinity).filter(x => x != null);
  for (const bank of banks) {
    for (const [id, figure] of Object.entries(bank.figures)) {
      for (const part of figure.panels ?? [figure]) {
        const said = (part.alt ?? '').match(/\d+(\.\d+)?/g)?.map(Number) ?? [];
        assert.deepEqual(values(part).filter(v => !said.includes(v)), [], `${id} ${part.title ?? ''}`);
      }
    }
  }
});

test('no question is asked twice', () => {
  const asked = all.map(q => JSON.stringify([q.stem, q.given, q.a, q.b, q.passage, q.figure, q.choices]));
  assert.equal(new Set(asked).size, asked.length);
  const texts = banks.flatMap(b => Object.values(b.passages).map(p => p.text));
  assert.equal(new Set(texts).size, texts.length);
});

test('every word has a meaning and an example that uses it', () => {
  const words = read('words');
  assert.equal(new Set(words.map(x => x.w)).size, words.length);
  for (const { w, pos, id, en, ex, group } of words) {
    assert.ok([w, pos, id, en, ex, group].every(x => typeof x === 'string' && x.trim()), w);
    const shown = /<i>(.+?)<\/i>/.exec(inline(ex))?.[1].toLowerCase();
    assert.ok(shown?.startsWith(w.slice(0, Math.min(5, w.length - 1))), `${w}: ${ex}`);
  }
});

test('new cards never bring two words of the same meaning group on one day', () => {
  const words = read('words'), groups = new Set(words.map(x => x.group));
  assert.ok(words.length >= 300 && groups.size >= 30);
  for (let i = 0; i + 30 <= words.length; i++) assert.equal(new Set(words.slice(i, i + 30).map(x => x.group)).size, 30, words[i].w);
});

test('essay topics are complete and every mock test has one', () => {
  const essays = read('essays');
  assert.equal(essays.length, 10);
  for (const { id, statement, task, angles } of essays) assert.ok(id && statement && task && angles.length >= 2, id);
  for (const p of packs) assert.ok(essays.some(e => e.id === p.essay), p.id);
});

test('texts use typographic quotes and no em dash', () => {
  const folder = new URL('../bank/', import.meta.url);
  for (const file of readdirSync(folder)) {
    const texts = [];
    JSON.parse(readFileSync(new URL(file, folder), 'utf8'), (key, value) => { if (typeof value === 'string' && key !== 'body') texts.push(value); return value; });
    assert.deepEqual(texts.filter(t => /[\u2013\u2014"]|\w'\w/.test(t.replace(/`[^`]*`/g, ''))), [], file);
  }
});
