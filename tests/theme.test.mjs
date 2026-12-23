// How the device setting and the theme button decide the theme, and that both palettes stay readable.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';

const read = p => readFileSync(new URL(p, import.meta.url), 'utf8');
const src = read('../js/theme.js'), css = read('../css/base.css');

// One visit: what the device prefers now, and what the browser kept from earlier visits.
function visit(device, kept = new Map(), blocked = false) {
  const root = { dataset: {} }, onChange = [], media = { matches: device === 'dark', addEventListener: (type, f) => { if (type === 'change') onChange.push(f); } };
  const guard = f => (...a) => { if (blocked) throw new Error('storage is blocked'); return f(...a); };
  const storage = { getItem: guard(k => kept.get(k) ?? null), setItem: guard((k, v) => { kept.set(k, String(v)); }), removeItem: guard(k => { kept.delete(k); }) };
  const press = new Function('document', 'localStorage', 'matchMedia', `${src}\nreturn toggleTheme;`)({ documentElement: root }, storage, () => media);
  return { press, kept, shown: () => root.dataset.theme, setDevice: d => { media.matches = d === 'dark'; for (const f of onChange) f(); } };
}

test('follows the device until the button is pressed', () => {
  const v = visit('light');
  assert.equal(v.shown(), 'light');
  v.setDevice('dark');
  assert.equal(v.shown(), 'dark');
  assert.equal(visit('dark').shown(), 'dark');
});

test('the button switches the page and the next visit keeps the choice', () => {
  for (const [device, other] of [['light', 'dark'], ['dark', 'light']]) {
    const v = visit(device);
    v.press();
    assert.equal(v.shown(), other);
    assert.equal(visit(device, v.kept).shown(), other);
    assert.deepEqual([...v.kept.keys()], ['menuju-340:tema']);
  }
});

test('pressing twice follows the device again, now and on the next visit', () => {
  const v = visit('light');
  v.press();
  v.press();
  assert.equal(v.shown(), 'light');
  v.setDevice('dark');
  assert.equal(v.shown(), 'dark');
  assert.equal(visit('dark', v.kept).shown(), 'dark');
});

test('works for this visit when the browser blocks storage', () => {
  const v = visit('light', new Map(), true);
  v.press();
  assert.equal(v.shown(), 'dark');
});

const block = selector => Object.fromEntries([...(css.split(`${selector} {`)[1] ?? '').split('}')[0].matchAll(/--([\w-]+):\s*(.+?);/g)].map(m => [m[1], m[2]]));
const light = block(':root'), dark = { ...light, ...block(':root[data-theme=dark]') };
const luminance = hex => { const [r, g, b] = [1, 3, 5].map(i => parseInt(hex.slice(i, i + 2), 16) / 255).map(v => (v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4)); return 0.2126 * r + 0.7152 * g + 0.0722 * b; };
const contrast = (a, b) => { const [x, y] = [luminance(a), luminance(b)].sort((p, q) => q - p); return (x + 0.05) / (y + 0.05); };

const TEXT = [
  ['ink', 'paper', 'sheet', 'well', 'mark', 'right-wash', 'wrong-wash'],
  ['ink-2', 'paper', 'sheet', 'well'],
  ['on-pencil', 'pencil'], ['on-ink', 'ink'],
  ['right', 'paper', 'sheet', 'right-wash'], ['wrong', 'paper', 'sheet', 'wrong-wash'],
];
const EDGES = [['edge', 'paper', 'sheet', 'well'], ['right', 'sheet'], ['wrong', 'sheet'], ['ink', 'pencil'], ['s1', 'sheet'], ['s2', 'sheet'], ['s3', 'sheet']];

for (const [name, palette] of [['light', light], ['dark', dark]]) {
  test(`the ${name} palette is readable: text 4.5 to 1, controls and marks 3 to 1`, () => {
    for (const [pairs, least] of [[TEXT, 4.5], [EDGES, 3]]) {
      for (const [front, ...surfaces] of pairs) {
        for (const surface of surfaces) {
          for (const token of [front, surface]) assert.match(palette[token] ?? 'missing', /^#[0-9a-f]{6}$/i, `--${token} is not a plain colour`);
          const c = contrast(palette[front], palette[surface]);
          if (front === 'ink' && surface === 'pencil' && name === 'dark') continue; // dark mode writes on-pencil there
          assert.ok(c >= least, `--${front} on --${surface} has contrast ${c.toFixed(2)}`);
        }
      }
    }
  });
}

test('the dark palette is not the light one', () => assert.ok(luminance(dark.paper) < 0.05 && luminance(light.paper) > 0.8));
