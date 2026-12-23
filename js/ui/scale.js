// The 130 to 170 scale, drawn as the No. 2 pencil of paper tests: its sharpened end is the part
// that only the hard second section reaches.
import { html } from './html.js';

export const NAME = { v: 'Verbal', q: 'Quant' };
const place = score => `${(score - 130) * 2.5}%`;
const between = ({ lo, hi }) => `left:${place(lo)};width:${(hi - lo) * 2.5}%`;

function Span({ measure, estimate }) {
  if (!estimate) return html`<div class=${`span ${measure}`}><span class="label">${NAME[measure]} belum diukur</span></div>`;
  const { scaled, lo, hi } = estimate, at = place(scaled);
  return html`<div class=${`span ${measure}`}>
    <span class="label" style=${`left:${at};transform:translateX(-${at})`}>${NAME[measure]} <b>${scaled}</b> <small>antara ${lo} dan ${hi}</small></span>
    <span class="range" style=${between(estimate)}></span><span class="dot" style=${`left:${at}`}></span>
  </div>`;
}

export function Pencil({ v, q }) {
  return html`<figure class="scale">
    <${Span} measure="v" estimate=${v} />
    <div class="pencil" aria-hidden="true"><i class="rubber"></i><i class="metal"></i><i class="barrel"></i><i class="wood"></i><i class="tip"></i></div>
    <div class="numbers" aria-hidden="true">${[130, 140, 150, 160, 170].map(n => html`<span key=${n} style=${`left:${place(n)}`}>${n}</span>`)}</div>
    <${Span} measure="q" estimate=${q} />
    <figcaption>Bagian yang runcing, 160 sampai 170, hanya terbuka lewat Section 2 yang sulit. Syaratnya kira-kira 8 dari 12 benar di Section 1.</figcaption>
  </figure>`;
}

export function Track({ estimate }) {
  if (!estimate) return html`<span class="muted">tidak dijawab</span>`;
  return html`<span class="track" aria-hidden="true"><i class="range" style=${between(estimate)}></i><i class="dot" style=${`left:${place(estimate.scaled)}`}></i></span><b>${estimate.scaled}</b>`;
}
