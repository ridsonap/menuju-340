import assert from 'node:assert/strict';
import test from 'node:test';
import { batches, compare, parseAnswers, prompt } from '../tools/blind-check.mjs';

const holder = { passages: { p: { text: 'First sentence.¦ Second sentence.' } } };
const questions = [
  { id: 'a-1', type: 'tc', stem: 'It was [[1]] and [[2]].', choices: [['calm', 'loud', 'odd'], ['late', 'soon', 'rare']], key: [1, 0], why: 'RAHASIA', notes: [['RAHASIA', 'x', 'x'], ['x', 'x', 'x']] },
  { id: 'a-2', type: 'se', stem: 'It was [[1]].', choices: ['a', 'b', 'c', 'd', 'e', 'f'], key: [0, 3], why: 'RAHASIA', notes: [] },
  { id: 'a-3', type: 'rs', passage: 'p', stem: 'Select the sentence.', key: [1], why: 'RAHASIA' },
  { id: 'a-4', type: 'rm', passage: 'p', stem: 'Which?', choices: ['a', 'b', 'c'], key: [0, 2], why: 'RAHASIA', notes: [] },
];

test('the solver sees the wording but never the key or the explanation', () => {
  const text = prompt(questions, holder);
  assert.ok(text.includes('calm') && text.includes('First sentence.'));
  for (const secret of ['RAHASIA', '"key"', 'why', 'notes']) assert.ok(!text.includes(secret), secret);
  assert.equal(text.split('First sentence.').length, 2, 'a shared passage is sent once');
});

test('answers are read from the last JSON block, whatever surrounds it', () => {
  const answers = [{ id: 'a-1', answer: ['B', 'A'] }];
  const out = `Thinking {"not": "this"}\n\`\`\`json\n${JSON.stringify(answers)}\n\`\`\`\nDone.`;
  assert.deepEqual(parseAnswers(out), answers);
  assert.throws(() => parseAnswers('> build\nError: HTTP 403 (reset after 34s)\n\n'), /no answers.*HTTP 403/);
});

test('letters are compared with the key in the way each type is graded', () => {
  const right = [{ id: 'a-1', answer: ['B', 'A'] }, { id: 'a-2', answer: ['D', 'A'] }, { id: 'a-3', answer: ['2'] }, { id: 'a-4', answer: ['A', 'C'] }];
  assert.deepEqual(compare(questions, right), []);
  const wrong = compare(questions, [{ id: 'a-1', answer: ['A', 'B'] }, { id: 'a-2', answer: ['A', 'D'], doubt: 'B also works' }, { id: 'a-3', answer: ['1'] }]);
  assert.deepEqual(wrong.map(x => [x.id, x.reason]), [['a-1', 'differs'], ['a-2', 'doubt'], ['a-3', 'differs'], ['a-4', 'missing']]);
});

test('questions on one passage stay in one batch', () => {
  const list = Array.from({ length: 10 }, (_, i) => ({ id: `q${i}`, passage: i > 6 ? 'p' : undefined }));
  assert.deepEqual(batches(list, 8).map(b => b.length), [7, 3]);
});
