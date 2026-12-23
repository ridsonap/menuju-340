// Shared by the browser tests, which drive the site in the installed Google Chrome.
//   npm run test:browser                                      this folder, on a private port
//   SITE=https://example.org/menuju-340/ npm run test:browser a published copy
import { readFile } from 'node:fs/promises';
import { createServer } from 'node:http';
import { extname, join, normalize } from 'node:path';
import { after, afterEach, before, beforeEach } from 'node:test';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright-core';

const ROOT = fileURLToPath(new URL('../../', import.meta.url));
const TYPE = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.svg': 'image/svg+xml', '.woff2': 'font/woff2', '.txt': 'text/plain' };

export let site = process.env.SITE, context, page, problems;
let server, browser;

before(async () => {
  if (!site) {
    server = createServer(async (req, res) => {
      const path = normalize(new URL(req.url, 'http://x').pathname);
      try {
        const body = await readFile(join(ROOT, path === '/' ? 'index.html' : path));
        res.writeHead(200, { 'Content-Type': TYPE[extname(path)] ?? 'text/html' }).end(body);
      } catch {
        res.writeHead(404).end();
      }
    });
    await new Promise(done => server.listen(0, '127.0.0.1', done));
    site = `http://127.0.0.1:${server.address().port}/`;
  }
  browser = await chromium.launch({ channel: 'chrome' });
});
after(async () => { await browser?.close(); server?.close(); });

beforeEach(() => open());
afterEach(async () => { await context.close(); });

/** A fresh visitor: empty storage, and every page error or console error is collected. */
export async function open(options = {}) {
  await context?.close();
  context = await browser.newContext({ viewport: { width: 1280, height: 800 }, ...options });
  page = await context.newPage();
  page.setDefaultTimeout(5000);
  problems = [];
  page.on('pageerror', e => problems.push(e.message));
  page.on('console', m => { if (m.type() === 'error') problems.push(m.text()); });
}

export const button = name => page.getByRole('button', { name, exact: true });
/** Opens a page of the site and waits until it is drawn, also when only the part after # changes. */
export async function visit(route, reload) {
  await page.goto(`${site}#/${route}`);
  if (reload) await page.reload();
  await page.evaluate(() => new Promise(done => { requestAnimationFrame(() => setTimeout(done)); }));
}

export async function begin(parts, pack = 'A') {
  await visit('tes');
  const form = page.locator('form.pack', { hasText: `Paket ${pack}` });
  await form.getByRole('radio', { name: parts }).check();
  await form.getByRole('button').click();
  await page.getByRole('button', { name: /^Start section/ }).click();
}
export async function press(name, times = 1) { for (let i = 0; i < times; i++) await button(name).click(); }

/** Text contrast of the elements that match, against the first solid background behind them. */
export const contrasts = selector => page.evaluate(sel => {
  const parse = c => c.match(/[\d.]+/g).map(Number);
  const light = ([r, g, b]) => { const f = v => { v /= 255; return v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; }; return 0.2126 * f(r) + 0.7152 * f(g) + 0.0722 * f(b); };
  const behind = el => { for (let e = el; e; e = e.parentElement) { const c = parse(getComputedStyle(e).backgroundColor); if (c.length === 3 || c[3] === 1) return c; } return [255, 255, 255]; };
  return [...document.querySelectorAll(sel)].map(el => {
    const [a, b] = [light(parse(getComputedStyle(el).color)), light(behind(el))].sort((x, y) => y - x);
    return { text: el.textContent.trim().slice(0, 40), ratio: (a + 0.05) / (b + 0.05) };
  });
}, selector);

export const readPack = id => page.evaluate(name => fetch(`bank/pack-${name}.json`).then(r => r.json()), id);

/** Answers the question on screen through the page itself, rightly or wrongly. */
export async function reply(q, good) {
  const other = k => (good ? k : (k + 1) % 3);
  if (q.type === 'ne') {
    const values = 'den' in q.answer ? [q.answer.num, q.answer.den] : [q.answer.value];
    for (const [b, value] of values.entries()) await page.locator('.box input').nth(b).fill(good ? String(value) : '777');
  } else if (q.type === 'rs') {
    await page.locator('.sentence').nth(other(q.key[0])).click();
  } else if (q.type === 'tc') {
    for (const [b, k] of q.key.entries()) await page.locator('.blanks fieldset').nth(b).locator('label').nth(other(k)).click();
  } else {
    for (const k of good ? q.key : q.type === 'se' ? [(q.key[0] + 1) % 6, (q.key[0] + 2) % 6] : [other(q.key[0])]) await page.locator('.choices label').nth(k).click();
  }
}
/** Answers the running section; `right(i)` says which questions to get right. */
export async function answerSection(questions, right) {
  for (const [i, q] of questions.entries()) {
    await reply(q, right(i));
    await press('Next');
  }
}
export async function exitSection() {
  await press('Exit section');
  await page.locator('dialog').getByRole('button', { name: 'Exit section' }).click();
}
export const startNext = () => page.getByRole('button', { name: /^Start section/ }).click();
