import { useLayoutEffect, useRef, useState } from 'preact/hooks';
import { newCalc, press } from '../lib/calc.js';
import { html } from './html.js';

// [key, what it shows, what it is called]
const KEYS = [
  ['MR', 'MR', 'Memory recall'], ['MC', 'MC', 'Memory clear'], ['M+', 'M+', 'Memory sum'], ['(', '('], [')', ')'],
  ['7', '7'], ['8', '8'], ['9', '9'], ['/', '÷', 'Divide'], ['C', 'C', 'Clear'],
  ['4', '4'], ['5', '5'], ['6', '6'], ['*', '×', 'Multiply'], ['CE', 'CE', 'Clear entry'],
  ['1', '1'], ['2', '2'], ['3', '3'], ['-', '−', 'Subtract'], ['sqrt', '√', 'Square root'],
  ['neg', '±', 'Change sign'], ['0', '0'], ['.', '.', 'Decimal point'], ['+', '+', 'Add'], ['=', '=', 'Equals'],
];
const TYPED = { Enter: '=', x: '*', X: '*', Backspace: 'CE', Delete: 'C' };

/** onTransfer is only given for a question with a single answer box. */
export function Calculator({ onClose, onTransfer }) {
  const [calc, setCalc] = useState(newCalc), box = useRef(null);
  // Before the next key press, which would otherwise land on the button that opened this.
  useLayoutEffect(() => box.current.focus(), []);
  function type(e) {
    if (e.ctrlKey || e.metaKey || e.altKey) return;
    if (e.key === 'Escape') { onClose(); return; }
    const key = TYPED[e.key] ?? e.key;
    // Enter and Space on a focused button already press that button.
    if (e.target !== box.current && (e.key === 'Enter' || e.key === ' ')) return;
    if (!KEYS.some(k => k[0] === key)) return;
    e.preventDefault();
    setCalc(c => press(c, key));
  }
  return html`<section class="calculator" aria-label="Calculator" tabindex="-1" ref=${box} onKeyDown=${type}>
    <div class="calc-top"><h2>Calculator</h2><button type="button" class="plain" onClick=${onClose}>Close</button></div>
    <output class="display"><span class="memory">${calc.memory ? 'M' : ''}</span>${calc.display}</output>
    <div class="keys">${KEYS.map(([key, face, name]) => html`<button key=${key} type="button" class=${/^[\d.]$/.test(key) ? 'digit' : ''} aria-label=${name} onClick=${() => setCalc(c => press(c, key))}>${face}</button>`)}</div>
    <button type="button" class="transfer" disabled=${!onTransfer || calc.display === 'ERROR'} onClick=${() => onTransfer(calc.display)}>Transfer display</button>
  </section>`;
}
