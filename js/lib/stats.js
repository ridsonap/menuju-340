// What the finished tests and drills say about accuracy, pace and progress.

function median(list) {
  const s = [...list].sort((a, b) => a - b), mid = s.length >> 1;
  return s.length % 2 ? s[mid] : (s[mid - 1] + s[mid]) / 2;
}

/** Accuracy and median time per kind; `kindOfId` returns undefined for questions no longer in the bank. */
export function byKind(attempts, kindOfId) {
  const groups = new Map();
  for (const item of attempts.flatMap(a => a.items)) {
    const kind = kindOfId(item.id);
    if (kind) groups.set(kind, [...(groups.get(kind) ?? []), item]);
  }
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
