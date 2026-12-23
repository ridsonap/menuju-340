// Figures that belong to a question: data charts, tables and drawings.
import { html, Inline } from './html.js';

const NUMBER = new Intl.NumberFormat('en-US');

/** Columns grouped by category. Every column carries its value, so there is no axis to misread. */
function Bars({ title, categories, series, alt }) {
  const top = Math.max(...series.flatMap(s => s.values));
  return html`<figure class="chart">
    <figcaption>${title}</figcaption>
    ${series.length > 1 && html`<ul class="legend">${series.map((s, i) => html`<li key=${s.name} class=${`s${i + 1}`}>${s.name}</li>`)}</ul>`}
    <div class="bars" role="img" aria-label=${alt}>
      ${categories.map((c, i) => html`<div class="group" key=${c}>
        <div class="cluster">${series.map((s, j) => html`<div key=${s.name} class=${`column s${j + 1}`} style=${`height:${s.values[i] / top * 100}%`}><span>${NUMBER.format(s.values[i])}</span></div>`)}</div>
        <div class="category">${c}</div>
      </div>`)}
    </div>
  </figure>`;
}

function Table({ title, head, rows, note }) {
  return html`<figure class="data">
    <figcaption>${title}</figcaption>
    <div class="wide"><table>
      <thead><tr>${head.map(c => html`<th key=${c} scope="col">${c}</th>`)}</tr></thead>
      <tbody>${rows.map(([name, ...cells]) => html`<tr key=${name}><th scope="row">${name}</th>${cells.map(c => html`<td>${typeof c === 'number' ? NUMBER.format(c) : c}</td>`)}</tr>`)}</tbody>
    </table></div>
    ${note && html`<p class="note">${note}</p>`}
  </figure>`;
}

/** Slices named and numbered outside the circle, in one tone, as printed tests do. */
function Pie({ title, slices, alt }) {
  const total = slices.reduce((sum, s) => sum + s.value, 0);
  const point = (share, r) => [150 + r * Math.sin(2 * Math.PI * share), 100 - r * Math.cos(2 * Math.PI * share)];
  let from = 0;
  const parts = slices.map(s => {
    const start = from, mid = from + s.value / total / 2;
    from += s.value / total;
    const [x1, y1] = point(start, 70), [x2, y2] = point(from, 70), [tx, ty] = point(mid, 82);
    return { ...s, path: `M150 100L${x1} ${y1}A70 70 0 ${from - start > 0.5 ? 1 : 0} 1 ${x2} ${y2}Z`, tx, ty, anchor: Math.abs(tx - 150) < 12 ? 'middle' : tx > 150 ? 'start' : 'end' };
  });
  return html`<figure class="chart">
    <figcaption>${title}</figcaption>
    <svg class="pie" viewBox="0 0 300 200" role="img" aria-label=${alt}>
      ${parts.map(p => html`<path key=${p.name} d=${p.path} />`)}
      ${parts.map(p => html`<text key=${p.name} x=${p.tx} y=${p.ty - 6} text-anchor=${p.anchor} dominant-baseline="middle"><tspan>${p.name}</tspan><tspan x=${p.tx} dy="12" class="value">${p.value}%</tspan></text>`)}
    </svg>
  </figure>`;
}

/* Charts without printed values are read against numbered lines. Places across are shares of the
   width and heights are in pixels, so the text keeps its size on a phone. */
const TALL = 200;
const across = (value, top) => `${value / top * 100}%`;
const level = (value, top) => TALL - value / top * TALL;
const marks = ({ top, step }) => Array.from({ length: top / step + 1 }, (_, i) => i * step);

const Levels = ({ scale }) => marks(scale).map(v => html`<g key=${v}>
  <line class="grid" x1="0" x2="100%" y1=${level(v, scale.top)} y2=${level(v, scale.top)} />
  <text class="tick" x="-8" y=${level(v, scale.top)} dy=".35em" text-anchor="end">${v}</text>
</g>`);
const Uprights = ({ scale, tall }) => marks(scale).map(v => html`<g key=${v}>
  <line class="grid" x1=${across(v, scale.top)} x2=${across(v, scale.top)} y1="0" y2=${tall} />
  <text class="tick" x=${across(v, scale.top)} y=${tall + 24} text-anchor="middle">${v}</text>
</g>`);

/** One line per series, named at its end, over evenly spaced categories. */
function Lines({ title, categories, series, scale, alt }) {
  const x = i => across(i, categories.length - 1), y = v => level(v, scale.top);
  return html`<figure class="chart">
    <figcaption>${title}</figcaption>
    <svg class="plot named" height=${TALL + 30} role="img" aria-label=${alt}>
      <${Levels} scale=${scale} />
      ${categories.map((c, i) => html`<text key=${c} class="tick" x=${x(i)} y=${TALL + 24} text-anchor="middle">${c}</text>`)}
      ${series.map((s, j) => html`<g key=${s.name} class=${`series s${j + 1}`}>
        ${s.values.slice(1).map((v, i) => html`<line key=${i} class="path" x1=${x(i)} y1=${y(s.values[i])} x2=${x(i + 1)} y2=${y(v)} />`)}
        ${s.values.map((v, i) => html`<circle key=${i} cx=${x(i)} cy=${y(v)} r="4.5" />`)}
        <text x="100%" dx="12" y=${y(s.values.at(-1))} dy=".35em">${s.name}</text>
      </g>`)}
    </svg>
  </figure>`;
}

/** Boxplots, each from five values: least, first quartile, median, third quartile, greatest. */
function Boxes({ title, boxes, scale, alt }) {
  const ROW = 70, tall = boxes.length * ROW, x = v => across(v, scale.top);
  return html`<figure class="chart">
    <figcaption>${title}</figcaption>
    <svg class="plot flat" height=${tall + 30} role="img" aria-label=${alt}>
      <${Uprights} scale=${scale} tall=${tall} />
      ${boxes.map(({ name, values: [least, first, median, third, greatest] }, i) => {
        const y = i * ROW + 46;
        return html`<g key=${name} class="box">
          <text x="4" y=${y - 21}>${name}</text>
          <line x1=${x(least)} x2=${x(first)} y1=${y} y2=${y} />
          <line x1=${x(third)} x2=${x(greatest)} y1=${y} y2=${y} />
          <rect x=${x(first)} width=${x(third - first)} y=${y - 13} height="26" />
          ${[[least, 7], [median, 13], [greatest, 7]].map(([v, half]) => html`<line key=${v} x1=${x(v)} x2=${x(v)} y1=${y - half} y2=${y + half} />`)}
        </g>`;
      })}
    </svg>
    <p class="axis">${scale.name}</p>
  </figure>`;
}

/** Points on two scales, with a trend line given by its two ends. */
function Scatter({ title, x, y, points, trend: [from, to], alt }) {
  return html`<figure class="chart">
    <figcaption>${title}</figcaption>
    <p class="axis up">${y.name}</p>
    <svg class="plot" height=${TALL + 30} role="img" aria-label=${alt}>
      <${Levels} scale=${y} />
      <${Uprights} scale=${x} tall=${TALL} />
      <line class="trend" x1=${across(from[0], x.top)} y1=${level(from[1], y.top)} x2=${across(to[0], x.top)} y2=${level(to[1], y.top)} />
      ${points.map(([a, b]) => html`<circle key=${a} cx=${across(a, x.top)} cy=${level(b, y.top)} r="4.5" />`)}
    </svg>
    <p class="axis">${x.name}</p>
  </figure>`;
}

/** A drawing from our own bank; its lines take the text colour, so it works in both themes. */
const Drawing = ({ viewBox, body, alt }) => html`<figure class="drawing">
  <svg viewBox=${viewBox} role="img" aria-label=${alt} dangerouslySetInnerHTML=${{ __html: body }}></svg>
</figure>`;

const KIND = { bars: Bars, table: Table, pie: Pie, lines: Lines, boxes: Boxes, scatter: Scatter, svg: Drawing };

export function Figure({ figure }) {
  if (figure.panels) return html`<div class="panels">${figure.panels.map(p => html`<${Figure} key=${p.title} figure=${p} />`)}${figure.note && html`<${Inline} as="p" class="note" text=${figure.note} />`}</div>`;
  return html`<${KIND[figure.kind]} ...${figure} />`;
}
