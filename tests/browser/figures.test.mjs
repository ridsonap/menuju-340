// Charts that are read against a scale: what the eye reads on the screen must be what the bank says.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import { open, page, problems, visit } from './harness.mjs';

const { questions, figures } = JSON.parse(readFileSync(new URL('../../bank/drills-quant.json', import.meta.url), 'utf8'));

/** The chart on screen, with every position turned into a value by the chart's own numbered lines. */
const measure = () => page.evaluate(() => {
  const svg = document.querySelector('.plot'), all = (selector, el = svg) => [...el.querySelectorAll(selector)];
  const px = (el, name) => el[name].baseVal.value, round = x => Math.round(x * 100) / 100;
  // A scale is a set of parallel lines with a number each. The outermost two fix it, and the others have to agree.
  function scale(from, to) {
    const marks = all('.grid').filter(l => px(l, from) === px(l, to)).map(l => [px(l, from), Number(l.parentElement.textContent)]);
    if (marks.length < 2) return null;
    const [[p, v], [q, w]] = [marks[0], marks.at(-1)], read = at => round(v + (at - p) * (w - v) / (q - p));
    if (marks.some(([at, value]) => read(at) !== value)) throw new Error(`uneven scale: ${JSON.stringify(marks)}`);
    return read;
  }
  const across = scale('x1', 'x2'), up = scale('y1', 'y2');
  const names = all('text.tick').filter(t => t.parentElement === svg).map(t => [t.x.baseVal.getItem(0).value, t.textContent]);
  const place = x => (across ? across(x) : names.find(([at]) => Math.abs(at - x) < 1)?.[1]);
  const ends = l => [[place(px(l, 'x1')), up(px(l, 'y1'))], [place(px(l, 'x2')), up(px(l, 'y2'))]];
  return {
    title: document.querySelector('figcaption').textContent,
    series: all('.series').map(g => ({ name: g.querySelector('text').textContent, points: all('circle', g).map(c => [place(px(c, 'cx')), up(px(c, 'cy'))]), path: all('.path', g).map(ends) })),
    points: all('svg > circle').map(c => [place(px(c, 'cx')), up(px(c, 'cy'))]),
    trend: all('.trend').map(ends)[0],
    boxes: all('.box').map(g => {
      const { x, width } = g.querySelector('rect'), upright = all('line', g).filter(l => px(l, 'x1') === px(l, 'x2')).map(l => px(l, 'x1'));
      return { name: g.querySelector('text').textContent, values: [...upright, x.baseVal.value, x.baseVal.value + width.baseVal.value].map(across).sort((a, b) => a - b) };
    }),
  };
});

for (const width of [320, 1280]) {
  for (const kind of ['lines', 'boxes', 'scatter']) {
    test(`a chart of kind ${kind} stands where its scale says, ${width} px`, async () => {
      const q = questions.find(x => figures[x.figure]?.kind === kind), figure = figures[q?.figure];
      assert.ok(figure, `the bank has a chart of kind ${kind}`);
      await open({ viewport: { width, height: 800 } });
      await visit(`kesalahan/${q.id}`);
      await page.locator('.plot').waitFor();
      const seen = await measure();
      assert.equal(seen.title, figure.title);
      if (kind === 'lines') {
        assert.deepEqual(seen.series, figure.series.map(({ name, values }) => {
          const points = values.map((v, i) => [figure.categories[i], v]);
          return { name, points, path: points.slice(1).map((p, i) => [points[i], p]) };
        }));
      } else if (kind === 'boxes') assert.deepEqual(seen.boxes, figure.boxes);
      else assert.deepEqual([seen.points, seen.trend], [figure.points, figure.trend]);
      assert.deepEqual(problems, []);
    });
  }
}
