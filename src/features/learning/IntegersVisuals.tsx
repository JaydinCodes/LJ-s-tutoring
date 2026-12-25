import { useState } from 'react';
import { MathEquation, MathText } from './LearnerMath';
import type { IntegerFormulaCard, IntegerVisualKind } from './integersPathwayContent';

export function IntegerFormulaCardView({ card }: { card: IntegerFormulaCard }) {
  return (
    <section className="int-formula-card" aria-label={`Formula card: ${card.title}`}>
      <header className="int-formula-head">
        <span className="int-pill">Key formula</span>
        <h3>{card.title}</h3>
      </header>
      <div className="int-formula-primary">
        <MathEquation value={card.primaryFormula} display />
      </div>
      <div className="int-formula-chips">
        {card.chips.map((chip) => (
          <div className="int-formula-chip" key={chip.label}>
            <span className="int-chip-label">{chip.label}</span>
            <MathEquation value={chip.tex} />
          </div>
        ))}
      </div>
      <div className="int-formula-aligned">
        <span className="int-chip-label">Aligned steps</span>
        <MathEquation value={card.alignedDerivation} display />
      </div>
      <p className="int-formula-trap">
        <strong>Watch the trap:</strong> <MathText value={card.trap} />
      </p>
    </section>
  );
}

function fmtSigned(n: number) {
  return n < 0 ? `(${n})` : String(n);
}

function IntegerNumberLineVisual() {
  const [start, setStart] = useState(-3);
  const [op, setOp] = useState<'+' | '-'>('-');
  const [delta, setDelta] = useState(-5);

  const effectiveMove = op === '+' ? delta : -delta;
  const result = start + effectiveMove;
  const flipped = op === '-' && delta < 0;
  const minVal = -16;
  const maxVal = 16;
  const toX = (value: number) => 20 + ((Math.max(minVal, Math.min(maxVal, value)) - minVal) / (maxVal - minVal)) * 320;
  const x1 = toX(start);
  const x2 = toX(result);
  const midX = (x1 + x2) / 2;
  const arcY = Math.max(18, 54 - Math.min(34, Math.abs(x2 - x1) * 0.28));
  const exprTex = `${start} ${op} ${fmtSigned(delta)} = ${start} ${effectiveMove >= 0 ? '+' : '-'} ${Math.abs(effectiveMove)} = ${result}`;

  return (
    <div className="int-visual">
      <div className="int-toggle-row" role="group" aria-label="Operation">
        <button type="button" aria-pressed={op === '+'} onClick={() => setOp('+')}>Add (+)</button>
        <button type="button" aria-pressed={op === '-'} onClick={() => setOp('-')}>Subtract (−)</button>
      </div>

      <div className="int-slider-grid">
        <label className="int-slider-label" htmlFor="int-nl-start">
          <span>Start</span><strong>{start}</strong>
        </label>
        <input id="int-nl-start" className="int-slider" type="range" min={-8} max={8} value={start} onChange={(e) => setStart(Number(e.target.value))} />
        <label className="int-slider-label" htmlFor="int-nl-delta">
          <span>Second integer</span><strong>{delta}</strong>
        </label>
        <input id="int-nl-delta" className="int-slider" type="range" min={-8} max={8} value={delta} onChange={(e) => setDelta(Number(e.target.value))} />
      </div>

      <div className="int-eq-banner" aria-live="polite">
        <MathEquation value={exprTex} display />
        <span className={`int-badge ${flipped ? 'is-accent' : ''}`}>
          {flipped
            ? 'Subtracting a negative flips direction right'
            : effectiveMove > 0
              ? `Move ${effectiveMove} right`
              : effectiveMove < 0
                ? `Move ${Math.abs(effectiveMove)} left`
                : 'No movement'}
        </span>
      </div>

      <svg className="int-svg" viewBox="0 0 360 112" role="img" aria-label={`Number line jumping from ${start} to ${result}`}>
        <line x1="20" y1="74" x2="340" y2="74" className="int-axis" />
        {[-16, -12, -8, -4, 0, 4, 8, 12, 16].map((tick) => {
          const x = toX(tick);
          return (
            <g key={tick}>
              <line x1={x} y1={tick === 0 ? 64 : 68} x2={x} y2={tick === 0 ? 84 : 80} className={tick === 0 ? 'int-zero-tick' : 'int-tick'} />
              <text x={x} y="98" className="int-tick-label">{tick}</text>
            </g>
          );
        })}
        {effectiveMove !== 0 ? (
          <path d={`M ${x1} 68 Q ${midX} ${arcY} ${x2} 68`} className="int-arc" />
        ) : null}
        <circle cx={x1} cy="74" r="5.5" className="int-dot-start" />
        <circle cx={x2} cy="74" r="6.5" className="int-dot-end" />
        <text x={x1} y="60" className="int-point-label">{start}</text>
        <text x={x2} y="20" className="int-result-label">{result}</text>
      </svg>
    </div>
  );
}

const SIGN_CELLS = [
  { key: 'pp', a: 1, b: 1, sign: '+', mulTex: '(+4) \\times (+3) = +12', divTex: '(+12) \\div (+3) = +4', rule: 'Same signs → positive (+)' },
  { key: 'pn', a: 1, b: -1, sign: '−', mulTex: '(+4) \\times (-3) = -12', divTex: '(+12) \\div (-3) = -4', rule: 'Different signs → negative (−)' },
  { key: 'np', a: -1, b: 1, sign: '−', mulTex: '(-4) \\times (+3) = -12', divTex: '(-12) \\div (+3) = -4', rule: 'Different signs → negative (−)' },
  { key: 'nn', a: -1, b: -1, sign: '+', mulTex: '(-4) \\times (-3) = +12', divTex: '(-12) \\div (-3) = +4', rule: 'Same signs → positive (+)' },
] as const;

function IntegerSignMatrixVisual() {
  const [mode, setMode] = useState<'mul' | 'div'>('mul');
  const [activeKey, setActiveKey] = useState<(typeof SIGN_CELLS)[number]['key']>('nn');
  const selected = SIGN_CELLS.find((cell) => cell.key === activeKey) ?? SIGN_CELLS[3];

  return (
    <div className="int-visual">
      <div className="int-toggle-row" role="group" aria-label="Operation mode">
        <button type="button" aria-pressed={mode === 'mul'} onClick={() => setMode('mul')}>Multiply (×)</button>
        <button type="button" aria-pressed={mode === 'div'} onClick={() => setMode('div')}>Divide (÷)</button>
      </div>

      <div className="int-matrix" role="grid" aria-label="Integer sign matrix">
        <div className="int-matrix-corner" aria-hidden="true">{mode === 'mul' ? '×' : '÷'}</div>
        <div className="int-matrix-head" role="columnheader">(+)</div>
        <div className="int-matrix-head" role="columnheader">(−)</div>

        <div className="int-matrix-head" role="rowheader">(+)</div>
        {SIGN_CELLS.slice(0, 2).map((cell) => (
          <button
            key={cell.key}
            type="button"
            className={`int-matrix-cell ${cell.sign === '+' ? 'is-pos' : 'is-neg'}`}
            aria-pressed={activeKey === cell.key}
            onClick={() => setActiveKey(cell.key)}
          >
            {cell.sign}
          </button>
        ))}

        <div className="int-matrix-head" role="rowheader">(−)</div>
        {SIGN_CELLS.slice(2, 4).map((cell) => (
          <button
            key={cell.key}
            type="button"
            className={`int-matrix-cell ${cell.sign === '+' ? 'is-pos' : 'is-neg'}`}
            aria-pressed={activeKey === cell.key}
            onClick={() => setActiveKey(cell.key)}
          >
            {cell.sign}
          </button>
        ))}
      </div>

      <div className="int-eq-banner" aria-live="polite">
        <MathEquation value={mode === 'mul' ? selected.mulTex : selected.divTex} display />
        <span className="int-badge is-accent">{selected.rule}</span>
      </div>
    </div>
  );
}

const BODMAS_STEPS = [
  {
    id: 0,
    label: '1. Brackets',
    focus: 'Evaluate inside (3 − 8) first.',
    highlightTex: '-4 \\times \\underline{(3 - 8)} + (-6) \\div 2',
    resultTex: '= -4 \\times (-5) + (-6) \\div 2',
  },
  {
    id: 1,
    label: '2. Multiply',
    focus: 'Work × and ÷ left to right: (−4) × (−5) = +20.',
    highlightTex: '\\underline{-4 \\times (-5)} + (-6) \\div 2',
    resultTex: '= 20 + (-6) \\div 2',
  },
  {
    id: 2,
    label: '3. Divide',
    focus: 'Next divide: (−6) ÷ 2 = −3.',
    highlightTex: '20 + \\underline{(-6) \\div 2}',
    resultTex: '= 20 + (-3)',
  },
  {
    id: 3,
    label: '4. Add',
    focus: 'Finish addition/subtraction last.',
    highlightTex: '\\underline{20 + (-3)}',
    resultTex: '= 17',
  },
] as const;

function BodmasStepperVisual() {
  const [step, setStep] = useState(0);
  const current = BODMAS_STEPS[step];

  return (
    <div className="int-visual">
      <div className="int-toggle-row" role="group" aria-label="Order of operations steps">
        {BODMAS_STEPS.map((item) => (
          <button key={item.id} type="button" aria-pressed={step === item.id} onClick={() => setStep(item.id)}>
            {item.label}
          </button>
        ))}
      </div>
      <div className="int-eq-banner" aria-live="polite">
        <p className="int-step-focus">{current.focus}</p>
        <MathEquation value={current.highlightTex} display />
        <MathEquation value={current.resultTex} display />
      </div>
    </div>
  );
}

const ROOT_SAMPLES = [
  { label: '√16', tex: '\\sqrt{16} = 4', note: '4 × 4 = 16 (principal square root is positive).' },
  { label: '√(−16)', tex: '\\sqrt{-16} \\notin \\mathbb{R}', note: 'No real number squared equals −16.' },
  { label: '∛27', tex: '\\sqrt[3]{27} = 3', note: '3 × 3 × 3 = 27.' },
  { label: '∛(−27)', tex: '\\sqrt[3]{-27} = -3', note: '(−3) × (−3) × (−3) = −27.' },
] as const;

function BracketPowerVisual() {
  const [tab, setTab] = useState<'powers' | 'roots'>('powers');
  const [base, setBase] = useState(3);
  const [exp, setExp] = useState<2 | 3>(2);
  const [rootIndex, setRootIndex] = useState(3);

  const withBrackets = exp === 2 ? base * base : -(base * base * base);
  const withoutBrackets = -(base ** exp);
  const sameValue = withBrackets === withoutBrackets;
  const expandWith = exp === 2 ? `(-${base})(-${base})` : `(-${base})(-${base})(-${base})`;
  const expandWithout = exp === 2 ? `-(${base} \\times ${base})` : `-(${base} \\times ${base} \\times ${base})`;

  return (
    <div className="int-visual">
      <div className="int-toggle-row" role="group" aria-label="Powers or roots explorer">
        <button type="button" aria-pressed={tab === 'powers'} onClick={() => setTab('powers')}>Brackets &amp; powers</button>
        <button type="button" aria-pressed={tab === 'roots'} onClick={() => setTab('roots')}>Square &amp; cube roots</button>
      </div>

      {tab === 'powers' ? (
        <>
          <div className="int-slider-grid">
            <label className="int-slider-label" htmlFor="int-bp-base">
              <span>Base magnitude</span><strong>{base}</strong>
            </label>
            <input id="int-bp-base" className="int-slider" type="range" min={1} max={5} value={base} onChange={(e) => setBase(Number(e.target.value))} />
          </div>
          <div className="int-toggle-row" role="group" aria-label="Choose exponent">
            <button type="button" aria-pressed={exp === 2} onClick={() => setExp(2)}>Square (n = 2)</button>
            <button type="button" aria-pressed={exp === 3} onClick={() => setExp(3)}>Cube (n = 3)</button>
          </div>
          <div className="int-compare-grid" aria-live="polite">
            <div className="int-compare-card">
              <span className="int-chip-label">With brackets</span>
              <MathEquation value={`(-${base})^${exp} = ${expandWith} = ${withBrackets}`} display />
            </div>
            <div className="int-compare-card">
              <span className="int-chip-label">No brackets</span>
              <MathEquation value={`-${base}^${exp} = ${expandWithout} = ${withoutBrackets}`} display />
            </div>
          </div>
          <span className={`int-badge ${sameValue ? '' : 'is-accent'}`}>
            {sameValue ? 'Odd power: values match, but brackets still change what the exponent applies to.' : 'Even power: opposite values! Brackets protect the minus sign.'}
          </span>
        </>
      ) : (
        <>
          <div className="int-toggle-row" role="group" aria-label="Choose a root">
            {ROOT_SAMPLES.map((item, idx) => (
              <button key={item.label} type="button" aria-pressed={rootIndex === idx} onClick={() => setRootIndex(idx)}>
                {item.label}
              </button>
            ))}
          </div>
          <div className="int-eq-banner" aria-live="polite">
            <MathEquation value={ROOT_SAMPLES[rootIndex].tex} display />
            <span className="int-badge is-accent">{ROOT_SAMPLES[rootIndex].note}</span>
          </div>
        </>
      )}
    </div>
  );
}

export function IntegerDiscoveryVisual({ kind }: { kind: IntegerVisualKind }) {
  if (kind === 'numberLine') return <IntegerNumberLineVisual />;
  if (kind === 'signMatrix') return <IntegerSignMatrixVisual />;
  if (kind === 'bodmasStepper') return <BodmasStepperVisual />;
  return <BracketPowerVisual />;
}
