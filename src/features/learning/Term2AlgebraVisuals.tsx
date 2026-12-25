import { useState } from 'react';
import { MathEquation } from './LearnerMath';
import type { AlgExprVisualKind } from './term2AlgebraExpressionsContent';
import type { AlgEqnVisualKind } from './term2AlgebraEquationsContent';

const TERM_PARTS = [
  { key: 'coeff', label: 'Coefficient (−5)', tex: '\\underline{-5}x^2 + 3x - 7', note: 'Signed number multiplying x² is −5.' },
  { key: 'var', label: 'Variable (x)', tex: '-5\\underline{x}^2 + 3\\underline{x} - 7', note: 'x is the variable (unknown).' },
  { key: 'exp', label: 'Exponent (2)', tex: '-5x^{\\underline{2}} + 3x - 7', note: 'Highest exponent 2 gives degree 2 (quadratic).' },
  { key: 'const', label: 'Constant (−7)', tex: '-5x^2 + 3x \\underline{- 7}', note: 'Constant term owns its minus sign: −7.' },
] as const;

function TermAnatomyVisual() {
  const [part, setPart] = useState<(typeof TERM_PARTS)[number]['key']>('coeff');
  const active = TERM_PARTS.find((p) => p.key === part) ?? TERM_PARTS[0];
  return (
    <div className="int-visual">
      <div className="int-toggle-row" role="group" aria-label="Inspect term anatomy">
        {TERM_PARTS.map((item) => (
          <button key={item.key} type="button" aria-pressed={part === item.key} onClick={() => setPart(item.key)}>
            {item.label}
          </button>
        ))}
      </div>
      <div className="int-eq-banner" aria-live="polite">
        <MathEquation value={active.tex} display />
        <span className="int-badge is-accent">{active.note}</span>
      </div>
    </div>
  );
}

const LIKE_GROUPS = [
  { key: 'x2', label: 'x² family', tex: '4x^2 - x^2 = 3x^2', note: 'Same variable x and exponent 2 → merge coefficients only.' },
  { key: 'x', label: 'x family', tex: '-3x + 7x = +4x', note: 'Both have x¹ → combine −3 + 7 = +4.' },
  { key: 'c', label: 'Constants', tex: '+5 - 2 = +3', note: 'Plain numbers combine to +3.' },
  { key: 'all', label: 'Combined result', tex: '3x^2 + 4x + 3', note: 'Three unlike families stay separate.' },
] as const;

function LikeTermsVisual() {
  const [group, setGroup] = useState<(typeof LIKE_GROUPS)[number]['key']>('x2');
  const active = LIKE_GROUPS.find((g) => g.key === group) ?? LIKE_GROUPS[0];
  return (
    <div className="int-visual">
      <div className="int-toggle-row" role="group" aria-label="Filter like term families">
        {LIKE_GROUPS.map((g) => (
          <button key={g.key} type="button" aria-pressed={group === g.key} onClick={() => setGroup(g.key)}>{g.label}</button>
        ))}
      </div>
      <div className="int-eq-banner" aria-live="polite">
        <MathEquation value={active.tex} display />
        <span className="int-badge is-accent">{active.note}</span>
      </div>
    </div>
  );
}

function SubstitutionBoxVisual() {
  const [x, setX] = useState(-2);
  const x2 = x * x;
  const val = 2 * x2 - 3 * x + 1;
  const xs = x < 0 ? `(${x})` : String(x);
  return (
    <div className="int-visual">
      <div className="int-slider-grid">
        <label className="int-slider-label" htmlFor="ae-sub-x">
          <span>Input x</span><strong>{x}</strong>
        </label>
        <input id="ae-sub-x" className="int-slider" type="range" min={-4} max={4} value={x} onChange={(e) => setX(Number(e.target.value))} />
      </div>
      <div className="int-eq-banner" aria-live="polite">
        <MathEquation value={`2${xs}^2 - 3${xs} + 1 = 2(${x2}) ${-3 * x >= 0 ? '+' : '-'} ${Math.abs(-3 * x)} + 1 = ${val}`} display />
        <span className="int-badge is-accent">
          {x < 0 ? `Brackets protect (${x})² = +${x2} and −3(${x}) = +${-3 * x}` : 'Evaluate powers before multiplying'}
        </span>
      </div>
    </div>
  );
}

function DistributiveVisual() {
  const [k, setK] = useState(-3);
  const t1 = k * 2;
  const t2 = k * -5;
  const t2Str = t2 >= 0 ? `+ ${t2}` : `- ${Math.abs(t2)}`;
  return (
    <div className="int-visual">
      <div className="int-toggle-row" role="group" aria-label="Choose outer multiplier">
        {[-3, -1, 2, 4].map((v) => (
          <button key={v} type="button" aria-pressed={k === v} onClick={() => setK(v)}>k = {v}</button>
        ))}
      </div>
      <div className="int-eq-banner" aria-live="polite">
        <MathEquation value={`${k}(2x - 5) = ${t1}x ${t2Str}`} display />
        <span className="int-badge is-accent">
          {k < 0 ? 'Negative multiplier flips BOTH signs inside the bracket!' : 'Positive multiplier scales both terms, keeping signs.'}
        </span>
      </div>
    </div>
  );
}

const MONOMIAL_STEPS = [
  { label: '1. Original', tex: '\\dfrac{6x^3 - 9x^2 + 3x}{3x}', note: 'Every numerator term shares denominator 3x.' },
  { label: '2. Split', tex: '\\dfrac{6x^3}{3x} - \\dfrac{9x^2}{3x} + \\dfrac{3x}{3x}', note: 'Divide each term separately.' },
  { label: '3. Simplify', tex: '2x^2 - 3x + 1', note: 'Notice 3x ÷ 3x = 1 (never 0!).' },
] as const;

function MonomialQuotientVisual() {
  const [s, setS] = useState(0);
  return (
    <div className="int-visual">
      <div className="int-toggle-row" role="group" aria-label="Monomial division steps">
        {MONOMIAL_STEPS.map((item, i) => (
          <button key={item.label} type="button" aria-pressed={s === i} onClick={() => setS(i)}>{item.label}</button>
        ))}
      </div>
      <div className="int-eq-banner" aria-live="polite">
        <MathEquation value={MONOMIAL_STEPS[s].tex} display />
        <span className="int-badge is-accent">{MONOMIAL_STEPS[s].note}</span>
      </div>
    </div>
  );
}

function fmtTerm(n: number) {
  return n >= 0 ? `+ ${n}` : `- ${Math.abs(n)}`;
}

function BinomialBoxVisual() {
  const [a, setA] = useState(3);
  const [b, setB] = useState(-2);
  const sum = a + b;
  const prod = a * b;
  const mid = sum === 0 ? '' : sum === 1 ? ' + x' : sum === -1 ? ' - x' : sum > 0 ? ` + ${sum}x` : ` - ${Math.abs(sum)}x`;
  const last = prod === 0 ? '' : prod > 0 ? ` + ${prod}` : ` - ${Math.abs(prod)}`;
  return (
    <div className="int-visual">
      <div className="int-slider-grid">
        <label className="int-slider-label" htmlFor="ae-bin-a"><span>First constant (a)</span><strong>{a}</strong></label>
        <input id="ae-bin-a" className="int-slider" type="range" min={-5} max={5} value={a} onChange={(e) => setA(Number(e.target.value))} />
        <label className="int-slider-label" htmlFor="ae-bin-b"><span>Second constant (b)</span><strong>{b}</strong></label>
        <input id="ae-bin-b" className="int-slider" type="range" min={-5} max={5} value={b} onChange={(e) => setB(Number(e.target.value))} />
      </div>
      <div className="int-matrix" role="grid" aria-label="2 by 2 binomial area box">
        <div className="int-matrix-corner" aria-hidden="true">×</div>
        <div className="int-matrix-head" role="columnheader">x</div>
        <div className="int-matrix-head" role="columnheader">{fmtTerm(b)}</div>
        <div className="int-matrix-head" role="rowheader">x</div>
        <div className="int-formula-chip"><MathEquation value="x^2" /></div>
        <div className="int-formula-chip"><MathEquation value={`${b}x`} /></div>
        <div className="int-matrix-head" role="rowheader">{fmtTerm(a)}</div>
        <div className="int-formula-chip"><MathEquation value={`${a}x`} /></div>
        <div className="int-formula-chip"><MathEquation value={`${prod}`} /></div>
      </div>
      <div className="int-eq-banner" aria-live="polite">
        <MathEquation value={`(x ${fmtTerm(a)})(x ${fmtTerm(b)}) = x^2${mid}${last}`} display />
        <span className="int-badge is-accent">Middle coeff = {a} + ({b}) = {sum} · Last term = ({a})({b}) = {prod}</span>
      </div>
    </div>
  );
}

function BinomialSquareTrapVisual() {
  const [a, setA] = useState(3);
  return (
    <div className="int-visual">
      <div className="int-slider-grid">
        <label className="int-slider-label" htmlFor="ae-sq-a"><span>Constant a in (x + a)²</span><strong>{a}</strong></label>
        <input id="ae-sq-a" className="int-slider" type="range" min={1} max={6} value={a} onChange={(e) => setA(Number(e.target.value))} />
      </div>
      <div className="int-compare-grid" aria-live="polite">
        <div className="int-compare-card">
          <span className="int-chip-label">Correct (3 terms)</span>
          <MathEquation value={`(x + ${a})^2 = x^2 + ${2 * a}x + ${a * a}`} display />
        </div>
        <div className="int-compare-card">
          <span className="int-chip-label">Common trap (missing 2ax!)</span>
          <MathEquation value={`x^2 + ${a * a} \\;\\text{ (wrong!)}`} display />
        </div>
      </div>
      <span className="int-badge is-accent">Missing middle area = 2 × {a}x = {2 * a}x (test at x = 1: {(1 + a) ** 2} ≠ {1 + a * a})</span>
    </div>
  );
}

const HCF_SAMPLES = [
  { label: '8x + 12', tex: '8x + 12 = 4(2x + 3)', note: 'HCF = 4 divides cleanly out of both terms.' },
  { label: '6x² − 3x', tex: '6x^2 - 3x = 3x(2x - 1)', note: 'HCF = 3x; −3x ÷ 3x leaves −1 inside!' },
  { label: 'x(a−3) + 2(3−a)', tex: '(a - 3)(x - 2)', note: 'Flip (3 − a) = −(a − 3) to expose the common bracket.' },
] as const;

function CommonFactorVisual() {
  const [i, setI] = useState(1);
  return (
    <div className="int-visual">
      <div className="int-toggle-row" role="group" aria-label="Choose HCF example">
        {HCF_SAMPLES.map((s, idx) => (
          <button key={s.label} type="button" aria-pressed={i === idx} onClick={() => setI(idx)}>{s.label}</button>
        ))}
      </div>
      <div className="int-eq-banner" aria-live="polite">
        <MathEquation value={HCF_SAMPLES[i].tex} display />
        <span className="int-badge is-accent">{HCF_SAMPLES[i].note}</span>
      </div>
    </div>
  );
}

const DOTS_CASES = [
  { label: 'x² − 16', tex: 'x^2 - 16 = (x - 4)(x + 4)', note: 'Valid DOTS: two squares separated by minus.' },
  { label: 'x² + 16', tex: 'x^2 + 16 \\quad (\\text{cannot factorise over } \\mathbb{R})', note: 'Sum of squares never splits into real linear brackets.' },
  { label: '2x² − 18', tex: '2x^2 - 18 = 2(x^2 - 9) = 2(x - 3)(x + 3)', note: 'Pull out HCF 2 first to reveal DOTS!' },
] as const;

function DotsVisual() {
  const [i, setI] = useState(0);
  return (
    <div className="int-visual">
      <div className="int-toggle-row" role="group" aria-label="Test DOTS candidates">
        {DOTS_CASES.map((s, idx) => (
          <button key={s.label} type="button" aria-pressed={i === idx} onClick={() => setI(idx)}>{s.label}</button>
        ))}
      </div>
      <div className="int-eq-banner" aria-live="polite">
        <MathEquation value={DOTS_CASES[i].tex} display />
        <span className="int-badge is-accent">{DOTS_CASES[i].note}</span>
      </div>
    </div>
  );
}

const TRINOMIAL_CASES = [
  { label: 'x² + 7x + 10', tex: 'x^2 + 7x + 10 = (x + 2)(x + 5)', note: 'c = +10 > 0, b = +7 → both positive (+2, +5).' },
  { label: 'x² − x − 12', tex: 'x^2 - x - 12 = (x - 4)(x + 3)', note: 'c = −12 < 0 → opposite signs; larger is negative (−4, +3).' },
  { label: 'x² − 9x + 20', tex: 'x^2 - 9x + 20 = (x - 4)(x - 5)', note: 'c = +20 > 0, b = −9 → both negative (−4, −5).' },
] as const;

function TrinomialPairsVisual() {
  const [i, setI] = useState(1);
  return (
    <div className="int-visual">
      <div className="int-toggle-row" role="group" aria-label="Inspect trinomial sign patterns">
        {TRINOMIAL_CASES.map((s, idx) => (
          <button key={s.label} type="button" aria-pressed={i === idx} onClick={() => setI(idx)}>{s.label}</button>
        ))}
      </div>
      <div className="int-eq-banner" aria-live="polite">
        <MathEquation value={TRINOMIAL_CASES[i].tex} display />
        <span className="int-badge is-accent">{TRINOMIAL_CASES[i].note}</span>
      </div>
    </div>
  );
}

function FractionGuardVisual() {
  const [valid, setValid] = useState(true);
  return (
    <div className="int-visual">
      <div className="int-toggle-row" role="group" aria-label="Compare legal vs illegal cancellation">
        <button type="button" aria-pressed={valid} onClick={() => setValid(true)}>Legal: cancel factors</button>
        <button type="button" aria-pressed={!valid} onClick={() => setValid(false)}>Trap: cancel added terms</button>
      </div>
      <div className="int-eq-banner" aria-live="polite">
        <MathEquation
          value={valid ? '\\dfrac{x^2 - 9}{x - 3} = \\dfrac{(x - 3)(x + 3)}{x - 3} = x + 3 \\; (x \\neq 3)' : '\\dfrac{x + 3}{x} \\neq 3 \\quad (\\text{at } x = 2:\\; \\dfrac{5}{2} \\neq 3)'}
          display
        />
        <span className="int-badge is-accent">
          {valid ? 'Factorised first → (x − 3) multiplies the entire numerator.' : 'x is ADDED to 3, not multiplied—cancelling breaks equality!'}
        </span>
      </div>
    </div>
  );
}

export function AlgExprDiscoveryVisual({ kind }: { kind: AlgExprVisualKind }) {
  switch (kind) {
    case 'termAnatomy': return <TermAnatomyVisual />;
    case 'likeTerms': return <LikeTermsVisual />;
    case 'substitutionBox': return <SubstitutionBoxVisual />;
    case 'distributive': return <DistributiveVisual />;
    case 'monomialQuotient': return <MonomialQuotientVisual />;
    case 'binomialBox': return <BinomialBoxVisual />;
    case 'binomialSquareTrap': return <BinomialSquareTrapVisual />;
    case 'commonFactor': return <CommonFactorVisual />;
    case 'dotsVisual': return <DotsVisual />;
    case 'trinomialPairs': return <TrinomialPairsVisual />;
    case 'fractionGuard': return <FractionGuardVisual />;
  }
}

function StepperVisual({ label, steps }: { label: string; steps: readonly { label: string; tex: string; note: string }[] }) {
  const [s, setS] = useState(0);
  return (
    <div className="int-visual">
      <div className="int-toggle-row" role="group" aria-label={label}>
        {steps.map((item, i) => (
          <button key={item.label} type="button" aria-pressed={s === i} onClick={() => setS(i)}>{item.label}</button>
        ))}
      </div>
      <div className="int-eq-banner" aria-live="polite">
        <MathEquation value={steps[s].tex} display />
        <span className="int-badge is-accent">{steps[s].note}</span>
      </div>
    </div>
  );
}

const EQN_STEPPERS: Record<AlgEqnVisualKind, { label: string; steps: readonly { label: string; tex: string; note: string }[] }> = {
  balanceScale: {
    label: 'Balance equation steps',
    steps: [
      { label: 'Start', tex: '3x - 5 = x + 7', note: 'LHS and RHS are balanced.' },
      { label: '−x both sides', tex: '2x - 5 = 7', note: 'Gather x terms on the left.' },
      { label: '+5 both sides', tex: '2x = 12', note: 'Isolate 2x.' },
      { label: '÷2 & check', tex: 'x = 6 \\quad (\\text{LHS} = 13 = \\text{RHS})', note: 'Both sides equal 13.' },
    ],
  },
  bracketEqn: {
    label: 'Bracket equation steps',
    steps: [
      { label: 'Start', tex: '5 - 2(x - 3) = 9', note: 'Do NOT compute 5 − 2 first!' },
      { label: 'Expand −2', tex: '5 - 2x + 6 = 9', note: '−2 × (−3) = +6.' },
      { label: 'Collect', tex: '11 - 2x = 9 \\Rightarrow -2x = -2', note: 'Combine 5 + 6 = 11, then subtract 11.' },
      { label: 'Solve', tex: 'x = 1', note: 'Check: 5 − 2(−2) = 5 + 4 = 9.' },
    ],
  },
  fractionLcd: {
    label: 'LCD fraction clearing steps',
    steps: [
      { label: 'Start', tex: '\\dfrac{x}{3} + \\dfrac{x - 1}{2} = 4', note: 'Denominators are 3 and 2 → LCD = 6.' },
      { label: '×6 every term', tex: '2x + 3(x - 1) = 24', note: 'Multiply the whole number 4 by 6 too!' },
      { label: 'Expand', tex: '2x + 3x - 3 = 24 \\Rightarrow 5x = 27', note: 'Clean linear equation.' },
      { label: 'Solve', tex: 'x = \\dfrac{27}{5}', note: 'Exact fraction answer.' },
    ],
  },
  zeroProduct: {
    label: 'Zero-product switch',
    steps: [
      { label: 'Factorised = 0', tex: '(x - 3)(2x + 5) = 0', note: 'Product equals zero → at least one factor is 0.' },
      { label: 'Factor 1 = 0', tex: 'x - 3 = 0 \\Rightarrow x = 3', note: 'At x = 3: (0)(11) = 0.' },
      { label: 'Factor 2 = 0', tex: '2x + 5 = 0 \\Rightarrow x = -\\dfrac{5}{2}', note: 'At x = −5/2: (−11/2)(0) = 0.' },
    ],
  },
  quadraticStepper: {
    label: 'Quadratic solve steps',
    steps: [
      { label: '1. Make = 0', tex: 'x^2 = 5x \\Rightarrow x^2 - 5x = 0', note: 'Never divide by x—move all terms left!' },
      { label: '2. Factorise', tex: 'x(x - 5) = 0', note: 'Pull out HCF x.' },
      { label: '3. Two roots', tex: 'x = 0 \\quad \\text{or} \\quad x = 5', note: 'Both 0² = 5(0) and 5² = 5(5) work!' },
    ],
  },
  exponentialBase: {
    label: 'Exponential equation steps',
    steps: [
      { label: '1. Start', tex: '3 \\cdot 2^{x-1} = 24', note: 'Never multiply 3 × 2 into 6!' },
      { label: '2. Isolate power', tex: '2^{x-1} = 8', note: 'Divide both sides by 3.' },
      { label: '3. Match base', tex: '2^{x-1} = 2^3', note: 'Express 8 as 2³.' },
      { label: '4. Equate exp', tex: 'x - 1 = 3 \\Rightarrow x = 4', note: 'Check: 3 × 2³ = 3 × 8 = 24.' },
    ],
  },
};

export function AlgEqnDiscoveryVisual({ kind }: { kind: AlgEqnVisualKind }) {
  const cfg = EQN_STEPPERS[kind];
  return <StepperVisual label={cfg.label} steps={cfg.steps} />;
}
