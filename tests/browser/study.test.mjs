// Drills, the mistake book, words, essays, backups and themes, and how every page fits its screen.
import assert from 'node:assert/strict';
import test from 'node:test';
import { begin, button, context, open, page, press, problems, readPack, reply, site, visit } from './harness.mjs';

const DAY = 86_400_000, MORNING = new Date('2027-01-05T09:00:00');
const saved = () => page.evaluate(() => JSON.parse(localStorage.getItem('menuju-340:data')));
const readBank = name => page.evaluate(file => fetch(`bank/${file}.json`).then(r => r.json()), name);
const text = () => page.locator('main').innerText();

/** Starts a drill of one kind and returns its questions in the order they will be asked. */
async function beginDrill(kind, count = 5) {
  await visit(`latihan/${kind}`);
  await page.locator('.chooser select').nth(1).selectOption(String(count));
  await page.getByRole('button', { name: /^Mulai/ }).click();
  await page.locator('.run-top').waitFor();
  const all = [...(await readBank('drills-verbal')).questions, ...(await readBank('drills-quant')).questions];
  return (await saved()).drill.ids.map(id => all.find(q => q.id === id));
}
async function drillThrough(questions, right) {
  for (const [i, q] of questions.entries()) {
    await reply(q, right(i));
    await press('Periksa jawaban');
    await page.locator('.outcome').getByText(right(i) ? 'Benar.' : 'Salah.').waitFor();
    await press(i === questions.length - 1 ? 'Lihat ringkasan' : 'Soal berikutnya');
  }
}

test('a checked question no longer reacts to the pointer', async () => {
  await beginDrill('tc');
  await press('Lihat kuncinya');
  const cell = page.locator('.option:not(.missed) label').first(), look = () => cell.evaluate(el => getComputedStyle(el).backgroundColor);
  await page.mouse.move(0, 0);
  const rest = await look();
  await cell.hover();
  assert.equal(await look(), rest);
});

test('on a phone the buttons of a drill leave most of the screen to the question', async () => {
  await open({ viewport: { width: 360, height: 640 } });
  await beginDrill('ps');
  const height = await page.locator('.run-bottom').evaluate(el => el.offsetHeight);
  assert.ok(height <= 128, `${height} px of 640`);
});

for (const kind of ['tc', 'se', 'rc', 'qc', 'ps', 'ne', 'di']) {
  test(`a drill of kind ${kind} accepts right and wrong answers and adds them up`, async () => {
    const questions = await beginDrill(kind), wrong = 1;
    await drillThrough(questions, i => i !== wrong);
    await page.getByRole('heading', { name: `${questions.length - 1} dari ${questions.length} benar` }).waitFor();
    assert.deepEqual(Object.keys((await saved()).mistakes), [questions[wrong].id]);
    assert.deepEqual(problems, []);
  });
}

test('a missed question comes back the next day and leaves the book after two right answers', async () => {
  await context.clock.install({ time: MORNING });
  const questions = await beginDrill('qc'), missed = questions[0];
  await drillThrough(questions, i => i > 0);
  await visit('kesalahan');
  await page.getByText('Tidak ada yang jatuh tempo hari ini. Yang terdekat besok.').waitFor();
  for (const [wait, left] of [[1, 'sekali benar'], [3, 'Kosong. 1 soal']]) {
    await context.clock.fastForward(wait * DAY);
    await visit('kesalahan', true);
    await press('Ulangi 1 soal');
    await page.locator('.run-top').waitFor();
    await drillThrough([missed], () => true);
    await page.getByRole('heading', { name: '1 dari 1 benar' }).waitFor();
    await visit('kesalahan');
    await page.getByText(left).waitFor();
  }
  assert.deepEqual(problems, []);
});

test('a restored record with a cause this version does not know still opens the mistake book', async () => {
  const questions = await beginDrill('qc');
  await drillThrough(questions, i => i > 0);
  await page.evaluate(id => {
    const data = JSON.parse(localStorage.getItem('menuju-340:data'));
    data.mistakes[id].cause = 'dari-versi-lain';
    localStorage.setItem('menuju-340:data', JSON.stringify(data));
  }, questions[0].id);
  await visit('kesalahan', true);
  await page.getByText('1 soal belum tuntas').waitFor();
  assert.equal(await page.locator('.misses li').count(), 1);
  assert.deepEqual(problems, []);
});

test('word cards: remembered words wait, forgotten ones return at once, and the day ends', async () => {
  await context.clock.install({ time: MORNING });
  await visit('kosakata');
  const word = () => page.locator('.card h2').innerText();
  const rate = async name => { await press('Lihat arti'); await page.locator('.ratings button', { hasText: name }).click(); };
  const first = await word();
  await rate('Lupa');
  assert.notEqual(await word(), first);
  const shown = [];
  while (await page.locator('.card h2').count()) { shown.push(await word()); await rate('Ingat'); assert.ok(shown.length < 20); }
  assert.equal(shown.filter(w => w === first).length, 1);
  assert.equal(shown.length, 10);
  await page.getByText('Kartu hari ini selesai.').waitFor();
  await context.clock.fastForward(DAY);
  await visit('kosakata', true);
  await page.getByText('10 untuk diulang, 10 baru').waitFor();
  assert.deepEqual(problems, []);
});

test('the word list can be searched by word and by meaning', async () => {
  await visit('kosakata');
  const find = page.getByLabel('Cari kata atau arti');
  await find.fill('laconic');
  await page.getByText('1 dari 320 kata').waitFor();
  await find.fill('keras kepala');
  assert.ok(await page.locator('.lexicon dt').count() >= 10);
  await find.fill('zzz');
  await page.getByText('Tidak ada kata yang cocok dengan “zzz”').waitFor();
});

test('an essay survives a reload, stops after 30 minutes, and can be rated and copied', async () => {
  await context.clock.install({ time: MORNING });
  await context.grantPermissions(['clipboard-read', 'clipboard-write']);
  await visit('esai');
  await page.getByRole('button', { name: 'Tulis topik ini' }).nth(2).click();
  const [, , topic] = await readBank('essays');
  await page.locator('textarea').fill('A fact that is easy to find is still worth knowing.');
  await page.reload();
  assert.equal(await page.locator('textarea').inputValue(), 'A fact that is easy to find is still worth knowing.');
  await context.clock.fastForward('30:01');
  await page.getByText('Waktu habis').waitFor();
  assert.equal(await page.locator('textarea').isEditable(), false);
  await press('Nilai esai ini');
  for (const [i, points] of [5, 4, 5, 4, 5].entries()) await page.locator('.criterion').nth(i).getByRole('radio').nth(points - 1).check();
  await page.getByRole('heading', { name: 'Penilaianmu: 4,5 dari 6' }).waitFor();
  assert.match(await text(), new RegExp(topic.angles[0].slice(0, 30)));
  await press('Salin untuk dinilai Claude');
  await page.getByText('Tersalin.').waitFor();
  const copied = await page.evaluate(() => navigator.clipboard.readText());
  assert.ok(copied.includes(topic.statement) && copied.includes('still worth knowing'));
  assert.deepEqual(problems, []);
});

test('without a clipboard the text for Claude can still be copied by hand', async () => {
  await page.addInitScript(() => Object.defineProperty(navigator, 'clipboard', { value: undefined }));
  await visit('kemajuan');
  await page.evaluate(() => localStorage.setItem('menuju-340:data', JSON.stringify({ v: 1, essays: [{ id: '9', prompt: 'issue-03', text: 'Some words', at: 1, rating: null }] })));
  await visit('esai/nilai/9', true);
  await press('Salin untuk dinilai Claude');
  assert.match(await page.getByLabel('Browser menolak akses papan klip').inputValue(), /Some words$/);
  assert.deepEqual(problems, []);
});

test('a backup brings everything back, and a wrong file changes nothing', async () => {
  page.on('dialog', d => d.accept());
  await drillThrough(await beginDrill('qc'), () => true);
  await visit('kemajuan');
  const [file] = await Promise.all([page.waitForEvent('download'), press('Unduh cadangan')]);
  const path = await file.path(), before = await saved();
  await press('Hapus semua catatan');
  await page.getByText('Belum ada tes atau latihan yang selesai').waitFor();
  const load = buffer => page.locator('input[type=file]').setInputFiles({ name: 'x.json', mimeType: 'application/json', buffer });
  await load(Buffer.from('{"hello":1}'));
  await page.getByText('Berkas ini bukan cadangan Menuju 340').waitFor();
  assert.equal((await saved()).attempts.length, 0);
  await page.locator('input[type=file]').setInputFiles(path);
  await page.getByText('Catatan dari berkas cadangan sudah dipasang.').waitFor();
  assert.deepEqual((await saved()).attempts, before.attempts);
});

test('a backup made early in the morning carries the local date', async () => {
  await open({ timezoneId: 'Asia/Makassar' });
  await page.clock.setFixedTime(new Date('2026-12-23T06:30:00+08:00'));
  await visit('kemajuan');
  const [file] = await Promise.all([page.waitForEvent('download'), press('Unduh cadangan')]);
  assert.equal(file.suggestedFilename(), 'menuju-340-2026-12-23.json');
});

test('the theme follows the device until it is switched, and the choice is remembered', async () => {
  const theme = () => page.evaluate(() => document.documentElement.dataset.theme ?? 'light');
  await open({ colorScheme: 'dark' });
  await visit('');
  assert.equal(await theme(), 'dark');
  await page.emulateMedia({ colorScheme: 'light' });
  await page.waitForFunction(() => document.documentElement.dataset.theme !== 'dark');
  await press('Ganti tema terang atau gelap');
  assert.equal(await theme(), 'dark');
  await page.reload();
  assert.equal(await theme(), 'dark');
});

test('a list that fails to download says so and can be tried again', async () => {
  await page.route('**/bank/words.json', r => r.abort());
  await visit('kosakata');
  await page.getByText('Daftar kata gagal diunduh.').waitFor();
  await page.unroute('**/bank/words.json');
  await press('Coba lagi');
  await page.locator('.card h2').waitFor();
});

test('a link followed the moment the page appears is not lost', async () => {
  await page.addInitScript(() => {
    const watch = new MutationObserver(() => { if (document.querySelector('main h1')) { watch.disconnect(); location.hash = '#/tes'; } });
    watch.observe(document, { childList: true, subtree: true });
  });
  await visit('tentang');
  await page.getByRole('heading', { name: 'Tes lengkap' }).waitFor();
});
