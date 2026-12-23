// The one store of this page, and hooks for screens that read it, load the bank or follow the address.
import { useEffect, useLayoutEffect, useReducer, useState } from 'preact/hooks';
import { createStore } from '../lib/store.js';
import { html } from './html.js';

let storage = null;
try { storage = localStorage; } catch { /* blocked: the store then works for this visit only */ }
export const store = createStore(storage);
addEventListener('storage', e => { if (e.key === 'menuju-340:data' || e.key === null) store.reload(); });

// Both hooks below listen from a layout effect: an ordinary effect runs after the first paint and
// would miss a change made in between.
export function useStore() {
  const [, redraw] = useReducer(n => n + 1, 0);
  useLayoutEffect(() => store.subscribe(redraw), []);
  return store.get();
}

export function useLoad(load, key) {
  const [state, set] = useState({}), [attempt, retry] = useReducer(n => n + 1, 0);
  useEffect(() => {
    let live = true;
    set({});
    load().then(data => live && set({ data }), error => live && set({ error }));
    return () => { live = false; };
  }, [key, attempt]);
  return { ...state, retry };
}

/** Shows what is happening until the data is there, then calls children(data). */
export function Loaded({ load, what, children }) {
  if (load.error) {
    return html`<div class="notice" role="alert">
      <p>${what} gagal diunduh. Periksa sambungan internet, lalu coba lagi.</p>
      <button class="button" type="button" onClick=${load.retry}>Coba lagi</button>
    </div>`;
  }
  return load.data ? children(load.data) : html`<p class="loading" role="status">Mengunduh ${what.toLowerCase()}…</p>`;
}

export const go = path => { location.hash = `#/${path}`; };

export function useRoute() {
  const [hash, set] = useState(location.hash);
  useLayoutEffect(() => {
    const follow = () => set(location.hash);
    addEventListener('hashchange', follow);
    return () => removeEventListener('hashchange', follow);
  }, []);
  return hash.replace(/^#\/?/, '').split('/').filter(Boolean);
}
