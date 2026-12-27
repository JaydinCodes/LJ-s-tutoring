import { useState } from 'react';
import { MathEquation } from './LearnerMath';
import { PythagorasExtension } from './PythagorasExtension';
import {
  AngleArc,
  Circle,
  Coordinates,
  Line,
  MathBoard,
  MovablePoint,
  ODYSSEY_GRAPH,
  Point,
  Polygon,
  RightAngleMark,
  Text,
  vec,
} from './MathGraphCanvas';
import type { AreaPerimeterVisualKind, Shapes2DVisualKind } from './term3GeometryContent';

function degAt(vertex: vec.Vector2, p1: vec.Vector2, p2: vec.Vector2): number {
  const u = vec.sub(p1, vertex);
  const v = vec.sub(p2, vertex);
  const cos = Math.max(-1, Math.min(1, vec.dot(u, v) / (vec.mag(u) * vec.mag(v))));
  return (Math.acos(cos) * 180) / Math.PI;
}

/* ==========================================================================
   GEOMETRY OF 2D SHAPES (Real Mafs dynamic geometry boards)
   ========================================================================== */

function TriangleClassifierVisual() {
  const [c, setC] = useState<[number, number]>([0, 3]);
  const a: [number, number] = [-2.5, -1];
  const b: [number, number] = [2.5, -1];

  const ab = vec.dist(a, b);
  const ac = vec.dist(a, c);
  const bc = vec.dist(b, c);
  const angA = Math.round(degAt(a, b, c));
  const angB = Math.round(degAt(b, a, c));
  const angC = 180 - angA - angB;

  const sideType =
    Math.abs(ab - ac) < 0.15 && Math.abs(ac - bc) < 0.15
      ? 'Equilateral'
      : Math.abs(ac - bc) < 0.15 || Math.abs(ab - ac) < 0.15 || Math.abs(ab - bc) < 0.15
        ? 'Isosceles'
        : 'Scalene';
  const angleType =
    Math.max(angA, angB, angC) === 90
      ? 'Right-angled'
      : Math.max(angA, angB, angC) > 90
        ? 'Obtuse-angled'
        : 'Acute-angled';

  return (
    <div className="int-visual">
      <div className="int-toggle-row" role="group" aria-label="Preset triangles">
        <button type="button" aria-pressed={c[0] === 0 && c[1] === 3} onClick={() => setC([0, 3])}>Isosceles</button>
        <button type="button" aria-pressed={c[0] === -2.5 && c[1] === 2.5} onClick={() => setC([-2.5, 2.5])}>Right-angled</button>
        <button type="button" aria-pressed={c[0] === 1.5 && c[1] === 2} onClick={() => setC([1.5, 2])}>Scalene</button>
      </div>
      <MathBoard
        ariaLabel={`Dynamic ${sideType} ${angleType} triangle ABC with angles ${angA}, ${angB}, and ${angC} degrees`}
        caption="Drag vertex C anywhere to watch side lengths and angles update live."
        viewBox={{ x: [-4.5, 4.5], y: [-2, 4.2] }}
        height={265}
      >
        <Coordinates.Cartesian xAxis={{ lines: 1, labels: false }} yAxis={{ lines: 1, labels: false }} />
        <Polygon points={[a, b, c]} color={ODYSSEY_GRAPH.blue} fillOpacity={0.14} weight={2.5} />
        {angA === 90 ? <RightAngleMark vertex={a} dirA={vec.sub(b, a)} dirB={vec.sub(c, a)} /> : null}
        <Point x={a[0]} y={a[1]} color={ODYSSEY_GRAPH.ink} />
        <Point x={b[0]} y={b[1]} color={ODYSSEY_GRAPH.ink} />
        <MovablePoint
          point={c}
          color={ODYSSEY_GRAPH.amber}
          constrain={([px, py]) => [
            Math.max(-3.5, Math.min(3.5, Math.round(px * 2) / 2)),
            Math.max(0.5, Math.min(3.5, Math.round(py * 2) / 2)),
          ]}
          onMove={([px, py]) => setC([Math.max(-3.5, Math.min(3.5, Math.round(px * 2) / 2)), Math.max(0.5, Math.min(3.5, Math.round(py * 2) / 2))])}
        />
        <Text x={a[0]} y={a[1]} attach="sw" attachDistance={14}>{`A (${angA}°)`}</Text>
        <Text x={b[0]} y={b[1]} attach="se" attachDistance={14}>{`B (${angB}°)`}</Text>
        <Text x={c[0]} y={c[1]} attach="n" attachDistance={14} color={ODYSSEY_GRAPH.amber}>{`C (${angC}°)`}</Text>
      </MathBoard>
      <div className="int-eq-banner" aria-live="polite">
        <MathEquation value={`\\hat{A} + \\hat{B} + \\hat{C} = ${angA}^\\circ + ${angB}^\\circ + ${angC}^\\circ = 180^\\circ`} display />
        <span className="int-badge is-accent">{sideType} · {angleType} triangle</span>
      </div>
    </div>
  );
}

function TriangleExteriorVisual() {
  const [apex, setApex] = useState<[number, number]>([-0.5, 2.5]);
  const b: [number, number] = [-3, -1];
  const c: [number, number] = [1.5, -1];
  const d: [number, number] = [4.2, -1];

  const angA = Math.round(degAt(apex, b, c));
  const angB = Math.round(degAt(b, c, apex));
  const angCInt = 180 - angA - angB;
  const angCExt = angA + angB;
  const caAngle = Math.atan2(apex[1] - c[1], apex[0] - c[0]);

  return (
    <div className="int-visual">
      <MathBoard
        ariaLabel={`Exterior angle theorem diagram where exterior angle ${angCExt} degrees equals opposite interior angles ${angA} plus ${angB} degrees`}
        caption="Drag apex A — the exterior angle ALWAYS equals ∠A + ∠B."
        viewBox={{ x: [-4.2, 4.8], y: [-2, 3.8] }}
        height={260}
      >
        <Polygon points={[b, c, apex]} color={ODYSSEY_GRAPH.blue} fillOpacity={0.14} weight={2.5} />
        <Line.Segment point1={c} point2={d} color={ODYSSEY_GRAPH.amber} weight={3} />
        <AngleArc vertex={c} startRad={0} endRad={caAngle} radius={0.85} color={ODYSSEY_GRAPH.amber} weight={3} />
        <Point x={b[0]} y={b[1]} color={ODYSSEY_GRAPH.ink} />
        <Point x={c[0]} y={c[1]} color={ODYSSEY_GRAPH.ink} />
        <MovablePoint
          point={apex}
          color={ODYSSEY_GRAPH.teal}
          constrain={([px, py]) => [
            Math.max(-2.5, Math.min(1, Math.round(px * 2) / 2)),
            Math.max(0.5, Math.min(3.2, Math.round(py * 2) / 2)),
          ]}
          onMove={([px, py]) => setApex([Math.max(-2.5, Math.min(1, Math.round(px * 2) / 2)), Math.max(0.5, Math.min(3.2, Math.round(py * 2) / 2))])}
        />
        <Text x={apex[0]} y={apex[1]} attach="n" attachDistance={14} color={ODYSSEY_GRAPH.teal}>{`A = ${angA}°`}</Text>
        <Text x={b[0]} y={b[1]} attach="sw" attachDistance={14}>{`B = ${angB}°`}</Text>
        <Text x={c[0] - 0.55} y={c[1] - 0.45}>{`C = ${angCInt}°`}</Text>
        <Text x={c[0] + 1.35} y={c[1] + 0.55} color={ODYSSEY_GRAPH.amber}>{`ext = ${angCExt}°`}</Text>
        <Text x={d[0]} y={d[1]} attach="s" attachDistance={12}>D</Text>
      </MathBoard>
      <div className="int-eq-banner" aria-live="polite">
        <MathEquation value={`\\angle ACD = \\hat{A} + \\hat{B} = ${angA}^\\circ + ${angB}^\\circ = ${angCExt}^\\circ \\;(\\text{ext } \\angle \\text{ of } \\triangle)`} display />
      </div>
    </div>
  );
}

const QUADS: ReadonlyArray<{
  label: string;
  pts: [vec.Vector2, vec.Vector2, vec.Vector2, vec.Vector2];
  props: string;
  tex: string;
  perpDiag: boolean;
}> = [
  { label: 'Parallelogram', pts: [[-2.8, -1.2], [1.6, -1.2], [2.8, 1.4], [-1.6, 1.4]], props: 'Opp sides ∥ & equal; opp ∠s equal; diagonals bisect.', tex: 'AB \\parallel DC,\\; AD \\parallel BC', perpDiag: false },
  { label: 'Rectangle', pts: [[-2.5, -1.3], [2.5, -1.3], [2.5, 1.3], [-2.5, 1.3]], props: 'All angles 90°; diagonals equal & bisect each other.', tex: '\\hat{A} = \\hat{B} = \\hat{C} = \\hat{D} = 90^\\circ,\\; AC = BD', perpDiag: false },
  { label: 'Rhombus', pts: [[-2.8, 0], [0, -1.6], [2.8, 0], [0, 1.6]], props: 'All 4 sides equal; diagonals bisect at 90° & bisect corner ∠s.', tex: 'AB = BC = CD = DA,\\quad AC \\perp BD', perpDiag: true },
  { label: 'Square', pts: [[-1.6, -1.6], [1.6, -1.6], [1.6, 1.6], [-1.6, 1.6]], props: 'Every rectangle + rhombus property combined!', tex: '4 \\text{ equal sides, } 90^\\circ \\text{ corners, } AC = BD,\\; AC \\perp BD', perpDiag: true },
  { label: 'Trapezium', pts: [[-3, -1.3], [3, -1.3], [1.5, 1.3], [-1.8, 1.3]], props: 'Exactly ONE pair of opposite sides parallel.', tex: 'AB \\parallel DC \\;(\\text{co-int } \\angle\\text{s} = 180^\\circ)', perpDiag: false },
  { label: 'Kite', pts: [[-2.8, 0], [-0.4, -1.7], [2.8, 0], [-0.4, 1.7]], props: '2 pairs adjacent sides equal; diagonals meet at 90°.', tex: 'AB = AD,\\; CB = CD,\\; AC \\perp BD', perpDiag: true },
];

function QuadClassifierVisual() {
  const [idx, setIdx] = useState(0);
  const q = QUADS[idx];
  const [p0, p1, p2, p3] = q.pts;

  return (
    <div className="int-visual">
      <div className="int-toggle-row" role="group" aria-label="Choose a quadrilateral">
        {QUADS.map((item, i) => (
          <button key={item.label} type="button" aria-pressed={idx === i} onClick={() => setIdx(i)}>{item.label}</button>
        ))}
      </div>
      <MathBoard
        ariaLabel={`${q.label} with diagonals highlighted`}
        caption={q.props}
        viewBox={{ x: [-4, 4], y: [-2.3, 2.3] }}
        height={240}
      >
        <Polygon points={[p0, p1, p2, p3]} color={ODYSSEY_GRAPH.blue} fillOpacity={0.14} weight={2.5} />
        <Line.Segment point1={p0} point2={p2} style="dashed" color={ODYSSEY_GRAPH.amber} weight={2} />
        <Line.Segment point1={p1} point2={p3} style="dashed" color={ODYSSEY_GRAPH.teal} weight={2} />
        {q.perpDiag ? <RightAngleMark vertex={[(p1[0] + p3[0]) / 2, (p0[1] + p2[1]) / 2]} dirA={[1, 0]} dirB={[0, 1]} size={0.35} /> : null}
        <Text x={p0[0]} y={p0[1]} attach="sw" attachDistance={12}>A</Text>
        <Text x={p1[0]} y={p1[1]} attach="se" attachDistance={12}>B</Text>
        <Text x={p2[0]} y={p2[1]} attach="ne" attachDistance={12}>C</Text>
        <Text x={p3[0]} y={p3[1]} attach="nw" attachDistance={12}>D</Text>
      </MathBoard>
      <div className="int-eq-banner" aria-live="polite">
        <MathEquation value={q.tex} display />
      </div>
    </div>
  );
}

function PolygonDiagonalsVisual() {
  const [n, setN] = useState(5);
  const r = 2.1;
  const verts: vec.Vector2[] = Array.from({ length: n }, (_, i) => {
    const a = (Math.PI / 2) + (i * 2 * Math.PI) / n;
    return [Math.cos(a) * r, Math.sin(a) * r];
  });
  const triangles = n - 2;
  const sum = triangles * 180;
  const each = Math.round((sum / n) * 10) / 10;

  return (
    <div className="int-visual">
      <div className="int-slider-grid">
        <label className="int-slider-label" htmlFor="poly-n">
          <span>Number of sides (n)</span>
          <strong>{n} sides → {triangles} triangles</strong>
        </label>
        <input id="poly-n" className="int-slider" type="range" min={3} max={10} value={n} onChange={(e) => setN(Number(e.target.value))} />
      </div>
      <MathBoard
        ariaLabel={`Regular ${n}-sided polygon split from one vertex into ${triangles} triangles totaling ${sum} degrees`}
        caption={`From one vertex, draw ${n - 3} diagonals to form ${triangles} triangles.`}
        viewBox={{ x: [-3.2, 3.2], y: [-2.6, 2.6] }}
        height={245}
      >
        <Polygon points={verts} color={ODYSSEY_GRAPH.blue} fillOpacity={0.14} weight={2.5} />
        {verts.slice(2, -1).map((v, i) => (
          <Line.Segment key={i} point1={verts[0]} point2={v} style="dashed" color={ODYSSEY_GRAPH.amber} weight={2} />
        ))}
        <Point x={verts[0][0]} y={verts[0][1]} color={ODYSSEY_GRAPH.amber} />
      </MathBoard>
      <div className="int-eq-banner" aria-live="polite">
        <MathEquation value={`S_{${n}} = (${n} - 2) \\times 180^\\circ = ${sum}^\\circ \\qquad \\text{Regular } \\angle = ${each}^\\circ`} display />
      </div>
    </div>
  );
}

const CONG_CASES = [
  { id: 'sss', label: 'SSS (Valid)', valid: true, scale: 1, tex: '\\triangle ABC \\equiv \\triangle DEF \\;(\\text{SSS})', note: 'All 3 side lengths match → exact identical triangle.' },
  { id: 'sas', label: 'SAS (Valid)', valid: true, scale: 1, tex: '\\triangle ABC \\equiv \\triangle DEF \\;(\\text{SAS})', note: 'Two sides + INCLUDED angle lock the 3rd side.' },
  { id: 'rhs', label: 'RHS (Valid)', valid: true, scale: 1, tex: '\\triangle ABC \\equiv \\triangle DEF \\;(\\text{RHS})', note: '90° + equal hypotenuse + equal leg guarantees congruence.' },
  { id: 'aaa', label: 'AAA (NOT congruent!)', valid: false, scale: 1.45, tex: '\\hat{A}=\\hat{D},\\;\\hat{B}=\\hat{E},\\;\\hat{C}=\\hat{F} \\implies ||| \\text{ only!}', note: 'Same angles can be enlarged — similar, NOT congruent!' },
] as const;

function CongruenceLabVisual() {
  const [idx, setIdx] = useState(0);
  const item = CONG_CASES[idx];
  const baseA: vec.Vector2[] = [[-3.6, -1], [-1.4, -1], [-3.6, 1.2]];
  const s = item.scale;
  const baseB: vec.Vector2[] = [[0.8, -1], [0.8 + 2.2 * s, -1], [0.8, -1 + 2.2 * s]];

  return (
    <div className="int-visual">
      <div className="int-toggle-row" role="group" aria-label="Compare triangle congruence tests">
        {CONG_CASES.map((c, i) => (
          <button key={c.id} type="button" aria-pressed={idx === i} onClick={() => setIdx(i)}>{c.label}</button>
        ))}
      </div>
      <MathBoard
        ariaLabel={`Comparison of triangles ABC and DEF illustrating ${item.label}`}
        caption={item.note}
        viewBox={{ x: [-4.5, 4.8], y: [-1.8, 2.8] }}
        height={235}
      >
        <Polygon points={baseA} color={ODYSSEY_GRAPH.blue} fillOpacity={0.16} weight={2.5} />
        <Polygon points={baseB} color={item.valid ? ODYSSEY_GRAPH.teal : ODYSSEY_GRAPH.coral} fillOpacity={0.16} weight={2.5} />
        {item.id === 'rhs' ? (
          <>
            <RightAngleMark vertex={baseA[0]} dirA={[1, 0]} dirB={[0, 1]} size={0.35} />
            <RightAngleMark vertex={baseB[0]} dirA={[1, 0]} dirB={[0, 1]} size={0.35} />
          </>
        ) : null}
        <Text x={-2.8} y={-1.45}>△ABC</Text>
        <Text x={2.0} y={-1.45} color={item.valid ? ODYSSEY_GRAPH.teal : ODYSSEY_GRAPH.coral}>△DEF</Text>
      </MathBoard>
      <div className="int-eq-banner" aria-live="polite">
        <MathEquation value={item.tex} display />
        <span className={`int-badge ${item.valid ? 'is-accent' : 'is-warn'}`}>{item.valid ? 'Congruent (≡)' : 'Not enough for ≡'}</span>
      </div>
    </div>
  );
}

function SimilarityScaleVisual() {
  const [k, setK] = useState(2);
  const t1: vec.Vector2[] = [[-4.2, -1.5], [-2.2, -1.5], [-4.2, 0]];
  const t2: vec.Vector2[] = [[-0.5, -1.5], [-0.5 + 2 * k, -1.5], [-0.5, -1.5 + 1.5 * k]];

  return (
    <div className="int-visual">
      <div className="int-slider-grid">
        <label className="int-slider-label" htmlFor="sim-k">
          <span>Scale factor k</span>
          <strong>×{k.toFixed(1)}</strong>
        </label>
        <input id="sim-k" className="int-slider" type="range" min={1} max={2.5} step={0.5} value={k} onChange={(e) => setK(Number(e.target.value))} />
      </div>
      <MathBoard
        ariaLabel={`Similar right triangles scaled by factor ${k}, preserving angles while scaling sides 3-4-5 to ${(3 * k).toFixed(1)}-${(4 * k).toFixed(1)}-${(5 * k).toFixed(1)}`}
        caption="Angles stay identical while every matching side multiplies by k."
        viewBox={{ x: [-4.8, 5.2], y: [-2.2, 3.0] }}
        height={240}
      >
        <Polygon points={t1} color={ODYSSEY_GRAPH.blue} fillOpacity={0.16} weight={2.5} />
        <Polygon points={t2} color={ODYSSEY_GRAPH.teal} fillOpacity={0.16} weight={2.5} />
        <RightAngleMark vertex={t1[0]} dirA={[1, 0]} dirB={[0, 1]} size={0.3} />
        <RightAngleMark vertex={t2[0]} dirA={[1, 0]} dirB={[0, 1]} size={0.3} />
        <Text x={-3.2} y={-1.85}>4</Text>
        <Text x={-4.55} y={-0.75}>3</Text>
        <Text x={-0.5 + k} y={-1.85} color={ODYSSEY_GRAPH.teal}>{(4 * k).toFixed(1)}</Text>
        <Text x={-0.95} y={-1.5 + 0.75 * k} color={ODYSSEY_GRAPH.teal}>{(3 * k).toFixed(1)}</Text>
      </MathBoard>
      <div className="int-eq-banner" aria-live="polite">
        <MathEquation value={`\\dfrac{${(3 * k).toFixed(1)}}{3} = \\dfrac{${(4 * k).toFixed(1)}}{4} = \\dfrac{${(5 * k).toFixed(1)}}{5} = ${k.toFixed(1)}`} display />
      </div>
    </div>
  );
}

const RIDER_STEPS = [
  { label: '1. Parallel → AAA', tex: '\\angle ADE = \\hat{B},\\; \\hat{A} \\text{ common} \\Rightarrow \\triangle ADE \\;|||\\; \\triangle ABC', note: 'DE ∥ BC creates corresponding equal angles.' },
  { label: '2. Full side AB', tex: 'AB = AD + DB = 6 + 3 = 9', note: 'Always use the FULL triangle side AB!' },
  { label: '3. Solve BC', tex: '\\dfrac{BC}{8} = \\dfrac{9}{6} \\implies BC = 12', note: 'Cross-multiply to find BC = 12.' },
] as const;

function ShapesProofVisual() {
  const [step, setStep] = useState(0);
  const a: vec.Vector2 = [0, 2.6];
  const b: vec.Vector2 = [-3, -1.6];
  const c: vec.Vector2 = [3, -1.6];
  const d: vec.Vector2 = vec.lerp(a, b, 6 / 9);
  const e: vec.Vector2 = vec.lerp(a, c, 6 / 9);

  return (
    <div className="int-visual">
      <div className="int-toggle-row" role="group" aria-label="Similarity rider proof steps">
        {RIDER_STEPS.map((item, i) => (
          <button key={item.label} type="button" aria-pressed={step === i} onClick={() => setStep(i)}>{item.label}</button>
        ))}
      </div>
      <MathBoard
        ariaLabel="Nested similar triangles ADE inside ABC with DE parallel to BC"
        caption="DE ∥ BC splits △ABC into a similar nested triangle △ADE."
        viewBox={{ x: [-4, 4], y: [-2.4, 3.2] }}
        height={235}
      >
        <Polygon points={[a, b, c]} color={ODYSSEY_GRAPH.blue} fillOpacity={0.1} weight={2.5} />
        <Polygon points={[a, d, e]} color={ODYSSEY_GRAPH.teal} fillOpacity={0.18} weight={2.5} />
        <Line.Segment point1={d} point2={e} color={ODYSSEY_GRAPH.amber} weight={3} />
        <Text x={a[0]} y={a[1]} attach="n" attachDistance={12}>A</Text>
        <Text x={b[0]} y={b[1]} attach="sw" attachDistance={12}>B</Text>
        <Text x={c[0]} y={c[1]} attach="se" attachDistance={12}>C</Text>
        <Text x={d[0]} y={d[1]} attach="nw" attachDistance={12} color={ODYSSEY_GRAPH.amber}>D</Text>
        <Text x={e[0]} y={e[1]} attach="ne" attachDistance={12} color={ODYSSEY_GRAPH.amber}>E</Text>
        <Text x={0} y={d[1] + 0.35} color={ODYSSEY_GRAPH.amber}>DE = 8</Text>
        <Text x={0} y={-2.0} color={ODYSSEY_GRAPH.blue}>{step === 2 ? 'BC = 12' : 'BC = ?'}</Text>
      </MathBoard>
      <div className="int-eq-banner" aria-live="polite">
        <MathEquation value={RIDER_STEPS[step].tex} display />
        <span className="int-badge is-accent">{RIDER_STEPS[step].note}</span>
      </div>
    </div>
  );
}

export function Shapes2DDiscoveryVisual({ kind }: { kind: Shapes2DVisualKind }) {
  if (kind === 'triangleClassifier') return <TriangleClassifierVisual />;
  if (kind === 'triangleExterior') return <TriangleExteriorVisual />;
  if (kind === 'quadClassifier') return <QuadClassifierVisual />;
  if (kind === 'polygonDiagonals') return <PolygonDiagonalsVisual />;
  if (kind === 'congruenceLab') return <CongruenceLabVisual />;
  if (kind === 'similarityScale') return <SimilarityScaleVisual />;
  return <><ShapesProofVisual /><PythagorasExtension /></>;
}

/* ==========================================================================
   AREA & PERIMETER (Real Mafs dynamic measurement boards)
   ========================================================================== */

function SiUnitSquaresVisual() {
  const [sub, setSub] = useState(4);
  const lines = Array.from({ length: sub - 1 }, (_, i) => (i + 1) * (4 / sub));

  return (
    <div className="int-visual">
      <div className="int-slider-grid">
        <label className="int-slider-label" htmlFor="si-sub">
          <span>Subdivisions per side (k)</span>
          <strong>{sub} × {sub} = {sub * sub} small squares</strong>
        </label>
        <input id="si-sub" className="int-slider" type="range" min={2} max={10} value={sub} onChange={(e) => setSub(Number(e.target.value))} />
      </div>
      <MathBoard
        ariaLabel={`Unit square divided into ${sub} by ${sub} making ${sub * sub} smaller squares`}
        caption="When each side splits into k smaller units, area splits into k² smaller squares."
        viewBox={{ x: [-0.8, 4.8], y: [-0.8, 4.8] }}
        height={240}
      >
        <Polygon points={[[0, 0], [4, 0], [4, 4], [0, 4]]} color={ODYSSEY_GRAPH.blue} fillOpacity={0.14} weight={2.5} />
        {lines.map((pos) => (
          <Line.Segment key={`v-${pos}`} point1={[pos, 0]} point2={[pos, 4]} color={ODYSSEY_GRAPH.teal} weight={1.5} />
        ))}
        {lines.map((pos) => (
          <Line.Segment key={`h-${pos}`} point1={[0, pos]} point2={[4, pos]} color={ODYSSEY_GRAPH.teal} weight={1.5} />
        ))}
        <Text x={2} y={-0.45}>{`${sub} units`}</Text>
        <Text x={-0.45} y={2}>{`${sub}`}</Text>
      </MathBoard>
      <div className="int-eq-banner" aria-live="polite">
        <MathEquation value={`1 \\text{ big unit}^2 = ${sub}^2 = ${sub * sub} \\text{ small units}^2 \\qquad (1\\text{ m}^2 = 100^2\\text{ cm}^2)`} display />
      </div>
    </div>
  );
}

function PolygonAreaLabVisual() {
  const [shape, setShape] = useState<'triangle' | 'parm' | 'trap'>('triangle');
  const [shift, setShift] = useState(0);
  const base = 5;
  const h = 3;

  const pts: vec.Vector2[] =
    shape === 'triangle'
      ? [[-2.5, -1], [2.5, -1], [shift, -1 + h]]
      : shape === 'parm'
        ? [[-2.5, -1], [2.5, -1], [2.5 + shift, -1 + h], [-2.5 + shift, -1 + h]]
        : [[-2.5, -1], [2.5, -1], [1.5 + shift * 0.4, -1 + h], [-1.5 + shift * 0.4, -1 + h]];

  const area = shape === 'triangle' ? 0.5 * base * h : shape === 'parm' ? base * h : 0.5 * (base + 3) * h;
  const formulaTex =
    shape === 'triangle'
      ? `A = \\tfrac{1}{2}(${base})(${h}) = ${area}`
      : shape === 'parm'
        ? `A = (${base})(${h}) = ${area}`
        : `A = \\tfrac{1}{2}(${base} + 3)(${h}) = ${area}`;

  return (
    <div className="int-visual">
      <div className="int-toggle-row" role="group" aria-label="Choose polygon shape">
        <button type="button" aria-pressed={shape === 'triangle'} onClick={() => setShape('triangle')}>Triangle</button>
        <button type="button" aria-pressed={shape === 'parm'} onClick={() => setShape('parm')}>Parallelogram</button>
        <button type="button" aria-pressed={shape === 'trap'} onClick={() => setShape('trap')}>Trapezium</button>
      </div>
      <div className="int-slider-grid">
        <label className="int-slider-label" htmlFor="poly-shear">
          <span>Slide top horizontally (keep h = 3)</span>
          <strong>Area stays {area} u²</strong>
        </label>
        <input id="poly-shear" className="int-slider" type="range" min={-2} max={2} step={0.5} value={shift} onChange={(e) => setShift(Number(e.target.value))} />
      </div>
      <MathBoard
        ariaLabel={`${shape} with base ${base} and perpendicular height ${h}, area ${area} square units`}
        caption="Shearing the top changes the slanted edge, NEVER the perpendicular height or area!"
        viewBox={{ x: [-4.5, 5], y: [-1.8, 3.0] }}
        height={245}
      >
        <Coordinates.Cartesian xAxis={{ lines: 1, labels: false }} yAxis={{ lines: 1, labels: false }} />
        <Polygon points={pts} color={ODYSSEY_GRAPH.blue} fillOpacity={0.16} weight={2.5} />
        <Line.Segment point1={[shift, -1]} point2={[shift, -1 + h]} style="dashed" color={ODYSSEY_GRAPH.amber} weight={2.5} />
        <RightAngleMark vertex={[shift, -1]} dirA={[1, 0]} dirB={[0, 1]} size={0.32} />
        <Text x={shift + 0.55} y={0.5} color={ODYSSEY_GRAPH.amber}>h = 3</Text>
        <Text x={0} y={-1.45}>base b = 5</Text>
      </MathBoard>
      <div className="int-eq-banner" aria-live="polite">
        <MathEquation value={formulaTex} display />
      </div>
    </div>
  );
}

function CircleLabVisual() {
  const [r, setR] = useState(3);
  const d = 2 * r;
  const cVal = (2 * Math.PI * r).toFixed(2);
  const aVal = (Math.PI * r * r).toFixed(2);

  return (
    <div className="int-visual">
      <div className="int-slider-grid">
        <label className="int-slider-label" htmlFor="circ-r">
          <span>Radius r</span>
          <strong>r = {r} · d = {d}</strong>
        </label>
        <input id="circ-r" className="int-slider" type="range" min={1} max={4.5} step={0.5} value={r} onChange={(e) => setR(Number(e.target.value))} />
      </div>
      <MathBoard
        ariaLabel={`Interactive circle with radius ${r}, diameter ${d}, circumference ${cVal}, and area ${aVal}`}
        caption="Drag the orange point on the circumference to resize radius r live."
        viewBox={{ x: [-5.2, 5.2], y: [-5.2, 5.2] }}
        height={270}
      >
        <Coordinates.Cartesian />
        <Circle center={[0, 0]} radius={r} color={ODYSSEY_GRAPH.blue} fillOpacity={0.14} weight={3} />
        <Line.Segment point1={[0, 0]} point2={[r, 0]} color={ODYSSEY_GRAPH.amber} weight={3} />
        <Point x={0} y={0} color={ODYSSEY_GRAPH.ink} />
        <MovablePoint
          point={[r, 0]}
          color={ODYSSEY_GRAPH.amber}
          constrain={([px]) => [Math.max(1, Math.min(4.5, Math.round(px * 2) / 2)), 0]}
          onMove={([px]) => setR(Math.max(1, Math.min(4.5, Math.round(px * 2) / 2)))}
        />
        <Text x={r / 2} y={0.55} color={ODYSSEY_GRAPH.amber}>{`r = ${r}`}</Text>
      </MathBoard>
      <div className="int-eq-banner" aria-live="polite">
        <MathEquation value={`C = 2\\pi(${r}) \\approx ${cVal} \\qquad A = \\pi(${r})^2 \\approx ${aVal}`} display />
      </div>
    </div>
  );
}

function DimensionScalingVisual() {
  const [k, setK] = useState(2);
  const w0 = 2;
  const h0 = 1.5;
  const w1 = w0 * k;
  const h1 = h0 * k;
  const p0 = 2 * (w0 + h0);
  const a0 = w0 * h0;

  return (
    <div className="int-visual">
      <div className="int-slider-grid">
        <label className="int-slider-label" htmlFor="scale-k">
          <span>Scale BOTH dimensions by k</span>
          <strong>P × {k} · Area × {k * k}</strong>
        </label>
        <input id="scale-k" className="int-slider" type="range" min={1} max={3} step={0.5} value={k} onChange={(e) => setK(Number(e.target.value))} />
      </div>
      <MathBoard
        ariaLabel={`Original 2 by 1.5 rectangle compared to rectangle scaled by ${k}, showing perimeter times ${k} and area times ${k * k}`}
        caption="Perimeter grows linearly (×k), while area grows quadratically (×k²)."
        viewBox={{ x: [-3.2, 6.8], y: [-1, 5.2] }}
        height={240}
      >
        <Coordinates.Cartesian xAxis={{ lines: 1, labels: false }} yAxis={{ lines: 1, labels: false }} />
        <Polygon points={[[-2.8, 0], [-2.8 + w0, 0], [-2.8 + w0, h0], [-2.8, h0]]} color={ODYSSEY_GRAPH.blue} fillOpacity={0.2} weight={2.5} />
        <Polygon points={[[0.2, 0], [0.2 + w1, 0], [0.2 + w1, h1], [0.2, h1]]} color={ODYSSEY_GRAPH.teal} fillOpacity={0.2} weight={2.5} />
        <Text x={-1.8} y={-0.45}>Original</Text>
        <Text x={0.2 + w1 / 2} y={-0.45} color={ODYSSEY_GRAPH.teal}>{`Scaled ×${k}`}</Text>
      </MathBoard>
      <div className="int-eq-banner" aria-live="polite">
        <MathEquation value={`P: ${p0} \\to ${(p0 * k).toFixed(1)} \\;(\\times ${k}) \\qquad A: ${a0} \\to ${(a0 * k * k).toFixed(2)} \\;(\\times ${k * k})`} display />
      </div>
    </div>
  );
}

export function AreaPerimeterDiscoveryVisual({ kind }: { kind: AreaPerimeterVisualKind }) {
  if (kind === 'siUnitSquares') return <SiUnitSquaresVisual />;
  if (kind === 'polygonAreaLab') return <PolygonAreaLabVisual />;
  if (kind === 'circleLab') return <CircleLabVisual />;
  return <DimensionScalingVisual />;
}
