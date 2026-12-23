// Three weeks of made-up use, stored the way the site itself would store it.
import { readFileSync } from 'node:fs';
import { newEssay, rateEssay } from '../../js/lib/essay.js';
import { answer, goTo, newExam, questions, start, submit, write } from '../../js/lib/exam.js';
import { dueMistakes, setCause } from '../../js/lib/practice.js';
import { checkAnswer, finishDrill, finishExam, newDrill, nextQuestion } from '../../js/lib/record.js';
import { createStore } from '../../js/lib/store.js';
import { nextWord, rateWord } from '../../js/lib/words.js';

const read = name => JSON.parse(readFileSync(new URL(`../../bank/${name}.json`, import.meta.url), 'utf8'));
const DAY = 86_400_000;
const right = q => (q.type !== 'ne' ? q.key : 'den' in q.answer ? [`${q.answer.num}`, `${q.answer.den}`] : `${q.answer.value}`);
const wrong = q => (q.type === 'ne' ? ('den' in q.answer ? ['1', '9'] : '999') : q.type === 'tc' ? q.key.map(k => (k + 1) % 3) : q.type === 'se' ? q.key.map(k => (k + 1) % 6) : [(q.key[0] + 1) % 3]);

function mock(state, id, now, misses) {
  const pack = read(`pack-${id}`);
  let exam = newExam({ id: String(now), pack, parts: ['w', 'v', 'q'], now });
  while (exam.phase !== 'done') {
    exam = start(exam, now);
    const list = questions(exam, pack);
    if (!list.length) exam = write(exam, 'A city that never loses a building has probably stopped building.\n\nThat is no reason to lose the good ones.');
    list.forEach((q, i) => {
      if (i % 9 !== 8) exam = answer(exam, q.id, i % misses ? right(q) : wrong(q));
      if (i + 1 < list.length) exam = goTo(exam, pack, i + 1, now + (i + 1) * 70_000);
    });
    now += 18 * 60_000;
    exam = submit(exam, pack, now);
  }
  return finishExam({ ...state, exam }, pack, now);
}

function drill(state, kinds, now) {
  const list = kinds.map(name => read(`drills-${name}`).questions).flat().filter((q, i) => i % 9 === 0);
  let next = { ...state, drill: newDrill({ id: String(now), source: 'drill', ids: list.map(q => q.id), now }) };
  list.forEach((q, i) => {
    next = checkAnswer(next, q, i % 3 ? right(q) : wrong(q), now + i * 60_000);
    next = { ...next, drill: nextQuestion(next.drill, now + i * 60_000) };
  });
  return finishDrill(next, now + list.length * 60_000);
}

/** The text that belongs in localStorage under menuju-340:data. */
export function sample(now) {
  const box = new Map(), store = createStore({ getItem: k => box.get(k) ?? null, setItem: (k, v) => box.set(k, v), removeItem: k => box.delete(k) });
  const words = read('words');
  store.update(s => {
    let next = mock(s, 'a', now - 20 * DAY, 3);
    next = drill(next, ['verbal', 'quant'], now - 9 * DAY);
    next = mock(next, 'b', now - 4 * DAY, 6);
    for (let day = 15; day >= 0; day--) {
      for (let i = 0; i < 8; i++) {
        const word = nextWord(words, next.words, now - day * DAY, 10, []);
        if (word) next = { ...next, words: rateWord(next.words, word.w, ['ingat', 'ingat', 'ragu', 'lupa'][(day + i) % 4], now - day * DAY + i) };
      }
    }
    const { id } = next.essays[0];
    next = { ...next, essays: ['posisi', 'alasan', 'susunan', 'bahasa', 'tata'].reduce((list, c) => rateEssay(list, id, c, 4), next.essays) };
    next = { ...next, essays: [...next.essays, { ...newEssay({ id: 'draft', prompt: 'issue-03', now: now - DAY }), text: 'Memory is where facts meet.' }] };
    return { ...next, mistakes: dueMistakes(next.mistakes, now).slice(0, 5).reduce((book, q) => setCause(book, q, 'baca'), next.mistakes) };
  });
  return box.get('menuju-340:data');
}
