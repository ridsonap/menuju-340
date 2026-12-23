// The mock test, from the first section to the result.
import assert from 'node:assert/strict';
import test from 'node:test';
import { answerSection, begin, button, context, contrasts, exitSection, page, press, problems, readPack, startNext, visit } from './harness.mjs';

test('a chosen sentence stays readable while the pointer rests on it', async () => {
  await begin('Verbal saja');
  await press('Next', 10);
  await page.locator('.sentence').nth(2).click();
  await page.locator('.sentence').nth(2).hover();
  for (const { text, ratio } of await contrasts('.sentence')) assert.ok(ratio >= 4.5, `“${text}” has contrast ${ratio.toFixed(2)}`);
});

test('a chosen entry stays readable while the pointer rests on it', async () => {
  await begin('Verbal saja');
  await page.locator('.blanks label').nth(1).click();
  await page.locator('.blanks label').nth(1).hover();
  for (const { text, ratio } of await contrasts('.blanks .words')) assert.ok(ratio >= 4.5, `“${text}” has contrast ${ratio.toFixed(2)}`);
});

test('keys typed right after opening the calculator go to the calculator', async () => {
  await begin('Quant saja');
  await button('Calculator').click();
  await page.keyboard.type('12.5*4');
  await page.keyboard.press('Enter');
  assert.equal(await page.locator('.display').innerText(), '50');
});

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

test('the hard route of pack B, Quant first, ends at 340', async () => {
  await visit('tes');
  const { sections } = await readPack('b');
  await begin('Verbal dan Quant tanpa esai', 'B');
  for (const [i, name] of ['q1', 'v1', 'q2h', 'v2h'].entries()) {
    if (i) await startNext();
    await answerSection(sections[name], () => true);
    await exitSection();
  }
  await page.getByRole('heading', { name: 'Hasil Paket B' }).waitFor();
  const text = await page.locator('main').innerText();
  assert.match(text, /Verbal 170/);
  assert.match(text, /Quant 170/);
  assert.deepEqual(problems, []);
});

for (const pack of ['A', 'B']) {
  for (const [parts, measure, name] of [['Verbal saja', 'v', 'Verbal'], ['Quant saja', 'q', 'Quant']]) {
    test(`seven right in ${name} 1 of pack ${pack} lead to the medium section, which stops at 159`, async () => {
      await visit('tes');
      const { sections } = await readPack(pack.toLowerCase());
      await begin(parts, pack);
      await answerSection(sections[`${measure}1`], i => i < 7);
      await exitSection();
      await startNext();
      await answerSection(sections[`${measure}2m`], () => true);
      await exitSection();
      await page.getByRole('heading', { name: `Hasil Paket ${pack}` }).waitFor();
      const text = await page.locator('main').innerText();
      assert.match(text, /tingkat sedang/);
      assert.match(text, /1 jawaban benar lagi/);
      assert.ok(Number(new RegExp(`${name} (\\d+)`).exec(text)[1]) <= 159);
      assert.deepEqual(problems, []);
    });
  }
}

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

test('the calculator hands its number to a single answer box, but not to a fraction', async () => {
  const goToEntry = async (pack, isFraction) => {
    await visit('tes');
    const { q1 } = (await readPack(pack.toLowerCase())).sections;
    await begin('Quant saja', pack);
    await press('Next', q1.findIndex(q => q.type === 'ne' && 'den' in q.answer === isFraction));
    await press('Calculator');
  };
  await goToEntry('B', false);
  await page.keyboard.type('12.5*4');
  await page.keyboard.press('Enter');
  await press('Transfer display');
  assert.equal(await page.locator('.box input').inputValue(), '50');
  await page.evaluate(() => localStorage.clear());
  await visit('', true);
  await goToEntry('A', true);
  assert.equal(await button('Transfer display').isDisabled(), true);
});

/** Presses Tab until the element that has the focus matches, and checks that the focus can be seen. */
async function tabTo(selector) {
  for (let i = 0; i < 60; i++) {
    await page.keyboard.press('Tab');
    const found = await page.evaluate(sel => {
      const el = document.activeElement;
      if (!el.matches(sel)) return null;
      return [el, el.closest('label')].some(x => x && getComputedStyle(x).outlineStyle !== 'none' && parseFloat(getComputedStyle(x).outlineWidth) >= 2);
    }, selector);
    if (found !== null) { assert.ok(found, `the focus on ${selector} cannot be seen`); return; }
  }
  assert.fail(`${selector} cannot be reached with Tab`);
}

test('a test can be taken with the keyboard alone', async () => {
  await visit('tes');
  const { v1 } = (await readPack('a')).sections, keys = async (...list) => { for (const k of list) await page.keyboard.press(k); };
  await tabTo('input[name=parts-a]');
  await keys('ArrowDown', 'ArrowDown');
  await tabTo('form.pack button');
  await keys('Enter');
  await tabTo('.intro .button');
  await keys('Enter');
  for (const [i, q] of v1.entries()) {
    if (q.type === 'rs') { await tabTo('.sentence'); await keys('Enter'); }
    else if (q.type === 'tc') for (const b of q.key.keys()) { await tabTo(`input[name="${q.id}-${b}"]`); await keys('Space'); }
    else if (q.type === 'se') { await tabTo('.choices input'); await keys('Space', 'Tab', 'Space'); }
    else { await tabTo('.choices input'); await keys('Space'); }
    await tabTo('.tool.next');
    await keys('Enter');
    if (i === 0) { await tabTo('.tools button:nth-child(4)'); await keys('Enter'); await page.getByText('question 1 of 12').waitFor(); await tabTo('.tool.next'); await keys('Enter'); }
  }
  assert.equal(await page.locator('.review .full').count(), v1.length);
  await tabTo('.tools button:first-child');
  await keys('Enter');
  await page.locator('dialog').waitFor();
  await keys('Escape');
  await page.locator('dialog').waitFor({ state: 'detached' });
  assert.equal(await page.locator('.review .full').count(), v1.length);
  await tabTo('.tools button:first-child');
  await keys('Enter');
  await tabTo('dialog .second');
  await keys('Enter');
  await page.getByText('Section 2 of 2').waitFor();
  assert.deepEqual(problems, []);
});
