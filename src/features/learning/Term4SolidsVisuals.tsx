import { useCallback, useMemo, useState } from 'react';
import {
  buildCylinderMesh,
  buildHingedNetMesh,
  buildSphereMesh,
  Canvas3DViewer,
  getPlatonicMesh,
  type HingedNetKind,
  type PlatonicKind,
} from './Canvas3DViewer';
import { MathEquation } from './LearnerMath';
import { StatChartCanvas, type StatChartPalette } from './StatChartCanvas';
import type { Solids3DVisualKind, SurfaceVolumeVisualKind } from './term4SolidsContent';

const PLATONIC_META: Record<
  PlatonicKind,
  { name: string; faceShape: string; F: number; V: number; E: number; perVertex: string }
> = {
  tetrahedron: { name: 'Tetrahedron', faceShape: 'Equilateral triangles', F: 4, V: 4, E: 6, perVertex: '3 × 60° = 180°' },
  cube: { name: 'Cube', faceShape: 'Squares', F: 6, V: 8, E: 12, perVertex: '3 × 90° = 270°' },
  octahedron: { name: 'Octahedron', faceShape: 'Equilateral triangles', F: 8, V: 6, E: 12, perVertex: '4 × 60° = 240°' },
  dodecahedron: { name: 'Dodecahedron', faceShape: 'Regular pentagons', F: 12, V: 20, E: 30, perVertex: '3 × 108° = 324°' },
  icosahedron: { name: 'Icosahedron', faceShape: 'Equilateral triangles', F: 20, V: 12, E: 30, perVertex: '5 × 60° = 300°' },
};

function PlatonicSolidsExplorer() {
  const [kind, setKind] = useState<PlatonicKind>('octahedron');
  const meta = PLATONIC_META[kind];
  const mesh = useMemo(() => getPlatonicMesh(kind), [kind]);

  return (
    <div className="int-visual">
      <div className="int-toggle-row" role="group" aria-label="Choose a Platonic solid">
        {(Object.keys(PLATONIC_META) as PlatonicKind[]).map((key) => (
          <button key={key} type="button" aria-pressed={kind === key} onClick={() => setKind(key)}>
            {PLATONIC_META[key].name}
          </button>
        ))}
      </div>
      <Canvas3DViewer
        mesh={mesh}
        ariaLabel={`Interactive 3D ${meta.name}: ${meta.F} faces, ${meta.V} vertices, ${meta.E} edges`}
        caption={`Drag to orbit · ${meta.faceShape} · Vertex corner sum ${meta.perVertex} < 360°`}
      />
      <div className="int-eq-banner" aria-live="polite">
        <MathEquation
          value={`F = ${meta.F},\\; V = ${meta.V},\\; E = ${meta.E} \\implies F + V - E = ${meta.F} + ${meta.V} - ${meta.E} = 2`}
          display
        />
        <span className="int-badge is-accent">
          {meta.name}: {meta.faceShape} · Euler invariant = 2
        </span>
      </div>
    </div>
  );
}

function CurvedSurfacesExplorer() {
  const [solid, setSolid] = useState<'cylinder' | 'sphere'>('cylinder');
  const [r, setR] = useState(5);
  const [h, setH] = useState(10);

  const mesh = useMemo(
    () => (solid === 'sphere' ? buildSphereMesh(0.45 + r * 0.06) : buildCylinderMesh(0.32 + r * 0.045, 0.5 + h * 0.065)),
    [solid, r, h],
  );
  const circ = (2 * Math.PI * r).toFixed(1);

  return (
    <div className="int-visual">
      <div className="int-toggle-row" role="group" aria-label="Choose curved 3D object">
        <button type="button" aria-pressed={solid === 'cylinder'} onClick={() => setSolid('cylinder')}>Cylinder</button>
        <button type="button" aria-pressed={solid === 'sphere'} onClick={() => setSolid('sphere')}>Sphere</button>
      </div>
      <div className="int-slider-grid">
        <label className="int-slider-label" htmlFor="t4-curve-r">
          <span>Radius r</span><strong>{r} cm</strong>
        </label>
        <input id="t4-curve-r" className="int-slider" type="range" min={2} max={9} step={1} value={r} onChange={(e) => setR(Number(e.target.value))} />
        {solid === 'cylinder' ? (
          <>
            <label className="int-slider-label" htmlFor="t4-curve-h">
              <span>Height h</span><strong>{h} cm</strong>
            </label>
            <input id="t4-curve-h" className="int-slider" type="range" min={4} max={16} step={1} value={h} onChange={(e) => setH(Number(e.target.value))} />
          </>
        ) : null}
      </div>
      <Canvas3DViewer
        mesh={mesh}
        ariaLabel={solid === 'sphere' ? `3D sphere of radius ${r} cm` : `3D cylinder of radius ${r} cm and height ${h} cm`}
        caption={solid === 'sphere' ? '1 continuous curved surface · 0 flat faces · 0 edges · 0 vertices' : '2 congruent circular flat bases + 1 curved wrap · 2 circular edges · 0 vertices'}
      />
      <div className="int-eq-banner" aria-live="polite">
        <MathEquation
          value={solid === 'sphere'
            ? `r = ${r}\\text{ cm} \\implies d = ${2 * r}\\text{ cm},\\; \\text{equator } C = 2\\pi(${r}) \\approx ${circ}\\text{ cm}`
            : `\\text{Wrap width} = 2\\pi r = 2\\pi(${r}) \\approx ${circ}\\text{ cm},\\quad \\text{wrap height} = ${h}\\text{ cm}`}
          display
        />
      </div>
    </div>
  );
}

const NET_INFO: Record<HingedNetKind, { label: string; facesDesc: string; formula: string }> = {
  cube: { label: 'Cube', facesDesc: '6 congruent squares', formula: 'F=6,\\; V=8,\\; E=12' },
  rectPrism: { label: 'Rect prism', facesDesc: '3 opposite rectangle pairs', formula: 'F=6,\\; V=8,\\; E=12' },
  triPrism: { label: 'Tri prism', facesDesc: '2 right triangles + 3 rectangles', formula: 'F=5,\\; V=6,\\; E=9' },
  squarePyramid: { label: 'Sq pyramid', facesDesc: '1 square base + 4 triangles', formula: 'F=5,\\; V=5,\\; E=8' },
  cylinder: { label: 'Cylinder', facesDesc: '2 circles + 1 wrap of width 2πr', formula: '\\text{Wrap width} = 2\\pi r' },
};

function HingedNetsExplorer() {
  const [kind, setKind] = useState<HingedNetKind>('cube');
  const [foldPct, setFoldPct] = useState(35);
  const mesh = useMemo(() => buildHingedNetMesh(kind, foldPct / 100), [kind, foldPct]);
  const info = NET_INFO[kind];

  return (
    <div className="int-visual">
      <div className="int-toggle-row" role="group" aria-label="Choose a 3D net">
        {(Object.keys(NET_INFO) as HingedNetKind[]).map((key) => (
          <button key={key} type="button" aria-pressed={kind === key} onClick={() => setKind(key)}>
            {NET_INFO[key].label}
          </button>
        ))}
      </div>
      <div className="int-slider-grid">
        <label className="int-slider-label" htmlFor="t4-net-fold">
          <span>Fold net into 3D solid</span><strong>{foldPct}%</strong>
        </label>
        <input
          id="t4-net-fold"
          className="int-slider"
          type="range"
          min={0}
          max={100}
          step={5}
          value={foldPct}
          onChange={(e) => setFoldPct(Number(e.target.value))}
        />
      </div>
      <Canvas3DViewer
        mesh={mesh}
        initialPitch={0.68}
        ariaLabel={`3D ${info.label} net folded to ${foldPct} percent`}
        caption={`${foldPct === 0 ? 'Flat 2D net' : foldPct === 100 ? 'Closed 3D solid' : 'Folding in 3D'} · ${info.facesDesc}`}
      />
      <div className="int-eq-banner" aria-live="polite">
        <MathEquation value={info.formula} display />
        <span className="int-badge is-accent">{info.label}: {info.facesDesc}</span>
      </div>
    </div>
  );
}

function UnitLadderVisual() {
  const [edgeM, setEdgeM] = useState(1);
  const edgeCm = Math.round(edgeM * 100);
  const areaCm2 = edgeCm * edgeCm;
  const volCm3 = edgeCm * edgeCm * edgeCm;
  const litres = Math.round(volCm3 / 1000);

  const buildConfig = useCallback((palette: StatChartPalette) => ({
    type: 'bar' as const,
    data: {
      labels: ['Length (cm per m)', 'Area (cm² per m²)', 'Volume (L per m³)', 'Volume (cm³ ÷ 1 000)'],
      datasets: [
        {
          label: `Cube edge ${edgeM} m`,
          data: [edgeCm, areaCm2 / 100, litres, volCm3 / 1000],
          backgroundColor: [palette.blue, palette.teal, palette.amber, palette.violet],
          borderRadius: 6,
        },
      ],
    },
    options: {
      plugins: { legend: { display: false } },
      scales: {
        x: { ticks: { color: palette.ink }, grid: { display: false } },
        y: { beginAtZero: true, ticks: { color: palette.muted }, grid: { color: palette.grid } },
      },
    },
  }), [edgeM, edgeCm, areaCm2, litres, volCm3]);

  return (
    <div className="int-visual">
      <div className="int-slider-grid">
        <label className="int-slider-label" htmlFor="t4-unit-edge">
          <span>Cube edge length</span><strong>{edgeM.toFixed(1)} m ({edgeCm} cm)</strong>
        </label>
        <input id="t4-unit-edge" className="int-slider" type="range" min={0.5} max={2} step={0.5} value={edgeM} onChange={(e) => setEdgeM(Number(e.target.value))} />
      </div>
      <StatChartCanvas
        ariaLabel={`SI conversion chart for a ${edgeM} metre cube`}
        height={235}
        buildConfig={buildConfig}
      />
      <div className="int-eq-banner" aria-live="polite">
        <MathEquation
          value={`${edgeM}\\text{ m} = ${edgeCm}\\text{ cm} \\quad\\vert\\quad ${(edgeM * edgeM).toFixed(2)}\\text{ m}^2 = ${areaCm2.toLocaleString('en-ZA')}\\text{ cm}^2 \\quad\\vert\\quad ${(edgeM ** 3).toFixed(3)}\\text{ m}^3 = ${litres.toLocaleString('en-ZA')}\\text{ L}`}
          display
        />
        <span className="int-badge is-accent">
          1 cm³ = 1 mL · 1 L = 1 000 cm³ · 1 m³ = 1 000 L = 1 kL
        </span>
      </div>
    </div>
  );
}

function SurfaceAreaNetLab() {
  const [shape, setShape] = useState<'rectPrism' | 'triPrism' | 'cylinder'>('cylinder');
  const [foldPct, setFoldPct] = useState(55);
  const [a, setA] = useState(5);
  const [h, setH] = useState(10);

  const mesh = useMemo(() => {
    if (shape === 'rectPrism') return buildHingedNetMesh('rectPrism', foldPct / 100, { l: a + 2, b: a, h });
    if (shape === 'triPrism') return buildHingedNetMesh('triPrism', foldPct / 100, { b: 4, h: 3, l: h });
    return buildHingedNetMesh('cylinder', foldPct / 100, { r: a, h });
  }, [shape, foldPct, a, h]);

  const eq = useMemo(() => {
    if (shape === 'rectPrism') {
      const l = a + 2;
      const b = a;
      const sa = 2 * (l * b + l * h + b * h);
      return `\\text{SA} = 2(${l}\\cdot${b} + ${l}\\cdot${h} + ${b}\\cdot${h}) = ${sa}\\text{ cm}^2`;
    }
    if (shape === 'triPrism') {
      const sa = 12 + 12 * h;
      return `\\text{SA} = 2\\left(\\tfrac{1}{2}\\cdot 3\\cdot 4\\right) + (3+4+5)\\cdot ${h} = 12 + ${12 * h} = ${sa}\\text{ cm}^2`;
    }
    const ends = 2 * 3.14 * a * a;
    const wrap = 2 * 3.14 * a * h;
    return `\\text{SA} = 2\\pi(${a})^2 + 2\\pi(${a})(${h}) \\approx ${ends.toFixed(1)} + ${wrap.toFixed(1)} = ${(ends + wrap).toFixed(1)}\\text{ cm}^2`;
  }, [shape, a, h]);

  return (
    <div className="int-visual">
      <div className="int-toggle-row" role="group" aria-label="Choose solid for surface area">
        <button type="button" aria-pressed={shape === 'rectPrism'} onClick={() => setShape('rectPrism')}>Rectangular prism</button>
        <button type="button" aria-pressed={shape === 'triPrism'} onClick={() => setShape('triPrism')}>Triangular prism</button>
        <button type="button" aria-pressed={shape === 'cylinder'} onClick={() => setShape('cylinder')}>Cylinder</button>
      </div>
      <div className="int-slider-grid">
        <label className="int-slider-label" htmlFor="t4-sa-fold">
          <span>Unfold ↔ Fold net</span><strong>{foldPct}%</strong>
        </label>
        <input id="t4-sa-fold" className="int-slider" type="range" min={0} max={100} step={5} value={foldPct} onChange={(e) => setFoldPct(Number(e.target.value))} />
        {shape !== 'triPrism' ? (
          <>
            <label className="int-slider-label" htmlFor="t4-sa-a">
              <span>{shape === 'cylinder' ? 'Radius r' : 'Width b'}</span><strong>{a} cm</strong>
            </label>
            <input id="t4-sa-a" className="int-slider" type="range" min={2} max={8} step={1} value={a} onChange={(e) => setA(Number(e.target.value))} />
          </>
        ) : null}
        <label className="int-slider-label" htmlFor="t4-sa-h">
          <span>{shape === 'triPrism' ? 'Prism length H' : 'Height h'}</span><strong>{h} cm</strong>
        </label>
        <input id="t4-sa-h" className="int-slider" type="range" min={4} max={14} step={1} value={h} onChange={(e) => setH(Number(e.target.value))} />
      </div>
      <Canvas3DViewer
        mesh={mesh}
        initialPitch={0.62}
        ariaLabel={`3D surface area net for ${shape} folded ${foldPct}%`}
        caption="Gold = base faces · Blue/teal = lateral wrap faces · Unfold to count every face"
      />
      <div className="int-eq-banner" aria-live="polite">
        <MathEquation value={eq} display />
      </div>
    </div>
  );
}

function VolumeCapacityLab() {
  const [shape, setShape] = useState<'rectPrism' | 'cylinder'>('cylinder');
  const [rOrB, setROrB] = useState(7);
  const [h, setH] = useState(10);

  const mesh = useMemo(
    () => (shape === 'cylinder'
      ? buildCylinderMesh(0.32 + rOrB * 0.04, 0.55 + h * 0.05)
      : buildHingedNetMesh('rectPrism', 1, { l: rOrB + 3, b: rOrB, h })),
    [shape, rOrB, h],
  );

  const vol = shape === 'cylinder' ? Math.round((22 / 7) * rOrB * rOrB * h) : (rOrB + 3) * rOrB * h;
  const litres = (vol / 1000).toFixed(2);

  return (
    <div className="int-visual">
      <div className="int-toggle-row" role="group" aria-label="Choose solid for volume">
        <button type="button" aria-pressed={shape === 'cylinder'} onClick={() => setShape('cylinder')}>Cylinder</button>
        <button type="button" aria-pressed={shape === 'rectPrism'} onClick={() => setShape('rectPrism')}>Rectangular prism</button>
      </div>
      <div className="int-slider-grid">
        <label className="int-slider-label" htmlFor="t4-vol-r">
          <span>{shape === 'cylinder' ? 'Radius r' : 'Width b'}</span><strong>{rOrB} cm</strong>
        </label>
        <input id="t4-vol-r" className="int-slider" type="range" min={3} max={14} step={1} value={rOrB} onChange={(e) => setROrB(Number(e.target.value))} />
        <label className="int-slider-label" htmlFor="t4-vol-h">
          <span>Height h</span><strong>{h} cm</strong>
        </label>
        <input id="t4-vol-h" className="int-slider" type="range" min={4} max={20} step={1} value={h} onChange={(e) => setH(Number(e.target.value))} />
      </div>
      <Canvas3DViewer
        mesh={mesh}
        ariaLabel={`3D ${shape} volume ${vol} cubic centimetres (${litres} litres)`}
        caption="Volume = Area of base × perpendicular height · Divide cm³ by 1 000 for litres"
      />
      <div className="int-eq-banner" aria-live="polite">
        <MathEquation
          value={shape === 'cylinder'
            ? `V = \\pi r^2 h \\approx \\frac{22}{7}(${rOrB})^2(${h}) \\approx ${vol.toLocaleString('en-ZA')}\\text{ cm}^3 = ${litres}\\text{ L}`
            : `V = (${rOrB + 3})(${rOrB})(${h}) = ${vol.toLocaleString('en-ZA')}\\text{ cm}^3 = ${litres}\\text{ L}`}
          display
        />
      </div>
    </div>
  );
}

function DimensionScalingVisual() {
  const [k, setK] = useState(2);
  const [mode, setMode] = useState<'all3' | 'one' | 'two'>('all3');

  const saMult = mode === 'all3' ? k * k : mode === 'two' ? k * k : k;
  const volMult = mode === 'all3' ? k * k * k : mode === 'two' ? k * k : k;

  const buildConfig = useCallback((palette: StatChartPalette) => ({
    type: 'bar' as const,
    data: {
      labels: ['Edge scale (×k)', 'Base / SA scale', 'Volume multiplier'],
      datasets: [
        {
          label: `Scale factor k = ${k}`,
          data: [k, saMult, volMult],
          backgroundColor: [palette.blue, palette.teal, palette.amber],
          borderRadius: 6,
        },
      ],
    },
    options: {
      plugins: { legend: { display: false } },
      scales: {
        x: { ticks: { color: palette.ink }, grid: { display: false } },
        y: { beginAtZero: true, max: Math.max(10, k * k * k + 2), ticks: { color: palette.muted }, grid: { color: palette.grid } },
      },
    },
  }), [k, saMult, volMult]);

  return (
    <div className="int-visual">
      <div className="int-toggle-row" role="group" aria-label="Choose how many dimensions scale">
        <button type="button" aria-pressed={mode === 'one'} onClick={() => setMode('one')}>Scale 1 edge (×k)</button>
        <button type="button" aria-pressed={mode === 'two'} onClick={() => setMode('two')}>Scale 2 edges (×k²)</button>
        <button type="button" aria-pressed={mode === 'all3'} onClick={() => setMode('all3')}>Scale all 3 (×k³)</button>
      </div>
      <div className="int-slider-grid">
        <label className="int-slider-label" htmlFor="t4-scale-k">
          <span>Scale factor k</span><strong>×{k}</strong>
        </label>
        <input id="t4-scale-k" className="int-slider" type="range" min={1} max={4} step={1} value={k} onChange={(e) => setK(Number(e.target.value))} />
      </div>
      <StatChartCanvas
        ariaLabel={`3D scaling bar chart for k = ${k}: volume multiplies by ${volMult}`}
        height={240}
        buildConfig={buildConfig}
      />
      <div className="int-eq-banner" aria-live="polite">
        <MathEquation
          value={mode === 'all3'
            ? `k = ${k} \\implies \\text{SA}_{\\text{new}} = ${k}^2\\cdot\\text{SA} = ${k * k}\\,\\text{SA},\\quad V_{\\text{new}} = ${k}^3\\cdot V = ${k * k * k}\\,V`
            : mode === 'two'
              ? `\\text{2 edges } \\times ${k} \\implies V_{\\text{new}} = ${k}^2 V = ${k * k}\\,V`
              : `\\text{1 edge } \\times ${k} \\implies V_{\\text{new}} = ${k}\\,V`}
          display
        />
        <span className="int-badge is-accent">
          {mode === 'all3'
            ? `All 3 dimensions ×${k}: surface area ×${k * k}, volume ×${k * k * k}`
            : mode === 'two'
              ? `Two dimensions ×${k} (or cylinder radius ×${k}): volume ×${k * k}`
              : `One dimension ×${k}: volume ×${k}`}
        </span>
      </div>
    </div>
  );
}

export function Solids3DDiscoveryVisual({ kind }: { kind: Solids3DVisualKind }) {
  switch (kind) {
    case 'platonic-solids': return <PlatonicSolidsExplorer />;
    case 'curved-surfaces': return <CurvedSurfacesExplorer />;
    case 'hinged-nets': return <HingedNetsExplorer />;
  }
}

export function SurfaceVolumeDiscoveryVisual({ kind }: { kind: SurfaceVolumeVisualKind }) {
  switch (kind) {
    case 'unit-ladder': return <UnitLadderVisual />;
    case 'surface-area-net': return <SurfaceAreaNetLab />;
    case 'volume-capacity': return <VolumeCapacityLab />;
    case 'dimension-scaling': return <DimensionScalingVisual />;
  }
}
