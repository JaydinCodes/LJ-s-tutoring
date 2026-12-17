/*
 * Grade 9 Term 2 formal assessment bank — canonical source of truth.
 *
 * Covers all 13 draft Term 2 formal definitions:
 *   - G9-T2-ENTRY-BASELINE-A (12 items: 4 Expressions, 4 Equations, 4 Functions/Exp)
 *   - Algebraic Expressions (TOPIC-BASELINE 12; ENDLINE 18; MASTERY-CHALLENGE 18; REASSESSMENT-B 18)
 *   - Algebraic Equations   (TOPIC-BASELINE 12; ENDLINE 18; MASTERY-CHALLENGE 18; REASSESSMENT-B 18)
 *   - Functions & Relations (TOPIC-BASELINE 12; ENDLINE 16; MASTERY-CHALLENGE 16; REASSESSMENT-B 16)
 * Total: 204 unique, zero-overlap MCQs with worked solutions, misconception-specific
 * distractor explanations, and structured verification metadata.
 */
'use strict';

const FORMS = [
  ['TOPIC-BASELINE', 12],
  ['ENDLINE', 18],
  ['MASTERY-CHALLENGE', 18],
  ['ENDLINE-REASSESSMENT-B', 18],
];
const TOPICS = ['ALG-EXPR', 'ALG-EQN', 'FUNC'];
const INDEPENDENT_FORMS = new Set(['ENDLINE', 'MASTERY-CHALLENGE', 'ENDLINE-REASSESSMENT-B']);

function questionCountFor(topic, form) {
  if (form === 'TOPIC-BASELINE') return 12;
  return topic === 'FUNC' ? 16 : 18;
}

function hash(value) {
  return [...value].reduce((total, character) => ((total * 31) + character.charCodeAt(0)) >>> 0, 37);
}

function shuffledChoices(code, correct, distractors) {
  const entries = [{ label: String(correct), explanation: null, correct: true }, ...distractors];
  const shift = hash(code) % 4;
  const shifted = entries.map((_, index) => entries[(index + shift) % entries.length]);
  const keys = ['A', 'B', 'C', 'D'];
  const options = {};
  const distractorExplanations = {};
  let correctOption = '';
  shifted.forEach((entry, index) => {
    options[keys[index]] = entry.label;
    if (entry.correct) correctOption = keys[index];
    else distractorExplanations[keys[index]] = entry.explanation;
  });
  return { options, correctOption, distractorExplanations };
}

function signTerm(coeff, variable = '') {
  if (coeff === 0) return '';
  const sign = coeff > 0 ? '+ ' : '− ';
  const mag = Math.abs(coeff);
  const body = variable && mag === 1 ? variable : `${mag}${variable}`;
  return `${sign}${body}`;
}

function signedLead(coeff, variable = '') {
  const neg = coeff < 0 ? '−' : '';
  const mag = Math.abs(coeff);
  return `${neg}${variable && mag === 1 ? variable : `${mag}${variable}`}`;
}

function polyLinear(a, b, v = 'x') {
  return b === 0 ? signedLead(a, v) : `${signedLead(a, v)} ${signTerm(b)}`;
}

function polyQuad(a, b, c, v = 'x') {
  const parts = [signedLead(a, `${v}²`)];
  if (b !== 0) parts.push(signTerm(b, v));
  if (c !== 0) parts.push(signTerm(c));
  return parts.join(' ');
}

function question({ code, topic, form, sequence, skillCode, prompt, correct, distractors, solution, difficulty = 2, reasoning = false, verification }) {
  const choices = shuffledChoices(code, correct, distractors);
  return {
    code,
    topic,
    form,
    sequence,
    skillCode,
    prompt,
    ...choices,
    solution,
    difficulty,
    reasoningClassification: reasoning ? 'mathematical_reasoning' : 'procedural',
    verification: verification ?? { kind: 'editorial', evidence: 'Worked mathematical argument authored for administrator review.' },
  };
}

// ============================================================================
// TOPIC 1: ALGEBRAIC EXPRESSIONS (ALG-EXPR)
// Critical skills (4): G9.ALG.DISTRIBUTIVE, G9.ALG.EXPAND.BINOMIAL,
//                      G9.ALG.FACTOR.COMMON, G9.ALG.FACTOR.DOTS
// ============================================================================
function algExpr(formIndex, slot, form, sequence) {
  const k = formIndex + 2; // 2, 3, 4, 5
  const code = `Q.G9.T2F.ALG-EXPR.${form}.${sequence}`;
  const a = [3, 5, 6, 7][formIndex];
  const b = [2, 4, 3, 5][formIndex];
  const c = [5, 3, 7, 4][formIndex];
  const d = [4, 7, 8, 9][formIndex];
  const p = [2, 4, 3, 5][formIndex];
  const q = [6, 7, 8, 9][formIndex];
  const r = [3, 4, 6, 8][formIndex];

  const slots = [
    // 0: G9.ALG.DISTRIBUTIVE — positive bracket
    () => question({
      code, topic: 'ALG-EXPR', form, sequence, skillCode: 'G9.ALG.DISTRIBUTIVE',
      prompt: `Expand ${a}(${b}x − ${c}).`,
      correct: polyLinear(a * b, -a * c),
      distractors: [
        { label: polyLinear(a * b, -c), explanation: `This multiplied ${a} by ${b}x only and left −${c} unmultiplied.` },
        { label: polyLinear(a * b, a * c), explanation: `Multiplying +${a} by −${c} produces a negative constant term, not positive.` },
        { label: polyLinear(a + b, -(a + c)), explanation: 'The distributive law multiplies the outside factor by each term rather than adding.' },
      ],
      solution: `Distribute ${a} to both terms: ${a}(${b}x) + ${a}(−${c}) = ${polyLinear(a * b, -a * c)}.`,
      verification: { kind: 'poly-identity', lhs: (x) => a * (b * x - c), rhs: (x) => a * b * x - a * c },
    }),

    // 1: G9.ALG.DISTRIBUTIVE — negative bracket
    () => question({
      code, topic: 'ALG-EXPR', form, sequence, skillCode: 'G9.ALG.DISTRIBUTIVE',
      prompt: `Expand −${b}(${a}y − ${d}).`,
      correct: polyLinear(-b * a, b * d, 'y'),
      distractors: [
        { label: polyLinear(-b * a, -b * d, 'y'), explanation: `Multiplying −${b} by −${d} gives +${b * d}, not −${b * d}.` },
        { label: polyLinear(-b * a, -d, 'y'), explanation: `The factor −${b} must multiply −${d} as well as ${a}y.` },
        { label: polyLinear(b * a, -b * d, 'y'), explanation: 'This reversed both signs instead of multiplying each term by the negative factor.' },
      ],
      solution: `(−${b})(${a}y) + (−${b})(−${d}) = ${polyLinear(-b * a, b * d, 'y')}.`,
      verification: { kind: 'poly-identity', lhs: (y) => -b * (a * y - d), rhs: (y) => -b * a * y + b * d },
    }),

    // 2: G9.ALG.DISTRIBUTIVE — two brackets + simplify
    () => {
      const xCoeff = a - b;
      const constVal = a * p + b * c;
      return question({
        code, topic: 'ALG-EXPR', form, sequence, skillCode: 'G9.ALG.DISTRIBUTIVE',
        prompt: `Expand and simplify ${a}(x + ${p}) − ${b}(x − ${c}).`,
        correct: polyLinear(xCoeff, constVal),
        distractors: [
          { label: polyLinear(xCoeff, a * p - b * c), explanation: `Expanding −${b}(x − ${c}) gives +${b * c}, not −${b * c}.` },
          { label: polyLinear(a + b, constVal), explanation: `Subtracting ${b}x from ${a}x gives ${xCoeff}x, not ${a + b}x.` },
          { label: polyLinear(xCoeff, p + c), explanation: `Both constants inside the brackets must be multiplied by their outside factors before adding.` },
        ],
        solution: `${a}x + ${a * p} − ${b}x + ${b * c} = ${polyLinear(xCoeff, constVal)}.`,
        difficulty: 3,
        verification: { kind: 'poly-identity', lhs: (x) => a * (x + p) - b * (x - c), rhs: (x) => xCoeff * x + constVal },
      });
    },

    // 3: G9.ALG.DISTRIBUTIVE — reasoning error diagnosis
    () => question({
      code, topic: 'ALG-EXPR', form, sequence, skillCode: 'G9.ALG.DISTRIBUTIVE',
      prompt: `A learner writes ${a}(x − ${c}) = ${a}x − ${c}. Which correction is valid?`,
      correct: `Multiply ${a} by every term in the bracket to get ${polyLinear(a, -a * c)}.`,
      distractors: [
        { label: `Add ${a} to each term inside the bracket to get x + ${a - c}.`, explanation: 'A factor next to a bracket means multiplication, not addition.' },
        { label: `Only multiply the constant −${c} by ${a} to get x − ${a * c}.`, explanation: 'Distributivity multiplies both the variable term and the constant term.' },
        { label: `The learner is correct because ${a} only touches x.`, explanation: `Testing x = 10 shows ${a}(10 − ${c}) = ${a * (10 - c)}, whereas ${a}(10) − ${c} = ${a * 10 - c}.` },
      ],
      solution: `By the distributive law, ${a}(x − ${c}) = ${a}(x) + ${a}(−${c}) = ${polyLinear(a, -a * c)}.`,
      difficulty: 3, reasoning: true,
    }),

    // 4: G9.ALG.EXPAND.BINOMIAL — (x + p)(x + q)
    () => question({
      code, topic: 'ALG-EXPR', form, sequence, skillCode: 'G9.ALG.EXPAND.BINOMIAL',
      prompt: `Expand and simplify (x + ${p})(x + ${q}).`,
      correct: polyQuad(1, p + q, p * q),
      distractors: [
        { label: polyQuad(1, 0, p * q), explanation: `Multiplying only First and Last terms omits the middle term (${p}x + ${q}x = ${p + q}x).` },
        { label: polyQuad(1, p * q, p + q), explanation: `This swapped the sum (${p + q}) and the product (${p * q}) of the constants.` },
        { label: polyLinear(2, p + q), explanation: 'Adjacent brackets indicate multiplication, not addition of two binomials.' },
      ],
      solution: `x² + ${q}x + ${p}x + ${p * q} = ${polyQuad(1, p + q, p * q)}.`,
      verification: { kind: 'poly-identity', lhs: (x) => (x + p) * (x + q), rhs: (x) => x * x + (p + q) * x + p * q },
    }),

    // 5: G9.ALG.EXPAND.BINOMIAL — (bx - 1)(x + c)
    () => {
      const mid = b * c - 1;
      return question({
        code, topic: 'ALG-EXPR', form, sequence, skillCode: 'G9.ALG.EXPAND.BINOMIAL',
        prompt: `Expand and simplify (${b}x − 1)(x + ${c}).`,
        correct: polyQuad(b, mid, -c),
        distractors: [
          { label: polyQuad(b, b * c + 1, -c), explanation: `Adding ${b * c}x + x ignores the minus sign in −1(x).` },
          { label: polyQuad(b, c - 1, -c), explanation: `The outer product is ${b}x(${c}) = ${b * c}x, not ${c}x.` },
          { label: polyQuad(b, mid, c), explanation: `The Last product (−1)(+${c}) is −${c}, not +${c}.` },
        ],
        solution: `${b}x² + ${b * c}x − x − ${c} = ${polyQuad(b, mid, -c)}.`,
        difficulty: 3,
        verification: { kind: 'poly-identity', lhs: (x) => (b * x - 1) * (x + c), rhs: (x) => b * x * x + mid * x - c },
      });
    },

    // 6: G9.ALG.EXPAND.BINOMIAL — conjugate product (x - d)(x + d)
    () => question({
      code, topic: 'ALG-EXPR', form, sequence, skillCode: 'G9.ALG.EXPAND.BINOMIAL',
      prompt: `Expand and simplify (x − ${d})(x + ${d}).`,
      correct: `x² − ${d * d}`,
      distractors: [
        { label: `x² − ${2 * d}x + ${d * d}`, explanation: `This is the expansion of (x − ${d})², not the conjugate product (x − ${d})(x + ${d}).` },
        { label: `x² + ${d * d}`, explanation: `Multiplying −${d} by +${d} yields −${d * d}, not +${d * d}.` },
        { label: `x² − ${2 * d}x − ${d * d}`, explanation: `The outer +${d}x and inner −${d}x cancel to 0 instead of combining to −${2 * d}x.` },
      ],
      solution: `x² + ${d}x − ${d}x − ${d * d} = x² − ${d * d}.`,
      verification: { kind: 'poly-identity', lhs: (x) => (x - d) * (x + d), rhs: (x) => x * x - d * d },
    }),

    // 7: G9.ALG.EXPAND.BINOMIAL — cross-term reasoning
    () => {
      const m = q - p; // > 0
      return question({
        code, topic: 'ALG-EXPR', form, sequence, skillCode: 'G9.ALG.EXPAND.BINOMIAL',
        prompt: `A learner expands (x + ${q})(x − ${p}) as x² − ${p * q}. Why is this incomplete?`,
        correct: `The outer and inner products −${p}x and +${q}x combine to give +${m}x, so the result is ${polyQuad(1, m, -p * q)}.`,
        distractors: [
          { label: `The constant term should be +${p * q} instead of −${p * q}.`, explanation: `Multiplying +${q} by −${p} correctly produces −${p * q}; the missing part is the middle x-term.` },
          { label: `The outer and inner terms cancel to 0 whenever signs are opposite.`, explanation: `Cross terms cancel only when the two constants have equal magnitude; here ${q} ≠ ${p}.` },
          { label: `The leading term should be 2x instead of x².`, explanation: `x × x correctly gives x²; the omitted step is summing the outer and inner cross terms.` },
        ],
        solution: `(x + ${q})(x − ${p}) = x² − ${p}x + ${q}x − ${p * q} = ${polyQuad(1, m, -p * q)}.`,
        difficulty: 3, reasoning: true,
      });
    },

    // 8: G9.ALG.FACTOR.COMMON — numeric HCF
    () => {
      const hcf = [4, 5, 7, 8][formIndex];
      const u = 2;
      const v = 3;
      return question({
        code, topic: 'ALG-EXPR', form, sequence, skillCode: 'G9.ALG.FACTOR.COMMON',
        prompt: `Factorise completely: ${hcf * u}x + ${hcf * v}.`,
        correct: `${hcf}(${u}x + ${v})`,
        distractors: [
          { label: `${hcf}(${u}x + ${hcf * v})`, explanation: `Only the first term was divided by ${hcf}; divide ${hcf * v} by ${hcf} as well.` },
          { label: `${u}(${hcf}x + ${hcf * v})`, explanation: `${u} does not divide ${hcf * v} evenly as written here, and expanding gives the wrong constant.` },
          { label: `${hcf}(${u}x − ${v})`, explanation: `The original expression has addition (+ ${hcf * v}), so the bracket must keep the plus sign.` },
        ],
        solution: `HCF(${hcf * u}, ${hcf * v}) = ${hcf}. Dividing each term by ${hcf} gives ${hcf}(${u}x + ${v}).`,
        verification: { kind: 'poly-identity', lhs: (x) => hcf * u * x + hcf * v, rhs: (x) => hcf * (u * x + v) },
      });
    },

    // 9: G9.ALG.FACTOR.COMMON — algebraic variable HCF
    () => {
      const h = [3, 4, 5, 2][formIndex];
      const u = [2, 3, 2, 5][formIndex];
      const v = [5, 2, 3, 3][formIndex];
      return question({
        code, topic: 'ALG-EXPR', form, sequence, skillCode: 'G9.ALG.FACTOR.COMMON',
        prompt: `Factorise completely: ${h * u}x²y − ${h * v}xy².`,
        correct: `${h}xy(${u}x − ${v}y)`,
        distractors: [
          { label: `${h}(${u}x²y − ${v}xy²)`, explanation: 'This took out only the numerical HCF and left the shared xy factor inside the bracket.' },
          { label: `${h}x²y²(${u} − ${v})`, explanation: 'You can only factor out the lowest shared power of each variable, which is x¹y¹, not x²y².' },
          { label: `${h}xy(${u}xy − ${v}xy)`, explanation: 'Expanding this produces degree-4 terms instead of the original degree-3 terms.' },
        ],
        solution: `HCF is ${h}xy. Dividing each term by ${h}xy yields ${h}xy(${u}x − ${v}y).`,
        difficulty: 3,
        verification: { kind: 'poly2-identity', lhs: (x, y) => h * u * x * x * y - h * v * x * y * y, rhs: (x, y) => h * x * y * (u * x - v * y) },
      });
    },

    // 10: G9.ALG.FACTOR.COMMON — common bracket factor
    () => question({
      code, topic: 'ALG-EXPR', form, sequence, skillCode: 'G9.ALG.FACTOR.COMMON',
      prompt: `Factorise completely: ${a}m(x + ${p}) − ${b}(x + ${p}).`,
      correct: `(x + ${p})(${a}m − ${b})`,
      distractors: [
        { label: `(x + ${p})²(${a}m − ${b})`, explanation: 'A shared bracket factor is pulled out once, not squared.' },
        { label: `(x + ${p})(${a}m + ${b})`, explanation: `The minus sign in front of ${b}(x + ${p}) must stay negative inside the second factor.` },
        { label: `(${a}m − ${b})x + ${p}`, explanation: `Removing the brackets around x + ${p} breaks multiplication across the whole factor.` },
      ],
      solution: `Both terms share the bracket factor (x + ${p}). Pulling it out leaves (${a}m − ${b}).`,
      difficulty: 3,
      verification: { kind: 'poly2-identity', lhs: (x, m) => a * m * (x + p) - b * (x + p), rhs: (x, m) => (x + p) * (a * m - b) },
    }),

    // 11: G9.ALG.FACTOR.COMMON — missing +1 reasoning
    () => {
      const h = [3, 5, 6, 7][formIndex];
      const u = [2, 3, 2, 4][formIndex];
      return question({
        code, topic: 'ALG-EXPR', form, sequence, skillCode: 'G9.ALG.FACTOR.COMMON',
        prompt: `A learner factorises ${h * u}x² + ${h}x as ${h}x(${u}x). What error was made?`,
        correct: `Dividing ${h}x by ${h}x leaves 1, so the complete factorisation is ${h}x(${u}x + 1).`,
        distractors: [
          { label: `The HCF should be ${u}x instead of ${h}x.`, explanation: `${h}x divides both ${h * u}x² and ${h}x; the mistake is dropping the +1 term.` },
          { label: `Dividing ${h}x by ${h}x leaves ${h}, giving ${h}x(${u}x + ${h}).`, explanation: `Expanding ${h}x(${u}x + ${h}) gives ${h * u}x² + ${h * h}x instead of +${h}x.` },
          { label: `${h * u}x² + ${h}x cannot be factorised because the exponents differ.`, explanation: 'Both terms share the common factor ' + `${h}x even though their exponents on x differ.` },
        ],
        solution: `Check by expanding: ${h}x(${u}x + 1) = ${h * u}x² + ${h}x. Leaving out +1 loses the ${h}x term.`,
        difficulty: 3, reasoning: true,
      });
    },

    // 12: G9.ALG.FACTOR.DOTS — simple x² - r²
    () => question({
      code, topic: 'ALG-EXPR', form, sequence, skillCode: 'G9.ALG.FACTOR.DOTS',
      prompt: `Factorise completely: x² − ${r * r}.`,
      correct: `(x − ${r})(x + ${r})`,
      distractors: [
        { label: `(x − ${r})²`, explanation: `Expanding (x − ${r})² gives x² − ${2 * r}x + ${r * r}, not x² − ${r * r}.` },
        { label: `(x − ${r * r})(x + 1)`, explanation: `Expanding leaves a middle term instead of cancelling to x² − ${r * r}.` },
        { label: `(x + ${r})²`, explanation: `Expanding (x + ${r})² gives x² + ${2 * r}x + ${r * r}, which has +${r * r} and a middle term.` },
      ],
      solution: `Since ${r * r} = ${r}², x² − ${r * r} = (x − ${r})(x + ${r}).`,
      verification: { kind: 'poly-identity', lhs: (x) => x * x - r * r, rhs: (x) => (x - r) * (x + r) },
    }),

    // 13: G9.ALG.FACTOR.DOTS — a²x² - b²y²
    () => {
      const m = [2, 3, 5, 4][formIndex];
      const n = [5, 7, 3, 9][formIndex];
      return question({
        code, topic: 'ALG-EXPR', form, sequence, skillCode: 'G9.ALG.FACTOR.DOTS',
        prompt: `Factorise completely: ${m * m}a² − ${n * n}b².`,
        correct: `(${m}a − ${n}b)(${m}a + ${n}b)`,
        distractors: [
          { label: `(${m * m}a − ${n * n}b)(${m * m}a + ${n * n}b)`, explanation: `Take the square roots of ${m * m} and ${n * n} as well as the variables.` },
          { label: `(${m}a − ${n}b)²`, explanation: `Squaring a single binomial leaves a middle term −${2 * m * n}ab and +${n * n}b².` },
          { label: `(${m}a − ${n * n}b)(${m}a + b)`, explanation: `Expanding gives ${m * m}a² + ${m * (1 - n * n)}ab − ${n * n}b², which does not cancel the cross term.` },
        ],
        solution: `${m * m}a² = (${m}a)² and ${n * n}b² = (${n}b)², giving (${m}a − ${n}b)(${m}a + ${n}b).`,
        difficulty: 3,
        verification: { kind: 'poly2-identity', lhs: (aVal, bVal) => m * m * aVal * aVal - n * n * bVal * bVal, rhs: (aVal, bVal) => (m * aVal - n * bVal) * (m * aVal + n * bVal) },
      });
    },

    // 14: G9.ALG.FACTOR.DOTS — HCF then DOTS
    () => {
      const h = [3, 5, 2, 4][formIndex];
      const s = [4, 3, 6, 5][formIndex];
      return question({
        code, topic: 'ALG-EXPR', form, sequence, skillCode: 'G9.ALG.FACTOR.DOTS',
        prompt: `Factorise completely: ${h}x² − ${h * s * s}.`,
        correct: `${h}(x − ${s})(x + ${s})`,
        distractors: [
          { label: `${h}(x² − ${s * s})`, explanation: `Taking out ${h} is incomplete because x² − ${s * s} still factorises as a difference of two squares.` },
          { label: `(${h}x − ${s})(${h}x + ${s})`, explanation: `Expanding produces ${h * h}x² − ${s * s} instead of ${h}x² − ${h * s * s}.` },
          { label: `${h}(x − ${s})²`, explanation: `Expanding ${h}(x − ${s})² gives a middle term and +${h * s * s} instead of −${h * s * s}.` },
        ],
        solution: `Pull out HCF ${h}: ${h}(x² − ${s * s}) = ${h}(x − ${s})(x + ${s}).`,
        difficulty: 3,
        verification: { kind: 'poly-identity', lhs: (x) => h * x * x - h * s * s, rhs: (x) => h * (x - s) * (x + s) },
      });
    },

    // 15: G9.ALG.FACTOR.DOTS — sum of squares reasoning
    () => {
      const s = [4, 6, 9, 10][formIndex];
      return question({
        code, topic: 'ALG-EXPR', form, sequence, skillCode: 'G9.ALG.FACTOR.DOTS',
        prompt: `Which statement correctly describes factorising x² + ${s * s} over the real numbers?`,
        correct: `It cannot be factorised by difference of two squares because the two squares are added, not subtracted.`,
        distractors: [
          { label: `It factorises as (x + ${s})(x − ${s}).`, explanation: `(x + ${s})(x − ${s}) expands to x² − ${s * s}, which has a minus sign.` },
          { label: `It factorises as (x + ${s})².`, explanation: `(x + ${s})² expands to x² + ${2 * s}x + ${s * s}, which has an extra middle term.` },
          { label: `It factorises as x(x + ${s * s}).`, explanation: `x(x + ${s * s}) expands to x² + ${s * s}x, not x² + ${s * s}.` },
        ],
        solution: `A sum of two squares x² + ${s * s} does not fit a² − b² and has no real linear factors.`,
        difficulty: 3, reasoning: true,
      });
    },

    // 16: G9.ALG.FACTOR.TRINOMIAL — reasoning
    () => {
      const u = [3, 4, 5, 6][formIndex];
      const v = [1, 2, 2, 3][formIndex];
      const bCoef = -(u - v);
      const cCoef = -u * v;
      return question({
        code, topic: 'ALG-EXPR', form, sequence, skillCode: 'G9.ALG.FACTOR.TRINOMIAL',
        prompt: `Factorise ${polyQuad(1, bCoef, cCoef)}.`,
        correct: `(x − ${u})(x + ${v})`,
        distractors: [
          { label: `(x + ${u})(x − ${v})`, explanation: `Expanding gives ${polyQuad(1, u - v, cCoef)}, which has the opposite middle sign.` },
          { label: `(x − ${u})(x − ${v})`, explanation: `Two negative constants multiply to +${u * v} rather than −${u * v}.` },
          { label: `(x + ${u})(x + ${v})`, explanation: `Two positive constants give a positive middle term and a positive constant.` },
        ],
        solution: `Find integers multiplying to ${cCoef} and adding to ${bCoef}: −${u} and +${v}, giving (x − ${u})(x + ${v}).`,
        difficulty: 3, reasoning: true,
        verification: { kind: 'poly-identity', lhs: (x) => x * x + bCoef * x + cCoef, rhs: (x) => (x - u) * (x + v) },
      });
    },

    // 17: G9.ALG.FRACTIONS.SIMPLIFY — reasoning
    () => {
      const s = [4, 5, 6, 8][formIndex];
      return question({
        code, topic: 'ALG-EXPR', form, sequence, skillCode: 'G9.ALG.FRACTIONS.SIMPLIFY',
        prompt: `Simplify (x² − ${s * s}) / (x − ${s}), where x ≠ ${s}.`,
        correct: `x + ${s}`,
        distractors: [
          { label: `x − ${s}`, explanation: `The factor (x − ${s}) cancels with the denominator, leaving the conjugate factor x + ${s}.` },
          { label: `x² + ${s}`, explanation: `Cancelling across subtraction without factorising the numerator first is invalid.` },
          { label: `x + ${s * s}`, explanation: `Factor x² − ${s * s} using √${s * s} = ${s} before cancelling.` },
        ],
        solution: `Factorise numerator: (x − ${s})(x + ${s}) / (x − ${s}) = x + ${s} (for x ≠ ${s}).`,
        difficulty: 3, reasoning: true,
        verification: { kind: 'poly-identity', exclude: [s], lhs: (x) => (x * x - s * s) / (x - s), rhs: (x) => x + s },
      });
    },
  ];

  // For TOPIC-BASELINE (12 items), sample 2 per critical skill (8) + 4 other essential skills (language, like terms, substitution, square of binomial).
  if (form === 'TOPIC-BASELINE') {
    const baselineExtras = [
      () => question({
        code, topic: 'ALG-EXPR', form, sequence, skillCode: 'G9.ALG.LANGUAGE',
        prompt: `In 7x² − 9x + 4, what is the coefficient of x?`,
        correct: '−9',
        distractors: [
          { label: '9', explanation: 'Keep the subtraction sign directly before 9x as part of its coefficient.' },
          { label: '7', explanation: '7 is the coefficient of x², not of x.' },
          { label: '4', explanation: '4 has no variable factor, so it is the constant term.' },
        ],
        solution: 'The x-term is −9x, so its coefficient is −9.',
      }),
      () => question({
        code, topic: 'ALG-EXPR', form, sequence, skillCode: 'G9.ALG.LIKE_TERMS',
        prompt: `Simplify 8m − 5n − 3m + 9n.`,
        correct: '5m + 4n',
        distractors: [
          { label: '5m − 14n', explanation: 'Combining −5n + 9n moves 9 units right from −5 to +4n.' },
          { label: '11m + 4n', explanation: 'Subtract 3m from 8m rather than adding 8m + 3m.' },
          { label: '9mn', explanation: 'm-terms and n-terms are unlike and cannot merge into an mn term.' },
        ],
        solution: '(8m − 3m) + (−5n + 9n) = 5m + 4n.',
        verification: { kind: 'poly2-identity', lhs: (m, n) => 8 * m - 5 * n - 3 * m + 9 * n, rhs: (m, n) => 5 * m + 4 * n },
      }),
      () => question({
        code, topic: 'ALG-EXPR', form, sequence, skillCode: 'G9.ALG.SUBSTITUTION',
        prompt: `Evaluate 3a² − 2a when a = −2.`,
        correct: '16',
        distractors: [
          { label: '8', explanation: 'Subtracting 2(−2) adds 4, giving 12 + 4 = 16 rather than 12 − 4.' },
          { label: '−8', explanation: 'Squaring (−2)² inside brackets gives +4, so 3(−2)² = +12, not −12.' },
          { label: '40', explanation: 'Exponents come before multiplication: square (−2) before multiplying by 3.' },
        ],
        solution: '3(−2)² − 2(−2) = 3(4) + 4 = 16.',
        verification: { kind: 'numeric', actual: 3 * (-2) ** 2 - 2 * (-2), expected: 16 },
      }),
      () => question({
        code, topic: 'ALG-EXPR', form, sequence, skillCode: 'G9.ALG.EXPAND.BINOMIAL_SQUARE',
        prompt: `Expand (x − 7)².`,
        correct: 'x² − 14x + 49',
        distractors: [
          { label: 'x² − 49', explanation: 'Squaring (x − 7) produces a middle term −14x and +49, not x² − 49.' },
          { label: 'x² + 49', explanation: 'Squaring each term separately drops the middle term 2(x)(−7) = −14x.' },
          { label: 'x² − 7x + 49', explanation: 'Both outer and inner products equal −7x, combining to −14x.' },
        ],
        solution: '(x − 7)(x − 7) = x² − 7x − 7x + 49 = x² − 14x + 49.',
        difficulty: 3, reasoning: true,
        verification: { kind: 'poly-identity', lhs: (x) => (x - 7) ** 2, rhs: (x) => x * x - 14 * x + 49 },
      }),
    ];
    const baselineMap = [0, 3, 4, 7, 8, 11, 12, 15];
    if (slot < 8) return slots[baselineMap[slot]]();
    return baselineExtras[slot - 8]();
  }

  return slots[slot]();
}

// ============================================================================
// TOPIC 2: ALGEBRAIC EQUATIONS (ALG-EQN)
// Critical skills (4): G9.EQN.MULTI_STEP, G9.EQN.BRACKETS,
//                      G9.EQN.FRACTIONS, G9.EQN.FACTORISED
// ============================================================================
function algEqn(formIndex, slot, form, sequence) {
  const code = `Q.G9.T2F.ALG-EQN.${form}.${sequence}`;
  const a = [3, 4, 6, 7][formIndex];
  const b = [5, 7, 9, 11][formIndex];
  const sol = [4, 6, 5, 3][formIndex];
  const c = [2, 3, 4, 5][formIndex];
  const m = [6, 8, 9, 10][formIndex];

  const slots = [
    // 0: G9.EQN.MULTI_STEP — two-step ax - b = rhs
    () => {
      const rhs = a * sol - b;
      return question({
        code, topic: 'ALG-EQN', form, sequence, skillCode: 'G9.EQN.MULTI_STEP',
        prompt: `Solve ${a}x − ${b} = ${rhs}.`,
        correct: `x = ${sol}`,
        distractors: [
          { label: `x = ${sol + 2}`, explanation: `Substituting x = ${sol + 2} gives ${a * (sol + 2) - b}, not ${rhs}.` },
          { label: `x = ${rhs + b}`, explanation: `Adding ${b} gives ${a}x = ${rhs + b}; remember to divide by ${a}.` },
          { label: `x = −${sol}`, explanation: `Substituting −${sol} gives ${-a * sol - b}, not ${rhs}.` },
        ],
        solution: `Add ${b} to both sides: ${a}x = ${rhs + b}. Divide by ${a}: x = ${sol}.`,
        verification: { kind: 'eqn-root', lhs: (x) => a * x - b, rhs: () => rhs, roots: [sol] },
      });
    },

    // 1: G9.EQN.MULTI_STEP — variable on both sides
    () => {
      const p = a + 3;
      const q = a;
      const rhsConst = 3 * sol - b;
      return question({
        code, topic: 'ALG-EQN', form, sequence, skillCode: 'G9.EQN.MULTI_STEP',
        prompt: `Solve ${p}x − ${b} = ${q}x + ${rhsConst}.`,
        correct: `x = ${sol}`,
        distractors: [
          { label: `x = ${sol + 3}`, explanation: `Testing x = ${sol + 3} leaves both sides unequal; subtract ${q}x and add ${b} carefully.` },
          { label: `x = ${3 * sol}`, explanation: `After collecting 3x = ${3 * sol}, remember to divide both sides by 3.` },
          { label: `x = −${sol}`, explanation: `Using a negative value does not balance the equation when substituted back.` },
        ],
        solution: `Subtract ${q}x: 3x − ${b} = ${rhsConst}. Add ${b}: 3x = ${3 * sol} → x = ${sol}.`,
        verification: { kind: 'eqn-root', lhs: (x) => p * x - b, rhs: (x) => q * x + rhsConst, roots: [sol] },
      });
    },

    // 2: G9.EQN.MULTI_STEP — negative coefficient linear
    () => {
      const start = 15 + formIndex * 4;
      const coef = 2 + formIndex;
      const xVal = -(3 + formIndex);
      const rhs = start - coef * xVal;
      return question({
        code, topic: 'ALG-EQN', form, sequence, skillCode: 'G9.EQN.MULTI_STEP',
        prompt: `Solve ${start} − ${coef}x = ${rhs}.`,
        correct: `x = ${xVal}`,
        distractors: [
          { label: `x = ${-xVal}`, explanation: `After subtracting ${start}, the left side is −${coef}x, so dividing by −${coef} gives a negative root.` },
          { label: `x = ${xVal - 2}`, explanation: `Check by substituting: ${start} − ${coef}(${xVal - 2}) ≠ ${rhs}.` },
          { label: `x = ${rhs - start}`, explanation: `After subtracting ${start} to get −${coef}x = ${rhs - start}, divide both sides by −${coef}.` },
        ],
        solution: `Subtract ${start}: −${coef}x = ${rhs - start}. Divide by −${coef}: x = ${xVal}.`,
        difficulty: 3,
        verification: { kind: 'eqn-root', lhs: (x) => start - coef * x, rhs: () => rhs, roots: [xVal] },
      });
    },

    // 3: G9.EQN.MULTI_STEP — balance reasoning
    () => {
      const k = 4 + formIndex;
      const xVal = 3 + formIndex;
      const rhs = k * xVal + 2 * k;
      return question({
        code, topic: 'ALG-EQN', form, sequence, skillCode: 'G9.EQN.MULTI_STEP',
        prompt: `A learner solves ${k}x + ${2 * k} = ${rhs} by dividing only ${k}x and ${rhs} by ${k} to get x + ${2 * k} = ${rhs / k}. What is wrong?`,
        correct: `Dividing both sides by ${k} must also divide +${2 * k} by ${k}, giving x + 2 = ${rhs / k} and x = ${xVal}.`,
        distractors: [
          { label: `You can never divide an equation by ${k}.`, explanation: `Dividing every term on both sides by a non-zero constant ${k} is valid and preserves equality.` },
          { label: `The right-hand side ${rhs} should be multiplied by ${k} instead.`, explanation: `To undo multiplying by ${k}, divide every term on both sides by ${k}.` },
          { label: `The learner should add ${2 * k} to ${rhs} before dividing.`, explanation: `The inverse of +${2 * k} is subtracting ${2 * k}, not adding it.` },
        ],
        solution: `Either divide every term by ${k} (x + 2 = ${rhs / k} → x = ${xVal}) or subtract ${2 * k} first (${k}x = ${k * xVal} → x = ${xVal}).`,
        difficulty: 3, reasoning: true,
      });
    },

    // 4: G9.EQN.BRACKETS — single bracket
    () => {
      const xVal = 4 + formIndex;
      const add = 2 + formIndex;
      const rhs = a * (xVal + add);
      return question({
        code, topic: 'ALG-EQN', form, sequence, skillCode: 'G9.EQN.BRACKETS',
        prompt: `Solve ${a}(x + ${add}) = ${rhs}.`,
        correct: `x = ${xVal}`,
        distractors: [
          { label: `x = ${xVal + 2 * add}`, explanation: `Adding ${add} instead of subtracting ${add} reverses the inverse step after dividing by ${a}.` },
          { label: `x = ${rhs - add}`, explanation: `Subtracting ${add} before dividing by ${a} forgets that ${a} multiplies the whole bracket.` },
          { label: `x = ${xVal + add}`, explanation: `Dividing by ${a} gives x + ${add} = ${xVal + add}; subtract ${add} to isolate x.` },
        ],
        solution: `Divide both sides by ${a}: x + ${add} = ${xVal + add}, so x = ${xVal}.`,
        verification: { kind: 'eqn-root', lhs: (x) => a * (x + add), rhs: () => rhs, roots: [xVal] },
      });
    },

    // 5: G9.EQN.BRACKETS — bracket + constant
    () => {
      const xVal = 5 + formIndex;
      const sub = 2 + formIndex;
      const extra = 3 + formIndex;
      const rhs = c * (xVal - sub) + extra;
      return question({
        code, topic: 'ALG-EQN', form, sequence, skillCode: 'G9.EQN.BRACKETS',
        prompt: `Solve ${c}(x − ${sub}) + ${extra} = ${rhs}.`,
        correct: `x = ${xVal}`,
        distractors: [
          { label: `x = ${xVal - 2}`, explanation: `Check by substituting: ${c}(${xVal - 2} − ${sub}) + ${extra} ≠ ${rhs}.` },
          { label: `x = ${xVal + sub}`, explanation: `Watch the signs when combining −${c * sub} + ${extra} after expanding.` },
          { label: `x = ${xVal - sub}`, explanation: `After isolating x − ${sub} = ${xVal - sub}, remember to add ${sub} to both sides.` },
        ],
        solution: `Subtract ${extra}: ${c}(x − ${sub}) = ${rhs - extra}. Divide by ${c}: x − ${sub} = ${xVal - sub} → x = ${xVal}.`,
        verification: { kind: 'eqn-root', lhs: (x) => c * (x - sub) + extra, rhs: () => rhs, roots: [xVal] },
      });
    },

    // 6: G9.EQN.BRACKETS — brackets on both sides
    () => {
      const leftC = 5 + formIndex;
      const rightC = 3 + formIndex;
      const xVal = 6 + formIndex;
      const leftSub = 2;
      const rightAdd = (leftC * (xVal - leftSub)) / rightC - xVal; // ensure integer! Let's construct cleanly:
      const k = 2 + formIndex;
      const rC = 2;
      const lC = 4;
      const rAdd = 3 + formIndex;
      const lSub = 1 + formIndex;
      // 4(x - lSub) = 2(x + rAdd) => 4x - 4lSub = 2x + 2rAdd => 2x = 4lSub + 2rAdd => x = 2lSub + rAdd
      const exactX = 2 * lSub + rAdd;
      return question({
        code, topic: 'ALG-EQN', form, sequence, skillCode: 'G9.EQN.BRACKETS',
        prompt: `Solve ${lC}(x − ${lSub}) = ${rC}(x + ${rAdd}).`,
        correct: `x = ${exactX}`,
        distractors: [
          { label: `x = ${lSub + rAdd}`, explanation: `This failed to distribute ${lC} to −${lSub} and ${rC} to +${rAdd} before solving.` },
          { label: `x = ${2 * lSub - rAdd}`, explanation: `Subtracting ${2 * rAdd} instead of keeping +${2 * rAdd} on the right side reversed the sign.` },
          { label: `x = ${exactX + 3}`, explanation: `Substituting x = ${exactX + 3} makes the left side ${lC * (exactX + 3 - lSub)} and the right side ${rC * (exactX + 3 + rAdd)}.` },
        ],
        solution: `Expand: ${lC}x − ${lC * lSub} = ${rC}x + ${rC * rAdd} → 2x = ${lC * lSub + rC * rAdd} → x = ${exactX}.`,
        difficulty: 3,
        verification: { kind: 'eqn-root', lhs: (x) => lC * (x - lSub), rhs: (x) => rC * (x + rAdd), roots: [exactX] },
      });
    },

    // 7: G9.EQN.BRACKETS — minus before bracket reasoning
    () => {
      const lead = 7 + 2 * formIndex;
      const sub = 2 + formIndex;
      const xVal = 4 + formIndex;
      const rhs = lead - 2 * (xVal - sub);
      return question({
        code, topic: 'ALG-EQN', form, sequence, skillCode: 'G9.EQN.BRACKETS',
        prompt: `Solve ${lead} − 2(x − ${sub}) = ${rhs}.`,
        correct: `x = ${xVal}`,
        distractors: [
          { label: `x = −${xVal}`, explanation: `Dividing a negative by −2 produces a positive root, not negative.` },
          { label: `x = ${xVal - 2 * sub}`, explanation: `Expanding −2(x − ${sub}) as −2x − ${2 * sub} missed that (−2)(−${sub}) = +${2 * sub}.` },
          { label: `x = ${xVal + 2}`, explanation: `Do not calculate ${lead} − 2 first; distribute −2 across the bracket before combining with ${lead}.` },
        ],
        solution: `${lead} − 2x + ${2 * sub} = ${rhs} → ${lead + 2 * sub} − 2x = ${rhs} → −2x = ${-2 * xVal} → x = ${xVal}.`,
        difficulty: 3, reasoning: true,
        verification: { kind: 'eqn-root', lhs: (x) => lead - 2 * (x - sub), rhs: () => rhs, roots: [xVal] },
      });
    },

    // 8: G9.EQN.FRACTIONS — x/d + c = t
    () => {
      const den = [3, 5, 6, 7][formIndex];
      const add = [4, 2, 5, 3][formIndex];
      const qVal = [6, 4, 3, 5][formIndex];
      const rhs = qVal + add;
      const xVal = den * qVal;
      return question({
        code, topic: 'ALG-EQN', form, sequence, skillCode: 'G9.EQN.FRACTIONS',
        prompt: `Solve x/${den} + ${add} = ${rhs}.`,
        correct: `x = ${xVal}`,
        distractors: [
          { label: `x = ${den * (rhs + add)}`, explanation: `Adding ${add} to ${rhs} instead of subtracting ${add} reverses the additive inverse.` },
          { label: `x = ${den * rhs - add}`, explanation: `Multiplying ${rhs} by ${den} while leaving ${add} unmultiplied breaks balance across the equation.` },
          { label: `x = ${qVal}`, explanation: `After finding x/${den} = ${qVal}, multiply both sides by ${den}.` },
        ],
        solution: `Subtract ${add}: x/${den} = ${qVal}. Multiply by ${den}: x = ${xVal}.`,
        verification: { kind: 'eqn-root', lhs: (x) => x / den + add, rhs: () => rhs, roots: [xVal] },
      });
    },

    // 9: G9.EQN.FRACTIONS — (x - a)/d = c
    () => {
      const den = [4, 5, 3, 6][formIndex];
      const sub = [3, 4, 7, 5][formIndex];
      const rhs = [5, 3, 6, 4][formIndex];
      const xVal = den * rhs + sub;
      return question({
        code, topic: 'ALG-EQN', form, sequence, skillCode: 'G9.EQN.FRACTIONS',
        prompt: `Solve (x − ${sub}) / ${den} = ${rhs}.`,
        correct: `x = ${xVal}`,
        distractors: [
          { label: `x = ${den * rhs - sub}`, explanation: `Subtracting ${sub} from ${den * rhs} instead of adding ${sub} reverses the inverse for −${sub}.` },
          { label: `x = ${den * (rhs + sub)}`, explanation: `Clear the denominator ${den} before adding ${sub}, because ${den} divides the entire numerator.` },
          { label: `x = ${rhs + sub}`, explanation: `Multiply both sides by ${den} to clear the denominator before isolating x.` },
        ],
        solution: `Multiply by ${den}: x − ${sub} = ${den * rhs}. Add ${sub}: x = ${xVal}.`,
        verification: { kind: 'eqn-root', lhs: (x) => (x - sub) / den, rhs: () => rhs, roots: [xVal] },
      });
    },

    // 10: G9.EQN.FRACTIONS — x/d1 + x/d2 = rhs
    () => {
      const pairs = [[2, 5, 7], [3, 4, 7], [2, 3, 15], [3, 5, 8]];
      const [d1, d2, rhs] = pairs[formIndex];
      const lcd = d1 * d2;
      const xVal = (rhs * lcd) / (d1 + d2);
      return question({
        code, topic: 'ALG-EQN', form, sequence, skillCode: 'G9.EQN.FRACTIONS',
        prompt: `Solve x/${d1} + x/${d2} = ${rhs}.`,
        correct: `x = ${xVal}`,
        distractors: [
          { label: `x = ${xVal + d1}`, explanation: `Check by substituting: (${xVal + d1})/${d1} + (${xVal + d1})/${d2} ≠ ${rhs}.` },
          { label: `x = ${rhs * lcd}`, explanation: `After clearing denominators to get ${d1 + d2}x = ${rhs * lcd}, divide by ${d1 + d2}.` },
          { label: `x = ${Math.round((rhs * (d1 + d2)) / 2)}`, explanation: `Do not add denominators together; multiply every term by the LCD ${lcd}.` },
        ],
        solution: `Multiply every term by LCD ${lcd}: ${d2}x + ${d1}x = ${rhs * lcd} → ${d1 + d2}x = ${rhs * lcd} → x = ${xVal}.`,
        difficulty: 3,
        verification: { kind: 'eqn-root', lhs: (x) => x / d1 + x / d2, rhs: () => rhs, roots: [xVal] },
      });
    },

    // 11: G9.EQN.FRACTIONS — partial LCD reasoning
    () => {
      const d1 = [3, 4, 5, 6][formIndex];
      const d2 = [2, 3, 2, 4][formIndex];
      const lcd = [6, 12, 10, 12][formIndex];
      const constTerm = [3, 2, 3, 1][formIndex];
      const c1 = lcd / d1;
      const c2 = lcd / d2;
      const xVal = (constTerm * lcd) / (c2 - c1);
      return question({
        code, topic: 'ALG-EQN', form, sequence, skillCode: 'G9.EQN.FRACTIONS',
        prompt: `When clearing denominators in x/${d1} + ${constTerm} = x/${d2} using LCD ${lcd}, which equation is valid?`,
        correct: `${c1}x + ${constTerm * lcd} = ${c2}x, giving x = ${xVal}`,
        distractors: [
          { label: `${c1}x + ${constTerm} = ${c2}x`, explanation: `Leaving the integer term +${constTerm} unmultiplied by ${lcd} breaks balance.` },
          { label: `${c1}x + ${constTerm * lcd} = x/${d2}`, explanation: `Multiplying only the left side by ${lcd} fails to preserve equality.` },
          { label: `${d1}x + ${constTerm * lcd} = ${d2}x`, explanation: `Divide the LCD ${lcd} by each denominator (${lcd} ÷ ${d1} = ${c1} and ${lcd} ÷ ${d2} = ${c2}).` },
        ],
        solution: `Multiply every term by ${lcd}: ${c1}x + ${constTerm * lcd} = ${c2}x → ${c2 - c1}x = ${constTerm * lcd} → x = ${xVal}.`,
        difficulty: 3, reasoning: true,
        verification: { kind: 'eqn-root', lhs: (x) => x / d1 + constTerm, rhs: (x) => x / d2, roots: [xVal] },
      });
    },

    // 12: G9.EQN.FACTORISED — HCF x² - mx = 0
    () => question({
      code, topic: 'ALG-EQN', form, sequence, skillCode: 'G9.EQN.FACTORISED',
      prompt: `Solve x² − ${m}x = 0.`,
      correct: `x = 0 or x = ${m}`,
      distractors: [
        { label: `x = ${m} only`, explanation: `Dividing by x loses the valid solution x = 0. Factor out x to get x(x − ${m}) = 0.` },
        { label: `x = 0 or x = −${m}`, explanation: `Setting x − ${m} = 0 gives x = +${m}, not −${m}.` },
        { label: `x = ${m} or x = −${m}`, explanation: `Testing −${m} gives ${2 * m * m} ≠ 0. This is HCF factorisation, not DOTS.` },
      ],
      solution: `Factor out x: x(x − ${m}) = 0 → x = 0 or x = ${m}.`,
      verification: { kind: 'eqn-root', lhs: (x) => x * x - m * x, rhs: () => 0, roots: [0, m] },
    }),

    // 13: G9.EQN.FACTORISED — DOTS x² - s² = 0
    () => {
      const s = [5, 7, 8, 9][formIndex];
      return question({
        code, topic: 'ALG-EQN', form, sequence, skillCode: 'G9.EQN.FACTORISED',
        prompt: `Solve x² − ${s * s} = 0.`,
        correct: `x = ${s} or x = −${s}`,
        distractors: [
          { label: `x = ${s} only`, explanation: `Taking only the positive root misses that (−${s})² − ${s * s} = 0 as well.` },
          { label: `x = ${s * s} or x = −${s * s}`, explanation: `Take the square root of ${s * s} when factoring (x − ${s})(x + ${s}) = 0.` },
          { label: `x = 0 or x = ${s}`, explanation: `Substituting x = 0 gives −${s * s} ≠ 0.` },
        ],
        solution: `Factorise by DOTS: (x − ${s})(x + ${s}) = 0 → x = ${s} or x = −${s}.`,
        verification: { kind: 'eqn-root', lhs: (x) => x * x - s * s, rhs: () => 0, roots: [s, -s] },
      });
    },

    // 14: G9.EQN.FACTORISED — trinomial x² + bx + c = 0
    () => {
      const r1 = [2, 3, 4, 5][formIndex];
      const r2 = [5, 4, 6, 7][formIndex];
      return question({
        code, topic: 'ALG-EQN', form, sequence, skillCode: 'G9.EQN.FACTORISED',
        prompt: `Solve ${polyQuad(1, r1 + r2, r1 * r2)} = 0.`,
        correct: `x = −${r1} or x = −${r2}`,
        distractors: [
          { label: `x = ${r1} or x = ${r2}`, explanation: `The factors are (x + ${r1})(x + ${r2}) = 0, so setting each factor to 0 makes both roots negative.` },
          { label: `x = −${r1} or x = ${r2}`, explanation: `Testing x = ${r2} gives a positive sum instead of 0.` },
          { label: `x = −1 or x = −${r1 * r2}`, explanation: `1 + ${r1 * r2} ≠ ${r1 + r2}, so that factor pair does not reconstruct the middle term.` },
        ],
        solution: `Factorise: (x + ${r1})(x + ${r2}) = 0 → x = −${r1} or x = −${r2}.`,
        difficulty: 3,
        verification: { kind: 'eqn-root', lhs: (x) => x * x + (r1 + r2) * x + r1 * r2, rhs: () => 0, roots: [-r1, -r2] },
      });
    },

    // 15: G9.EQN.FACTORISED — dividing-by-x fallacy reasoning
    () => {
      const n = [4, 6, 8, 9][formIndex];
      return question({
        code, topic: 'ALG-EQN', form, sequence, skillCode: 'G9.EQN.FACTORISED',
        prompt: `A learner solves x² = ${n}x by dividing both sides by x to get only x = ${n}. Why is this method flawed?`,
        correct: `Dividing by x deletes the valid root x = 0; rearrange to x(x − ${n}) = 0 first.`,
        distractors: [
          { label: `It misses the negative root x = −${n}.`, explanation: `Substituting −${n} gives ${n * n} = −${n * n}, which is false.` },
          { label: `Nothing is flawed because x = ${n} is the only solution.`, explanation: `Substituting x = 0 gives 0² = ${n}(0), proving x = 0 is a second solution.` },
          { label: `It misses x = 1 because x ÷ x = 1.`, explanation: `Substituting x = 1 gives 1 = ${n}, which is false.` },
        ],
        solution: `Move all terms to one side: x² − ${n}x = 0 → x(x − ${n}) = 0, giving both x = 0 and x = ${n}.`,
        difficulty: 3, reasoning: true,
      });
    },

    // 16: G9.EQN.ZERO_PRODUCT — reasoning
    () => {
      const u = [3, 4, 5, 6][formIndex];
      const v = [2, 3, 4, 5][formIndex];
      return question({
        code, topic: 'ALG-EQN', form, sequence, skillCode: 'G9.EQN.ZERO_PRODUCT',
        prompt: `Solve (2x − ${2 * u})(x + ${v}) = 0.`,
        correct: `x = ${u} or x = −${v}`,
        distractors: [
          { label: `x = ${2 * u} or x = −${v}`, explanation: `In 2x − ${2 * u} = 0, remember to divide by 2 after adding ${2 * u}.` },
          { label: `x = −${u} or x = ${v}`, explanation: `Both signs are reversed; test x = −${u} in 2x − ${2 * u} to see it is non-zero.` },
          { label: `x = ${u} or x = ${v}`, explanation: `Setting x + ${v} = 0 gives x = −${v}, not +${v}.` },
        ],
        solution: `2x − ${2 * u} = 0 → x = ${u}, and x + ${v} = 0 → x = −${v}.`,
        difficulty: 3, reasoning: true,
        verification: { kind: 'eqn-root', lhs: (x) => (2 * x - 2 * u) * (x + v), rhs: () => 0, roots: [u, -v] },
      });
    },

    // 17: G9.EQN.EXPONENTIAL — reasoning
    () => {
      const specs = [
        { base: 2, shift: 1, exp: 4, rhs: 16, xVal: 3 },
        { base: 3, shift: 2, exp: 4, rhs: 81, xVal: 2 },
        { base: 2, shift: 2, exp: 6, rhs: 64, xVal: 4 },
        { base: 5, shift: 1, exp: 3, rhs: 125, xVal: 2 },
      ][formIndex];
      return question({
        code, topic: 'ALG-EQN', form, sequence, skillCode: 'G9.EQN.EXPONENTIAL',
        prompt: `Solve ${specs.base}^(x + ${specs.shift}) = ${specs.rhs}.`,
        correct: `x = ${specs.xVal}`,
        distractors: [
          { label: `x = ${specs.exp}`, explanation: `${specs.rhs} = ${specs.base}^${specs.exp} gives x + ${specs.shift} = ${specs.exp}; remember to subtract ${specs.shift}.` },
          { label: `x = ${specs.exp + specs.shift}`, explanation: `Adding ${specs.shift} instead of subtracting ${specs.shift} reverses the inverse step.` },
          { label: `x = ${specs.rhs / specs.base}`, explanation: `Dividing ${specs.rhs} by ${specs.base} treats an exponential equation as linear multiplication.` },
        ],
        solution: `Rewrite ${specs.rhs} as ${specs.base}^${specs.exp}. Equating exponents: x + ${specs.shift} = ${specs.exp} → x = ${specs.xVal}.`,
        difficulty: 3, reasoning: true,
        verification: { kind: 'eqn-root', lhs: (x) => specs.base ** (x + specs.shift), rhs: () => specs.rhs, roots: [specs.xVal] },
      });
    },
  ];

  if (form === 'TOPIC-BASELINE') {
    const extraZero = () => question({
      code, topic: 'ALG-EQN', form, sequence, skillCode: 'G9.EQN.ZERO_PRODUCT',
      prompt: 'A learner solves (x − 3)(x + 2) = 10 by setting x − 3 = 10 or x + 2 = 10. Why does that fail?',
      correct: 'The zero-product principle applies only when the product equals 0, not 10.',
      distractors: [
        { label: 'Each factor should be set equal to 5 because 5 + 5 = 10.', explanation: 'Infinitely many factor pairs multiply to 10; you must expand and rearrange to 0 first.' },
        { label: 'Brackets can never appear in a quadratic equation.', explanation: 'Factored brackets work cleanly whenever the other side of the equation is 0.' },
        { label: 'Only x − 3 = 10 is needed because linear factors give one root.', explanation: 'Neither factor is guaranteed to equal 10 when their product is 10.' },
      ],
      solution: 'Two numbers can multiply to 10 without either being 10 (e.g. 2 × 5 = 10). Only a product of 0 guarantees a factor is 0.',
      difficulty: 3, reasoning: true,
    });
    const extraExp = () => question({
      code, topic: 'ALG-EQN', form, sequence, skillCode: 'G9.EQN.EXPONENTIAL',
      prompt: 'Solve 4^(3x) = 1.',
      correct: 'x = 0',
      distractors: [
        { label: 'x = 1/3', explanation: 'At x = 1/3, 4¹ = 4 ≠ 1. Rewrite 1 as 4⁰ instead.' },
        { label: 'x = 1/12', explanation: 'Dividing 1 by 12 treats 4^(3x) as 4 × 3x instead of an exponent.' },
        { label: 'x = −1', explanation: 'At x = −1, 4⁻³ = 1/64 ≠ 1.' },
      ],
      solution: 'Since 4⁰ = 1, 4^(3x) = 4⁰ → 3x = 0 → x = 0.',
      difficulty: 3, reasoning: true,
      verification: { kind: 'eqn-root', lhs: (x) => 4 ** (3 * x), rhs: () => 1, roots: [0] },
    });
    const map = [0, 3, 4, 7, 8, 11, 12, 15, 16, 17];
    if (slot < 10) return slots[map[slot]]();
    return slot === 10 ? extraZero() : extraExp();
  }

  return slots[slot]();
}

// ============================================================================
// TOPIC 3: FUNCTIONS AND RELATIONSHIPS (FUNC)
// Critical skills (3): G9.FUNC.INPUT_OUTPUT, G9.FUNC.RULE_FROM_TABLE,
//                      G9.FUNC.EQUIVALENT_FORMS
// ============================================================================
function funcTopic(formIndex, slot, form, sequence) {
  const code = `Q.G9.T2F.FUNC.${form}.${sequence}`;
  const m = [3, 5, 4, 6][formIndex];
  const c = [2, 4, 7, 5][formIndex];
  const xIn = [4, 3, 6, 7][formIndex];

  const slots = [
    // 0: G9.FUNC.INPUT_OUTPUT — forward output
    () => {
      const yOut = m * xIn - c;
      return question({
        code, topic: 'FUNC', form, sequence, skillCode: 'G9.FUNC.INPUT_OUTPUT',
        prompt: `For the rule y = ${m}x − ${c}, what is the output when the input is x = ${xIn}?`,
        correct: `${yOut}`,
        distractors: [
          { label: `${m * xIn + c}`, explanation: `Adding ${c} instead of subtracting ${c} ignores the minus sign in ${m}x − ${c}.` },
          { label: `${m * (xIn - c)}`, explanation: `There are no brackets around x − ${c}; multiply ${m} × ${xIn} before subtracting ${c}.` },
          { label: `${xIn - c}`, explanation: `Remember to multiply the input ${xIn} by ${m} before subtracting ${c}.` },
        ],
        solution: `Substitute x = ${xIn}: y = ${m}(${xIn}) − ${c} = ${m * xIn} − ${c} = ${yOut}.`,
        verification: { kind: 'numeric', actual: m * xIn - c, expected: yOut },
      });
    },

    // 1: G9.FUNC.INPUT_OUTPUT — inverse input from output
    () => {
      const xAns = 5 + formIndex;
      const yGiven = m * xAns + c;
      return question({
        code, topic: 'FUNC', form, sequence, skillCode: 'G9.FUNC.INPUT_OUTPUT',
        prompt: `For the rule y = ${m}x + ${c}, what input x produces the output y = ${yGiven}?`,
        correct: `x = ${xAns}`,
        distractors: [
          { label: `x = ${m * yGiven + c}`, explanation: `This substituted the output ${yGiven} into x instead of solving ${m}x + ${c} = ${yGiven}.` },
          { label: `x = ${yGiven - c}`, explanation: `After subtracting ${c} to get ${m}x = ${yGiven - c}, divide by ${m}.` },
          { label: `x = ${xAns + 2}`, explanation: `Substituting x = ${xAns + 2} gives y = ${m * (xAns + 2) + c}, which does not match ${yGiven}.` },
        ],
        solution: `Set ${m}x + ${c} = ${yGiven} → ${m}x = ${yGiven - c} → x = ${xAns}.`,
        verification: { kind: 'eqn-root', lhs: (x) => m * x + c, rhs: () => yGiven, roots: [xAns] },
      });
    },

    // 2: G9.FUNC.INPUT_OUTPUT — signed flow diagram
    () => {
      const mult = -(2 + formIndex);
      const add = 5 + 2 * formIndex;
      const inp = -(3 + formIndex);
      const out = mult * inp + add;
      return question({
        code, topic: 'FUNC', form, sequence, skillCode: 'G9.FUNC.INPUT_OUTPUT',
        prompt: `A flow diagram multiplies an input by ${mult} and then adds ${add}. What is the output for input ${inp}?`,
        correct: `${out}`,
        distractors: [
          { label: `${-mult * inp + add}`, explanation: `Two negative factors (${mult} × ${inp}) produce a positive product, not negative.` },
          { label: `${mult * (inp + add)}`, explanation: `Follow the flow diagram in order: multiply by ${mult} before adding ${add}.` },
          { label: `${-out}`, explanation: `Both ${mult * inp} and ${add} are positive, so their sum is positive.` },
        ],
        solution: `(${inp}) × (${mult}) = ${mult * inp}; then ${mult * inp} + ${add} = ${out}.`,
        difficulty: 3,
        verification: { kind: 'numeric', actual: mult * inp + add, expected: out },
      });
    },

    // 3: G9.FUNC.INPUT_OUTPUT — negative input in formula
    () => {
      const negIn = -(2 + formIndex);
      const yOut = -m * negIn - c;
      return question({
        code, topic: 'FUNC', form, sequence, skillCode: 'G9.FUNC.INPUT_OUTPUT',
        prompt: `Evaluate y = −${m}x − ${c} when x = ${negIn}.`,
        correct: `${yOut}`,
        distractors: [
          { label: `${m * negIn - c}`, explanation: `Multiplying −${m} by ${negIn} gives +${-m * negIn}, not −${-m * negIn}.` },
          { label: `${-m * negIn + c}`, explanation: `Keep the subtraction sign in −${c} after evaluating −${m}(${negIn}).` },
          { label: `${-m + negIn - c}`, explanation: `−${m}x means −${m} multiplied by x, not added to x.` },
        ],
        solution: `y = (−${m})(${negIn}) − ${c} = ${-m * negIn} − ${c} = ${yOut}.`,
        verification: { kind: 'numeric', actual: -m * negIn - c, expected: yOut },
      });
    },

    // 4: G9.FUNC.INPUT_OUTPUT — reasoning swapped input/output
    () => {
      const yGiven = 3 * (4 + formIndex) - 2;
      const wrongOut = 3 * yGiven - 2;
      const realX = 4 + formIndex;
      return question({
        code, topic: 'FUNC', form, sequence, skillCode: 'G9.FUNC.INPUT_OUTPUT',
        prompt: `For y = 3x − 2 with output y = ${yGiven}, a learner calculates 3(${yGiven}) − 2 = ${wrongOut}. What is the error?`,
        correct: `They substituted the output ${yGiven} for x instead of solving 3x − 2 = ${yGiven} to get x = ${realX}.`,
        distractors: [
          { label: `They should have added 2 after multiplying 3 by ${yGiven}.`, explanation: `${yGiven} is the output y, so it must not be substituted for x at all.` },
          { label: `They should have divided ${yGiven} by 3 before adding 2.`, explanation: `To solve 3x − 2 = ${yGiven}, add 2 first and then divide by 3.` },
          { label: `The calculation is correct because x and y always take the same value.`, explanation: `At x = ${wrongOut}, y = ${3 * wrongOut - 2}, not ${yGiven}.` },
        ],
        solution: `Replace y (not x) with ${yGiven}: 3x − 2 = ${yGiven} → 3x = ${yGiven + 2} → x = ${realX}.`,
        difficulty: 3, reasoning: true,
      });
    },

    // 5: G9.FUNC.RULE_FROM_TABLE — increasing linear table
    () => {
      const step = [2, 4, 5, 3][formIndex];
      const intercept = [5, 3, 2, 7][formIndex];
      const pairs = [1, 2, 3, 4].map((x) => `(${x}, ${step * x + intercept})`).join(', ');
      return question({
        code, topic: 'FUNC', form, sequence, skillCode: 'G9.FUNC.RULE_FROM_TABLE',
        prompt: `A table contains (x, y) pairs ${pairs}. Which rule matches every pair?`,
        correct: `y = ${polyLinear(step, intercept)}`,
        distractors: [
          { label: `y = ${polyLinear(step, step + intercept)}`, explanation: `Using the first output ${step + intercept} as the constant fails at x = 1.` },
          { label: `y = ${step + intercept}x`, explanation: `This fits only x = 1; at x = 2 it gives ${2 * (step + intercept)} instead of ${2 * step + intercept}.` },
          { label: `y = ${polyLinear(intercept, step)}`, explanation: `This swapped the constant step (${step}) with the constant term (${intercept}).` },
        ],
        solution: `y grows by ${step} per +1 in x, so y = ${step}x + c. At x = 1: ${step} + c = ${step + intercept} → c = ${intercept}.`,
        verification: { kind: 'table-rule', xs: [1, 2, 3, 4], ys: [1, 2, 3, 4].map((x) => step * x + intercept), fn: (x) => step * x + intercept },
      });
    },

    // 6: G9.FUNC.RULE_FROM_TABLE — decreasing linear table
    () => {
      const drop = [3, 4, 2, 5][formIndex];
      const intercept = [8, 10, 7, 12][formIndex];
      const pairs = [0, 1, 2, 3].map((x) => `(${x}, ${-drop * x + intercept})`).join(', ');
      return question({
        code, topic: 'FUNC', form, sequence, skillCode: 'G9.FUNC.RULE_FROM_TABLE',
        prompt: `A table contains (x, y) pairs ${pairs}. Which formula represents this table?`,
        correct: `y = ${polyLinear(-drop, intercept)}`,
        distractors: [
          { label: `y = ${polyLinear(drop, intercept)}`, explanation: `A positive slope +${drop} makes outputs increase instead of decrease.` },
          { label: `y = ${polyLinear(-drop, -intercept)}`, explanation: `At x = 0, the table shows y = +${intercept}, not −${intercept}.` },
          { label: `y = ${polyLinear(intercept, -drop)}`, explanation: `The output at x = 0 (${intercept}) is the constant term, while −${drop} is the rate of change.` },
        ],
        solution: `Each +1 in x changes y by −${drop}, and at x = 0, y = ${intercept}, so y = ${polyLinear(-drop, intercept)}.`,
        verification: { kind: 'table-rule', xs: [0, 1, 2, 3], ys: [0, 1, 2, 3].map((x) => -drop * x + intercept), fn: (x) => -drop * x + intercept },
      });
    },

    // 7: G9.FUNC.RULE_FROM_TABLE — linear with negative constant
    () => {
      const step = [4, 3, 6, 5][formIndex];
      const sub = [3, 5, 4, 6][formIndex];
      const pairs = [1, 2, 3, 4].map((x) => `(${x}, ${step * x - sub})`).join(', ');
      return question({
        code, topic: 'FUNC', form, sequence, skillCode: 'G9.FUNC.RULE_FROM_TABLE',
        prompt: `Find the algebraic rule for the input-output pairs ${pairs}.`,
        correct: `y = ${polyLinear(step, -sub)}`,
        distractors: [
          { label: `y = ${polyLinear(step, sub)}`, explanation: `At x = 1, ${step}(1) + ${sub} = ${step + sub}, not ${step - sub}.` },
          { label: `y = ${polyLinear(step, step - sub)}`, explanation: `At x = 1, the output is ${step - sub}, so c = ${step - sub} − ${step} = −${sub}.` },
          { label: `y = ${polyLinear(sub, -step)}`, explanation: `Check the constant difference between outputs: it is +${step}, not +${sub}.` },
        ],
        solution: `Constant step is +${step}. At x = 1: ${step}(1) + c = ${step - sub} → c = −${sub}, giving y = ${polyLinear(step, -sub)}.`,
        difficulty: 3,
        verification: { kind: 'table-rule', xs: [1, 2, 3, 4], ys: [1, 2, 3, 4].map((x) => step * x - sub), fn: (x) => step * x - sub },
      });
    },

    // 8: G9.FUNC.RULE_FROM_TABLE — quadratic non-linear table
    () => {
      const add = [1, 2, 3, 5][formIndex];
      const pairs = [1, 2, 3, 4].map((x) => `(${x}, ${x * x + add})`).join(', ');
      return question({
        code, topic: 'FUNC', form, sequence, skillCode: 'G9.FUNC.RULE_FROM_TABLE',
        prompt: `A table shows (x, y) pairs ${pairs}. Which rule matches all four pairs?`,
        correct: `y = x² + ${add}`,
        distractors: [
          { label: `y = 3x + ${add - 2}`, explanation: `This matches x = 1 and x = 2, but at x = 3 gives ${9 + add - 2} instead of ${9 + add}.` },
          { label: `y = 2x + ${add - 1}`, explanation: `Differences between outputs are +3, +5, +7 (not constant), so no linear rule fits.` },
          { label: `y = x² − ${add}`, explanation: `At x = 1, 1² − ${add} = ${1 - add} instead of ${1 + add}.` },
        ],
        solution: `Each output equals x² + ${add}: 1+${add}, 4+${add}, 9+${add}, 16+${add}.`,
        difficulty: 3, reasoning: true,
        verification: { kind: 'table-rule', xs: [1, 2, 3, 4], ys: [1, 2, 3, 4].map((x) => x * x + add), fn: (x) => x * x + add },
      });
    },

    // 9: G9.FUNC.RULE_FROM_TABLE — single-row check fallacy reasoning
    () => {
      const step = [3, 5, 4, 6][formIndex];
      const cVal = [4, 2, 5, 3][formIndex];
      const y1 = step + cVal;
      const y2 = 2 * step + cVal;
      const y3 = 3 * step + cVal;
      return question({
        code, topic: 'FUNC', form, sequence, skillCode: 'G9.FUNC.RULE_FROM_TABLE',
        prompt: `For pairs (1, ${y1}), (2, ${y2}), (3, ${y3}), why is y = ${y1}x rejected even though it works at x = 1?`,
        correct: `At x = 2, ${y1}(2) = ${2 * y1} instead of ${y2}; the constant step +${step} gives y = ${polyLinear(step, cVal)}.`,
        distractors: [
          { label: `Because y = ${y1}x fails at x = 1 as well.`, explanation: `At x = 1, ${y1}(1) = ${y1} matches the first pair; testing additional rows exposes the error.` },
          { label: `Because linear rules must always have a negative constant term.`, explanation: `Linear rules can have positive, negative or zero constants; the rule must simply match every pair.` },
          { label: `Because ${y1} is too large to be a multiplier.`, explanation: `Any real multiplier is allowed; ${step} is chosen specifically because y rises by ${step} per step.` },
        ],
        solution: `A rule must hold for all rows. Here y increases by ${step} each time, so y = ${polyLinear(step, cVal)}.`,
        difficulty: 3, reasoning: true,
      });
    },

    // 10: G9.FUNC.EQUIVALENT_FORMS — verbal to formula
    () => {
      const mult = [3, 4, 5, 6][formIndex];
      const sub = [2, 7, 3, 9][formIndex];
      const multWord = ['triple', 'multiply by 4', 'multiply by 5', 'multiply by 6'][formIndex];
      return question({
        code, topic: 'FUNC', form, sequence, skillCode: 'G9.FUNC.EQUIVALENT_FORMS',
        prompt: `Which equation matches the verbal rule “${multWord} the input x and then subtract ${sub}”?`,
        correct: `y = ${mult}x − ${sub}`,
        distractors: [
          { label: `y = ${mult}(x − ${sub})`, explanation: `Brackets subtract ${sub} before multiplying, giving ${mult}x − ${mult * sub}.` },
          { label: `y = ${sub} − ${mult}x`, explanation: `Subtracting ${sub} from ${mult}x is different from subtracting ${mult}x from ${sub}.` },
          { label: `y = x^${mult} − ${sub}`, explanation: `Multiplying by ${mult} is ${mult}x, whereas x^${mult} raises x to a power.` },
        ],
        solution: `Multiplying x by ${mult} gives ${mult}x, then subtracting ${sub} yields y = ${mult}x − ${sub}.`,
        verification: { kind: 'poly-identity', lhs: (x) => mult * x - sub, rhs: (x) => mult * x - sub },
      });
    },

    // 11: G9.FUNC.EQUIVALENT_FORMS — ordered pair check
    () => {
      const xTest = [3, 4, 2, 5][formIndex];
      const yTest = m * xTest - c;
      return question({
        code, topic: 'FUNC', form, sequence, skillCode: 'G9.FUNC.EQUIVALENT_FORMS',
        prompt: `Which ordered pair lies on the relationship y = ${m}x − ${c}?`,
        correct: `(${xTest}, ${yTest})`,
        distractors: [
          { label: `(${xTest}, ${m * xTest + c})`, explanation: `Adding ${c} instead of subtracting ${c} gives the wrong y-value for x = ${xTest}.` },
          { label: `(0, ${c})`, explanation: `Substituting x = 0 into y = ${m}x − ${c} gives y = −${c}, not +${c}.` },
          { label: `(${m}, ${c})`, explanation: `Substituting x = ${m} into y = ${m}x − ${c} gives y = ${m * m - c}, not ${c}.` },
        ],
        solution: `Substitute x = ${xTest}: y = ${m}(${xTest}) − ${c} = ${yTest}, so (${xTest}, ${yTest}) lies on the graph.`,
        verification: { kind: 'numeric', actual: m * xTest - c, expected: yTest },
      });
    },

    // 12: G9.FUNC.EQUIVALENT_FORMS — two-point linear extension
    () => {
      const slope = [3, 2, 4, 5][formIndex];
      const y0 = [1, 5, 2, 3][formIndex];
      const y2 = 2 * slope + y0;
      const y5 = 5 * slope + y0;
      return question({
        code, topic: 'FUNC', form, sequence, skillCode: 'G9.FUNC.EQUIVALENT_FORMS',
        prompt: `A linear graph passes through (0, ${y0}) and (2, ${y2}). Which ordered pair also belongs to this relationship?`,
        correct: `(5, ${y5})`,
        distractors: [
          { label: `(5, ${y5 - y0})`, explanation: `This ignored the starting value y = ${y0} at x = 0.` },
          { label: `(5, ${y2 + 3})`, explanation: `y rises by ${slope} for each +1 in x, so 3 steps from x = 2 add ${3 * slope}, not 3.` },
          { label: `(5, ${5 * y2 / 2})`, explanation: `Proportional scaling from (2, ${y2}) only works when the line passes through (0, 0).` },
        ],
        solution: `Rate of change is (${y2} − ${y0}) ÷ 2 = ${slope} and y-intercept is ${y0}, so y = ${slope}x + ${y0}. At x = 5, y = ${y5}.`,
        difficulty: 3, reasoning: true,
        verification: { kind: 'numeric', actual: slope * 5 + y0, expected: y5 },
      });
    },

    // 13: G9.FUNC.EQUIVALENT_FORMS — flow diagram to equation
    () => {
      const add = [3, 4, 2, 5][formIndex];
      const mult = [2, 3, 5, 4][formIndex];
      return question({
        code, topic: 'FUNC', form, sequence, skillCode: 'G9.FUNC.EQUIVALENT_FORMS',
        prompt: `A flow diagram takes input x, adds ${add} first, and then multiplies the result by ${mult}. Which equation is equivalent?`,
        correct: `y = ${mult}x + ${mult * add}`,
        distractors: [
          { label: `y = ${mult}x + ${add}`, explanation: `Because +${add} happens BEFORE multiplying by ${mult}, write ${mult}(x + ${add}) = ${mult}x + ${mult * add}.` },
          { label: `y = ${add}x + ${mult}`, explanation: `This swapped the multiplier (${mult}) and the added number (${add}).` },
          { label: `y = x + ${mult * add}`, explanation: `The factor ${mult} multiplies x as well as ${add}.` },
        ],
        solution: `Adding ${add} first gives (x + ${add}); multiplying by ${mult} gives y = ${mult}(x + ${add}) = ${mult}x + ${mult * add}.`,
        difficulty: 3,
        verification: { kind: 'poly-identity', lhs: (x) => mult * (x + add), rhs: (x) => mult * x + mult * add },
      });
    },

    // 14: G9.FUNC.EQUIVALENT_FORMS — proving equivalence reasoning
    () => {
      const mult = [2, 3, 4, 5][formIndex];
      const add = [3, 1, 2, 4][formIndex];
      return question({
        code, topic: 'FUNC', form, sequence, skillCode: 'G9.FUNC.EQUIVALENT_FORMS',
        prompt: `Which check confirms that y = ${mult}(x + ${add}) and y = ${mult}x + ${mult * add} are equivalent representations?`,
        correct: `Expanding ${mult}(x + ${add}) yields ${mult}x + ${mult * add}, so both give identical outputs for every input x.`,
        distractors: [
          { label: `They are not equivalent because one uses brackets and the other does not.`, explanation: `Different algebraic forms can represent the exact same input-output relationship.` },
          { label: `They agree only at x = 0 and differ for positive inputs.`, explanation: `Test x = 2: ${mult}(2 + ${add}) = ${mult * (2 + add)} and ${mult}(2) + ${mult * add} = ${mult * 2 + mult * add}.` },
          { label: `Equivalence requires both equations to look character-for-character identical.`, explanation: `Equivalent forms have the same mathematical value for every input even when written differently.` },
        ],
        solution: `By the distributive law, ${mult}(x + ${add}) = ${mult}x + ${mult * add} for all real x.`,
        difficulty: 3, reasoning: true,
      });
    },

    // 15: G9.FUNC.EQUIVALENT_FORMS — spotting non-equivalent representation reasoning
    () => {
      const k = [2, 3, 4, 5][formIndex];
      return question({
        code, topic: 'FUNC', form, sequence, skillCode: 'G9.FUNC.EQUIVALENT_FORMS',
        prompt: `Four descriptions claim to show the same relationship as y = ${k}x + 1. Which one does NOT match?`,
        correct: `Flow diagram: input x → [+ 1] → [× ${k}] → output y`,
        distractors: [
          { label: `Table containing (0, 1), (1, ${k + 1}) and (2, ${2 * k + 1})`, explanation: `Every pair in this table satisfies y = ${k}x + 1.` },
          { label: `Verbal rule: multiply the input by ${k} and then add 1`, explanation: `Multiplying by ${k} first and then adding 1 produces y = ${k}x + 1.` },
          { label: `Straight line passing through (0, 1) and (3, ${3 * k + 1})`, explanation: `Both (0, 1) and (3, ${3 * k + 1}) satisfy y = ${k}x + 1.` },
        ],
        solution: `Adding 1 before multiplying by ${k} gives y = ${k}(x + 1) = ${k}x + ${k}, which differs from ${k}x + 1 (e.g. at x = 0).`,
        difficulty: 3, reasoning: true,
      });
    },
  ];

  if (form === 'TOPIC-BASELINE') {
    // 4 per each of the 3 critical skills = 12 items
    const map = [0, 1, 2, 4, 5, 6, 8, 9, 10, 11, 12, 15];
    return slots[map[slot]]();
  }

  return slots[slot]();
}

// ============================================================================
// TERM 2 ENTRY BASELINE (G9-T2-ENTRY-BASELINE-A) — 12 balanced items
// ============================================================================
function entryBaseline() {
  const form = 'ENTRY-BASELINE-A';
  const items = [
    // 4 Algebraic Expressions
    question({
      code: 'Q.G9.T2F.ENTRY.1', topic: 'ALG-EXPR', form, sequence: 1, skillCode: 'G9.ALG.DISTRIBUTIVE',
      prompt: 'Expand and simplify −4(2x − 9).',
      correct: '−8x + 36',
      distractors: [
        { label: '−8x − 36', explanation: 'Multiplying −4 by −9 gives +36, not −36.' },
        { label: '−8x − 9', explanation: 'Distribute −4 to −9 as well as 2x.' },
        { label: '8x − 36', explanation: 'Check both signs when multiplying by −4.' },
      ],
      solution: '(−4)(2x) + (−4)(−9) = −8x + 36.',
      verification: { kind: 'poly-identity', lhs: (x) => -4 * (2 * x - 9), rhs: (x) => -8 * x + 36 },
    }),
    question({
      code: 'Q.G9.T2F.ENTRY.2', topic: 'ALG-EXPR', form, sequence: 2, skillCode: 'G9.ALG.EXPAND.BINOMIAL',
      prompt: 'Expand and simplify (x + 2)(x − 7).',
      correct: 'x² − 5x − 14',
      distractors: [
        { label: 'x² − 14', explanation: 'Include the outer and inner cross terms −7x + 2x = −5x.' },
        { label: 'x² + 5x − 14', explanation: '−7x + 2x combines to −5x, not +5x.' },
        { label: 'x² − 9x − 14', explanation: 'Adding 2 + 7 with a negative sign ignores that +2x is positive.' },
      ],
      solution: 'x² − 7x + 2x − 14 = x² − 5x − 14.',
      verification: { kind: 'poly-identity', lhs: (x) => (x + 2) * (x - 7), rhs: (x) => x * x - 5 * x - 14 },
    }),
    question({
      code: 'Q.G9.T2F.ENTRY.3', topic: 'ALG-EXPR', form, sequence: 3, skillCode: 'G9.ALG.FACTOR.COMMON',
      prompt: 'Factorise completely: 15a² − 10a.',
      correct: '5a(3a − 2)',
      distractors: [
        { label: '5(3a² − 2a)', explanation: 'Both terms also share the variable factor a.' },
        { label: '5a(3a − 10)', explanation: 'Divide −10a by 5a to get −2, not −10.' },
        { label: '5a(3a + 2)', explanation: 'Preserve the minus sign from 15a² − 10a.' },
      ],
      solution: 'HCF(15a², 10a) = 5a. Dividing each term by 5a gives 5a(3a − 2).',
      verification: { kind: 'poly-identity', lhs: (a) => 15 * a * a - 10 * a, rhs: (a) => 5 * a * (3 * a - 2) },
    }),
    question({
      code: 'Q.G9.T2F.ENTRY.4', topic: 'ALG-EXPR', form, sequence: 4, skillCode: 'G9.ALG.FACTOR.DOTS',
      prompt: 'Factorise completely: 4x² − 81.',
      correct: '(2x − 9)(2x + 9)',
      distractors: [
        { label: '(2x − 9)²', explanation: '(2x − 9)² expands to 4x² − 36x + 81, not 4x² − 81.' },
        { label: '(4x − 9)(4x + 9)', explanation: 'Take √4 = 2 as well as √81 = 9.' },
        { label: '(2x − 81)(2x + 1)', explanation: 'Expanding leaves a middle term −160x.' },
      ],
      solution: '4x² − 81 = (2x)² − 9² = (2x − 9)(2x + 9).',
      difficulty: 3, reasoning: true,
      verification: { kind: 'poly-identity', lhs: (x) => 4 * x * x - 81, rhs: (x) => (2 * x - 9) * (2 * x + 9) },
    }),

    // 4 Algebraic Equations
    question({
      code: 'Q.G9.T2F.ENTRY.5', topic: 'ALG-EQN', form, sequence: 5, skillCode: 'G9.EQN.MULTI_STEP',
      prompt: 'Solve 8x − 5 = 3x + 20.',
      correct: 'x = 5',
      distractors: [
        { label: 'x = 3', explanation: 'Add 5 to 20 to undo −5 (giving 5x = 25), rather than subtracting 5.' },
        { label: 'x = 25', explanation: 'Divide 25 by 5 after reaching 5x = 25.' },
        { label: 'x = 15/11', explanation: 'Subtract 3x from 8x rather than adding 8x + 3x.' },
      ],
      solution: 'Subtract 3x: 5x − 5 = 20. Add 5: 5x = 25 → x = 5.',
      verification: { kind: 'eqn-root', lhs: (x) => 8 * x - 5, rhs: (x) => 3 * x + 20, roots: [5] },
    }),
    question({
      code: 'Q.G9.T2F.ENTRY.6', topic: 'ALG-EQN', form, sequence: 6, skillCode: 'G9.EQN.BRACKETS',
      prompt: 'Solve 5(x − 2) = 3(x + 4).',
      correct: 'x = 11',
      distractors: [
        { label: 'x = 1', explanation: 'Add 10 to 12 to undo −10 on the left side: 2x = 22.' },
        { label: 'x = 3', explanation: 'Distribute 5 to −2 and 3 to +4 before collecting terms.' },
        { label: 'x = 22', explanation: 'After reaching 2x = 22, divide both sides by 2.' },
      ],
      solution: '5x − 10 = 3x + 12 → 2x = 22 → x = 11.',
      verification: { kind: 'eqn-root', lhs: (x) => 5 * (x - 2), rhs: (x) => 3 * (x + 4), roots: [11] },
    }),
    question({
      code: 'Q.G9.T2F.ENTRY.7', topic: 'ALG-EQN', form, sequence: 7, skillCode: 'G9.EQN.FRACTIONS',
      prompt: 'Solve (x + 3) / 4 = 5.',
      correct: 'x = 17',
      distractors: [
        { label: 'x = 23', explanation: 'Subtract 3 from 20 to undo +3, rather than adding 3.' },
        { label: 'x = 8', explanation: 'Clear the denominator 4 first by multiplying both sides by 4.' },
        { label: 'x = 2', explanation: 'Multiply 5 by 4 before subtracting 3.' },
      ],
      solution: 'Multiply by 4: x + 3 = 20. Subtract 3: x = 17.',
      verification: { kind: 'eqn-root', lhs: (x) => (x + 3) / 4, rhs: () => 5, roots: [17] },
    }),
    question({
      code: 'Q.G9.T2F.ENTRY.8', topic: 'ALG-EQN', form, sequence: 8, skillCode: 'G9.EQN.FACTORISED',
      prompt: 'Solve x² − 11x + 24 = 0.',
      correct: 'x = 3 or x = 8',
      distractors: [
        { label: 'x = −3 or x = −8', explanation: 'The factors are (x − 3)(x − 8) = 0, so both roots are positive.' },
        { label: 'x = 4 or x = 6', explanation: '4 + 6 = 10, not 11. Find the factor pair of 24 summing to 11.' },
        { label: 'x = 2 or x = 12', explanation: '2 + 12 = 14 instead of 11.' },
      ],
      solution: '(x − 3)(x − 8) = 0 → x = 3 or x = 8.',
      difficulty: 3, reasoning: true,
      verification: { kind: 'eqn-root', lhs: (x) => x * x - 11 * x + 24, rhs: () => 0, roots: [3, 8] },
    }),

    // 4 Functions & Relationships + Exponential Equation
    question({
      code: 'Q.G9.T2F.ENTRY.9', topic: 'ALG-EQN', form, sequence: 9, skillCode: 'G9.EQN.EXPONENTIAL',
      prompt: 'Solve 3ˣ = 81.',
      correct: 'x = 4',
      distractors: [
        { label: 'x = 27', explanation: 'Dividing 81 by 3 treats 3ˣ as 3x. Express 81 as a power of 3.' },
        { label: 'x = 3', explanation: '3³ = 27, not 81. Multiply by 3 once more.' },
        { label: 'x = 5', explanation: '3⁵ = 243, which exceeds 81.' },
      ],
      solution: '81 = 3⁴, so 3ˣ = 3⁴ → x = 4.',
      verification: { kind: 'eqn-root', lhs: (x) => 3 ** x, rhs: () => 81, roots: [4] },
    }),
    question({
      code: 'Q.G9.T2F.ENTRY.10', topic: 'FUNC', form, sequence: 10, skillCode: 'G9.FUNC.INPUT_OUTPUT',
      prompt: 'For the function y = 5x − 6, what input x gives output y = 29?',
      correct: 'x = 7',
      distractors: [
        { label: 'x = 139', explanation: 'Do not substitute the output 29 into x; solve 5x − 6 = 29.' },
        { label: 'x = 23/5', explanation: 'Add 6 to 29 to undo −6, rather than subtracting 6.' },
        { label: 'x = 35', explanation: 'After reaching 5x = 35, divide both sides by 5.' },
      ],
      solution: '5x − 6 = 29 → 5x = 35 → x = 7.',
      verification: { kind: 'eqn-root', lhs: (x) => 5 * x - 6, rhs: () => 29, roots: [7] },
    }),
    question({
      code: 'Q.G9.T2F.ENTRY.11', topic: 'FUNC', form, sequence: 11, skillCode: 'G9.FUNC.RULE_FROM_TABLE',
      prompt: 'A table has pairs (1, 9), (2, 13), (3, 17), (4, 21). Which rule fits every pair?',
      correct: 'y = 4x + 5',
      distractors: [
        { label: 'y = 4x + 9', explanation: 'At x = 1, 4(1) + 9 = 13 instead of 9.' },
        { label: 'y = 9x', explanation: 'This works at x = 1 only; at x = 2 it gives 18 instead of 13.' },
        { label: 'y = 5x + 4', explanation: 'y grows by 4 per +1 in x, not by 5.' },
      ],
      solution: 'Constant step +4 gives y = 4x + c; at x = 1, 4 + c = 9 → c = 5, so y = 4x + 5.',
      difficulty: 3, reasoning: true,
      verification: { kind: 'table-rule', xs: [1, 2, 3, 4], ys: [9, 13, 17, 21], fn: (x) => 4 * x + 5 },
    }),
    question({
      code: 'Q.G9.T2F.ENTRY.12', topic: 'FUNC', form, sequence: 12, skillCode: 'G9.FUNC.EQUIVALENT_FORMS',
      prompt: 'Which ordered pair lies on the line through (0, 2) and (3, 11)?',
      correct: '(5, 17)',
      distractors: [
        { label: '(5, 15)', explanation: 'This ignored the y-intercept +2 at x = 0.' },
        { label: '(5, 13)', explanation: 'From x = 3 to x = 5 is 2 steps of +3, adding 6 to 11.' },
        { label: '(5, 19)', explanation: 'Slope is (11 − 2)/3 = 3, giving 3(5) + 2 = 17, not 19.' },
      ],
      solution: 'Slope = (11 − 2) / 3 = 3 and y-intercept = 2, so y = 3x + 2. At x = 5, y = 17.',
      difficulty: 3, reasoning: true,
      verification: { kind: 'numeric', actual: 3 * 5 + 2, expected: 17 },
    }),
  ];
  return items;
}

function buildBank() {
  const bank = [...entryBaseline()];
  const builders = { 'ALG-EXPR': algExpr, 'ALG-EQN': algEqn, FUNC: funcTopic };
  for (const topic of TOPICS) {
    FORMS.forEach(([form], formIndex) => {
      const count = questionCountFor(topic, form);
      for (let slot = 0; slot < count; slot += 1) {
        bank.push(builders[topic](formIndex, slot, form, slot + 1));
      }
    });
  }
  return bank;
}

module.exports = { buildBank, FORMS, TOPICS, INDEPENDENT_FORMS, questionCountFor };
