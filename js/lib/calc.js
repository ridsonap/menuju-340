// The on-screen calculator of the Quantitative sections: order of operations, parentheses, one
// memory and an eight-digit display (ETS, Guidelines to Using the On-screen Calculator).

const DIGITS = 8, LARGEST = 99_999_999, SMALLEST = 1e-7;

// frames: one list of [value, operator, value, operator] per open parenthesis.
export const newCalc = () => ({ frames: [[]], x: 0, typed: null, waiting: false, display: '0', memory: 0 });

function format(x) {
  if (!(Math.abs(x) <= LARGEST)) return 'ERROR'; // also catches NaN
  if (Math.abs(x) < SMALLEST) return '0';
  const text = x.toFixed(DIGITS - String(Math.trunc(Math.abs(x))).length);
  return text.includes('.') ? text.replace(/\.?0+$/, '') : text;
}

function evaluate(frame, last) {
  const [first, ...rest] = [...frame, last];
  let sum = 0, product = first;
  for (let i = 0; i < rest.length; i += 2) {
    const [op, b] = [rest[i], rest[i + 1]];
    if (op === '*') product *= b;
    else if (op === '/') product /= b;
    else { sum += product; product = op === '-' ? -b : b; }
  }
  return sum + product;
}

function type(typed, key) {
  const text = typed ?? '0';
  if (key === '.') return text.includes('.') ? text : `${text}.`;
  if (text === '0') return key;
  return text.replace(/\D/g, '').length < DIGITS ? text + key : text;
}

export function press(calc, key) {
  const { frames, x, typed, waiting, memory } = calc, frame = frames.at(-1);
  if (key === 'C') return { ...newCalc(), memory };
  if (calc.display === 'ERROR') return calc;

  const enter = text => ({ ...calc, typed: text, x: Number(text), waiting: false, display: text });
  const show = (value, change) => ({ ...calc, typed: null, x: value, waiting: false, display: format(value), ...change });

  if (/^[\d.]$/.test(key)) return enter(type(typed, key));
  switch (key) {
    case '+': case '-': case '*': case '/':
      return { ...calc, typed: null, waiting: true, frames: [...frames.slice(0, -1), waiting ? [...frame.slice(0, -1), key] : [...frame, x, key]] };
    case '(': return show(0, { frames: [...frames, []] });
    case ')': return frames.length > 1 ? show(evaluate(frame, x), { frames: frames.slice(0, -1) }) : calc;
    case '=': return show(frames.reduceRight((value, open) => evaluate(open, value), x), { frames: [[]] });
    case 'sqrt': return show(Math.sqrt(x));
    case 'neg':
      if (!x) return calc;
      return typed == null ? show(-x) : enter(typed[0] === '-' ? typed.slice(1) : `-${typed}`);
    case 'CE': return show(0);
    case 'MR': return show(memory);
    case 'MC': return { ...calc, memory: 0 };
    case 'M+': return { ...calc, typed: null, memory: memory + x };
    default: return calc;
  }
}
