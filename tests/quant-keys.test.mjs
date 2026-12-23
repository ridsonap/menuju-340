// Every quantitative answer, worked out again from the wording by search or arithmetic, without
// looking at the key or the explanation in the bank.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import { KINDS, kindOf } from '../js/lib/kinds.js';
import { grade } from '../js/lib/score.js';

const read = name => JSON.parse(readFileSync(new URL(`../bank/${name}.json`, import.meta.url), 'utf8'));

/* ---- helpers ---- */
const range = (a, b) => Array.from({ length: b - a + 1 }, (_, i) => a + i);
const sum = list => list.reduce((a, b) => a + b, 0);
const mean = list => sum(list) / list.length;
const near = (a, b) => Math.abs(a - b) < 1e-9 * Math.max(1, Math.abs(a), Math.abs(b));
const gcd = (a, b) => (b ? gcd(b, a % b) : a);
const divisors = n => range(1, n).filter(d => n % d === 0);
const isPrime = n => divisors(n).length === 2;
const variance = list => mean(list.map(x => (x - mean(list)) ** 2));
const digits = n => new Set(String(n)).size;
const factorial = n => (n < 2 ? 1 : n * factorial(n - 1));
const choose = (n, k) => (k < 0 || k > n ? 0 : factorial(n) / factorial(k) / factorial(n - k));
const median = list => { const s = [...list].sort((a, b) => a - b), half = s.length / 2; return Number.isInteger(half) ? (s[half - 1] + s[half]) / 2 : s[Math.floor(half)]; };
/** Third quartile minus first, each the median of its half of the list, as in the ETS Math Review. */
const quartileRange = list => { const s = [...list].sort((a, b) => a - b), half = Math.floor(s.length / 2); return median(s.slice(-half)) - median(s.slice(0, half)); };
const orders = list => (list.length ? list.flatMap((x, i) => orders(list.toSpliced(i, 1)).map(rest => x + rest)) : ['']);
function subsets(list, k) {
  if (!k) return [[]];
  return list.flatMap((x, i) => subsets(list.slice(i + 1), k - 1).map(rest => [x, ...rest]));
}

/** The comparison that holds in every case: 'A', 'B', 'C', or 'D' when the cases disagree. */
function compare(cases) {
  const signs = new Set(cases.map(([a, b]) => (near(a, b) ? 'C' : a > b ? 'A' : 'B')));
  assert.ok(cases.length, 'no case satisfies the conditions');
  return signs.size === 1 ? [...signs][0] : 'D';
}
/** Choices as numbers: '`-3`', '$45', '56%', '2,296', '`36 pi - 27 sqrt(3)`'. */
function numeric(choice) {
  const js = choice.replace(/[`$%,]/g, '').replace(/(\d|\))\s*(?=pi|sqrt|\()/g, '$1*').replace(/sqrt/g, 'Math.sqrt').replace(/pi/g, 'Math.PI').replace(/\^/g, '**');
  return Function(`return (${js})`)();
}
/** Share of a normal distribution between two z values, by adding up thin slices. */
const normal = (from, to) => sum(range(0, 9999).map(i => { const z = from + (i + 0.5) * (to - from) / 10000; return Math.exp(-z * z / 2); })) * (to - from) / 10000 / Math.sqrt(2 * Math.PI);
/** The z value with this share of a normal distribution below it. */
function normalScore(share) {
  let [low, high] = [-8, 8];
  for (let i = 0; i < 40; i++) { const z = (low + high) / 2; if (normal(-8, z) < share) low = z; else high = z; }
  return low;
}
/** The rule that decides a statement; a statement without a rule is an error, not a "no". */
function rule(statement, rules) {
  const found = rules.find(([pattern]) => pattern.test(statement));
  assert.ok(found, `no rule for: ${statement}`);
  return found[1];
}
const slices = (q, bank) => Object.fromEntries(bank.figures[q.figure].panels.find(p => p.slices).slices.map(s => [s.name, s.value / 100]));
const table = (q, bank) => Object.fromEntries((bank.figures[q.figure].panels ?? [bank.figures[q.figure]]).flatMap(f => (f.series ?? []).map(s => [s.name, s.values])));

/* ---- answers, by question id ----
   A letter for comparisons; a number for one answer or numeric entry; [num, den] for a fraction;
   { every } and { index } test the choices themselves. */
const ANSWERS = {
  'a-q1-01': () => compare([[(-2) ** 10 + (-2) ** 11, 0]]),
  'a-q1-02': () => compare(range(-50, 50).filter(x => Math.abs(x - 2) === 5).map(x => [x, 4])),
  'a-q1-03': () => compare([1, 7, 40].map(p => [Math.PI * (p / 2 / Math.PI) ** 2, (p / 4) ** 2])),
  'a-q1-04': () => compare(subsets(range(1, 44), 4).filter(s => { const e = 50 - sum(s); return e > s[3]; }).map(s => [50 - sum(s), 41])),
  'a-q1-05': () => ({ every: c => range(1, 5000).filter(n => n * n % 72 === 0).every(n => n % c === 0) }),
  'a-q1-06': (q, b) => { const t = Object.values(table(q, b)), at = i => sum(t.map(v => v[i])); return (at(3) / at(0) - 1) * 100; },
  'a-q1-07': (q, b) => { const t = table(q, b); return [t.Science[2], t.Science[2] + t.History[2] + t.Art[2]]; },
  'a-q1-08': (q, b) => { const { Art } = table(q, b); return { closest: (Art[3] * 15 / (Art[2] * 12) - 1) * 100 }; },
  'a-q1-09': () => range(-20, 20).find(x => near(3 ** (x + 2) - 3 ** x, 72)),
  'a-q1-10': () => range(0, 59).find(w => near(60 * 0.2 / (60 - w), 0.25)),
  'a-q1-11': () => 24 / Math.hypot(3, 4),
  'a-q1-12': () => { const box = [...'RRRRBBBBBB'].map((c, i) => c + i), pairs = subsets(box, 2); return [pairs.filter(([a, b]) => a[0] !== b[0]).length, pairs.length]; },

  'a-q2h-01': () => compare([[2, 3], [3, 2], [5, 7], [2, 11]].map(([p, q]) => [divisors(p ** 3 * q).length, divisors(p * p * q * q).length])),
  'a-q2h-02': () => compare(range(1, 30).flatMap(b => range(b + 1, 31).map(a => [a / b + b / a, 2]))),
  'a-q2h-03': () => compare(range(1, 179).map(deg => [6 * 8 / 2 * Math.sin(deg * Math.PI / 180), 25])),
  'a-q2h-04': () => compare([[1, 2, 3, 9], [-4, 0, 0, 7], [2.5, 8, 1, 30]].map(s => [variance(s), variance(s.map(x => 10 - x))])),
  'a-q2h-05': () => compare(range(0, 20).filter(both => 25 + 20 - both <= 40).map(both => [both, 10])),
  'a-q2h-06': () => { const r = new Set(range(1, 600).filter(n => n % 12 === 7).map(n => (n * n + n) % 12)); assert.equal(r.size, 1); return [...r][0]; },
  'a-q2h-07': () => (1 - 2 / 6 - 2 / 9) * 9,
  'a-q2h-08': () => { const side = 2 * 6 * Math.sin(Math.PI / 3); return Math.PI * 36 - Math.sqrt(3) / 4 * side ** 2; },
  'a-q2h-09': () => range(1000, 9999).filter(n => n % 2 === 0 && digits(n) === 4).length,
  'a-q2h-10': () => { const x = (5 + Math.sqrt(21)) / 2; assert.ok(near(x + 1 / x, 5)); return (x - 1 / x) ** 2; },
  'a-q2h-11': () => ({ every: k => k * k - 36 > 0 }),
  'a-q2h-12': () => ({ index: c => { const [, a, sign, b, r] = /(\d)x ([+-]) (\d)y = (-?\d+)/.exec(c); return [-8, 0, 4, 12].every(x => { const y = (Number(r) - a * x) / (sign === '-' ? -b : b); return near(Math.hypot(x - 1, y - 2), Math.hypot(x - 7, y - 10)); }); } }),
  'a-q2h-13': () => Math.max(...range(1, 9).flatMap(low => subsets(range(low + 1, 11), 2).flatMap(([x, y]) => subsets(range(13, low + 19), 2).map(([u, v]) => mean([low, x, y, 12, u, v, low + 20]))))),
  'a-q2h-14': () => range(0, 100).find(x => near(160 * (1 - x / 100), 120)),
  'a-q2h-15': () => ({ every: p => { const c = p - 16; return c > 0 && c < 16 && c + 5 > 11 && c + 11 > 5; } }),

  'a-q2m-01': () => compare([[0.25 * 84, 0.84 * 25]]),
  'a-q2m-02': () => compare(range(-50, 50).filter(x => 2 * x + 3 === 11).map(x => [x * x, 15])),
  'a-q2m-03': () => compare([[3, 7], [10, 10], [1, 50]].map(([l, w]) => [l * 1.1 * w * 0.9, l * w])),
  'a-q2m-04': () => compare([[range(1, 20).filter(isPrime).length, range(1, 20).filter(n => n % 3 === 0).length]]),
  'a-q2m-05': () => compare([0.5, 1, 2, 3, 10].map(x => [x * x, 2 * x])),
  'a-q2m-06': () => 15 + 15 / 5 * 2,
  'a-q2m-07': () => range(0, 100).find(k => near(4 + 1.5 * k, 25)),
  'a-q2m-08': () => range(3, 30).find(n => (n - 2) * 180 === 1260),
  'a-q2m-09': () => 6 * 12 - 5 * 10,
  'a-q2m-10': () => range(1, 400).find(s => near(s * 1.2, 240)),
  'a-q2m-11': () => ({ every: n => n % 4 === 0 && n % 6 === 0 }),
  'a-q2m-12': () => range(-50, 50).find(x => 5 - 2 * x <= 11),
  'a-q2m-13': () => 2 ** 2 * 0.5 * 100,
  'a-q2m-14': () => range(0, 15).find(both => 18 + 15 - both + 4 === 30),
  'a-q2m-15': () => ({ every: x => x * x - x - 12 === 0 }),

  'b-q1-01': () => compare([[Math.max(...divisors(1001).filter(isPrime)), 11]]),
  'b-q1-02': () => { const some = [1.01, 1.5, 2, 3, 40]; return compare(some.flatMap(x => some.map(y => [x * y, x + y]))); },
  'b-q1-03': () => { const s = deg => Math.sin(deg * Math.PI / 180); return compare([1, 5].map(k => [k * s(180 - 40 - 70), k * s(70)])); },
  'b-q1-04': () => compare([[range(0, 15).filter(n => n.toString(2).replace(/0/g, '').length === 2).length / 16, 1 / 2]]),
  'b-q1-05': () => ({ every: n => range(1, 100).some(i => i * i === n) && range(1, 100).some(i => i ** 3 === n) }),
  'b-q1-06': (q, b) => (slices(q, b).Showers - slices(q, b).Leaks) * table(q, b).Total[4],
  'b-q1-07': (q, b) => { const all = table(q, b).Total[4], leaks = all * slices(q, b).Leaks / 2; return { closest: leaks / (all - leaks) * 100 }; },
  'b-q1-08': (q, b) => { const { Total } = table(q, b); return { every: year => Total[year - 2020] / Total[year - 2021] > 1.05 + 1e-12 }; },
  'b-q1-09': () => range(-50, 50).find(x => x * x - (7 - x) ** 2 === 21),
  'b-q1-10': () => range(1, 1000).map(i => i / 100).find(h => near(80 * h, 60 * (h + 0.5))),
  'b-q1-11': () => Math.hypot(3, 4, 12),
  'b-q1-12': () => subsets([...'WWWWWMMMM'], 3).filter(c => new Set(c).size === 2).length,

  'b-q2m-01': () => compare([[3 / 7, 4 / 9]]),
  'b-q2m-02': () => compare([-0.01, -0.5, -1, -7, -100].map(x => [x * x - x, 0])),
  'b-q2m-03': () => compare(range(1, 179).filter(a => near(a + 1.5 * a + 2 * a, 180)).map(a => [2 * a, 80])),
  'b-q2m-04': () => compare([[[3, 7, 7, 9, 14][2], mean([3, 7, 7, 9, 14])]]),
  'b-q2m-05': () => compare(range(1, 70).map(n => [n % 5, n % 7])),
  'b-q2m-06': () => 180 / 2.5 * 4,
  'b-q2m-07': () => (x => 3 * x * x - 2 * x)(-2),
  'b-q2m-08': () => { const w = range(1, 34).find(x => 2 * (x + x + 5) === 34); return w * (w + 5); },
  'b-q2m-09': () => 1 - 5 / (5 + 3 + 4),
  'b-q2m-10': () => range(1, 216).find(n => n % 12 === 0 && n % 18 === 0) - gcd(12, 18),
  'b-q2m-11': () => ({ every: v => v === 6 ** 4 }),
  'b-q2m-12': () => range(1, 87).find(n => n % 2 === 1 && n + n + 2 + n + 4 === 87),
  'b-q2m-13': () => 5 + (0 - 3) * (-2 / 3),
  'b-q2m-14': () => (5 * 14 - 3 * 10) / 2,
  'b-q2m-15': () => ({ every: x => Math.abs(x - 3) <= 4 }),

  'b-q2h-01': () => compare([[Number(7n ** 50n % 10n), 7]]),
  'b-q2h-02': () => compare(range(-300, 300).filter(Boolean).map(i => i / 100).filter(x => near(x * x + (4 / x) ** 2, 8)).map(x => [x, 4 / x])),
  'b-q2h-03': () => compare([1, 4].map(r => [(r * Math.SQRT2) ** 2 / (2 * r) ** 2, 3 / 5])),
  'b-q2h-04': () => compare([[normal(-1, 0), normal(0.5, 1.5)]]),
  'b-q2h-05': () => compare(range(1, 60).flatMap(m => range(1, 60).filter(n => n !== m && gcd(m, n) === 6).map(n => [m * n / 6, 36]))),
  'b-q2h-06': () => sum([...String(10n ** 25n - 7n)].map(Number)),
  'b-q2h-07': () => range(2, 50).reduce(t => 1 / (1 - t), 2),
  'b-q2h-08': () => 4 * Math.PI * (Math.hypot(6, 6, 6) / 2) ** 2,
  'b-q2h-09': () => orders([...'ABcde']).filter(o => Math.abs(o.indexOf('A') - o.indexOf('B')) > 1).length,
  'b-q2h-10': () => range(-1000, 1000).filter(n => n !== 3 && Number.isInteger((n + 15) / (n - 3))).length,
  'b-q2h-11': () => ({ index: c => {
    const js = Function('x', 'y', `return ${c.replace(/`/g, '').replace(/xy/g, 'x*y').replace(/\^/g, '**').replace(/\b([xy])\*\*/g, '($1)**')}`);
    return [[-3, -2], [-0.5, -0.2], [-2, -0.5], [-90, -1]].every(([x, y]) => js(x, y));
  } }),
  'b-q2h-12': () => ({ index: c => { const [x, y] = c.match(/-?\d+/g).map(Number); return (x - 2) ** 2 + (y + 1) ** 2 === (5 - 2) ** 2 + (3 + 1) ** 2; } }),
  'b-q2h-13': () => { for (const total of range(2, 100)) for (const old of range(1, total - 1)) if (near((24 * (total - old) + 45 * old) / total, 36)) return old / total; },
  'b-q2h-14': () => range(1, 999).filter(n => n % 4 && n % 6).length,
  'b-q2h-15': () => ({ every: n => { const list = [4, 9, 11, 15, n].sort((a, b) => a - b); return near(list[2], mean(list)); } }),

  'dq-qc-01': () => compare([[range(15, 60).length, 45]]),
  'dq-qc-02': () => compare([[1, -1], [5, -0.1], [0.3, -8]].map(([a, b]) => [(a + b) ** 2, a * a + b * b])),
  'dq-qc-03': () => compare(range(-20, 20).filter(x => x * x === 16).flatMap(x => range(-20, 20).filter(y => y ** 3 === 64).map(y => [x, y]))),
  'dq-qc-04': () => compare([[Math.PI * (Math.hypot(5, 12) / 2) ** 2, 40 * Math.PI]]),
  'dq-qc-05': () => compare([[subsets(range(1, 10), 3).length, subsets(range(1, 10), 7).length]]),
  'dq-qc-06': () => compare(range(4, 400).filter(isPrime).map(p => [p * p % 12, 1])),
  'dq-qc-07': () => compare(range(1, 99).map(i => i / 100).map(x => [1 / (1 + x), 1 - x])),
  'dq-qc-08': () => compare([[Math.sqrt((12 / 3) ** 2 - (12 / 6) ** 2), Math.hypot(10 / 4, 10 / 4)]]),
  'dq-qc-09': () => compare([range(1, 10), [0, 0, 0, 0, 0, 0, 0, 0, 0, 1], [-5, 2, 2, 8, 90, 3, 3, 1, 0, 7]].map(l => [variance(l), variance([...l, mean(l)])])),
  'dq-qc-10': () => compare([[3.1, 4.1], [4.9, 5.9], [4, 5]].map(([x, y]) => [x * y, 20])),
  'dq-qc-11': () => compare(range(0, 100).filter(x => near(1.25 * (1 - x / 100), 1)).map(x => [x, 25])),
  'dq-qc-12': () => compare([-0.01, -0.5, -1, -3, -200].map(m => [2 - 3 / m, 2])),
  'dq-qc-13': () => compare(range(0, 50).map(i => i / 100).filter(both => 0.6 + 0.5 - both <= 1 + 1e-12).map(both => [both, 0.3])),
  'dq-qc-14': () => { const d = Math.sqrt(49 - 20), [r, s] = [(7 + d) / 2, (7 - d) / 2]; return compare([[1 / r + 1 / s, 7 / 5]]); },
  'dq-mc-01': () => range(1, 200).find(x => near(0.4 * x, 0.3 * 60)),
  'dq-mc-02': () => range(-20, 20).find(b => near(2 ** (11 - b), 8 ** (b + 1))),
  'dq-mc-03': () => 16 * ((4 + 6) / 4) ** 2 - 16,
  'dq-mc-04': () => { const all = subsets([...'DDDGGGGGGG'], 3); return all.filter(s => s.includes('D')).length / all.length; },
  'dq-mc-05': () => range(-100, 100).filter(x => x * x - 9 * x + 14 < 0).length,
  'dq-mc-06': () => 2 * 5 / (5 / 12 + 5 / 36),
  'dq-mc-07': () => range(1, 50).find(k => Math.abs(8 * k - 0 * 3) / 2 === 24),
  'dq-mc-08': () => range(1, 100).find(n => near((20 * n + 35) / (n + 1), 21)),
  'dq-mc-09': () => range(1, 1000).find(n => Number.isInteger(Math.sqrt(60 * n))),
  'dq-mc-10': () => range(-30, 30).filter(k => k !== 2).find(k => near((k + 3) / (k - 2), 6)),
  'dq-ma-01': () => ({ index: c => {
    const js = Function('p', 'q', `return ${c.replace(/`/g, '').replace(/pq/g, 'p*q').replace(/\^/g, '**')}`), odd = range(3, 60).filter(isPrime);
    return odd.every(a => odd.every(b => a === b || js(a, b) % 2 === 0));
  } }),
  'dq-ma-02': () => ({ every: x => Math.abs(2 * x - 5) > 7 }),
  'dq-ma-03': () => ({ every: c => { const [x, y, z] = [6, 8, c].sort((a, b) => a - b); return x + y > z && near(x * x + y * y, z * z); } }),
  'dq-ma-04': () => { const tops = new Set(subsets(range(1, 8), 2).flatMap(([a, b]) => range(10, 40).map(c => [c, 50 - a - b - 9 - c])).filter(([c, d]) => d > c).map(([, d]) => d)); return { every: d => tops.has(d) }; },
  'dq-ma-05': () => ({ every: total => range(1, total).some(red => red * 5 === (total - red) * 3) }),
  'dq-ma-06': () => ({ index: c => {
    const js = Function('a', 'b', 'c', `return ${c.replace(/`/g, '').replace(/\b([ab])c\b/g, '$1*c').replace(/\b([ab])\^2/g, '$1**2')}`);
    return [[-3, 1], [1, 2], [-5, -4], [0, 7]].every(([a, b]) => [-1, -0.5, -6].every(n => js(a, b, n)));
  } }),
  'dq-ne-01': () => range(1, 200).find(p => near(p * 0.85, 51)),
  'dq-ne-02': () => range(100, 999).filter(n => String(n).includes('7')).length,
  'dq-ne-03': () => [5 * 5, 10 * 10],
  'dq-ne-04': () => range(1, 100).find(x => near(x / (x + 4), 3 / 5)),
  'dq-ne-05': () => sum(range(2, 100).filter(n => n % 2 === 0 && n % 5)),
  'dq-ne-06': () => [400 * 2, 400 * 2 + 600 * 3],
  'dq-di-01': (q, b) => { const near5 = b.figures[q.figure].rows.map(r => [r[0], r[1]]), of = name => near5.find(r => r[0] === name)[1]; return { closest: (of('Bicycle') + of('On foot')) / sum(near5.map(r => r[1])) * 100 }; },
  'dq-di-02': (q, b) => { const far = b.figures[q.figure].rows.map(r => [r[0], r[2] + r[3]]); return [far.find(r => r[0] === 'Bus')[1], sum(far.map(r => r[1]))]; },
  'dq-di-03': (q, b) => ({ index: name => { const [, ...n] = b.figures[q.figure].rows.find(r => r[0] === name), each = n.flatMap((k, i) => Array(k).fill(i)), half = each.length / 2; return each[half - 1] === 1 && each[half] === 1; } }),
  'dq-di-04': (q, b) => { const row = name => b.figures[q.figure].rows.find(r => r[0] === name).slice(1); return row('Car')[0] / 2 / sum(row('Bicycle')) * 100; },

  'dq-qc-15': () => { let rest = 3, digit; for (const _ of range(1, 50)) { digit = Math.floor(rest * 10 / 7); rest = rest * 10 % 7; } return compare([[digit, 3]]); },
  'dq-qc-16': () => compare(range(-500, 500).map(first => range(0, 14).map(i => first + 4 * i)).filter(list => sum(list) === 450).map(list => [list[7], 30])),
  'dq-qc-17': () => compare(range(1, 179).map(deg => [7 * 12 * Math.sin(deg * Math.PI / 180), 84])),
  'dq-qc-18': () => { const [low, high] = [normalScore(0.3), normalScore(0.8)], spread = (52 - 40) / (high - low); return compare([[40 - low * spread, 46]]); },
  'dq-qc-19': () => compare(range(0, 100).map(i => i / 100).filter(f => near(1 - (1 - 0.4) * (1 - f), 0.7)).map(f => [f, 0.5])),
  'dq-qc-20': () => compare(range(-50, 50).flatMap(x => range(-50, 50).filter(y => x + 2 * y === 9 && 3 * x - y === 6).map(y => [x, y]))),
  'dq-qc-21': () => compare(range(-100, 400).map(i => i / 10).filter(k => range(-100, 160).every(i => (i / 10) ** 2 - 6 * i / 10 + k > 1e-9)).map(k => [k, 9])),
  'dq-qc-22': () => compare([[Number(4n ** 15n), Number(3n ** 20n)]]),
  'dq-qc-23': () => compare(range(-12, 12).flatMap(i => range(-12, 12).map(j => [i / 2, j / 2])).filter(([x, y]) => Math.abs(x) > Math.abs(y) && x + y > 0)),
  'dq-qc-24': () => {
    const some = top => [[0, 0, 0, 0.5, 1, 1, 1], [0, 0.5, 0.5, 0.5, 0.5, 0.5, 1], [0, 0.2, 0.3, 0.4, 0.9, 1]].map(list => list.map(x => x * top));
    return compare(some(40).flatMap(x => some(30).map(y => [quartileRange(x), quartileRange(y)])));
  },
  'dq-qc-25': () => compare(range(1, 64).flatMap(x => range(1, 64).filter(y => x ** y === 64).map(y => [x, y]))),
  'dq-qc-26': () => compare(range(0, 500).map(i => i / 100).filter(d => near(Math.hypot(8 / 2, d), 5)).map(d => [d, 4])),
  'dq-mc-11': () => { let balance = 8000; const [first, , third] = range(1, 3).map(() => { const interest = balance * 0.05; balance += interest; return interest; }); return third - first; },
  'dq-mc-12': () => ({ every: k => 3 * k === 4 * 6 && 7 * 6 !== 10 * 3 }),
  'dq-mc-13': () => { const at = deg => [-Math.cos(deg * Math.PI / 180), Math.sin(deg * Math.PI / 180)], [a, b] = [at(35), at(-48)]; return Math.acos(a[0] * b[0] + a[1] * b[1]) * 180 / Math.PI; },
  'dq-mc-14': () => { const h = 8 * Math.sin(Math.PI / 3), shape = [[0, 0], [0, h], [6, h], [6 + 8 * Math.cos(Math.PI / 3), 0]]; return Math.abs(sum(shape.map(([x, y], i) => { const [u, v] = shape[(i + 1) % 4]; return x * v - u * y; }))) / 2; },
  'dq-mc-15': () => { const r = range(1, 100).find(x => near(72 / 360 * 2 * Math.PI * x, 6 * Math.PI)); return 72 / 360 * Math.PI * r * r; },
  'dq-mc-16': () => range(-50, 50).find(g => 2 * g - 3 === 6 * 2 + 5),
  'dq-mc-17': () => new Set(orders([...'LETTER']).filter(o => o.includes('TT'))).size,
  'dq-mc-18': () => range(0, 50).map(i => i / 100).find(p => near(0.4 * 1 + (0.5 - p) * 2 + p * 3, 1.7)),
  'dq-mc-19': () => range(60, 400).map(i => i / 20).find(t => near(6 * 3 + 4 * (t - 3), 6 * 8)),
  'dq-mc-20': () => ({ index: c => { const [x, y] = c.match(/-?\d+/g).map(Number); return [() => 5, t => t + 3, t => 7 - t, t => 7 * (t - 2) ** 2 + 5].every(f => y === f(x - 3) + 1); } }),
  'dq-mc-21': () => ({ index: c => { const [n, d] = c.match(/\d+/g).map(Number); return range(1, 60).reduce(rest => rest * 10 % d, n % d) === 0; } }),
  'dq-mc-22': () => { let [p, n] = [range(1, 30).reduce((all, x) => all * BigInt(x), 1n), 0]; while (p % 3n === 0n) { p /= 3n; n++; } return n; },
  'dq-mc-23': () => { const all = 10, mp = 25 - all, mc = 20 - all, pc = 15 - all; return 100 - (60 - mp - mc - all) - (45 - mp - pc - all) - (40 - mc - pc - all) - mp - mc - pc - all; },
  'dq-ma-07': () => {
    const lists = [[0, 1, 2, 3, 9], [1, 1, 1, 1, 2, 20], range(1, 10)].map(l => l.map(x => 50 + 8 * (x - mean(l)) / Math.sqrt(variance(l))));
    const spread = l => Math.max(...l) - Math.min(...l);
    return { index: c => {
      const n = Number(/(\d+)\.$/.exec(c)?.[1]), holds = rule(c, [
        [/^The average/, (_, now) => near(mean(now), n)],
        [/^The standard deviation/, (_, now) => near(Math.sqrt(variance(now)), n)],
        [/^The median/, (_, now) => near(median(now), n)],
        [/^The range of the new list is twice the range of the original list/, (old, now) => near(spread(now), 2 * spread(old))],
      ]);
      return lists.every(l => holds(l, l.map(x => 2 * x + 10)));
    } };
  },
  'dq-ma-08': () => ({ every: r => range(1, 2000).some(n => n % 8 === 5 && n % 12 === r) }),
  'dq-ma-09': () => ({ every: a => { const third = 180 - 50 - a; return third > 0 && new Set([50, a, third]).size < 3; } }),
  'dq-ma-10': () => ({ index: c => {
    const js = Function('a', 'b', 'c', `return ${c.replace(/`/g, '').replace(/\^2/g, '**2').replace(/([abc](?:\*\*2)?)\s*(?=[abc])/g, '$1*')}`), some = [-3, -1, -0.5, 0.5, 1, 3];
    return some.flatMap(a => some.flatMap(b => some.map(d => [a, b, d]))).filter(([a, b, d]) => a * a * b < 0 && a * b * d > 0).every(x => js(...x));
  } }),
  'dq-ma-11': () => ({ index: c => { const [x, y] = c.match(/-?\d+/g).map(Number); return y > 2 * x - 3 && x + y < 4; } }),
  'dq-ne-07': () => (7 * 100 * 1.4 + 3 * 100 * 0.8 - 1000) / 1000 * 100,
  'dq-ne-08': () => range(0, 3000).map(i => i / 100).find(d => near(25 * 20 * d - 10 * 10 * Math.min(d, 10), 25 * 20 * 6)),
  'dq-ne-09': () => { const same = subsets([...'RRRRRBBBBGGG'], 2).filter(([a, b]) => a === b); return [same.filter(([a]) => a === 'R').length, same.length]; },
  // The marks and names are read from the drawing itself; 1/6 and 3/4 are 2 and 9 twelfths.
  'dq-ne-10': (q, b) => {
    const { body } = b.figures[q.figure], marks = [...body.matchAll(/M(\d+) 28v16/g)].map(m => Number(m[1]));
    const [from, to, p] = ['1/6', '3/4', 'P'].map(name => marks.indexOf(Number(new RegExp(`<text x='(\\d+)'[^>]*>${name}<`).exec(body)[1])));
    assert.ok(Math.min(from, to, p) >= 0 && new Set(marks.slice(1).map((x, i) => x - marks[i])).size === 1, 'the names stand at evenly spaced marks');
    return [2 + (p - from) * (9 - 2) / (to - from), 12];
  },
  'dq-di-05': (q, b) => { const { Coal, Wind } = table(q, b), years = b.figures[q.figure].categories.map(Number); return { every: y => Coal[years.indexOf(y)] >= 2 * Wind[years.indexOf(y)] }; },
  'dq-di-06': (q, b) => { const { Coal, Wind } = table(q, b), at = b.figures[q.figure].categories.indexOf('2023'), both = Coal[at] + Wind[at]; return both / 0.4 - both; },
  'dq-di-07': (q, b) => { const [first, second] = b.figures[q.figure].boxes.map(({ values }) => values[3] - values[1]); return first - second; },
  'dq-di-08': (q, b) => {
    // Lists of 7 and 11 waiting times that all have the five numbers of a boxplot, some leaning low and some high.
    const [first, second] = b.figures[q.figure].boxes.map(({ values: [a, l, m, h, z] }) => [[a, l, l, m, m, h, z], [a, l, m, m, h, h, z], [a, a, l, l, l, m, m, m, h, h, z], [a, l, l, m, m, m, h, h, h, z, z]]);
    for (const [i, lists] of [first, second].entries()) for (const l of lists) { const { values } = b.figures[q.figure].boxes[i]; assert.deepEqual([Math.min(...l), median(l), Math.max(...l), quartileRange(l)], [values[0], values[2], values[4], values[3] - values[1]]); }
    return { index: c => {
      const holds = rule(c, [
        [/^At least half of the patients at clinic A waited 25 minutes or longer/, x => x.filter(t => t >= 25).length >= x.length / 2],
        [/^The average \(arithmetic mean\) waiting time was the same at both clinics/, (x, y) => near(mean(x), mean(y))],
        [/^More patients were surveyed at clinic A than at clinic B/, (x, y) => x.length > y.length],
        [/^At least one patient at clinic A waited longer than every patient at clinic B/, (x, y) => x.some(t => y.every(u => t > u))],
        [/^The average \(arithmetic mean\) waiting time at clinic A was greater than 25 minutes/, x => mean(x) > 25],
      ]);
      return first.every(x => second.every(y => holds(x, y)));
    } };
  },
  'dq-di-09': (q, b) => { const [[x1, y1], [x2, y2]] = b.figures[q.figure].trend; return (y1 - y2) / (x2 - x1) * 1000; },
  'dq-di-10': (q, b) => { const { points, trend: [[x1, y1], [x2, y2]] } = b.figures[q.figure], says = y1 + (3 - x1) * (y2 - y1) / (x2 - x1); return (says - points.find(([age]) => age === 3)[1]) / says * 100; },
};

/** The response a perfect test taker would give, from the recomputed value. */
function respond(q, found) {
  if (q.type === 'qc') return ['ABCD'.indexOf(found)];
  if (q.type === 'ne') {
    if (!Array.isArray(found)) return String(Number(found.toFixed(9)));
    const [n, d] = found, g = gcd(n, d);
    return 'den' in q.answer ? [String(n / g), String(d / g)] : String(n / d);
  }
  const values = q.choices.map(c => (found.index ? c : numeric(c)));
  const pick = test => values.flatMap((v, i) => (test(v) ? [i] : []));
  if (found.every) return pick(found.every);
  if (found.index) return pick(found.index);
  if (found.closest == null) return pick(v => near(v, found));
  const best = Math.min(...values.map(v => Math.abs(v - found.closest)));
  return pick(v => Math.abs(v - found.closest) === best);
}

const banks = [read('pack-a'), read('pack-b'), read('drills-quant')].map(p => ({ ...p, questions: p.questions ?? Object.values(p.sections).flat() }));

test('no calculation is left without its question', () => {
  const ids = new Set(banks.flatMap(b => b.questions.map(q => q.id)));
  assert.deepEqual(Object.keys(ANSWERS).filter(id => !ids.has(id)), []);
});

test('the key of every quantitative question agrees with a second calculation', () => {
  const wrong = [];
  for (const bank of banks) {
    for (const q of bank.questions.filter(x => KINDS[kindOf(x)].measure === 'q')) {
      assert.ok(ANSWERS[q.id], `${q.id} has no second calculation`);
      const found = ANSWERS[q.id](q, bank), r = respond(q, found);
      if (!grade(q, r)) wrong.push(`${q.id}: key ${JSON.stringify(q.key ?? q.answer)}, found ${JSON.stringify(found)} -> ${JSON.stringify(r)}`);
    }
  }
  assert.deepEqual(wrong, []);
});
