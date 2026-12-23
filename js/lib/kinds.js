// The question kinds a learner thinks in. The bank uses finer types (see tests/bank.test.mjs).

export const KINDS = {
  tc: { measure: 'v', name: 'Text Completion' },
  se: { measure: 'v', name: 'Sentence Equivalence' },
  rc: { measure: 'v', name: 'Reading Comprehension' },
  qc: { measure: 'q', name: 'Quantitative Comparison' },
  ps: { measure: 'q', name: 'Problem Solving' },
  ne: { measure: 'q', name: 'Numeric Entry' },
  di: { measure: 'q', name: 'Data Interpretation' },
};

const BY_TYPE = { rc: 'rc', rm: 'rc', rs: 'rc', mc: 'ps', ma: 'ps' };

export const kindOf = q => (q.figure && q.skill === 'data' ? 'di' : BY_TYPE[q.type] ?? q.type);

/** Seconds per question that the real sections allow: 18 min for 12 and 21 min for 12. */
export const PACE = { v: 90, q: 105 };
