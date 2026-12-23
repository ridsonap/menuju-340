import assert from 'node:assert/strict';
import test, { beforeEach } from 'node:test';
import { contextOf, loadDrills, loadIndex, loadPack } from '../js/lib/bank.js';

const pack = id => ({ id, passages: { [`${id}p`]: { text: 'Text' } }, figures: {}, sections: { v1: [{ id: `${id}-v1-01`, passage: `${id}p` }], q1: [{ id: `${id}-q1-01` }] } });
const drills = (id, extra) => ({ passages: {}, figures: {}, questions: [{ id }], ...extra });
const files = {
  'bank/pack-a.json': pack('a'), 'bank/pack-b.json': pack('b'),
  'bank/drills-verbal.json': drills('dv-01'),
  'bank/drills-quant.json': drills('dq-01', { figures: { f1: { kind: 'table' } }, questions: [{ id: 'dq-01', figure: 'f1' }] }),
};
let calls, down;
beforeEach(() => {
  calls = []; down = false;
  globalThis.fetch = async url => { calls.push(url); return down ? { ok: false, status: 503 } : { ok: true, json: async () => files[url] }; };
});

test('a failed download can be tried again, and a finished one is kept', async () => {
  down = true;
  await assert.rejects(loadPack('a'), /503/);
  down = false;
  assert.equal((await loadPack('a')).id, 'a');
  await loadPack('a');
  assert.equal(calls.length, 2);
});

test('both drill files form one bank', async () => {
  const all = await loadDrills();
  assert.deepEqual(all.questions.map(q => q.id), ['dv-01', 'dq-01']);
  assert.equal(all.figures.f1.kind, 'table');
});

test('any question can be found by its id, with its passage or figure', async () => {
  const index = await loadIndex();
  const reading = index.get('b-v1-01'), chart = index.get('dq-01');
  assert.equal(contextOf(reading.q, reading.holder).passage, 'Text');
  assert.equal(contextOf(chart.q, chart.holder).figure.kind, 'table');
  assert.equal(index.get('a-q1-01').holder.id, 'a');
  assert.equal(index.get('nothing'), undefined);
});

test('the index of one pack does not download the rest of the bank', async () => {
  const asked = [];
  globalThis.fetch = async url => { asked.push(url); return { ok: true, json: async () => ({ passages: {}, figures: {}, sections: { v1: [{ id: 'c-1' }] } }) }; };
  const index = await loadIndex('c');
  assert.deepEqual([...index.keys()], ['c-1']);
  assert.deepEqual(asked, ['bank/pack-c.json']);
});
