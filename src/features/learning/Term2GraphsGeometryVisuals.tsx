import { useState } from 'react';
import { MathEquation } from './LearnerMath';
import type { FunctionsVisualKind, GraphsVisualKind, StraightLinesVisualKind } from './term2GraphsGeometryContent';

function FlowMachineVisual() {
  const [reverse, setReverse] = useState(false);
  const [x, setX] = useState(5);
  const y = 2 * x + 3;
  return (
    <div className="int-visual">
      <div className="int-toggle-row" role="group" aria-label="Flow direction">
        <button type="button" aria-pressed={!reverse} onClick={() => setReverse(false)}>Forward (find y)</button>
        <button type="button" aria-pressed={reverse} onClick={() => setReverse(true)}>Reverse (recover x)</button>
      </div>
      <div className="int-slider-grid">
        <label className="int-slider-label" htmlFor="fn-flow-x">
          <span>{reverse ? `Output y = ${y}` : `Input x = ${x}`}</span>
          <strong>{reverse ? `x = ${x}` : `y = ${y}`}</strong>
        </label>
        <input id="fn-flow-x" className="int-slider" type="range" min={-4} max={8} value={x} onChange={(e) => setX(Number(e.target.value))} />
      </div>
      <div className="int-eq-banner" aria-live="polite">
        <MathEquation
          value={reverse ? `${y} \\xrightarrow{-3} ${y - 3} \\xrightarrow{\\div 2} x = ${x}` : `${x} \\xrightarrow{\\times 2} ${2 * x} \\xrightarrow{+3} y = ${y}`}
          display
        />
        <span className="int-badge is-accent">
          {reverse ? 'Reverse undoes +3 FIRST, then ÷2!' : 'Forward multiplies by 2 FIRST, then adds 3.'}
        </span>
      </div>
    </div>
  );
}

const TABLES = [
  { label: 'Step Δx = 1', pairs: [[0, 4], [1, 7], [2, 10], [3, 13]], tex: 'm = \\dfrac{7 - 4}{1 - 0} = 3,\\; c = 4 \\Rightarrow y = 3x + 4' },
  { label: 'Step Δx = 2', pairs: [[-2, 9], [0, 5], [2, 1], [4, -3]], tex: 'm = \\dfrac{5 - 9}{0 - (-2)} = -2,\\; c = 5 \\Rightarrow y = -2x + 5' },
] as const;

function TableRuleVisual() {
  const [i, setI] = useState(1);
  const t = TABLES[i];
  return (
    <div className="int-visual">
      <div className="int-toggle-row" role="group" aria-label="Choose table">
        {TABLES.map((item, idx) => (
          <button key={item.label} type="button" aria-pressed={i === idx} onClick={() => setI(idx)}>{item.label}</button>
        ))}
      </div>
      <table className="pat-table" aria-label="Input output table">
        <thead><tr><th scope="row">x</th>{t.pairs.map(([px]) => <th key={px} scope="col">{px}</th>)}</tr></thead>
        <tbody><tr><th scope="row">y</th>{t.pairs.map(([px, py]) => <td key={px}>{py}</td>)}</tr></tbody>
      </table>
      <div className="int-eq-banner" aria-live="polite">
        <MathEquation value={t.tex} display />
      </div>
    </div>
  );
}

const EQUIV_VIEWS = [
  { label: 'Words', tex: '\\text{Double } x \\text{ and subtract } 1', note: 'Verbal description of the rule.' },
  { label: 'Formula', tex: 'y = 2x - 1', note: 'Symbolic form: m = 2, c = −1.' },
  { label: 'Table', tex: '(-1;-3),\\; (0;-1),\\; (1;1),\\; (2;3)', note: 'Every pair satisfies y = 2x − 1.' },
  { label: 'Expanded check', tex: 'y = 2(x - 1) + 1 = 2x - 1', note: 'Equivalent algebraic form.' },
] as const;

function EquivalentFormsVisual() {
  const [i, setI] = useState(1);
  return (
    <div className="int-visual">
      <div className="int-toggle-row" role="group" aria-label="Choose representation">
        {EQUIV_VIEWS.map((v, idx) => (
          <button key={v.label} type="button" aria-pressed={i === idx} onClick={() => setI(idx)}>{v.label}</button>
        ))}
      </div>
      <div className="int-eq-banner" aria-live="polite">
        <MathEquation value={EQUIV_VIEWS[i].tex} display />
        <span className="int-badge is-accent">{EQUIV_VIEWS[i].note}</span>
      </div>
    </div>
  );
}

export function FunctionsDiscoveryVisual({ kind }: { kind: FunctionsVisualKind }) {
  if (kind === 'flowMachine') return <FlowMachineVisual />;
  if (kind === 'tableRule') return <TableRuleVisual />;
  return <EquivalentFormsVisual />;
}

const planeToX = (x: number) => 110 + x * 20;
const planeToY = (y: number) => 110 - y * 20;

function CartesianAxes() {
  return (
    <>
      {[-4, -2, 2, 4].map((v) => (
        <g key={v}>
          <line x1={planeToX(v)} y1="10" x2={planeToX(v)} y2="210" stroke="var(--learning-line)" strokeWidth="1" />
          <line x1="10" y1={planeToY(v)} x2="210" y2={planeToY(v)} stroke="var(--learning-line)" strokeWidth="1" />
          <text x={planeToX(v)} y="124" className="int-tick-label">{v}</text>
          <text x="98" y={planeToY(v) + 3} className="int-tick-label">{v}</text>
        </g>
      ))}
      <line x1="10" y1="110" x2="210" y2="110" className="int-axis" />
      <line x1="110" y1="10" x2="110" y2="210" className="int-axis" />
      <text x="202" y="104" className="int-tick-label">x</text>
      <text x="118" y="18" className="int-tick-label">y</text>
    </>
  );
}

function CartesianPlotterVisual() {
  const [x, setX] = useState(3);
  const [y, setY] = useState(-2);
  const loc =
    x === 0 && y === 0 ? 'Origin (0; 0)'
      : x === 0 ? 'On the y-axis'
        : y === 0 ? 'On the x-axis'
          : x > 0 && y > 0 ? 'Quadrant I (+; +)'
            : x < 0 && y > 0 ? 'Quadrant II (−; +)'
              : x < 0 && y < 0 ? 'Quadrant III (−; −)'
                : 'Quadrant IV (+; −)';

  return (
    <div className="int-visual">
      <div className="int-slider-grid">
        <label className="int-slider-label" htmlFor="gr-x"><span>x-coordinate</span><strong>{x}</strong></label>
        <input id="gr-x" className="int-slider" type="range" min={-4} max={4} value={x} onChange={(e) => setX(Number(e.target.value))} />
        <label className="int-slider-label" htmlFor="gr-y"><span>y-coordinate</span><strong>{y}</strong></label>
        <input id="gr-y" className="int-slider" type="range" min={-4} max={4} value={y} onChange={(e) => setY(Number(e.target.value))} />
      </div>
      <svg className="int-svg" style={{ maxWidth: 260 }} viewBox="0 0 220 220" role="img" aria-label={`Point (${x}, ${y}) in ${loc}`}>
        <CartesianAxes />
        <line x1={planeToX(x)} y1="110" x2={planeToX(x)} y2={planeToY(y)} className="int-arc" />
        <line x1="110" y1={planeToY(y)} x2={planeToX(x)} y2={planeToY(y)} className="int-arc" />
        <circle cx={planeToX(x)} cy={planeToY(y)} r="6" className="int-dot-end" />
      </svg>
      <div className="int-eq-banner" aria-live="polite">
        <MathEquation value={`P(${x};\\; ${y})`} display />
        <span className="int-badge is-accent">{loc}</span>
      </div>
    </div>
  );
}

function GradientSlopeVisual() {
  const [m, setM] = useState(2);
  const [c, setC] = useState(-1);
  const yAtMinus4 = m * -4 + c;
  const yAtPlus4 = m * 4 + c;
  const cPart = c === 0 ? '' : c > 0 ? ` + ${c}` : ` - ${Math.abs(c)}`;
  const mPart = m === 0 ? String(c) : m === 1 ? `x${cPart}` : m === -1 ? `-x${cPart}` : `${m}x${cPart}`;

  return (
    <div className="int-visual">
      <div className="int-slider-grid">
        <label className="int-slider-label" htmlFor="gr-m"><span>Gradient (m)</span><strong>{m}</strong></label>
        <input id="gr-m" className="int-slider" type="range" min={-3} max={3} value={m} onChange={(e) => setM(Number(e.target.value))} />
        <label className="int-slider-label" htmlFor="gr-c"><span>y-intercept (c)</span><strong>{c}</strong></label>
        <input id="gr-c" className="int-slider" type="range" min={-3} max={3} value={c} onChange={(e) => setC(Number(e.target.value))} />
      </div>
      <svg className="int-svg" style={{ maxWidth: 260 }} viewBox="0 0 220 220" role="img" aria-label={`Straight line y = ${mPart} with gradient ${m} and y-intercept ${c}`}>
        <clipPath id="plane-clip"><rect x="10" y="10" width="200" height="200" /></clipPath>
        <CartesianAxes />
        <g clipPath="url(#plane-clip)">
          <line x1={planeToX(-4)} y1={planeToY(yAtMinus4)} x2={planeToX(4)} y2={planeToY(yAtPlus4)} stroke="var(--learning-accent)" strokeWidth="3" />
          {/* Rise/run triangle from x=0 to x=1 */}
          <polyline
            points={`${planeToX(0)},${planeToY(c)} ${planeToX(1)},${planeToY(c)} ${planeToX(1)},${planeToY(m + c)}`}
            fill="none"
            stroke="var(--studio-accent)"
            strokeWidth="2.5"
            strokeDasharray="4 2"
          />
          <circle cx={planeToX(0)} cy={planeToY(c)} r="5.5" className="int-dot-end" />
          <circle cx={planeToX(1)} cy={planeToY(m + c)} r="4.5" className="int-dot-start" />
        </g>
      </svg>
      <div className="int-eq-banner" aria-live="polite">
        <MathEquation value={`y = ${mPart}`} display />
        <span className="int-badge is-accent">
          {m > 0 ? `Rises ${m} unit${m === 1 ? '' : 's'} per 1 right` : m < 0 ? `Falls ${Math.abs(m)} unit${m === -1 ? '' : 's'} per 1 right` : 'Horizontal line (zero gradient)'}
        </span>
      </div>
    </div>
  );
}

const INTERCEPT_LINES = [
  { label: 'y = 2x − 4', xInt: 2, yInt: -4, tex: 'x\\text{-int: } (2; 0) \\qquad y\\text{-int: } (0; -4)' },
  { label: '3x + 4y = 12', xInt: 4, yInt: 3, tex: 'x\\text{-int: } (4; 0) \\qquad y\\text{-int: } (0; 3)' },
  { label: 'y = −x + 3', xInt: 3, yInt: 3, tex: 'x\\text{-int: } (3; 0) \\qquad y\\text{-int: } (0; 3)' },
] as const;

function DualInterceptVisual() {
  const [i, setI] = useState(0);
  const line = INTERCEPT_LINES[i];
  return (
    <div className="int-visual">
      <div className="int-toggle-row" role="group" aria-label="Choose line">
        {INTERCEPT_LINES.map((item, idx) => (
          <button key={item.label} type="button" aria-pressed={i === idx} onClick={() => setI(idx)}>{item.label}</button>
        ))}
      </div>
      <svg className="int-svg" style={{ maxWidth: 260 }} viewBox="0 0 220 220" role="img" aria-label={`Line ${line.label} crossing (${line.xInt}, 0) and (0, ${line.yInt})`}>
        <CartesianAxes />
        <line x1={planeToX(line.xInt)} y1={planeToY(0)} x2={planeToX(0)} y2={planeToY(line.yInt)} stroke="var(--learning-accent)" strokeWidth="3" />
        <circle cx={planeToX(line.xInt)} cy={planeToY(0)} r="6" className="pat-tile-anchor" />
        <circle cx={planeToX(0)} cy={planeToY(line.yInt)} r="6" className="int-dot-end" />
      </svg>
      <div className="int-eq-banner" aria-live="polite">
        <MathEquation value={line.tex} display />
      </div>
    </div>
  );
}

const TWO_POINT_CASES = [
  { label: '(0; −3) & (2; 5)', tex: 'm = \\dfrac{5 - (-3)}{2 - 0} = 4,\\; c = -3 \\Rightarrow y = 4x - 3' },
  { label: '(−1; 4) & (3; −4)', tex: 'm = \\dfrac{-4 - 4}{3 - (-1)} = -2,\\; c = 2 \\Rightarrow y = -2x + 2' },
  { label: 'Parallel to y = 3x − 2 through (2; 1)', tex: 'm = 3,\\; 1 = 3(2) + c \\Rightarrow y = 3x - 5' },
] as const;

function TwoPointEquationVisual() {
  const [i, setI] = useState(0);
  return (
    <div className="int-visual">
      <div className="int-toggle-row" role="group" aria-label="Choose given line clues">
        {TWO_POINT_CASES.map((item, idx) => (
          <button key={item.label} type="button" aria-pressed={i === idx} onClick={() => setI(idx)}>{item.label}</button>
        ))}
      </div>
      <div className="int-eq-banner" aria-live="polite">
        <MathEquation value={TWO_POINT_CASES[i].tex} display />
      </div>
    </div>
  );
}

export function GraphsDiscoveryVisual({ kind }: { kind: GraphsVisualKind }) {
  if (kind === 'cartesianPlotter') return <CartesianPlotterVisual />;
  if (kind === 'gradientSlope') return <GradientSlopeVisual />;
  if (kind === 'dualIntercept') return <DualInterceptVisual />;
  return <TwoPointEquationVisual />;
}

function IntersectingLinesVisual() {
  const [angle, setAngle] = useState(65);
  const supp = 180 - angle;
  const rad = (angle * Math.PI) / 180;
  const dx = Math.cos(rad) * 110;
  const dy = Math.sin(rad) * 110;

  return (
    <div className="int-visual">
      <div className="int-slider-grid">
        <label className="int-slider-label" htmlFor="gl-angle">
          <span>Acute / obtuse angle a</span><strong>{angle}°</strong>
        </label>
        <input id="gl-angle" className="int-slider" type="range" min={25} max={155} value={angle} onChange={(e) => setAngle(Number(e.target.value))} />
      </div>
      <svg className="int-svg" style={{ maxWidth: 340 }} viewBox="0 0 300 180" role="img" aria-label={`Intersecting lines forming ${angle} degrees and ${supp} degrees`}>
        <line x1="25" y1="90" x2="275" y2="90" stroke="var(--learning-text)" strokeWidth="2.5" />
        <line x1={150 - dx} y1={90 + dy} x2={150 + dx} y2={90 - dy} stroke="var(--learning-accent)" strokeWidth="2.5" />
        <circle cx="150" cy="90" r="4" fill="var(--studio-accent)" />
        <text x="195" y="76" className="int-result-label">a = {angle}°</text>
        <text x="95" y="76" className="int-point-label">b = {supp}°</text>
        <text x="100" y="114" className="int-result-label">c = {angle}°</text>
        <text x="195" y="114" className="int-point-label">d = {supp}°</text>
      </svg>
      <div className="int-eq-banner" aria-live="polite">
        <MathEquation value={`a + b = ${angle}^\\circ + ${supp}^\\circ = 180^\\circ \\quad (\\angle\\text{s on str line}) \\qquad c = a = ${angle}^\\circ \\;(\\text{vert opp } \\angle\\text{s})`} display />
      </div>
    </div>
  );
}

function ParallelTransversalVisual() {
  const [shape, setShape] = useState<'F' | 'Z' | 'U'>('F');
  const [angle, setAngle] = useState(62);
  const supp = 180 - angle;

  const info =
    shape === 'F'
      ? { tex: `\\hat{a} = \\hat{b} = ${angle}^\\circ \\quad (\\text{corr } \\angle\\text{s};\\; AB \\parallel CD)`, badge: 'F-shape: Corresponding angles are EQUAL' }
      : shape === 'Z'
        ? { tex: `\\hat{a} = \\hat{b} = ${angle}^\\circ \\quad (\\text{alt } \\angle\\text{s};\\; AB \\parallel CD)`, badge: 'Z-shape: Alternate angles are EQUAL' }
        : { tex: `${angle}^\\circ + ${supp}^\\circ = 180^\\circ \\quad (\\text{co-int } \\angle\\text{s};\\; AB \\parallel CD)`, badge: 'U-shape: Co-interior angles SUM TO 180°' };

  return (
    <div className="int-visual">
      <div className="int-toggle-row" role="group" aria-label="Choose FUN parallel angle rule">
        <button type="button" aria-pressed={shape === 'F'} onClick={() => setShape('F')}>F · Corresponding</button>
        <button type="button" aria-pressed={shape === 'Z'} onClick={() => setShape('Z')}>Z · Alternate</button>
        <button type="button" aria-pressed={shape === 'U'} onClick={() => setShape('U')}>U · Co-interior</button>
      </div>
      <div className="int-slider-grid">
        <label className="int-slider-label" htmlFor="gl-par-a"><span>Angle a</span><strong>{angle}°</strong></label>
        <input id="gl-par-a" className="int-slider" type="range" min={35} max={145} value={angle} onChange={(e) => setAngle(Number(e.target.value))} />
      </div>
      <svg className="int-svg" style={{ maxWidth: 340 }} viewBox="0 0 320 180" role="img" aria-label={`Parallel lines AB and CD cut by transversal showing ${shape} angle relationship`}>
        {/* Parallel lines AB and CD */}
        <line x1="24" y1="55" x2="296" y2="55" stroke="var(--learning-text)" strokeWidth="2.5" />
        <line x1="24" y1="130" x2="296" y2="130" stroke="var(--learning-text)" strokeWidth="2.5" />
        {/* Parallel arrows */}
        <path d="M58 50 L66 55 L58 60 M58 125 L66 130 L58 135" fill="none" stroke="var(--studio-accent)" strokeWidth="2.5" />
        <text x="28" y="46" className="int-tick-label">A</text>
        <text x="286" y="46" className="int-tick-label">B</text>
        <text x="28" y="148" className="int-tick-label">C</text>
        <text x="286" y="148" className="int-tick-label">D</text>
        {/* Transversal */}
        <line x1="210" y1="16" x2="110" y2="168" stroke="var(--learning-accent)" strokeWidth="2.5" />
        {/* Highlighted FUN overlay */}
        {shape === 'F' ? (
          <>
            <text x="206" y="47" className="int-result-label">a={angle}°</text>
            <text x="158" y="122" className="int-result-label">b={angle}°</text>
          </>
        ) : shape === 'Z' ? (
          <>
            <text x="154" y="72" className="int-result-label">a={angle}°</text>
            <text x="162" y="122" className="int-result-label">b={angle}°</text>
          </>
        ) : (
          <>
            <text x="196" y="72" className="int-result-label">a={angle}°</text>
            <text x="160" y="122" className="int-point-label">b={supp}°</text>
          </>
        )}
      </svg>
      <div className="int-eq-banner" aria-live="polite">
        <MathEquation value={info.tex} display />
        <span className="int-badge is-accent">{info.badge}</span>
      </div>
    </div>
  );
}

const PROOF_STEPS = [
  { label: '1. Identify U-pair', tex: '(2x + 15^\\circ) + (3x - 10^\\circ) = 180^\\circ', note: 'Reason: co-int ∠s; PQ ∥ RS' },
  { label: '2. Simplify', tex: '5x + 5^\\circ = 180^\\circ \\Rightarrow 5x = 175^\\circ', note: 'Collect like terms & subtract 5°.' },
  { label: '3. Solve & verify', tex: 'x = 35^\\circ \\quad (85^\\circ + 95^\\circ = 180^\\circ)', note: 'Both angles check out!' },
] as const;

function GeometricProofVisual() {
  const [s, setS] = useState(0);
  return (
    <div className="int-visual">
      <div className="int-toggle-row" role="group" aria-label="Geometric proof steps">
        {PROOF_STEPS.map((item, i) => (
          <button key={item.label} type="button" aria-pressed={s === i} onClick={() => setS(i)}>{item.label}</button>
        ))}
      </div>
      <div className="int-eq-banner" aria-live="polite">
        <MathEquation value={PROOF_STEPS[s].tex} display />
        <span className="int-badge is-accent">{PROOF_STEPS[s].note}</span>
      </div>
    </div>
  );
}

export function StraightLinesDiscoveryVisual({ kind }: { kind: StraightLinesVisualKind }) {
  if (kind === 'intersectingLines') return <IntersectingLinesVisual />;
  if (kind === 'parallelTransversal') return <ParallelTransversalVisual />;
  return <GeometricProofVisual />;
}
