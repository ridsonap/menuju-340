import assert from 'node:assert/strict';
import test from 'node:test';
import { mathml, plain, rich, sentences } from '../js/lib/rich.js';

const count = (s, part) => s.split(part).length - 1;

test('markup in the text cannot become HTML', () => {
  assert.equal(rich('<script>alert("x")</script> & more'), '<p>&lt;script&gt;alert("x")&lt;/script&gt; &amp; more</p>');
  assert.ok(!mathml('a < b').includes('<mo><</mo>'));
});

test('blank lines separate paragraphs', () => {
  assert.equal(rich('One.\n\nTwo.'), '<p>One.</p><p>Two.</p>');
});

test('stars mark italics and bold, and a lone star stays a star', () => {
  assert.equal(rich('the *Iliad* and **this claim**'), '<p>the <i>Iliad</i> and <b>this claim</b></p>');
  assert.equal(rich('5 * 3'), '<p>5 * 3</p>');
});

test('dollar amounts are plain text', () => {
  assert.equal(rich('It cost $4,500 or $30.'), '<p>It cost $4,500 or $30.</p>');
});

test('blanks are announced by number', () => {
  const html = rich('Though [[1]], the plan was [[2]].');
  assert.equal(count(html, 'class="blank"'), 2);
  assert.ok(html.includes('blank 2'));
  assert.equal(plain('Though [[1]], the plan was [[2]].'), 'Though (1) ____, the plan was (2) ____.');
});

test('a fraction drops the parentheses that only group it', () => {
  const m = mathml('(x+1)/(x-2)');
  assert.equal(count(m, '<mfrac>'), 1);
  assert.ok(!m.includes('('), m);
});

test('parentheses that are not grouping a fraction or an exponent stay', () => {
  assert.ok(mathml('3(x+1)').includes('('));
  const m = mathml('(x+1)(x-2)/5');
  assert.ok(m.includes('(') && count(m, '<mfrac>') === 1, m);
});

test('exponents, indices and roots nest', () => {
  assert.equal(mathml('x^2'), '<math><msup><mi>x</mi><mn>2</mn></msup></math>');
  assert.equal(mathml('x_1'), '<math><msub><mi>x</mi><mn>1</mn></msub></math>');
  assert.equal(mathml('x_1^2'), '<math><msubsup><mi>x</mi><mn>1</mn><mn>2</mn></msubsup></math>');
  assert.equal(mathml('sqrt(50)'), '<math><msqrt><mn>50</mn></msqrt></math>');
  assert.ok(mathml('2^(-3)').includes('<msup><mn>2</mn><mrow><mo>−</mo><mn>3</mn></mrow></msup>'));
  assert.ok(mathml('x^(2n)').includes('<mrow><mi>x</mi>') === false);
  assert.ok(mathml('(x^2+1)/sqrt(x)').includes('<msqrt><mi>x</mi></msqrt>'));
});

test('an exponent belongs to the last factor and a fraction binds tighter than a sum', () => {
  assert.equal(mathml('3x^2'), '<math><mn>3</mn><msup><mi>x</mi><mn>2</mn></msup></math>');
  assert.equal(mathml('1/2+x'), '<math><mfrac><mn>1</mn><mn>2</mn></mfrac><mo>+</mo><mi>x</mi></math>');
});

test('comparison signs, products and names come out as symbols', () => {
  for (const [src, sign] of [['x >= 2', '≥'], ['x <= 2', '≤'], ['x != 2', '≠'], ['2 * 3', '×'], ['a . b', '⋅'], ['pi r', 'π'], ['90 deg', '°'], ['x - 1', '−'], ['a -: b', '÷'], ['+-3', '±']]) {
    assert.ok(mathml(src).includes(sign), `${src} -> ${mathml(src)}`);
  }
});

test('absolute values and decimals', () => {
  const m = mathml('|x-3| < 0.05');
  assert.equal(count(m, '<mo>|</mo>'), 2);
  assert.ok(m.includes('<mn>0.05</mn>'));
  assert.ok(mathml('1,200').includes('<mn>1,200</mn>'));
});

test('words inside math are upright text', () => {
  assert.ok(mathml('"area of" ABC').includes('<mtext>area of</mtext>'));
  assert.ok(mathml('AB').includes('<mi>A</mi><mi>B</mi>'));
});

test('broken math is an error, not silently wrong output', () => {
  for (const src of ['(x+1', 'x+1)', '1/', 'x^', 'sqrt', '|x', '"open']) assert.throws(() => mathml(src), src);
  assert.throws(() => rich('an `open formula'));
});

test('plain text reads formulas for prompts and screen readers', () => {
  assert.equal(plain('If `x^2 >= 4`, then *n* is **odd**.'), 'If x^2 >= 4, then n is odd.');
});

test('sentence marks split a passage and never show', () => {
  const t = 'First one.¦ Second one.\n\nThird one.';
  assert.deepEqual(sentences(t), ['First one.', 'Second one.', 'Third one.']);
  assert.ok(!rich(t).includes('¦'));
});
