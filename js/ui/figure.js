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

/** A drawing from our own bank; its lines take the text colour, so it works in both themes. */
const Drawing = ({ viewBox, body, alt }) => html`<figure class="drawing">
  <svg viewBox=${viewBox} role="img" aria-label=${alt} dangerouslySetInnerHTML=${{ __html: body }}></svg>
</figure>`;

const KIND = { bars: Bars, table: Table, pie: Pie, svg: Drawing };

export function Figure({ figure }) {
  if (figure.panels) return html`<div class="panels">${figure.panels.map(p => html`<${Figure} key=${p.title} figure=${p} />`)}${figure.note && html`<${Inline} as="p" class="note" text=${figure.note} />`}</div>`;
  return html`<${KIND[figure.kind]} ...${figure} />`;
}
