// Every screen, in both themes and on three widths: it fits, it can be read, and it can be tapped.
import assert from 'node:assert/strict';
import test from 'node:test';
import { begin, context, open, page, press, problems, readPack, visit } from './harness.mjs';
import { sample } from './sample.mjs';

/** What is wrong with the screen as it stands, as a list of readable sentences. */
const faults = touch => page.evaluate(isTouch => {
  const parse = c => c.match(/[\d.]+/g).map(Number);
  const light = ([r, g, b]) => { const f = v => { v /= 255; return v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; }; return 0.2126 * f(r) + 0.7152 * f(g) + 0.0722 * f(b); };
  // The nearest solid background that lies under the text itself; a label may stand outside its bar.
  const behind = el => {
    const t = el.getBoundingClientRect(), x = t.left + t.width / 2, y = t.top + t.height / 2;
    for (let e = el; e; e = e.parentElement) {
      const c = parse(getComputedStyle(e).backgroundColor), b = e.getBoundingClientRect();
      if ((c.length === 3 || c[3] === 1) && (e === document.body || (x >= b.left && x <= b.right && y >= b.top && y <= b.bottom))) return c;
    }
    return [255, 255, 255];
  };
  const named = el => `“${el.textContent.trim().replace(/\s+/g, ' ').slice(0, 40)}”`, found = [];
  const root = document.documentElement, over = root.scrollWidth - root.clientWidth;
  if (over > 0) found.push(`${over}px wider than the screen`);
  const levels = [...document.querySelectorAll('h1, h2, h3')].map(h => Number(h.tagName[1]));
  if (levels.filter(l => l === 1).length !== 1) found.push(`${levels.filter(l => l === 1).length} main headings`);
  levels.forEach((l, i) => { if (i && l > levels[i - 1] + 1) found.push(`h${levels[i - 1]} is followed by h${l}`); });
  const texts = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT), seen = new Set();
  for (let n = texts.nextNode(); n; n = texts.nextNode()) {
    const el = n.parentElement;
    if (!n.data.trim() || seen.has(el) || el.closest('.sr, script, style') || !el.checkVisibility()) continue;
    seen.add(el);
    const style = getComputedStyle(el), color = parse(el.closest('svg') ? style.fill : style.color);
    const [a, b] = [light(color), light(behind(el))].sort((x, y) => y - x), ratio = (a + 0.05) / (b + 0.05);
    if (ratio < 4.5) found.push(`${named(el)} has contrast ${ratio.toFixed(2)}`);
  }
  if (isTouch) {
    for (const el of document.querySelectorAll('button, a.button, .answers a, nav a, summary, select, input[type=text], input[type=search], textarea, label:has(input)')) {
      const { width, height } = el.getBoundingClientRect();
      if (el.checkVisibility() && width && (height < 43.5 || width < 43.5)) found.push(`${named(el)} is ${Math.round(width)} by ${Math.round(height)} px`);
    }
  }
  return [...new Set(found)];
}, touch);

const NOW = Date.now(), record = sample(NOW), { attempts } = JSON.parse(record);
const [first, drill, last] = attempts.map(a => a.id);
const EMPTY = ['', 'tes', 'latihan', 'kesalahan', 'kosakata', 'esai', 'kemajuan', 'tentang', 'hasil/0', 'ujian', 'tidak-ada'];
const FULL = ['', 'tes', 'latihan', 'kesalahan', `kesalahan/${Object.keys(JSON.parse(record).mistakes)[0]}`, 'kosakata', 'esai', `esai/nilai/${first}`, 'esai/tulis/draft', 'kemajuan',
  `hasil/${first}`, `hasil/${drill}`, `hasil/${last}`, ...[1, 4, 9, 11, 13, 20, 27, 28, 33, 40, 43, 50].map(n => `hasil/${n % 2 ? first : last}/${n}`)];

for (const theme of ['light', 'dark']) {
  for (const width of [360, 768, 1280]) {
    test(`every page fits and can be read, ${theme}, ${width} px`, async () => {
      await open({ colorScheme: theme, viewport: { width, height: 800 } });
      const found = [];
      const look = async route => { await visit(route); await page.locator('h1').first().waitFor(); await page.locator('.loading').waitFor({ state: 'detached' }); found.push(...(await faults(width < 500)).map(f => `#/${route}: ${f}`)); };
      for (const route of EMPTY) await look(route);
      await page.evaluate(text => localStorage.setItem('menuju-340:data', text), record);
      await page.reload();
      for (const route of FULL) await look(route);
      assert.deepEqual(found, []);
      assert.deepEqual(problems, []);
    });
  }
}

for (const [theme, width, pack] of [['light', 360, 'A'], ['dark', 360, 'B'], ['dark', 1280, 'A'], ['light', 768, 'B']]) {
  test(`the exam fits and can be read, pack ${pack}, ${theme}, ${width} px`, async () => {
    await open({ colorScheme: theme, viewport: { width, height: 740 } });
    await visit('tes');
    const { sections } = await readPack(pack.toLowerCase()), found = [];
    for (const [parts, key] of [['Verbal saja', 'v1'], ['Quant saja', 'q1']]) {
      await begin(parts, pack);
      for (const q of sections[key]) {
        found.push(...(await faults(width < 500)).map(f => `${q.id}: ${f}`));
        await press('Next');
      }
      found.push(...(await faults(width < 500)).map(f => `${key} review: ${f}`));
      await page.evaluate(() => localStorage.clear());
      await page.reload();
    }
    assert.deepEqual(found, []);
    assert.deepEqual(problems, []);
  });
}
