import { h } from 'preact';
import htm from 'htm';
import { inline, rich } from '../lib/rich.js';

export const html = htm.bind(h);

/** Bank text as paragraphs, or inside another element. The bank is our own and rich() escapes it. */
export const Rich = ({ text, as = 'div', ...rest }) => h(as, { ...rest, dangerouslySetInnerHTML: { __html: rich(text) } });
export const Inline = ({ text, as = 'span', ...rest }) => h(as, { ...rest, dangerouslySetInnerHTML: { __html: inline(text) } });

export const letter = i => String.fromCharCode(65 + i);
