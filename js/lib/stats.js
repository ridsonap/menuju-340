// What the finished tests and drills say about accuracy, pace and progress.

function median(list) {
  const s = [...list].sort((a, b) => a - b), mid = s.length >> 1;
  return s.length % 2 ? s[mid] : (s[mid - 1] + s[mid]) / 2;
}

/** Accuracy and median time per question kind. */
export function byKind(attempts) {
  const groups = new Map();
  for (const item of attempts.flatMap(a => a.items)) groups.set(item.kind, [...(groups.get(item.kind) ?? []), item]);
  return [...groups].map(([kind, items]) => ({ kind, n: items.length, ok: items.filter(i => i.ok).length, medianMs: median(items.map(i => i.ms)) }));
}

export function weakest(rows, min = 5) {
  return rows.filter(r => r.n >= min).sort((a, b) => a.ok / a.n - b.ok / b.n)[0] ?? null;
}

export function trend(attempts) {
  return attempts
    .filter(a => a.kind === 'mock' && (a.scores.v || a.scores.q))
    .map(a => ({ at: a.finishedAt, v: a.scores.v?.scaled ?? null, q: a.scores.q?.scaled ?? null }))
    .sort((a, b) => a.at - b.at);
}

/** The newest estimate of each measure; a test can cover only one of them. */
export function latest(attempts) {
  const tests = attempts.filter(a => a.kind === 'mock').sort((a, b) => b.finishedAt - a.finishedAt);
  const find = measure => tests.find(a => a.scores[measure])?.scores[measure] ?? null;
  return { v: find('v'), q: find('q') };
}

/** How often each question was answered, and how often correctly. */
export function seen(attempts) {
  const out = {};
  for (const { id, ok } of attempts.flatMap(a => a.items)) {
    out[id] ??= { n: 0, ok: 0 };
    out[id].n++;
    if (ok) out[id].ok++;
  }
  return out;
}
