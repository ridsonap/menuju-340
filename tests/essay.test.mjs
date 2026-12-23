import assert from 'node:assert/strict';
import test from 'node:test';
import { CRITERIA, essayScore, finishEssay, isWriting, newEssay, rateEssay, request, words, writeEssay } from '../js/lib/essay.js';

const T0 = new Date(2027, 0, 5, 9).getTime(), MIN = 60_000;
const draft = newEssay({ id: 'x1', prompt: 'issue-03', now: T0 });

test('an essay can be written for 30 minutes, also after a reload', () => {
  assert.equal(isWriting(draft, T0 + 29 * MIN), true);
  assert.equal(isWriting(draft, T0 + 30 * MIN), false);
  assert.equal(isWriting(JSON.parse(JSON.stringify(draft)), T0 + MIN), true);
});

test('text typed after the time is over is not kept', () => {
  const list = writeEssay([draft], 'x1', 'My view', T0 + MIN);
  assert.equal(list[0].text, 'My view');
  assert.equal(writeEssay(list, 'x1', 'My view, extended', T0 + 31 * MIN)[0].text, 'My view');
});

test('handing in early ends the writing', () => {
  const [e] = finishEssay([draft], 'x1', T0 + 20 * MIN);
  assert.equal(isWriting(e, T0 + 21 * MIN), false);
});

test('an essay from a full test is never open for writing', () => {
  assert.equal(isWriting({ id: 'm1', prompt: 'issue-01', text: 'x', at: T0, rating: null }, T0), false);
});

test('the score is the average of the criteria in half points, as the real scale has them', () => {
  const all = n => Object.fromEntries(CRITERIA.map(c => [c.id, n]));
  assert.equal(essayScore(all(6)), 6);
  assert.equal(essayScore({ ...all(5), [CRITERIA[0].id]: 6, [CRITERIA[1].id]: 6 }), 5.5);
  assert.equal(essayScore({ ...all(5), [CRITERIA[0].id]: 6 }), 5);
});

test('an essay has no score until every criterion is rated', () => {
  const [first, ...rest] = CRITERIA;
  let list = rateEssay([draft], 'x1', first.id, 5);
  assert.equal(essayScore(list[0].rating), null);
  for (const c of rest) list = rateEssay(list, 'x1', c.id, 5);
  assert.equal(essayScore(list[0].rating), 5);
  assert.equal(essayScore(null), null);
});

test('counts words the way a writer does', () => {
  assert.equal(words(''), 0);
  assert.equal(words('  Well-made tools\nlast. '), 3);
});

test('the request for feedback carries the topic, the task, the rubric and the essay', () => {
  const text = request({ statement: 'Cities matter.', task: 'Discuss.' }, 'My essay');
  for (const part of ['Cities matter.', 'Discuss.', 'My essay', ...CRITERIA.map(c => c.name)]) assert.ok(text.includes(part), part);
});
