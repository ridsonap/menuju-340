// Grading, routing and the score estimate.

export const SECTIONS = {
  w: { measure: 'w', count: 1, minutes: 30 },
  v1: { measure: 'v', count: 12, minutes: 18 },
  v2: { measure: 'v', count: 15, minutes: 23 },
  q1: { measure: 'q', count: 12, minutes: 21 },
  q2: { measure: 'q', count: 15, minutes: 26 },
};

// Correct answers (out of 40) to scaled score, read from the plotted points in Figure 3.3.2 of
// ETS, "The GRE revised General Test: A Compendium of Studies", chapter 3.3.
// One illustrative panel, so everything built on it is an estimate.
const CURVE = {
  m: { from: 7, slope: 1, scores: [138, 139, 140, 141, 142, 143, 144, 145, 145, 146, 147, 148, 148, 149, 150, 151, 151, 152, 153, 153, 154, 155, 156, 156, 157, 158, 159] },
  h: { from: 14, slope: 0.75, scores: [149, 150, 150, 151, 152, 153, 153, 154, 155, 155, 156, 157, 157, 158, 159, 159, 160, 161, 161, 162, 163, 164, 165, 166, 167, 169, 170] },
};

// In the same figure the hard form starts at 14 correct and the medium form ends at 33 = 13 + 20,
// so 14 of the first 20 opened the hard section. That is 8.4 of 12.
const HARD_FROM = 8;

// Conditional standard errors at 130, 135, ... 170 (ETS, Guide to the Use of Scores, Table 4C).
const ERROR = {
  v: [4.3, 3.9, 3.3, 2.9, 2.7, 2.5, 2.5, 2.6, 1.7],
  q: [4.2, 3.6, 3.0, 2.8, 2.7, 2.6, 2.7, 2.5, 1.2],
};

// Percent of test takers below each score from 130 to 170 (ETS, Table 1B, July 2022 to June 2025).
const BELOW = {
  v: [0, 1, 1, 2, 2, 3, 4, 5, 6, 8, 10, 11, 14, 16, 18, 21, 24, 27, 30, 34, 39, 43, 48, 54, 59, 64, 68, 72, 76, 79, 82, 85, 88, 90, 93, 95, 96, 97, 98, 99, 99],
  q: [0, 0, 0, 1, 1, 1, 2, 2, 3, 4, 5, 6, 7, 9, 10, 12, 14, 16, 19, 21, 23, 26, 29, 31, 34, 37, 39, 42, 45, 47, 50, 53, 57, 60, 63, 67, 72, 75, 80, 85, 89],
};

const clip = x => Math.min(170, Math.max(130, x));

function lerp(list, x) {
  const i = Math.min(Math.floor(x), list.length - 2);
  return list[i] + (list[i + 1] - list[i]) * (x - i);
}

export const routeLevel = rawFirst => (rawFirst >= HARD_FROM ? 'h' : 'm');

export function estimate(measure, raw, level) {
  const { from, slope, scores } = CURVE[level];
  const x = raw * 40 / 27 - from;
  const exact = x < 0 ? scores[0] + x * slope : lerp(scores, Math.min(x, scores.length - 1));
  const scaled = clip(Math.round(exact));
  const error = Math.round(lerp(ERROR[measure], (scaled - 130) / 5));
  return { scaled, lo: clip(scaled - error), hi: clip(scaled + error), percentile: BELOW[measure][scaled - 130] };
}

/** The number typed into an answer box, or null when it is not one. */
function parseNumber(text) {
  const s = String(text ?? '').trim();
  return /^-?(\d+\.?\d*|\.\d+)$/.test(s) ? Number(s) : null;
}
const near = (a, b) => Math.abs(a - b) < 1e-9 * Math.max(1, Math.abs(a), Math.abs(b));

function gradeNumber(answer, r) {
  if ('den' in answer) {
    const [num, den] = (Array.isArray(r) ? r : []).map(parseNumber);
    return num != null && den != null && den !== 0 && near(num * answer.den, den * answer.num);
  }
  const x = parseNumber(r);
  return x != null && near(x, answer.value);
}

export function grade(q, r) {
  if (r == null) return false;
  if (q.type === 'ne') return gradeNumber(q.answer, r);
  if (q.type === 'tc') return q.key.every((k, i) => r[i] === k);
  return r.length === q.key.length && q.key.every(k => r.includes(k));
}

/** How complete an answer is, for the review table: 'none', 'partial' or 'full'. */
export function progress(q, r) {
  if (q.type === 'ne') {
    const boxes = 'den' in q.answer ? [r?.[0], r?.[1]] : [r];
    if (boxes.every(b => !String(b ?? '').trim())) return 'none';
    return boxes.every(b => parseNumber(b) != null) ? 'full' : 'partial';
  }
  const filled = (r ?? []).filter(x => x != null).length;
  if (!filled) return 'none';
  if (q.type === 'tc') return filled === q.key.length ? 'full' : 'partial';
  if (q.type === 'se') return filled === 2 ? 'full' : 'partial';
  return 'full';
}
