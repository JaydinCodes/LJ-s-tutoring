import { useState } from 'react';
import { MathEquation } from './LearnerMath';
import {
  AngleArc,
  Coordinates,
  Line,
  MathBoard,
  MovablePoint,
  ODYSSEY_GRAPH,
  Plot,
  Point,
  Polyline,
  Text,
  Vector,
} from './MathGraphCanvas';
import type {
  FunctionsVisualKind,
  GraphsVisualKind,
  StraightLinesVisualKind,
} from './term2GraphsGeometryContent';

function fmtLinear(m: number, c: number): string {
  const mPart = m === 0 ? '' : m === 1 ? 'x' : m === -1 ? '-x' : `${m}x`;
  if (!mPart) return `y = ${c}`;
  if (c === 0) return `y = ${mPart}`;
  return `y = ${mPart} ${c > 0 ? '+' : '-'} ${Math.abs(c)}`;
}

function fmtFrac(num: number, den: number): string {
  if (den === 0) return '\\text{undefined}';
  if (num === 0) return '0';
  const sign = (num < 0) !== (den < 0) ? '-' : '';
  let a = Math.abs(num);
  let b = Math.abs(den);
  const gcd = (x: number, y: number): number => (y === 0 ? x : gcd(y, x % y));
  const g = gcd(a, b);
  a /= g;
  b /= g;
  return b === 1 ? `${sign}${a}` : `${sign}\\dfrac{${a}}{${b}}`;
}

/* ==========================================================================
   FUNCTIONS & RELATIONSHIPS (Mafs-powered interactive graphs)
   ========================================================================== */

function FlowMachineVisual() {
  const [x, setX] = useState(2);
  const [reverse, setReverse] = useState(false);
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
        <input id="fn-flow-x" className="int-slider" type="range" min={-3} max={4} value={x} onChange={(e) => setX(Number(e.target.value))} />
      </div>
      <MathBoard
        ariaLabel={`Interactive graph of y = 2x + 3 showing ${reverse ? `reversing from y = ${y} to x = ${x}` : `mapping input x = ${x} to output y = ${y}`}`}
        caption="Drag the point along y = 2x + 3 or use the slider above."
        viewBox={{ x: [-4.5, 5], y: [-4.5, 11.5] }}
        height={250}
      >
        <Coordinates.Cartesian />
        <Plot.OfX y={(v) => 2 * v + 3} color={ODYSSEY_GRAPH.blue} weight={2.5} />
        {reverse ? (
          <>
            <Vector tail={[0, y]} tip={[x, y]} color={ODYSSEY_GRAPH.amber} />
            <Vector tail={[x, y]} tip={[x, 0]} color={ODYSSEY_GRAPH.teal} />
          </>
        ) : (
          <>
            <Vector tail={[x, 0]} tip={[x, y]} color={ODYSSEY_GRAPH.teal} />
            <Vector tail={[x, y]} tip={[0, y]} color={ODYSSEY_GRAPH.amber} />
          </>
        )}
        <MovablePoint
          point={[x, y]}
          color={ODYSSEY_GRAPH.amber}
          constrain={([px]) => {
            const clamped = Math.max(-3, Math.min(4, Math.round(px)));
            return [clamped, 2 * clamped + 3];
          }}
          onMove={([px]) => setX(Math.max(-3, Math.min(4, Math.round(px))))}
        />
        <Text x={x} y={y} attach="nw" attachDistance={14} color={ODYSSEY_GRAPH.amber}>
          {`(${x}; ${y})`}
        </Text>
      </MathBoard>
      <div className="int-eq-banner" aria-live="polite">
        <MathEquation
          value={reverse
            ? `${y} \\xrightarrow{-3} ${y - 3} \\xrightarrow{\\div 2} x = ${x}`
            : `${x} \\xrightarrow{\\times 2} ${2 * x} \\xrightarrow{+3} y = ${y}`}
          display
        />
        <span className="int-badge is-accent">
          {reverse ? 'Reverse undoes +3 FIRST, then ÷2!' : 'Forward follows ×2 then +3'}
        </span>
      </div>
    </div>
  );
}

const RULE_TABLES = [
  { label: 'Step Δx = 1', m: 3, c: 2, xs: [0, 1, 2, 3], ys: [2, 5, 8, 11], tex: 'm = \\dfrac{5 - 2}{1 - 0} = 3,\\; c = 2 \\Rightarrow y = 3x + 2' },
  { label: 'Step Δx = 2', m: 2, c: 1, xs: [-2, 0, 2, 4], ys: [-3, 1, 5, 9], tex: 'm = \\dfrac{5 - 1}{2 - 0} = 2,\\; c = 1 \\Rightarrow y = 2x + 1' },
  { label: 'Decreasing', m: -2, c: 5, xs: [-1, 0, 1, 2], ys: [7, 5, 3, 1], tex: 'm = \\dfrac{3 - 5}{1 - 0} = -2,\\; c = 5 \\Rightarrow y = -2x + 5' },
] as const;

function TableRuleVisual() {
  const [idx, setIdx] = useState(0);
  const t = RULE_TABLES[idx];
  const x0 = t.xs[1];
  const y0 = t.ys[1];
  const x1 = t.xs[2];
  const y1 = t.ys[2];

  return (
    <div className="int-visual">
      <div className="int-toggle-row" role="group" aria-label="Choose an input-output table">
        {RULE_TABLES.map((item, i) => (
          <button key={item.label} type="button" aria-pressed={idx === i} onClick={() => setIdx(i)}>{item.label}</button>
        ))}
      </div>
      <MathBoard
        ariaLabel={`Graph of ${fmtLinear(t.m, t.c)} plotting the input-output table points and rise over run step`}
        caption={`Δx = ${x1 - x0} horizontally, Δy = ${y1 - y0} vertically → gradient m = ${t.m}`}
        viewBox={{ x: [-3.5, 5], y: [-4.5, 11.5] }}
        height={240}
      >
        <Coordinates.Cartesian />
        <Plot.OfX y={(v) => t.m * v + t.c} color={ODYSSEY_GRAPH.blue} weight={2.5} />
        <Vector tail={[x0, y0]} tip={[x1, y0]} color={ODYSSEY_GRAPH.teal} />
        <Vector tail={[x1, y0]} tip={[x1, y1]} color={ODYSSEY_GRAPH.amber} />
        {t.xs.map((vx, i) => (
          <Point key={vx} x={vx} y={t.ys[i]} color={ODYSSEY_GRAPH.blue} />
        ))}
      </MathBoard>
      <table className="pat-table" aria-label="Function input-output table">
        <thead><tr><th scope="row">x</th>{t.xs.map((v) => <th key={v} scope="col">{v}</th>)}</tr></thead>
        <tbody><tr><th scope="row">y</th>{t.ys.map((v, i) => <td key={i}>{v}</td>)}</tr></tbody>
      </table>
      <div className="int-eq-banner" aria-live="polite">
        <MathEquation value={t.tex} display />
      </div>
    </div>
  );
}

const EQUIV_VIEWS = [
  { id: 'words', label: 'Words', tex: '\\text{“Double the input and add 1”}', note: 'Describes the operation sequence in plain language.' },
  { id: 'table', label: 'Table', tex: '(-1;-1),\\; (0;1),\\; (1;3),\\; (2;5)', note: 'Every pair satisfies the exact same rule.' },
  { id: 'formula', label: 'Formula', tex: 'y = 2(x - 1) + 3 \\equiv 2x + 1', note: 'Expanding proves both algebraic forms are identical.' },
  { id: 'graph', label: 'Graph', tex: '\\text{Line with } m = 2 \\text{ and } y\\text{-int } (0;1)', note: 'All table points lie cleanly on one straight line.' },
] as const;

function EquivalentFormsVisual() {
  const [idx, setIdx] = useState(0);
  const v = EQUIV_VIEWS[idx];
  const pts: Array<[number, number]> = [[-1, -1], [0, 1], [1, 3], [2, 5]];

  return (
    <div className="int-visual">
      <div className="int-toggle-row" role="group" aria-label="Representation of y = 2x + 1">
        {EQUIV_VIEWS.map((item, i) => (
          <button key={item.id} type="button" aria-pressed={idx === i} onClick={() => setIdx(i)}>{item.label}</button>
        ))}
      </div>
      <MathBoard
        ariaLabel="Interactive straight line y = 2x + 1 passing through (-1;-1), (0;1), (1;3) and (2;5)"
        caption="All four representations describe the exact same line y = 2x + 1."
        viewBox={{ x: [-3.5, 4.5], y: [-2.5, 6.5] }}
        height={235}
      >
        <Coordinates.Cartesian />
        <Plot.OfX y={(x) => 2 * x + 1} color={ODYSSEY_GRAPH.blue} weight={2.5} />
        {pts.map(([px, py]) => (
          <Point key={`${px},${py}`} x={px} y={py} color={idx === 1 || idx === 3 ? ODYSSEY_GRAPH.amber : ODYSSEY_GRAPH.teal} />
        ))}
        <Text x={0} y={1} attach="nw" attachDistance={12} color={ODYSSEY_GRAPH.amber}>(0; 1)</Text>
        <Text x={2} y={5} attach="nw" attachDistance={12} color={ODYSSEY_GRAPH.teal}>(2; 5)</Text>
      </MathBoard>
      <div className="int-eq-banner" aria-live="polite">
        <MathEquation value={v.tex} display />
        <span className="int-badge is-accent">{v.note}</span>
      </div>
    </div>
  );
}

export function FunctionsDiscoveryVisual({ kind }: { kind: FunctionsVisualKind }) {
  if (kind === 'flowMachine') return <FlowMachineVisual />;
  if (kind === 'tableRule') return <TableRuleVisual />;
  return <EquivalentFormsVisual />;
}

/* ==========================================================================
   LINEAR GRAPHS (Real Mafs interactive graphing calculator boards)
   ========================================================================== */

function CartesianPlotterVisual() {
  const [x, setX] = useState(3);
  const [y, setY] = useState(-2);
  const loc =
    x === 0 && y === 0 ? 'Origin (0; 0)'
      : x === 0 ? 'y-axis'
        : y === 0 ? 'x-axis'
          : x > 0 && y > 0 ? 'Quadrant I (+; +)'
            : x < 0 && y > 0 ? 'Quadrant II (−; +)'
              : x < 0 && y < 0 ? 'Quadrant III (−; −)'
                : 'Quadrant IV (+; −)';

  return (
    <div className="int-visual">
      <div className="int-slider-grid">
        <label className="int-slider-label" htmlFor="gr-x"><span>x-coordinate (left/right)</span><strong>{x}</strong></label>
        <input id="gr-x" className="int-slider" type="range" min={-5} max={5} value={x} onChange={(e) => setX(Number(e.target.value))} />
        <label className="int-slider-label" htmlFor="gr-y"><span>y-coordinate (down/up)</span><strong>{y}</strong></label>
        <input id="gr-y" className="int-slider" type="range" min={-5} max={5} value={y} onChange={(e) => setY(Number(e.target.value))} />
      </div>
      <MathBoard
        ariaLabel={`Cartesian plane plotting draggable point P(${x}; ${y}) in ${loc}`}
        caption="Drag point P anywhere on the grid — horizontal x first, vertical y second."
        viewBox={{ x: [-5.5, 5.5], y: [-5.5, 5.5] }}
        height={280}
      >
        <Coordinates.Cartesian />
        <Line.Segment point1={[x, 0]} point2={[x, y]} style="dashed" color={ODYSSEY_GRAPH.teal} />
        <Line.Segment point1={[0, y]} point2={[x, y]} style="dashed" color={ODYSSEY_GRAPH.blue} />
        <MovablePoint
          point={[x, y]}
          color={ODYSSEY_GRAPH.amber}
          constrain={([px, py]) => [
            Math.max(-5, Math.min(5, Math.round(px))),
            Math.max(-5, Math.min(5, Math.round(py))),
          ]}
          onMove={([px, py]) => {
            setX(Math.max(-5, Math.min(5, Math.round(px))));
            setY(Math.max(-5, Math.min(5, Math.round(py))));
          }}
        />
        <Text x={x} y={y} attach={y >= 0 ? 'ne' : 'se'} attachDistance={14} color={ODYSSEY_GRAPH.amber}>
          {`P(${x}; ${y})`}
        </Text>
      </MathBoard>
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
  const run = 2;
  const rise = m * run;

  return (
    <div className="int-visual">
      <div className="int-slider-grid">
        <label className="int-slider-label" htmlFor="gr-m"><span>Gradient m</span><strong>{m}</strong></label>
        <input id="gr-m" className="int-slider" type="range" min={-3} max={3} value={m} onChange={(e) => setM(Number(e.target.value))} />
        <label className="int-slider-label" htmlFor="gr-c"><span>y-intercept c</span><strong>{c}</strong></label>
        <input id="gr-c" className="int-slider" type="range" min={-3} max={3} value={c} onChange={(e) => setC(Number(e.target.value))} />
      </div>
      <MathBoard
        ariaLabel={`Linear graph ${fmtLinear(m, c)} with gradient ${m}, run ${run}, rise ${rise}, and y-intercept (0; ${c})`}
        caption="Drag the y-intercept handle vertically or slide m to tilt the gradient."
        viewBox={{ x: [-4.5, 4.5], y: [-5.5, 5.5] }}
        height={280}
      >
        <Coordinates.Cartesian />
        <Plot.OfX y={(v) => m * v + c} color={ODYSSEY_GRAPH.blue} weight={3} />
        <Vector tail={[0, c]} tip={[run, c]} color={ODYSSEY_GRAPH.teal} />
        {rise !== 0 ? <Vector tail={[run, c]} tip={[run, c + rise]} color={ODYSSEY_GRAPH.amber} /> : null}
        <Point x={run} y={c + rise} color={ODYSSEY_GRAPH.blue} />
        <MovablePoint
          point={[0, c]}
          color={ODYSSEY_GRAPH.amber}
          constrain={([, py]) => [0, Math.max(-3, Math.min(3, Math.round(py)))]}
          onMove={([, py]) => setC(Math.max(-3, Math.min(3, Math.round(py))))}
        />
        <Text x={run / 2} y={c} attach="s" attachDistance={14} color={ODYSSEY_GRAPH.teal}>{`run = +${run}`}</Text>
        {rise !== 0 ? (
          <Text x={run} y={c + rise / 2} attach="e" attachDistance={14} color={ODYSSEY_GRAPH.amber}>
            {`rise = ${rise > 0 ? `+${rise}` : rise}`}
          </Text>
        ) : null}
      </MathBoard>
      <div className="int-eq-banner" aria-live="polite">
        <MathEquation value={`${fmtLinear(m, c)} \\qquad m = \\dfrac{\\text{rise}}{\\text{run}} = \\dfrac{${rise}}{${run}} = ${m}`} display />
        <span className="int-badge is-accent">
          {m > 0 ? 'Rises left → right' : m < 0 ? 'Falls left → right' : 'Horizontal line (m = 0)'}
        </span>
      </div>
    </div>
  );
}

const INTERCEPT_PRESETS = [
  { label: '2x − 3y = 6', xInt: 3, yInt: -2, tex: 'x\\text{-int } (3; 0),\\quad y\\text{-int } (0; -2)' },
  { label: '3x + 4y = 12', xInt: 4, yInt: 3, tex: 'x\\text{-int } (4; 0),\\quad y\\text{-int } (0; 3)' },
  { label: 'y = −2x + 4', xInt: 2, yInt: 4, tex: 'x\\text{-int } (2; 0),\\quad y\\text{-int } (0; 4)' },
] as const;

function DualInterceptVisual() {
  const [idx, setIdx] = useState(0);
  const p = INTERCEPT_PRESETS[idx];

  return (
    <div className="int-visual">
      <div className="int-toggle-row" role="group" aria-label="Choose a linear equation">
        {INTERCEPT_PRESETS.map((item, i) => (
          <button key={item.label} type="button" aria-pressed={idx === i} onClick={() => setIdx(i)}>{item.label}</button>
        ))}
      </div>
      <MathBoard
        ariaLabel={`Straight line ${p.label} crossing the x-axis at (${p.xInt}; 0) and the y-axis at (0; ${p.yInt})`}
        caption="Two axis intercepts fix the entire straight line."
        viewBox={{ x: [-2.5, 5.5], y: [-3.5, 5.5] }}
        height={270}
      >
        <Coordinates.Cartesian />
        <Line.ThroughPoints point1={[p.xInt, 0]} point2={[0, p.yInt]} color={ODYSSEY_GRAPH.blue} weight={3} />
        <Point x={p.xInt} y={0} color={ODYSSEY_GRAPH.amber} />
        <Point x={0} y={p.yInt} color={ODYSSEY_GRAPH.teal} />
        <Text x={p.xInt} y={0} attach="ne" attachDistance={12} color={ODYSSEY_GRAPH.amber}>{`(${p.xInt}; 0)`}</Text>
        <Text x={0} y={p.yInt} attach="nw" attachDistance={12} color={ODYSSEY_GRAPH.teal}>{`(0; ${p.yInt})`}</Text>
      </MathBoard>
      <div className="int-eq-banner" aria-live="polite">
        <MathEquation value={p.tex} display />
      </div>
    </div>
  );
}

const TWO_POINT_PRESETS = [
  { label: '(1; 5) & (3; 1)', a: [1, 5] as [number, number], b: [3, 1] as [number, number] },
  { label: '(0; −3) & (2; 5)', a: [0, -3] as [number, number], b: [2, 5] as [number, number] },
  { label: '(−2; −1) & (2; 3)', a: [-2, -1] as [number, number], b: [2, 3] as [number, number] },
] as const;

function TwoPointEquationVisual() {
  const [a, setA] = useState<[number, number]>([1, 5]);
  const [b, setB] = useState<[number, number]>([3, 1]);

  const dx = b[0] - a[0];
  const dy = b[1] - a[1];
  const vertical = dx === 0;
  const mTex = fmtFrac(dy, dx);
  const cNum = a[1] * dx - dy * a[0];
  const cVal = vertical ? 0 : cNum / dx;
  const cTex = fmtFrac(cNum, dx);

  const eqTex = vertical
    ? `x = ${a[0]} \\quad (\\text{vertical line, } m \\text{ undefined})`
    : dy === 0
      ? `y = ${a[1]} \\quad (m = 0)`
      : `m = \\dfrac{${b[1]} - (${a[1]})}{${b[0]} - (${a[0]})} = ${mTex} \\implies y = ${mTex === '1' ? '' : mTex === '-1' ? '-' : mTex}x ${cNum === 0 ? '' : (cVal > 0 ? `+ ${cTex}` : `- ${fmtFrac(Math.abs(cNum), Math.abs(dx))}`)}`;

  return (
    <div className="int-visual">
      <div className="int-toggle-row" role="group" aria-label="Choose preset point pairs">
        {TWO_POINT_PRESETS.map((item) => (
          <button
            key={item.label}
            type="button"
            aria-pressed={a[0] === item.a[0] && a[1] === item.a[1] && b[0] === item.b[0] && b[1] === item.b[1]}
            onClick={() => { setA(item.a); setB(item.b); }}
          >
            {item.label}
          </button>
        ))}
      </div>
      <MathBoard
        ariaLabel={`Interactive two-point straight line through A(${a[0]}; ${a[1]}) and B(${b[0]}; ${b[1]})`}
        caption="Drag A or B anywhere on the coordinate grid to derive y = mx + c live."
        viewBox={{ x: [-4.5, 5.5], y: [-4.5, 6.5] }}
        height={280}
      >
        <Coordinates.Cartesian />
        <Line.ThroughPoints point1={a} point2={b} color={ODYSSEY_GRAPH.blue} weight={3} />
        <MovablePoint
          point={a}
          color={ODYSSEY_GRAPH.amber}
          constrain={([px, py]) => [Math.max(-4, Math.min(5, Math.round(px))), Math.max(-4, Math.min(6, Math.round(py)))]}
          onMove={([px, py]) => setA([Math.max(-4, Math.min(5, Math.round(px))), Math.max(-4, Math.min(6, Math.round(py)))])}
        />
        <MovablePoint
          point={b}
          color={ODYSSEY_GRAPH.teal}
          constrain={([px, py]) => [Math.max(-4, Math.min(5, Math.round(px))), Math.max(-4, Math.min(6, Math.round(py)))]}
          onMove={([px, py]) => setB([Math.max(-4, Math.min(5, Math.round(px))), Math.max(-4, Math.min(6, Math.round(py)))])}
        />
        <Text x={a[0]} y={a[1]} attach="nw" attachDistance={14} color={ODYSSEY_GRAPH.amber}>{`A(${a[0]}; ${a[1]})`}</Text>
        <Text x={b[0]} y={b[1]} attach="se" attachDistance={14} color={ODYSSEY_GRAPH.teal}>{`B(${b[0]}; ${b[1]})`}</Text>
      </MathBoard>
      <div className="int-eq-banner" aria-live="polite">
        <MathEquation value={eqTex} display />
      </div>
    </div>
  );
}

const journeyStops = [
  { minute: 0, distance: 0 }, { minute: 3, distance: 150 },
  { minute: 5, distance: 150 }, { minute: 9, distance: 0 },
];

function JourneyGraph() {
  return <details className="int-instruction int-disclosure">
    <summary>Read a whole journey</summary>
    <p>Read the axes before describing the route. Look for intervals where distance rises, stays constant or falls.</p>
    <MathBoard height={220} preserveAspectRatio={false} viewBox={{ x: [-1.4, 10], y: [-65, 220] }}
      ariaLabel="Distance from home rises from 0 to 150 metres by minute 3, stays at 150 until minute 5, then drops to zero by minute 9."
      caption="Distance can vary between recorded times. Connecting the points describes one model of the journey.">
      <Line.Segment point1={[0, 0]} point2={[9.5, 0]} color={ODYSSEY_GRAPH.ink} />
      <Line.Segment point1={[0, 0]} point2={[0, 180]} color={ODYSSEY_GRAPH.ink} />
      <Text x={4.5} y={203} color={ODYSSEY_GRAPH.ink}>Distance from home (m)</Text>
      <Text x={6.8} y={-47} color={ODYSSEY_GRAPH.ink}>Time (min)</Text>
      <Text x={-0.7} y={150} color={ODYSSEY_GRAPH.ink}>150</Text>
      <Polyline points={journeyStops.map(({ minute, distance }) => [minute, distance])}
        color={ODYSSEY_GRAPH.blue} weight={3} />
      {journeyStops.map(({ minute, distance }) => (
        <g key={minute}>
          <Point x={minute} y={distance} color={ODYSSEY_GRAPH.blue} />
          <Text x={minute} y={-20} color={ODYSSEY_GRAPH.ink}>{minute}</Text>
        </g>
      ))}
    </MathBoard>
    <p>The maximum distance is 150 m. The highest part is flat from minute 3 to 5, so the model shows no change in distance from home during that interval. A graph of distance from home does not reveal the full route.</p>
    <p>If this were a count of taxis arriving each hour, use separate points or bars. A line between them would suggest values for times or counts that were not recorded.</p>
  </details>;
}

export function GraphsDiscoveryVisual({ kind }: { kind: GraphsVisualKind }) {
  if (kind === 'cartesianPlotter') return <><CartesianPlotterVisual /><JourneyGraph /></>;
  if (kind === 'gradientSlope') return <GradientSlopeVisual />;
  if (kind === 'dualIntercept') return <DualInterceptVisual />;
  return <TwoPointEquationVisual />;
}

/* ==========================================================================
   GEOMETRY OF STRAIGHT LINES (Real Mafs dynamic geometry boards)
   ========================================================================== */

function IntersectingLinesVisual() {
  const [angle, setAngle] = useState(58);
  const supp = 180 - angle;
  const rad = (angle * Math.PI) / 180;
  const tip: [number, number] = [Math.cos(rad) * 3.2, Math.sin(rad) * 3.2];

  return (
    <div className="int-visual">
      <div className="int-slider-grid">
        <label className="int-slider-label" htmlFor="gl-angle">
          <span>Acute / obtuse angle a</span><strong>{angle}°</strong>
        </label>
        <input id="gl-angle" className="int-slider" type="range" min={25} max={155} value={angle} onChange={(e) => setAngle(Number(e.target.value))} />
      </div>
      <MathBoard
        ariaLabel={`Dynamic intersecting straight lines forming angles ${angle} degrees and ${supp} degrees`}
        caption="Drag the ray handle or use the slider — adjacent angles always sum to 180°."
        viewBox={{ x: [-4.5, 4.5], y: [-3.2, 3.2] }}
        height={260}
      >
        <Line.ThroughPoints point1={[-4, 0]} point2={[4, 0]} color={ODYSSEY_GRAPH.ink} weight={2.5} />
        <Line.ThroughPoints point1={[-tip[0], -tip[1]]} point2={tip} color={ODYSSEY_GRAPH.blue} weight={2.5} />
        <AngleArc vertex={[0, 0]} startRad={0} endRad={rad} radius={1.05} color={ODYSSEY_GRAPH.amber} weight={3} />
        <AngleArc vertex={[0, 0]} startRad={rad} endRad={Math.PI} radius={0.8} color={ODYSSEY_GRAPH.teal} weight={2.5} />
        <AngleArc vertex={[0, 0]} startRad={Math.PI} endRad={Math.PI + rad} radius={1.05} color={ODYSSEY_GRAPH.amber} weight={3} />
        <Point x={0} y={0} color={ODYSSEY_GRAPH.ink} />
        <MovablePoint
          point={tip}
          color={ODYSSEY_GRAPH.blue}
          constrain={([px, py]) => {
            const raw = Math.atan2(Math.max(0.4, py), px);
            const deg = Math.max(25, Math.min(155, Math.round((raw * 180) / Math.PI)));
            const r = (deg * Math.PI) / 180;
            return [Math.cos(r) * 3.2, Math.sin(r) * 3.2];
          }}
          onMove={([px, py]) => {
            const deg = Math.max(25, Math.min(155, Math.round((Math.atan2(Math.max(0.4, py), px) * 180) / Math.PI)));
            setAngle(deg);
          }}
        />
        <Text x={Math.cos(rad / 2) * 1.65} y={Math.sin(rad / 2) * 1.65} color={ODYSSEY_GRAPH.amber}>{`a = ${angle}°`}</Text>
        <Text x={Math.cos((rad + Math.PI) / 2) * 1.65} y={Math.sin((rad + Math.PI) / 2) * 1.65} color={ODYSSEY_GRAPH.teal}>{`b = ${supp}°`}</Text>
        <Text x={Math.cos(Math.PI + rad / 2) * 1.65} y={Math.sin(Math.PI + rad / 2) * 1.65} color={ODYSSEY_GRAPH.amber}>{`c = ${angle}°`}</Text>
      </MathBoard>
      <div className="int-eq-banner" aria-live="polite">
        <MathEquation value={`a + b = ${angle}^\\circ + ${supp}^\\circ = 180^\\circ \\;(\\angle\\text{s on str line}) \\qquad c = a = ${angle}^\\circ \\;(\\text{vert opp } \\angle\\text{s})`} display />
      </div>
    </div>
  );
}

function ParallelTransversalVisual() {
  const [shape, setShape] = useState<'F' | 'Z' | 'U'>('F');
  const [angle, setAngle] = useState(62);
  const supp = 180 - angle;
  const rad = (angle * Math.PI) / 180;
  const cot = Math.cos(rad) / Math.sin(rad);
  // Top line y = 1.4, bottom line y = -1.4; transversal passes through (0, 0) at angle rad.
  const topHit: [number, number] = [1.4 * cot, 1.4];
  const botHit: [number, number] = [-1.4 * cot, -1.4];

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
        <label className="int-slider-label" htmlFor="gl-par-a"><span>Transversal angle a</span><strong>{angle}°</strong></label>
        <input id="gl-par-a" className="int-slider" type="range" min={35} max={145} value={angle} onChange={(e) => setAngle(Number(e.target.value))} />
      </div>
      <MathBoard
        ariaLabel={`Parallel lines AB and CD cut by a transversal illustrating ${shape} angle relationship at ${angle} degrees`}
        caption="Parallel arrows confirm AB ∥ CD — toggle F, Z, or U to inspect the exact CAPS theorem."
        viewBox={{ x: [-4.8, 4.8], y: [-3.1, 3.1] }}
        height={265}
      >
        {/* Parallel rails AB and CD with direction arrows */}
        <Line.ThroughPoints point1={[-4.5, 1.4]} point2={[4.5, 1.4]} color={ODYSSEY_GRAPH.ink} weight={2.5} />
        <Line.ThroughPoints point1={[-4.5, -1.4]} point2={[4.5, -1.4]} color={ODYSSEY_GRAPH.ink} weight={2.5} />
        <Vector tail={[-3.6, 1.4]} tip={[-2.9, 1.4]} color={ODYSSEY_GRAPH.amber} weight={3} />
        <Vector tail={[-3.6, -1.4]} tip={[-2.9, -1.4]} color={ODYSSEY_GRAPH.amber} weight={3} />
        <Text x={-4.1} y={1.85}>A</Text>
        <Text x={4.1} y={1.85}>B</Text>
        <Text x={-4.1} y={-1.9}>C</Text>
        <Text x={4.1} y={-1.9}>D</Text>
        {/* Transversal */}
        <Line.ThroughPoints point1={botHit} point2={topHit} color={ODYSSEY_GRAPH.blue} weight={2.5} />
        <Point x={topHit[0]} y={topHit[1]} color={ODYSSEY_GRAPH.blue} />
        <Point x={botHit[0]} y={botHit[1]} color={ODYSSEY_GRAPH.blue} />

        {shape === 'F' ? (
          <>
            <AngleArc vertex={topHit} startRad={0} endRad={rad} radius={0.85} color={ODYSSEY_GRAPH.amber} weight={3} />
            <AngleArc vertex={botHit} startRad={0} endRad={rad} radius={0.85} color={ODYSSEY_GRAPH.amber} weight={3} />
            <Text x={topHit[0] + 1.25} y={topHit[1] + 0.55} color={ODYSSEY_GRAPH.amber}>{`a = ${angle}°`}</Text>
            <Text x={botHit[0] + 1.25} y={botHit[1] + 0.55} color={ODYSSEY_GRAPH.amber}>{`b = ${angle}°`}</Text>
          </>
        ) : shape === 'Z' ? (
          <>
            <AngleArc vertex={topHit} startRad={Math.PI} endRad={Math.PI + rad} radius={0.85} color={ODYSSEY_GRAPH.amber} weight={3} />
            <AngleArc vertex={botHit} startRad={0} endRad={rad} radius={0.85} color={ODYSSEY_GRAPH.amber} weight={3} />
            <Text x={topHit[0] - 1.35} y={topHit[1] - 0.55} color={ODYSSEY_GRAPH.amber}>{`a = ${angle}°`}</Text>
            <Text x={botHit[0] + 1.35} y={botHit[1] + 0.55} color={ODYSSEY_GRAPH.amber}>{`b = ${angle}°`}</Text>
          </>
        ) : (
          <>
            <AngleArc vertex={topHit} startRad={Math.PI + rad} endRad={Math.PI * 2} radius={0.85} color={ODYSSEY_GRAPH.teal} weight={3} />
            <AngleArc vertex={botHit} startRad={0} endRad={rad} radius={0.85} color={ODYSSEY_GRAPH.amber} weight={3} />
            <Text x={topHit[0] + 1.35} y={topHit[1] - 0.55} color={ODYSSEY_GRAPH.teal}>{`c = ${supp}°`}</Text>
            <Text x={botHit[0] + 1.35} y={botHit[1] + 0.55} color={ODYSSEY_GRAPH.amber}>{`a = ${angle}°`}</Text>
          </>
        )}
      </MathBoard>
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
  const topHit: [number, number] = [0.25, 1.3];
  const botHit: [number, number] = [-0.25, -1.3];

  return (
    <div className="int-visual">
      <div className="int-toggle-row" role="group" aria-label="Geometric proof steps">
        {PROOF_STEPS.map((item, i) => (
          <button key={item.label} type="button" aria-pressed={s === i} onClick={() => setS(i)}>{item.label}</button>
        ))}
      </div>
      <MathBoard
        ariaLabel="Geometric proof diagram showing parallel lines PQ and RS with co-interior angles 2x + 15 and 3x - 10"
        caption="Step through the formal Statement | Reason calculation."
        viewBox={{ x: [-4.5, 4.5], y: [-2.6, 2.6] }}
        height={225}
      >
        <Line.ThroughPoints point1={[-4, 1.3]} point2={[4, 1.3]} color={ODYSSEY_GRAPH.ink} weight={2.5} />
        <Line.ThroughPoints point1={[-4, -1.3]} point2={[4, -1.3]} color={ODYSSEY_GRAPH.ink} weight={2.5} />
        <Vector tail={[-3.4, 1.3]} tip={[-2.7, 1.3]} color={ODYSSEY_GRAPH.amber} weight={3} />
        <Vector tail={[-3.4, -1.3]} tip={[-2.7, -1.3]} color={ODYSSEY_GRAPH.amber} weight={3} />
        <Line.ThroughPoints point1={botHit} point2={topHit} color={ODYSSEY_GRAPH.blue} weight={2.5} />
        <AngleArc vertex={topHit} startRad={Math.PI * 1.44} endRad={Math.PI * 2} radius={0.75} color={ODYSSEY_GRAPH.teal} weight={3} />
        <AngleArc vertex={botHit} startRad={0} endRad={Math.PI * 0.44} radius={0.75} color={ODYSSEY_GRAPH.amber} weight={3} />
        <Text x={-3.9} y={1.7}>P</Text>
        <Text x={3.9} y={1.7}>Q</Text>
        <Text x={-3.9} y={-1.8}>R</Text>
        <Text x={3.9} y={-1.8}>S</Text>
        <Text x={1.65} y={0.75} color={ODYSSEY_GRAPH.teal}>{s === 2 ? '85°' : '2x + 15°'}</Text>
        <Text x={1.55} y={-0.75} color={ODYSSEY_GRAPH.amber}>{s === 2 ? '95°' : '3x − 10°'}</Text>
      </MathBoard>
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
