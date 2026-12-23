// Everything the site remembers: one record in this browser's storage. The origin is shared with
// other project sites, so the keys carry our own prefix.

const APP = 'menuju-340', KEY = `${APP}:data`, ASIDE = `${APP}:rusak`, VERSION = 1;

const empty = () => ({
  v: VERSION,
  exam: null,                    // the mock test in progress (see exam.js)
  drill: null,                   // the drill in progress
  attempts: [],                  // finished tests and drills
  mistakes: {},                  // question id -> review state (see practice.js)
  words: {},                     // word -> review state (see words.js)
  essays: [],
  settings: { newPerDay: 10, targetV: 170, targetQ: 170 },
});

const isRecord = x => x != null && typeof x === 'object' && !Array.isArray(x);

/** Fills in what is missing or has the wrong shape, and keeps fields it does not know. */
function complete(saved) {
  const base = empty(), out = { ...base, ...saved };
  for (const field of Object.keys(base)) {
    const fits = Array.isArray(base[field]) ? Array.isArray(out[field]) : isRecord(base[field]) ? isRecord(out[field]) : true;
    if (!fits) out[field] = base[field];
  }
  return { ...out, v: VERSION, exam: isRecord(out.exam) ? out.exam : null, drill: isRecord(out.drill) ? out.drill : null, settings: { ...base.settings, ...out.settings } };
}

export function createStore(storage) {
  let state, blocked = false, recovered = false;
  const listeners = new Set();
  const tell = () => listeners.forEach(listen => listen());

  function read() {
    let raw = null;
    try {
      raw = storage.getItem(KEY);
      blocked = false;
    } catch {
      blocked = true;
    }
    if (raw == null) return empty();
    try {
      const saved = JSON.parse(raw);
      if (isRecord(saved)) return complete(saved);
    } catch { /* handled below, like any other unreadable record */ }
    recovered = true;
    try { storage.setItem(ASIDE, raw); } catch { blocked = true; }
    return empty();
  }

  function set(next) {
    state = next;
    try {
      storage.setItem(KEY, JSON.stringify(state));
      blocked = false;
    } catch {
      blocked = true;
    }
    tell();
  }

  state = read();
  return {
    get: () => state,
    get status() { return blocked ? 'blocked' : recovered ? 'recovered' : 'ok'; },
    update: change => set(change(state)),
    reset: () => set(empty()),
    /** Takes over what another tab has saved. */
    reload() { state = read(); tell(); },
    subscribe(listen) { listeners.add(listen); return () => listeners.delete(listen); },
    exportText: () => JSON.stringify({ app: APP, v: VERSION, data: state }),
    importText(text) {
      const file = JSON.parse(text);
      if (!isRecord(file) || file.app !== APP || file.v !== VERSION || !isRecord(file.data)) throw new Error('Not a Menuju 340 backup');
      set(complete(file.data));
    },
  };
}
