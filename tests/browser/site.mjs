// Drives the whole site in the installed Google Chrome.
//   npm run test:browser                                      this folder, on a private port
//   SITE=https://example.org/menuju-340/ npm run test:browser a published copy
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { createServer } from 'node:http';
import { extname, join, normalize } from 'node:path';
import test, { after, afterEach, before, beforeEach } from 'node:test';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright-core';

const ROOT = fileURLToPath(new URL('../../', import.meta.url));
const TYPE = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.svg': 'image/svg+xml', '.woff2': 'font/woff2', '.txt': 'text/plain' };

let site = process.env.SITE, server, browser, context, page, problems;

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
async function open(options = {}) {
  await context?.close();
  context = await browser.newContext({ viewport: { width: 1280, height: 800 }, ...options });
  page = await context.newPage();
  page.setDefaultTimeout(5000);
  problems = [];
  page.on('pageerror', e => problems.push(e.message));
  page.on('console', m => { if (m.type() === 'error') problems.push(m.text()); });
}

const button = name => page.getByRole('button', { name, exact: true });
const visit = async (route, reload) => { await page.goto(`${site}#/${route}`); if (reload) await page.reload(); };

async function begin(parts, pack = 'A') {
  await visit('tes');
  const form = page.locator('form.pack', { hasText: `Paket ${pack}` });
  await form.getByRole('radio', { name: parts }).check();
  await form.getByRole('button').click();
  await page.getByRole('button', { name: /^Start section/ }).click();
}
async function press(name, times = 1) { for (let i = 0; i < times; i++) await button(name).click(); }

/** Text contrast of the elements that match, against the first solid background behind them. */
const contrasts = selector => page.evaluate(sel => {
  const parse = c => c.match(/[\d.]+/g).map(Number);
  const light = ([r, g, b]) => { const f = v => { v /= 255; return v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; }; return 0.2126 * f(r) + 0.7152 * f(g) + 0.0722 * f(b); };
  const behind = el => { for (let e = el; e; e = e.parentElement) { const c = parse(getComputedStyle(e).backgroundColor); if (c.length === 3 || c[3] === 1) return c; } return [255, 255, 255]; };
  return [...document.querySelectorAll(sel)].map(el => {
    const [a, b] = [light(parse(getComputedStyle(el).color)), light(behind(el))].sort((x, y) => y - x);
    return { text: el.textContent.trim().slice(0, 40), ratio: (a + 0.05) / (b + 0.05) };
  });
}, selector);

test('a chosen sentence stays readable while the pointer rests on it', async () => {
  await begin('Verbal saja');
  await press('Next', 10);
  await page.locator('.sentence').nth(2).click();
  await page.locator('.sentence').nth(2).hover();
  for (const { text, ratio } of await contrasts('.sentence')) assert.ok(ratio >= 4.5, `“${text}” has contrast ${ratio.toFixed(2)}`);
});

test('keys typed right after opening the calculator go to the calculator', async () => {
  await begin('Quant saja');
  await button('Calculator').click();
  await page.keyboard.type('12.5*4');
  await page.keyboard.press('Enter');
  assert.equal(await page.locator('.display').innerText(), '50');
});

const readPack = id => page.evaluate(name => fetch(`bank/pack-${name}.json`).then(r => r.json()), id);

/** Answers the running section through the page itself; `right(i)` says which questions to get right. */
async function answerSection(questions, right) {
  for (const [i, q] of questions.entries()) {
    const good = right(i), other = k => (good ? k : (k + 1) % 3);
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
    await press('Next');
  }
}
async function exitSection() {
  await press('Exit section');
  await page.locator('dialog').getByRole('button', { name: 'Exit section' }).click();
}
const startNext = () => page.getByRole('button', { name: /^Start section/ }).click();

test('a full test on the hard route ends at 340, with the essay kept for rating', async () => {
  await visit('tes');
  const { sections } = await readPack('a');
  await begin('Lengkap dengan esai');
  await page.locator('textarea').fill('Institutions that never fail have chosen easy targets.');
  await exitSection();
  for (const name of ['v1', 'q1', 'v2h', 'q2h']) {
    await startNext();
    await answerSection(sections[name], () => true);
    assert.equal(await page.locator('.review .full').count(), sections[name].length, `${name}: every question is answered`);
    await exitSection();
  }
  await page.getByRole('heading', { name: 'Hasil Paket A' }).waitFor();
  const text = await page.locator('main').innerText();
  assert.match(text, /Verbal 170/);
  assert.match(text, /Quant 170/);
  await page.getByRole('link', { name: 'Nilai esai' }).click();
  await page.getByText('Institutions that never fail have chosen easy targets.').waitFor();
  assert.deepEqual(problems, []);
});

test('seven right in Section 1 lead to the medium section, which stops at 159', async () => {
  await visit('tes');
  const { sections } = await readPack('a');
  await begin('Verbal saja');
  await answerSection(sections.v1, i => i < 7);
  await exitSection();
  await startNext();
  await answerSection(sections.v2m, () => true);
  await exitSection();
  await page.getByRole('heading', { name: 'Hasil Paket A' }).waitFor();
  const text = await page.locator('main').innerText();
  assert.match(text, /tingkat sedang/);
  assert.match(text, /1 jawaban benar lagi/);
  assert.ok(Number(/Verbal (\d+)/.exec(text)[1]) <= 159);
  assert.deepEqual(problems, []);
});

test('a reload in the middle of a section keeps answers, marks and the clock', async () => {
  await context.clock.install({ time: new Date('2027-01-05T09:00:00') });
  await begin('Verbal saja');
  await page.locator('.blanks label').nth(2).click();
  await press('Mark');
  await context.clock.fastForward('05:00');
  await page.reload();
  assert.equal(await page.locator('.blanks input').nth(2).isChecked(), true);
  assert.equal(await button('Mark').getAttribute('aria-pressed'), 'true');
  assert.match(await page.locator('.time').innerText(), /^1[23]:/);
});

test('a section that ran out while the site was closed is handed in, and the next one waits', async () => {
  await context.clock.install({ time: new Date('2027-01-05T09:00:00') });
  await begin('Verbal saja');
  await page.locator('.blanks label').nth(2).click();
  await page.goto('about:blank');
  await context.clock.fastForward('03:00:00');
  await visit('');
  await page.getByText('Paket A sedang berjalan').waitFor();
  await page.getByRole('link', { name: 'Lanjutkan tes' }).click();
  await page.getByText('Section 2 of 2').waitFor();
  assert.equal(await page.getByRole('button', { name: 'Start section 2' }).count(), 1);
});

test('a hidden clock comes back for the last five minutes', async () => {
  await context.clock.install({ time: new Date('2027-01-05T09:00:00') });
  await begin('Verbal saja');
  await press('Hide time');
  assert.equal(await page.locator('.time').innerText(), 'Time hidden');
  await context.clock.fastForward('13:30');
  await page.waitForFunction(() => /^4:/.test(document.querySelector('.time').textContent));
});

test('numeric entry refuses a comma and says why', async () => {
  await visit('tes');
  const { sections } = await readPack('a');
  await begin('Quant saja');
  await press('Next', sections.q1.findIndex(q => q.type === 'ne'));
  await page.locator('.box input').first().pressSequentially('1,25');
  assert.equal(await page.locator('.box input').first().inputValue(), '125');
  assert.match(await page.locator('.hint').first().innerText(), /point for decimals/);
  await page.locator('.box input').first().fill('1.25');
  assert.equal(await page.locator('.hint').first().innerText(), '');
});
