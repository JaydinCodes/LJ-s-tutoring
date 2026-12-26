import { useState } from 'react';
import { MathEquation } from './LearnerMath';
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
  Text,
  Vector,
  type vec,
} from './MathGraphCanvas';
import type { TransformVisualKind } from './term4TransformContent';

type MirrorKind = 'x-axis' | 'y-axis' | 'y=x';

function reflectPt([x, y]: vec.Vector2, mirror: MirrorKind): vec.Vector2 {
  if (mirror === 'x-axis') return [x, -y];
  if (mirror === 'y-axis') return [-x, y];
  return [y, x];
}

function ReflectionBoard() {
  const [mirror, setMirror] = useState<MirrorKind>('x-axis');
  const [a, setA] = useState<vec.Vector2>([2, 4]);
  const b: vec.Vector2 = [5, 1];
  const c: vec.Vector2 = [1, 1];

  const aP = reflectPt(a, mirror);
  const bP = reflectPt(b, mirror);
  const cP = reflectPt(c, mirror);

  const ruleTex =
    mirror === 'x-axis'
      ? `(x; y) \\to (x; -y) \\quad\\vert\\quad A(${a[0]}; ${a[1]}) \\to A'(${aP[0]}; ${aP[1]})`
      : mirror === 'y-axis'
        ? `(x; y) \\to (-x; y) \\quad\\vert\\quad A(${a[0]}; ${a[1]}) \\to A'(${aP[0]}; ${aP[1]})`
        : `(x; y) \\to (y; x) \\quad\\vert\\quad A(${a[0]}; ${a[1]}) \\to A'(${aP[0]}; ${aP[1]})`;

  return (
    <div className="int-visual">
      <div className="int-toggle-row" role="group" aria-label="Choose mirror line">
        <button type="button" aria-pressed={mirror === 'x-axis'} onClick={() => setMirror('x-axis')}>x-axis</button>
        <button type="button" aria-pressed={mirror === 'y-axis'} onClick={() => setMirror('y-axis')}>y-axis</button>
        <button type="button" aria-pressed={mirror === 'y=x'} onClick={() => setMirror('y=x')}>Line y = x</button>
      </div>
      <MathBoard
        ariaLabel={`Interactive reflection of triangle ABC across ${mirror}`}
        viewBox={{ x: [-6, 6], y: [-6, 6] }}
        height={295}
        caption="Drag A (gold) · Blue = original △ABC · Teal = reflected image △A'B'C'"
      >
        <Coordinates.Cartesian />
        {mirror === 'x-axis' ? <Line.Segment point1={[-6, 0]} point2={[6, 0]} color={ODYSSEY_GRAPH.coral} style="dashed" weight={2.5} /> : null}
        {mirror === 'y-axis' ? <Line.Segment point1={[0, -6]} point2={[0, 6]} color={ODYSSEY_GRAPH.coral} style="dashed" weight={2.5} /> : null}
        {mirror === 'y=x' ? <Line.Segment point1={[-6, -6]} point2={[6, 6]} color={ODYSSEY_GRAPH.coral} style="dashed" weight={2.5} /> : null}
        <Polygon points={[a, b, c]} color={ODYSSEY_GRAPH.blue} fillOpacity={0.18} />
        <Polygon points={[aP, bP, cP]} color={ODYSSEY_GRAPH.teal} fillOpacity={0.22} />
        <Line.Segment point1={a} point2={aP} color={ODYSSEY_GRAPH.amber} style="dashed" opacity={0.65} />
        <Point x={aP[0]} y={aP[1]} color={ODYSSEY_GRAPH.teal} />
        <Text x={a[0]} y={a[1]} attach="n" attachDistance={14} size={13}>A</Text>
        <Text x={aP[0]} y={aP[1]} attach="s" attachDistance={14} size={13} color={ODYSSEY_GRAPH.teal}>A&apos;</Text>
        <MovablePoint
          point={a}
          color={ODYSSEY_GRAPH.amber}
          constrain={([x, y]) => [Math.max(-5, Math.min(5, Math.round(x))), Math.max(-5, Math.min(5, Math.round(y)))]}
          onMove={setA}
        />
      </MathBoard>
      <div className="int-eq-banner" aria-live="polite">
        <MathEquation value={ruleTex} display />
      </div>
    </div>
  );
}

function TranslationBoard() {
  const [dx, setDx] = useState(4);
  const [dy, setDy] = useState(-3);
  const [a, setA] = useState<vec.Vector2>([-3, 4]);
  const b: vec.Vector2 = [-4, 1];
  const c: vec.Vector2 = [-1, 1];

  const shift = ([x, y]: vec.Vector2): vec.Vector2 => [x + dx, y + dy];
  const aP = shift(a);
  const bP = shift(b);
  const cP = shift(c);

  const signX = dx >= 0 ? `+ ${dx}` : `- ${Math.abs(dx)}`;
  const signY = dy >= 0 ? `+ ${dy}` : `- ${Math.abs(dy)}`;

  return (
    <div className="int-visual">
      <div className="int-slider-grid">
        <label className="int-slider-label" htmlFor="t4-tr-dx">
          <span>Horizontal shift a</span><strong>{dx >= 0 ? `+${dx} (right)` : `${dx} (left)`}</strong>
        </label>
        <input id="t4-tr-dx" className="int-slider" type="range" min={-5} max={5} step={1} value={dx} onChange={(e) => setDx(Number(e.target.value))} />
        <label className="int-slider-label" htmlFor="t4-tr-dy">
          <span>Vertical shift b</span><strong>{dy >= 0 ? `+${dy} (up)` : `${dy} (down)`}</strong>
        </label>
        <input id="t4-tr-dy" className="int-slider" type="range" min={-5} max={5} step={1} value={dy} onChange={(e) => setDy(Number(e.target.value))} />
      </div>
      <MathBoard
        ariaLabel={`Interactive translation by vector (${dx}; ${dy})`}
        viewBox={{ x: [-6, 7], y: [-6, 6] }}
        height={290}
        caption="Amber arrows show every vertex sliding by the identical translation vector (a; b)"
      >
        <Coordinates.Cartesian />
        <Polygon points={[a, b, c]} color={ODYSSEY_GRAPH.blue} fillOpacity={0.18} />
        <Polygon points={[aP, bP, cP]} color={ODYSSEY_GRAPH.teal} fillOpacity={0.22} />
        <Vector tail={a} tip={aP} color={ODYSSEY_GRAPH.amber} />
        <Vector tail={b} tip={bP} color={ODYSSEY_GRAPH.amber} opacity={0.55} />
        <Vector tail={c} tip={cP} color={ODYSSEY_GRAPH.amber} opacity={0.55} />
        <Point x={aP[0]} y={aP[1]} color={ODYSSEY_GRAPH.teal} />
        <Text x={a[0]} y={a[1]} attach="n" attachDistance={14} size={13}>A</Text>
        <Text x={aP[0]} y={aP[1]} attach="n" attachDistance={14} size={13} color={ODYSSEY_GRAPH.teal}>A&apos;</Text>
        <MovablePoint
          point={a}
          color={ODYSSEY_GRAPH.amber}
          constrain={([x, y]) => [Math.max(-5, Math.min(2, Math.round(x))), Math.max(-2, Math.min(5, Math.round(y)))]}
          onMove={setA}
        />
      </MathBoard>
      <div className="int-eq-banner" aria-live="polite">
        <MathEquation
          value={`(x; y) \\to (x ${signX};\\; y ${signY}) \\quad\\vert\\quad A(${a[0]}; ${a[1]}) \\to A'(${aP[0]}; ${aP[1]})`}
          display
        />
      </div>
    </div>
  );
}

type RotKind = '90ccw' | '90cw' | '180';

function rotatePt([x, y]: vec.Vector2, rot: RotKind): vec.Vector2 {
  if (rot === '90ccw') return [-y, x];
  if (rot === '90cw') return [y, -x];
  return [-x, -y];
}

function RotationBoard() {
  const [rot, setRot] = useState<RotKind>('90ccw');
  const [p, setP] = useState<vec.Vector2>([4, 2]);
  const q: vec.Vector2 = [1, 1];
  const r: vec.Vector2 = [4, 0];

  const pP = rotatePt(p, rot);
  const qP = rotatePt(q, rot);
  const rP = rotatePt(r, rot);
  const rad = Math.hypot(p[0], p[1]);
  const startAng = Math.atan2(p[1], p[0]);
  const delta = rot === '90ccw' ? Math.PI / 2 : rot === '90cw' ? -Math.PI / 2 : Math.PI;

  const ruleTex =
    rot === '90ccw'
      ? `90^\\circ\\text{ CCW: } (x; y) \\to (-y; x) \\quad\\vert\\quad P(${p[0]}; ${p[1]}) \\to P'(${pP[0]}; ${pP[1]})`
      : rot === '90cw'
        ? `90^\\circ\\text{ CW: } (x; y) \\to (y; -x) \\quad\\vert\\quad P(${p[0]}; ${p[1]}) \\to P'(${pP[0]}; ${pP[1]})`
        : `180^\\circ\\text{: } (x; y) \\to (-x; -y) \\quad\\vert\\quad P(${p[0]}; ${p[1]}) \\to P'(${pP[0]}; ${pP[1]})`;

  return (
    <div className="int-visual">
      <div className="int-toggle-row" role="group" aria-label="Choose rotation about the origin">
        <button type="button" aria-pressed={rot === '90ccw'} onClick={() => setRot('90ccw')}>90° anticlockwise</button>
        <button type="button" aria-pressed={rot === '90cw'} onClick={() => setRot('90cw')}>90° clockwise</button>
        <button type="button" aria-pressed={rot === '180'} onClick={() => setRot('180')}>180°</button>
      </div>
      <MathBoard
        ariaLabel={`Interactive ${rot} rotation around the origin`}
        viewBox={{ x: [-6, 6], y: [-6, 6] }}
        height={295}
        caption="Dashed circle proves OP' = OP · Drag P (gold) to test every quadrant"
      >
        <Coordinates.Cartesian />
        <Circle center={[0, 0]} radius={rad} color={ODYSSEY_GRAPH.amber} strokeStyle="dashed" fillOpacity={0} weight={1.5} />
        <Polygon points={[p, q, r]} color={ODYSSEY_GRAPH.blue} fillOpacity={0.18} />
        <Polygon points={[pP, qP, rP]} color={ODYSSEY_GRAPH.teal} fillOpacity={0.22} />
        <Line.Segment point1={[0, 0]} point2={p} color={ODYSSEY_GRAPH.blue} style="dashed" opacity={0.7} />
        <Line.Segment point1={[0, 0]} point2={pP} color={ODYSSEY_GRAPH.teal} style="dashed" opacity={0.7} />
        <AngleArc vertex={[0, 0]} startRad={startAng} endRad={startAng + delta} radius={Math.min(1.4, rad * 0.5)} color={ODYSSEY_GRAPH.coral} />
        <Point x={0} y={0} color={ODYSSEY_GRAPH.coral} />
        <Point x={pP[0]} y={pP[1]} color={ODYSSEY_GRAPH.teal} />
        <Text x={p[0]} y={p[1]} attach="n" attachDistance={14} size={13}>P</Text>
        <Text x={pP[0]} y={pP[1]} attach="n" attachDistance={14} size={13} color={ODYSSEY_GRAPH.teal}>P&apos;</Text>
        <MovablePoint
          point={p}
          color={ODYSSEY_GRAPH.amber}
          constrain={([x, y]) => {
            const nx = Math.max(-5, Math.min(5, Math.round(x)));
            const ny = Math.max(-5, Math.min(5, Math.round(y)));
            return nx === 0 && ny === 0 ? [2, 1] : [nx, ny];
          }}
          onMove={setP}
        />
      </MathBoard>
      <div className="int-eq-banner" aria-live="polite">
        <MathEquation value={ruleTex} display />
      </div>
    </div>
  );
}

const MYSTERY_CASES = [
  {
    id: 'A',
    label: 'Case A',
    orig: [[1, 4], [4, 4], [4, 2]] as [vec.Vector2, vec.Vector2, vec.Vector2],
    img: [[1, -4], [4, -4], [4, -2]] as [vec.Vector2, vec.Vector2, vec.Vector2],
    ruleTex: '(x; y) \\to (x; -y) \\implies \\text{Reflection across the } x\\text{-axis}',
  },
  {
    id: 'B',
    label: 'Case B',
    orig: [[1, 3], [4, 3], [4, 1]] as [vec.Vector2, vec.Vector2, vec.Vector2],
    img: [[-4, 1], [-1, 1], [-1, -1]] as [vec.Vector2, vec.Vector2, vec.Vector2],
    ruleTex: '(x; y) \\to (x - 5;\\; y - 2) \\implies \\text{Translation 5 left, 2 down}',
  },
  {
    id: 'C',
    label: 'Case C',
    orig: [[2, 4], [5, 4], [5, 2]] as [vec.Vector2, vec.Vector2, vec.Vector2],
    img: [[-4, 2], [-4, 5], [-2, 5]] as [vec.Vector2, vec.Vector2, vec.Vector2],
    ruleTex: '(x; y) \\to (-y; x) \\implies \\text{Rotation } 90^\\circ \\text{ anticlockwise about origin}',
  },
  {
    id: 'D',
    label: 'Case D',
    orig: [[1, 4], [3, 4], [3, 2]] as [vec.Vector2, vec.Vector2, vec.Vector2],
    img: [[4, 1], [4, 3], [2, 3]] as [vec.Vector2, vec.Vector2, vec.Vector2],
    ruleTex: '(x; y) \\to (y; x) \\implies \\text{Reflection across the line } y = x',
  },
] as const;

function IdentifyTransformationBoard() {
  const [idx, setIdx] = useState(0);
  const [revealed, setRevealed] = useState(false);
  const current = MYSTERY_CASES[idx];

  return (
    <div className="int-visual">
      <div className="int-toggle-row" role="group" aria-label="Choose a mystery transformation">
        {MYSTERY_CASES.map((c, i) => (
          <button key={c.id} type="button" aria-pressed={idx === i} onClick={() => { setIdx(i); setRevealed(false); }}>
            {c.label}
          </button>
        ))}
        <button type="button" aria-pressed={revealed} onClick={() => setRevealed((r) => !r)}>
          {revealed ? 'Hide rule' : 'Reveal rule'}
        </button>
      </div>
      <MathBoard
        ariaLabel={`Mystery transformation ${current.label} comparing blue original to teal image`}
        viewBox={{ x: [-6, 6], y: [-6, 6] }}
        height={285}
        caption={`Compare A(${current.orig[0][0]}; ${current.orig[0][1]}) → A'(${current.img[0][0]}; ${current.img[0][1]}) and B(${current.orig[1][0]}; ${current.orig[1][1]}) → B'(${current.img[1][0]}; ${current.img[1][1]})`}
      >
        <Coordinates.Cartesian />
        <Polygon points={[...current.orig]} color={ODYSSEY_GRAPH.blue} fillOpacity={0.18} />
        <Polygon points={[...current.img]} color={ODYSSEY_GRAPH.teal} fillOpacity={0.22} />
        <Point x={current.orig[0][0]} y={current.orig[0][1]} color={ODYSSEY_GRAPH.blue} />
        <Point x={current.img[0][0]} y={current.img[0][1]} color={ODYSSEY_GRAPH.teal} />
        <Text x={current.orig[0][0]} y={current.orig[0][1]} attach="n" attachDistance={14} size={13}>A</Text>
        <Text x={current.img[0][0]} y={current.img[0][1]} attach="s" attachDistance={14} size={13} color={ODYSSEY_GRAPH.teal}>A&apos;</Text>
      </MathBoard>
      <div className="int-eq-banner" aria-live="polite">
        <MathEquation
          value={revealed
            ? current.ruleTex
            : `A(${current.orig[0][0]}; ${current.orig[0][1]}) \\to A'(${current.img[0][0]}; ${current.img[0][1]}), \\quad B(${current.orig[1][0]}; ${current.orig[1][1]}) \\to B'(${current.img[1][0]}; ${current.img[1][1]})`}
          display
        />
      </div>
    </div>
  );
}

function EnlargementBoard() {
  const [k, setK] = useState(2);
  const [a, setA] = useState<vec.Vector2>([1, 2]);
  const b: vec.Vector2 = [3, 1];
  const c: vec.Vector2 = [1, 1];

  const scalePt = ([x, y]: vec.Vector2): vec.Vector2 => [Number((x * k).toFixed(1)), Number((y * k).toFixed(1))];
  const aP = scalePt(a);
  const bP = scalePt(b);
  const cP = scalePt(c);

  return (
    <div className="int-visual">
      <div className="int-slider-grid">
        <label className="int-slider-label" htmlFor="t4-enl-k">
          <span>Scale factor k</span><strong>{k} ({k > 1 ? 'Enlargement' : k < 1 ? 'Reduction' : 'Identity'})</strong>
        </label>
        <input id="t4-enl-k" className="int-slider" type="range" min={0.5} max={2.5} step={0.5} value={k} onChange={(e) => setK(Number(e.target.value))} />
      </div>
      <MathBoard
        ariaLabel={`Enlargement from the origin with scale factor ${k}`}
        viewBox={{ x: [-1, 9], y: [-1, 8] }}
        height={290}
        caption="Dashed rays from O(0; 0) pass straight through each original vertex and its scaled image"
      >
        <Coordinates.Cartesian />
        <Line.Segment point1={[0, 0]} point2={k >= 1 ? aP : a} color={ODYSSEY_GRAPH.amber} style="dashed" opacity={0.6} />
        <Line.Segment point1={[0, 0]} point2={k >= 1 ? bP : b} color={ODYSSEY_GRAPH.amber} style="dashed" opacity={0.6} />
        <Line.Segment point1={[0, 0]} point2={k >= 1 ? cP : c} color={ODYSSEY_GRAPH.amber} style="dashed" opacity={0.6} />
        <Polygon points={[a, b, c]} color={ODYSSEY_GRAPH.blue} fillOpacity={0.2} />
        <Polygon points={[aP, bP, cP]} color={ODYSSEY_GRAPH.teal} fillOpacity={0.18} />
        <Point x={0} y={0} color={ODYSSEY_GRAPH.coral} />
        <Point x={aP[0]} y={aP[1]} color={ODYSSEY_GRAPH.teal} />
        <Text x={a[0]} y={a[1]} attach="nw" attachDistance={12} size={13}>A</Text>
        <Text x={aP[0]} y={aP[1]} attach="ne" attachDistance={12} size={13} color={ODYSSEY_GRAPH.teal}>A&apos;</Text>
        <MovablePoint
          point={a}
          color={ODYSSEY_GRAPH.amber}
          constrain={([x, y]) => [Math.max(1, Math.min(3, Math.round(x))), Math.max(2, Math.min(3, Math.round(y)))]}
          onMove={setA}
        />
      </MathBoard>
      <div className="int-eq-banner" aria-live="polite">
        <MathEquation
          value={`(x; y) \\to (${k}x;\\; ${k}y) \\quad\\vert\\quad A(${a[0]}; ${a[1]}) \\to A'(${aP[0]}; ${aP[1]})`}
          display
        />
      </div>
    </div>
  );
}

function ScaleAreaBoard() {
  const [k, setK] = useState(2);
  const orig: [vec.Vector2, vec.Vector2, vec.Vector2] = [[0, 0], [4, 0], [0, 3]];
  const img: [vec.Vector2, vec.Vector2, vec.Vector2] = [[0, 0], [4 * k, 0], [0, 3 * k]];
  const p0 = 12;
  const a0 = 6;
  const p1 = Number((p0 * k).toFixed(1));
  const a1 = Number((a0 * k * k).toFixed(2));

  return (
    <div className="int-visual">
      <div className="int-toggle-row" role="group" aria-label="Choose scale factor k">
        {[0.5, 1, 2, 3].map((val) => (
          <button key={val} type="button" aria-pressed={k === val} onClick={() => setK(val)}>
            k = {val}
          </button>
        ))}
      </div>
      <MathBoard
        ariaLabel={`Right triangle 3-4-5 scaled by k = ${k}: perimeter ${p1}, area ${a1}`}
        viewBox={{ x: [-1, 13], y: [-1, 10] }}
        height={285}
        caption={`Original 3–4–5 triangle (P = 12, A = 6) vs k = ${k} image (P' = ${p1}, A' = ${a1})`}
      >
        <Coordinates.Cartesian />
        <Polygon points={img} color={ODYSSEY_GRAPH.teal} fillOpacity={0.22} />
        <Polygon points={orig} color={ODYSSEY_GRAPH.blue} fillOpacity={0.28} />
        <Text x={2 * k} y={-0.6} size={13} color={ODYSSEY_GRAPH.teal}>{`${4 * k}`}</Text>
        <Text x={-0.6} y={1.5 * k} size={13} color={ODYSSEY_GRAPH.teal}>{`${3 * k}`}</Text>
      </MathBoard>
      <div className="int-eq-banner" aria-live="polite">
        <MathEquation
          value={`P' = ${k} \\times 12 = ${p1}, \\qquad A' = (${k})^2 \\times 6 = ${(k * k).toFixed(2).replace(/\.00$/, '')} \\times 6 = ${a1}`}
          display
        />
        <span className="int-badge is-accent">
          Perimeter ×{k} · Area ×{Number((k * k).toFixed(2))}
        </span>
      </div>
    </div>
  );
}

export function TransformDiscoveryVisual({ kind }: { kind: TransformVisualKind }) {
  switch (kind) {
    case 'reflection-board': return <ReflectionBoard />;
    case 'translation-board': return <TranslationBoard />;
    case 'rotation-board': return <RotationBoard />;
    case 'identify-board': return <IdentifyTransformationBoard />;
    case 'enlargement-board': return <EnlargementBoard />;
    case 'scale-area-board': return <ScaleAreaBoard />;
  }
}
