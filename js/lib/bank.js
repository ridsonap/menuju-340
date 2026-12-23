// Loads the question bank. A failed download is forgotten, so the next attempt tries again.

export const PACKS = [{ id: 'a', name: 'Paket A' }, { id: 'b', name: 'Paket B' }];

const files = new Map();

function load(name) {
  if (!files.has(name)) {
    const job = fetch(`bank/${name}.json`).then(res => {
      if (!res.ok) throw new Error(`bank/${name}.json: ${res.status}`);
      return res.json();
    });
    job.catch(() => files.delete(name));
    files.set(name, job);
  }
  return files.get(name);
}

export const loadPack = id => load(`pack-${id}`);
export const loadWords = () => load('words');
export const loadEssays = () => load('essays');

/** Both drill files as one bank: { passages, figures, questions }. */
export async function loadDrills() {
  const parts = await Promise.all([load('drills-verbal'), load('drills-quant')]);
  return {
    passages: Object.assign({}, ...parts.map(p => p.passages)),
    figures: Object.assign({}, ...parts.map(p => p.figures)),
    questions: parts.flatMap(p => p.questions),
  };
}

/** Questions by id, as { q, holder }: those of one pack, or of the whole bank. */
export async function loadIndex(packId) {
  const holders = await Promise.all(packId ? [loadPack(packId)] : [loadDrills(), ...PACKS.map(p => loadPack(p.id))]);
  return new Map(holders.flatMap(holder => (holder.questions ?? Object.values(holder.sections).flat()).map(q => [q.id, { q, holder }])));
}

export const contextOf = (q, holder) => ({ passage: holder.passages[q.passage]?.text, figure: holder.figures[q.figure] });
