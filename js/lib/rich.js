// Turns the light markup used in the question bank into safe HTML.
//   `x^2/3`   math (see mathml)        *word*   italic        **words**   bold
//   [[2]]     second blank             blank line = paragraph  ¦ = sentence boundary

const escape = s => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

/* ---- math: a small ASCIIMath-like language, rendered as MathML ---- */

const SYMBOL = { '<=': '≤', '>=': '≥', '!=': '≠', '-:': '÷', '+-': '±', '-': '−', '*': '×', '.': '⋅' };
const TOKEN = /\s*(?:("[^"]*")|(\d{1,3}(?:,\d{3})+(?:\.\d+)?|\d+(?:\.\d+)?|\.\d+)|(sqrt|pi|deg)|([A-Za-z])|(<=|>=|!=|-:|\+-|[^\s"]))/y;

function tokenize(src) {
  const out = [];
  TOKEN.lastIndex = 0;
  while (TOKEN.lastIndex < src.trimEnd().length) {
    const m = TOKEN.exec(src);
    if (!m) throw new Error(`Cannot read math: ${src}`);
    const [, text, number, name, letter, sign] = m;
    out.push(text ? { text: text.slice(1, -1) } : number ? { number } : name ? { name } : letter ? { letter } : { sign });
  }
  return out;
}

export function mathml(src) {
  const tokens = tokenize(src);
  let at = 0;
  const fail = why => { throw new Error(`${why} in math: ${src}`); };
  const next = sign => tokens[at]?.sign === sign;
  const row = parts => (parts.length === 1 ? parts[0] : `<mrow>${parts.join('')}</mrow>`);
  const bare = node => (node.inner ? row(node.inner) : node.html);

  // An atom is { html } or, for a parenthesised group, also { inner } so that a
  // fraction, root or exponent can drop parentheses that only do the grouping.
  function atom() {
    const t = tokens[at++];
    if (!t) fail('Something is missing at the end');
    if (t.number) return { html: `<mn>${t.number}</mn>` };
    if (t.letter) return { html: `<mi>${t.letter}</mi>` };
    if ('text' in t) return { html: `<mtext>${escape(t.text)}</mtext>` };
    if (t.name === 'pi') return { html: '<mi>π</mi>' };
    if (t.name === 'deg') return { html: '<mo>°</mo>' };
    if (t.name === 'sqrt') return next('(') ? { html: `<msqrt>${atom().inner.join('')}</msqrt>` } : fail('sqrt needs parentheses');
    if (t.sign === '(') {
      const inner = list(')');
      return { inner, html: `<mrow><mo>(</mo>${inner.join('')}<mo>)</mo></mrow>` };
    }
    if (t.sign === '|') return { html: `<mrow><mo>|</mo>${list('|').join('')}<mo>|</mo></mrow>` };
    if (')^_/'.includes(t.sign)) fail(`Unexpected ${t.sign}`);
    return { html: `<mo>${escape(SYMBOL[t.sign] ?? t.sign)}</mo>`, operator: true };
  }

  function scripted() {
    const base = atom();
    let sub, sup;
    if (next('_')) { at++; sub = bare(operand()); }
    if (next('^')) { at++; sup = bare(operand()); }
    if (sub && sup) return { html: `<msubsup>${base.html}${sub}${sup}</msubsup>` };
    if (sub) return { html: `<msub>${base.html}${sub}</msub>` };
    if (sup) return { html: `<msup>${base.html}${sup}</msup>` };
    return base;
  }

  function operand(read = atom) {
    const node = read();
    return node.operator ? fail('An operator stands where a value belongs') : node;
  }

  function list(end) {
    const parts = [];
    while (at < tokens.length && !(end && next(end))) {
      let node = scripted();
      while (next('/')) {
        at++;
        node = { html: `<mfrac>${bare(node)}${bare(operand(scripted))}</mfrac>` };
      }
      parts.push(node.html);
    }
    if (end) at < tokens.length ? at++ : fail(`Missing ${end}`);
    return parts;
  }

  return `<math>${list().join('')}</math>`;
}

/* ---- text ---- */

const BLANK = /\[\[(\d)\]\]/g;
const ROMAN = ['i', 'ii', 'iii'];

function pieces(text) {
  const parts = text.split('`');
  if (parts.length % 2 === 0) throw new Error(`Unclosed formula: ${text}`);
  return parts;
}

/** Markup inside one paragraph, without the surrounding <p>. */
export function inline(text) {
  const several = (text.match(BLANK) ?? []).length > 1;
  return pieces(text.replaceAll('¦', '')).map((part, i) => (i % 2 ? mathml(part) : escape(part)
    .replace(/\*\*(.+?)\*\*/g, '<b>$1</b>')
    .replace(/\*(\S(?:[^*]*\S)?)\*/g, '<i>$1</i>')
    .replace(BLANK, (_, n) => `<span class="blank">${several ? `<small>(${ROMAN[n - 1]})</small>` : ''}<span class="sr">blank ${n}</span></span>`)
  )).join('');
}

export const rich = text => text.split('\n\n').map(p => `<p>${inline(p)}</p>`).join('');

/** The same text without markup, for prompts and labels. */
export function plain(text) {
  const several = (text.match(BLANK) ?? []).length > 1;
  return pieces(text.replaceAll('¦', '')).map((part, i) => (i % 2 ? part : part
    .replace(/\*\*(.+?)\*\*/g, '$1')
    .replace(/\*(\S(?:[^*]*\S)?)\*/g, '$1')
    .replace(BLANK, (_, n) => (several ? `(${n}) ____` : '____'))
  )).join('');
}

export const sentences = text => text.split('\n\n').flatMap(p => p.split('¦')).map(s => s.trim());
