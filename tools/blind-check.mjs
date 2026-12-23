// Has another model solve the verbal questions without the key, and lists every disagreement.
//
//   SOLVER=my-solver node tools/blind-check.mjs bank/pack-a.json [more files] [--only id,id] [--out result.json]
//
// SOLVER is a command that takes the prompt as its last argument and prints the answer. It runs in
// an empty temporary folder, so it can neither read the keys nor change the bank.
import { spawnSync } from 'node:child_process';
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { kindOf, KINDS } from '../js/lib/kinds.js';
import { plain, sentences } from '../js/lib/rich.js';

const letter = i => String.fromCharCode(65 + i);
const lettered = list => list.map((c, i) => `${letter(i)}) ${plain(c)}`).join('  ');

const HOW = {
  tc: 'one letter per blank, in order',
  se: 'the TWO letters that complete the sentence and give sentences alike in meaning',
  rc: 'one letter',
  rm: 'every correct letter, one or more',
  rs: 'the number of the one sentence that fits',
};

function show(q) {
  const choices = q.type === 'tc' ? q.choices.map((list, i) => `Blank ${i + 1}: ${lettered(list)}`).join('\n') : q.choices ? lettered(q.choices) : '';
  return [`### ${q.id} (${HOW[q.type]})`, plain(q.stem), choices].filter(Boolean).join('\n');
}

export function prompt(questions, { passages = {} }) {
  const parts = [];
  let last = null;
  for (const q of questions) {
    if (q.passage && q.passage !== last) {
      const { text } = passages[q.passage];
      parts.push(`## Passage\n${text.includes('¦') ? sentences(text).map((s, i) => `[${i + 1}] ${plain(s)}`).join(' ') : plain(text)}`);
    }
    last = q.passage ?? null;
    parts.push(show(q));
  }
  return `You are an expert test taker checking a set of graduate-admissions verbal questions for flaws.
Solve every question yourself, using only what is written below. Do not use tools or files.
A question is sound when exactly one answer is defensible. If a second answer could be defended by a careful reader, or the wording has an error, say so briefly in "doubt"; otherwise leave "doubt" empty.

${parts.join('\n\n')}

Reply with one JSON array and nothing after it, one object per question, for example:
[{"id": "x-1", "answer": ["B"], "doubt": ""}]`;
}

export function parseAnswers(output) {
  const end = output.lastIndexOf(']');
  for (let start = output.lastIndexOf('[', end); start >= 0; start = output.lastIndexOf('[', start - 1)) {
    try {
      const found = JSON.parse(output.slice(start, end + 1));
      if (Array.isArray(found) && found.length && found.every(x => x?.id)) return found;
    } catch { /* not the start of the list yet */ }
    if (start === 0) break;
  }
  throw new Error(`The solver returned no answers. It ended with: ${output.trim().split('\n').at(-1).slice(0, 200)}`);
}

export function compare(questions, answers) {
  const byId = new Map(answers.map(a => [a.id, a]));
  return questions.flatMap(q => {
    const a = byId.get(q.id), expected = q.key.map(k => (q.type === 'rs' ? String(k + 1) : letter(k)));
    if (!a) return [{ id: q.id, reason: 'missing', expected }];
    const given = [a.answer].flat().map(x => String(x).trim().toUpperCase());
    const order = list => (q.type === 'tc' ? list : [...list].sort()).join();
    const reason = order(given) !== order(expected) ? 'differs' : a.doubt ? 'doubt' : null;
    return reason ? [{ id: q.id, reason, expected, given, doubt: a.doubt ?? '' }] : [];
  });
}

/** Groups of at most `size` questions that never split a passage. */
export function batches(questions, size) {
  const sets = [];
  for (const q of questions) {
    if (q.passage && sets.at(-1)?.[0].passage === q.passage) sets.at(-1).push(q);
    else sets.push([q]);
  }
  const out = [[]];
  for (const set of sets) {
    if (out.at(-1).length && out.at(-1).length + set.length > size) out.push([]);
    out.at(-1).push(...set);
  }
  return out;
}

function solve(text) {
  const folder = mkdtempSync(join(tmpdir(), 'blind-'));
  try {
    const run = spawnSync(process.env.SOLVER, [text], { cwd: folder, encoding: 'utf8', timeout: 600_000, maxBuffer: 1 << 26 });
    if (run.error) throw run.error;
    return parseAnswers(run.stdout);
  } finally {
    rmSync(folder, { recursive: true });
  }
}

if (import.meta.main) {
  const args = process.argv.slice(2);
  const option = name => (args.includes(name) ? args.splice(args.indexOf(name), 2)[1] : null);
  const only = option('--only')?.split(','), out = option('--out'), report = [];
  if (!process.env.SOLVER || !args.length) throw new Error('Usage: SOLVER=command node tools/blind-check.mjs file.json ...');
  for (const file of args) {
    const holder = JSON.parse(readFileSync(file, 'utf8'));
    const all = holder.questions ?? Object.values(holder.sections).flat();
    const verbal = all.filter(q => KINDS[kindOf(q)].measure === 'v' && (!only || only.includes(q.id)));
    for (const batch of verbal.length ? batches(verbal, 12) : []) {
      let answers = null;
      for (let attempt = 0; attempt < 3 && !answers; attempt++) {
        try { answers = solve(prompt(batch, holder)); } catch (e) { console.error(`${batch[0].id}: ${e.message}`); }
      }
      if (!answers) throw new Error(`No answers for ${batch[0].id} to ${batch.at(-1).id}, so the check stops here`);
      const found = compare(batch, answers);
      report.push({ file, asked: batch.map(q => q.id), answers, found });
      console.log(`${batch[0].id} … ${batch.at(-1).id}: ${batch.length - found.length} of ${batch.length} agree`);
      for (const f of found) console.log(`  ${f.id} ${f.reason}: key ${f.expected}, solver ${f.given ?? '-'} ${f.doubt ?? ''}`);
      if (out) writeFileSync(out, JSON.stringify(report, null, 1));
    }
  }
}
