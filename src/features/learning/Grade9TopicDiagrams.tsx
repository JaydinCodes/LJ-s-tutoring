import { useState } from 'react';
import type { DiagramId } from './grade9CognitiveLevels';

/**
 * Mathematically accurate, accessible, theme-aware SVG diagrams for Grade 9
 * diagram-heavy topics (Patterns, Functions, Graphs, Straight Lines, 2D Shapes,
 * Area & Perimeter, 3D Surface Area & Volume, Transformation Geometry).
 *
 * Uses exact vector geometry and text equivalents rather than raster artwork
 * so coordinates, angles, scale factors and labels remain verifiable.
 */

function PatternsTilesDiagram() {
  const [step, setStep] = useState(3);
  const totalTiles = 3 * step + 1;
  const stepsShown = [1, 2, 3, 4] as const;

  return (
    <figure className="clg-diagram">
      <div className="clg-diagram-controls" role="group" aria-label="Choose pattern step to highlight">
        {stepsShown.map(n => (
          <button key={n} type="button" aria-pressed={step === n} onClick={() => setStep(n)}>
            Step {n} ({3 * n + 1})
          </button>
        ))}
      </div>
      <svg
        viewBox="0 0 390 156"
        role="img"
        aria-label={`Growing tile pattern for rule 3n + 1. Step ${step} has 1 anchor tile plus ${step} columns of 3 tiles, making ${totalTiles} tiles in total.`}
      >
        <text x="42" y="20" className="clg-svg-label">Anchor (+1)</text>
        <text x="166" y="20" className="clg-svg-label">+{step} column{step === 1 ? '' : 's'} of 3 tiles</text>
        {/* Fixed anchor tile */}
        <rect x="28" y="64" width="28" height="28" rx="4" className="clg-svg-accent" />
        <text x="42" y="83" className="clg-svg-node-text">1</text>
        {/* n columns of 3 tiles */}
        {Array.from({ length: step }, (_, col) => {
          const x = 80 + col * 42;
          return (
            <g key={col}>
              {[0, 1, 2].map(row => (
                <rect
                  key={row}
                  x={x}
                  y={32 + row * 32}
                  width="28"
                  height="28"
                  rx="4"
                  className={col === step - 1 ? 'clg-svg-primary' : 'clg-svg-fill'}
                />
              ))}
              <text x={x + 14} y="142" className="clg-svg-small">n={col + 1}</text>
            </g>
          );
        })}
        <text x="316" y="76" className="clg-svg-strong">T({step}) = 3({step}) + 1</text>
        <text x="316" y="98" className="clg-svg-strong">= {totalTiles} tiles</text>
      </svg>
      <figcaption aria-live="polite">
        Step {step}: 1 fixed anchor tile + {step} × 3 added tiles = <strong>{totalTiles} tiles</strong> (rule: 3n + 1).
      </figcaption>
    </figure>
  );
}

function FunctionsMachineDiagram() {
  const [input, setInput] = useState(4);
  const [reverse, setReverse] = useState(false);
  const doubled = input * 2;
  const output = doubled + 3;

  return (
    <figure className="clg-diagram">
      <div className="clg-diagram-controls" role="group" aria-label="Choose input value and direction">
        {[1, 2, 4, 5].map(val => (
          <button key={val} type="button" aria-pressed={input === val} onClick={() => setInput(val)}>
            x = {val}
          </button>
        ))}
        <button type="button" aria-pressed={reverse} onClick={() => setReverse(r => !r)}>
          {reverse ? 'Forward rule' : 'Reverse (find x)'}
        </button>
      </div>
      <svg
        viewBox="0 0 380 124"
        role="img"
        aria-label={reverse
          ? `Reverse function flow from output y = ${output}: subtract 3 to get ${doubled}, then divide by 2 to recover input x = ${input}.`
          : `Function flow machine for y = 2x + 3: input x = ${input} multiplied by 2 gives ${doubled}, plus 3 gives output y = ${output}.`}
      >
        <defs>
          <marker id="clg-arrow" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="6" markerHeight="6" orient="auto-start-reverse">
            <path d="M 0 1 L 10 5 L 0 9 z" fill="currentColor" />
          </marker>
        </defs>
        {/* Boxes */}
        <rect x="10" y="34" width="66" height="44" rx="10" className="clg-svg-accent" />
        <text x="43" y="52" className="clg-svg-small">Input x</text>
        <text x="43" y="70" className="clg-svg-strong">{input}</text>

        <rect x="104" y="34" width="70" height="44" rx="10" className="clg-svg-fill" />
        <text x="139" y="61" className="clg-svg-strong">{reverse ? '÷ 2' : '× 2'}</text>

        <rect x="202" y="34" width="70" height="44" rx="10" className="clg-svg-fill" />
        <text x="237" y="61" className="clg-svg-strong">{reverse ? '− 3' : '+ 3'}</text>

        <rect x="300" y="34" width="70" height="44" rx="10" className="clg-svg-primary" />
        <text x="335" y="52" className="clg-svg-small clg-svg-on-primary">Output y</text>
        <text x="335" y="70" className="clg-svg-strong clg-svg-on-primary">{output}</text>

        {/* Arrows */}
        {reverse ? (
          <g className="clg-svg-arrow-group">
            <line x1="300" y1="56" x2="274" y2="56" markerEnd="url(#clg-arrow)" />
            <line x1="202" y1="56" x2="176" y2="56" markerEnd="url(#clg-arrow)" />
            <line x1="104" y1="56" x2="78" y2="56" markerEnd="url(#clg-arrow)" />
          </g>
        ) : (
          <g className="clg-svg-arrow-group">
            <line x1="76" y1="56" x2="102" y2="56" markerEnd="url(#clg-arrow)" />
            <line x1="174" y1="56" x2="200" y2="56" markerEnd="url(#clg-arrow)" />
            <line x1="272" y1="56" x2="298" y2="56" markerEnd="url(#clg-arrow)" />
          </g>
        )}
        <text x="188" y="106" className="clg-svg-label">
          {reverse ? `${output} − 3 = ${doubled}, then ${doubled} ÷ 2 = ${input}` : `Mid-value: ${input} × 2 = ${doubled}, then ${doubled} + 3 = ${output}`}
        </text>
      </svg>
      <figcaption aria-live="polite">
        {reverse
          ? `Working backwards from y = ${output}: undo +3 first (${doubled}), then undo ×2 to recover x = ${input}.`
          : `Ordered pair (${input}; ${output}) satisfies y = 2x + 3.`}
      </figcaption>
    </figure>
  );
}

function LinearGraphDiagram() {
  // Cartesian mapping: x in [-1, 4], y in [-3, 5] -> SVG 340x230
  const toX = (x: number) => 86 + x * 48;
  const toY = (y: number) => 154 - y * 24;

  return (
    <figure className="clg-diagram">
      <svg
        viewBox="0 0 340 232"
        role="img"
        aria-label="Cartesian plane showing straight line y = 2x minus 2 passing through y-intercept (0, -2), x-intercept (1, 0), and point (3, 4), with a dashed rise-over-run triangle showing run 2 and rise 4 for gradient 2."
      >
        {/* Grid lines */}
        {[-1, 0, 1, 2, 3, 4].map(gx => (
          <line key={'vx' + gx} x1={toX(gx)} y1={toY(5)} x2={toX(gx)} y2={toY(-3)} className="clg-svg-grid" />
        ))}
        {[-3, -2, -1, 0, 1, 2, 3, 4, 5].map(gy => (
          <line key={'hy' + gy} x1={toX(-1)} y1={toY(gy)} x2={toX(4)} y2={toY(gy)} className="clg-svg-grid" />
        ))}
        {/* Axes */}
        <line x1={toX(-1)} y1={toY(0)} x2={toX(4.2)} y2={toY(0)} className="clg-svg-axis" />
        <line x1={toX(0)} y1={toY(-3.1)} x2={toX(0)} y2={toY(5.2)} className="clg-svg-axis" />
        <text x={toX(4.2) + 8} y={toY(0) + 4} className="clg-svg-small">x</text>
        <text x={toX(0) - 10} y={toY(5.2) + 6} className="clg-svg-small">y</text>

        {/* Axis numbers */}
        {[1, 2, 3, 4].map(n => (
          <text key={'lx' + n} x={toX(n)} y={toY(0) + 14} className="clg-svg-tiny">{n}</text>
        ))}
        {[-2, 2, 4].map(n => (
          <text key={'ly' + n} x={toX(0) - 14} y={toY(n) + 4} className="clg-svg-tiny">{n}</text>
        ))}

        {/* Rise/run triangle between (1,0) and (3,4) */}
        <path
          d={`M ${toX(1)} ${toY(0)} L ${toX(3)} ${toY(0)} L ${toX(3)} ${toY(4)}`}
          className="clg-svg-dashed"
        />
        <text x={toX(2)} y={toY(0) + 26} className="clg-svg-label">run = 2</text>
        <text x={toX(3) + 32} y={toY(2)} className="clg-svg-label">rise = 4</text>

        {/* Line y = 2x - 2 from x = -0.5 to 3.5 */}
        <line x1={toX(-0.5)} y1={toY(-3)} x2={toX(3.5)} y2={toY(5)} className="clg-svg-line-strong" />

        {/* Key points */}
        {[
          { x: 0, y: -2, label: '(0; −2)', dx: 34, dy: 4 },
          { x: 1, y: 0, label: '(1; 0)', dx: -26, dy: -10 },
          { x: 3, y: 4, label: '(3; 4)', dx: -28, dy: -10 },
        ].map(pt => (
          <g key={pt.label}>
            <circle cx={toX(pt.x)} cy={toY(pt.y)} r="5" className="clg-svg-point" />
            <text x={toX(pt.x) + pt.dx} y={toY(pt.y) + pt.dy} className="clg-svg-small">{pt.label}</text>
          </g>
        ))}
      </svg>
      <figcaption>
        Line y = 2x − 2: y-intercept (0; −2), x-intercept (1; 0), gradient m = rise ÷ run = 4 ÷ 2 = 2.
      </figcaption>
    </figure>
  );
}

function ParallelTransversalDiagram() {
  const [pair, setPair] = useState<'corresponding' | 'alternate' | 'cointerior'>('corresponding');
  const explanations = {
    corresponding: 'Corresponding angles sit in the same matching corner at each intersection: both equal 65° (AB ∥ CD).',
    alternate: 'Alternate interior angles sit on opposite sides of the transversal between parallel lines: both equal 65° (AB ∥ CD).',
    cointerior: 'Co-interior angles sit on the same side between parallel lines and add to 180°: 65° + 115° = 180° (AB ∥ CD).',
  };

  return (
    <figure className="clg-diagram">
      <div className="clg-diagram-controls" role="group" aria-label="Highlight angle relationship">
        <button type="button" aria-pressed={pair === 'corresponding'} onClick={() => setPair('corresponding')}>Corresponding (65° = 65°)</button>
        <button type="button" aria-pressed={pair === 'alternate'} onClick={() => setPair('alternate')}>Alternate (65° = 65°)</button>
        <button type="button" aria-pressed={pair === 'cointerior'} onClick={() => setPair('cointerior')}>Co-interior (65° + 115°)</button>
      </div>
      <svg
        viewBox="0 0 360 190"
        role="img"
        aria-label={`Two parallel horizontal lines AB and CD cut by transversal EF. Highlighted pair: ${explanations[pair]}`}
      >
        {/* Parallel lines AB and CD */}
        <line x1="28" y1="62" x2="332" y2="62" className="clg-svg-axis" />
        <line x1="28" y1="138" x2="332" y2="138" className="clg-svg-axis" />
        {/* Parallel arrow markers */}
        <path d="M 294 57 L 304 62 L 294 67" className="clg-svg-line-strong" fill="none" />
        <path d="M 294 133 L 304 138 L 294 143" className="clg-svg-line-strong" fill="none" />
        <text x="18" y="66" className="clg-svg-small">A</text>
        <text x="342" y="66" className="clg-svg-small">B</text>
        <text x="18" y="142" className="clg-svg-small">C</text>
        <text x="342" y="142" className="clg-svg-small">D</text>

        {/* Transversal EF passing through (204, 62) and (168, 138) (~65 deg to horizontal) */}
        <line x1="226" y1="16" x2="146" y2="184" className="clg-svg-axis" />
        <text x="234" y="22" className="clg-svg-small">E</text>
        <text x="136" y="184" className="clg-svg-small">F</text>

        {/* Angle arcs & highlights */}
        {pair === 'corresponding' && (
          <>
            <path d="M 226 62 A 22 22 0 0 0 213 42" className="clg-svg-angle-arc" />
            <text x="242" y="48" className="clg-svg-strong">65°</text>
            <path d="M 190 138 A 22 22 0 0 0 177 118" className="clg-svg-angle-arc" />
            <text x="206" y="124" className="clg-svg-strong">65°</text>
          </>
        )}
        {pair === 'alternate' && (
          <>
            <path d="M 182 62 A 22 22 0 0 0 195 82" className="clg-svg-angle-arc" />
            <text x="166" y="84" className="clg-svg-strong">65°</text>
            <path d="M 190 138 A 22 22 0 0 0 177 118" className="clg-svg-angle-arc" />
            <text x="206" y="124" className="clg-svg-strong">65°</text>
          </>
        )}
        {pair === 'cointerior' && (
          <>
            <path d="M 195 82 A 22 22 0 0 0 226 62" className="clg-svg-angle-arc-alt" />
            <text x="234" y="84" className="clg-svg-strong">115°</text>
            <path d="M 190 138 A 22 22 0 0 0 177 118" className="clg-svg-angle-arc" />
            <text x="206" y="124" className="clg-svg-strong">65°</text>
          </>
        )}
      </svg>
      <figcaption aria-live="polite">{explanations[pair]}</figcaption>
    </figure>
  );
}

function TriangleAnglesDiagram() {
  // Triangle vertices A(135, 34), B(56, 152), C(226, 152), extended D(322, 152)
  return (
    <figure className="clg-diagram">
      <svg
        viewBox="0 0 350 184"
        role="img"
        aria-label="Triangle ABC with base BC extended to D. Interior angle A is 55 degrees, interior angle B is 65 degrees, interior angle ACB is 60 degrees, and exterior angle ACD is 120 degrees, equalling 55 plus 65 degrees."
      >
        <polygon points="135,34 56,152 226,152" className="clg-svg-fill-soft" />
        <line x1="226" y1="152" x2="322" y2="152" className="clg-svg-axis" />
        {/* Angle arcs */}
        <path d="M 210 130 A 24 24 0 0 1 250 152" className="clg-svg-angle-arc" />
        {/* Vertex labels */}
        <text x="135" y="24" className="clg-svg-strong">A</text>
        <text x="42" y="162" className="clg-svg-strong">B</text>
        <text x="226" y="170" className="clg-svg-strong">C</text>
        <text x="328" y="156" className="clg-svg-strong">D</text>
        {/* Angle measures */}
        <text x="135" y="64" className="clg-svg-label">55°</text>
        <text x="86" y="142" className="clg-svg-label">65°</text>
        <text x="196" y="142" className="clg-svg-small">60°</text>
        <text x="268" y="136" className="clg-svg-strong">120°</text>
      </svg>
      <figcaption>
        Exterior angle ∠ACD = 55° + 65° = <strong>120°</strong>; interior angles 55° + 65° + 60° = 180°.
      </figcaption>
    </figure>
  );
}

function CompositeAreaDiagram() {
  // L-shape: 10 cm x 6 cm outer minus 4 cm x 2 cm top-right cut-out
  // Scale: 22 px per cm, origin (44, 24)
  return (
    <figure className="clg-diagram">
      <svg
        viewBox="0 0 340 192"
        role="img"
        aria-label="L-shaped composite polygon measuring 10 cm along the bottom and 6 cm along the left, with a 4 cm by 2 cm corner cut out at the top right, leaving a 6 cm top edge and 4 cm right edge. Dashed line shows the removed 4 by 2 cm corner."
      >
        {/* Main L polygon: (44,24)->(176,24)->(176,68)->(264,68)->(264,156)->(44,156) */}
        <polygon points="44,24 176,24 176,68 264,68 264,156 44,156" className="clg-svg-fill-soft" />
        {/* Dashed cut-out corner */}
        <rect x="176" y="24" width="88" height="44" className="clg-svg-dashed" />
        {/* Dimension labels */}
        <text x="110" y="18" className="clg-svg-small">6 cm</text>
        <text x="220" y="18" className="clg-svg-label">4 cm (cut-out)</text>
        <text x="282" y="50" className="clg-svg-label">2 cm</text>
        <text x="286" y="114" className="clg-svg-small">4 cm</text>
        <text x="154" y="176" className="clg-svg-strong">10 cm</text>
        <text x="22" y="94" className="clg-svg-strong">6 cm</text>
        <text x="122" y="114" className="clg-svg-strong">Area = 52 cm²</text>
      </svg>
      <figcaption>
        Outer rectangle 10 × 6 = 60 cm² minus 4 × 2 = 8 cm² cut-out gives <strong>52 cm²</strong>; perimeter stays <strong>32 cm</strong>.
      </figcaption>
    </figure>
  );
}

function PrismNetDiagram() {
  const [view, setView] = useState<'solid' | 'net'>('solid');

  return (
    <figure className="clg-diagram">
      <div className="clg-diagram-controls" role="group" aria-label="Switch between 3D solid and unfolded net">
        <button type="button" aria-pressed={view === 'solid'} onClick={() => setView('solid')}>3D Prism (5 × 3 × 2 cm)</button>
        <button type="button" aria-pressed={view === 'net'} onClick={() => setView('net')}>Unfolded 6-face net</button>
      </div>
      {view === 'solid' ? (
        <svg
          viewBox="0 0 340 184"
          role="img"
          aria-label="3D rectangular prism measuring 5 cm long, 3 cm wide and 2 cm high. Front face area 10 square cm, top face area 15 square cm, side face area 6 square cm. Total surface area 62 square cm and volume 30 cubic cm."
        >
          {/* Back hidden edges */}
          <path d="M 122 44 L 122 104 M 122 104 L 74 134 M 122 104 L 262 104" className="clg-svg-dashed" />
          {/* Visible faces */}
          <polygon points="74,74 214,74 262,44 122,44" className="clg-svg-accent-soft" />
          <polygon points="74,74 214,74 214,134 74,134" className="clg-svg-fill-soft" />
          <polygon points="214,74 262,44 262,104 214,134" className="clg-svg-fill" />
          {/* Dimensions */}
          <text x="144" y="152" className="clg-svg-strong">l = 5 cm</text>
          <text x="256" y="132" className="clg-svg-strong">b = 3 cm</text>
          <text x="42" y="108" className="clg-svg-strong">h = 2 cm</text>
          <text x="166" y="64" className="clg-svg-small">15 cm²</text>
          <text x="144" y="108" className="clg-svg-small">10 cm²</text>
          <text x="238" y="92" className="clg-svg-tiny">6 cm²</text>
        </svg>
      ) : (
        <svg
          viewBox="0 0 360 194"
          role="img"
          aria-label="Unfolded 6-face net of the 5 by 3 by 2 cm rectangular prism showing two 5 by 3 cm faces (15 square cm each), two 5 by 2 cm faces (10 square cm each) and two 3 by 2 cm faces (6 square cm each), summing to 62 square cm."
        >
          {/* Scale: 20px = 1cm. Strip along middle: left(40x60), base(100x60), right(40x60), top(100x60) -> x: 30, 70, 170, 210 */}
          {/* Front & Back flaps attached to base (x=70..170, y=26..66 and y=126..166) */}
          <rect x="70" y="26" width="100" height="40" className="clg-svg-fill-soft" />
          <text x="120" y="50" className="clg-svg-small">5×2 = 10 cm²</text>

          <rect x="30" y="66" width="40" height="60" className="clg-svg-fill" />
          <text x="50" y="100" className="clg-svg-tiny">6 cm²</text>

          <rect x="70" y="66" width="100" height="60" className="clg-svg-accent-soft" />
          <text x="120" y="94" className="clg-svg-strong">Base</text>
          <text x="120" y="110" className="clg-svg-small">5×3 = 15 cm²</text>

          <rect x="170" y="66" width="40" height="60" className="clg-svg-fill" />
          <text x="190" y="100" className="clg-svg-tiny">6 cm²</text>

          <rect x="210" y="66" width="100" height="60" className="clg-svg-accent-soft" />
          <text x="260" y="94" className="clg-svg-strong">Top</text>
          <text x="260" y="110" className="clg-svg-small">5×3 = 15 cm²</text>

          <rect x="70" y="126" width="100" height="40" className="clg-svg-fill-soft" />
          <text x="120" y="150" className="clg-svg-small">5×2 = 10 cm²</text>
        </svg>
      )}
      <figcaption aria-live="polite">
        {view === 'solid'
          ? 'Rectangular prism (5 × 3 × 2 cm): Volume = 30 cm³ (30 mL); Surface area = 62 cm².'
          : 'Unfolded net shows all 6 faces clearly: 2(15) + 2(10) + 2(6) = 62 cm².'}
      </figcaption>
    </figure>
  );
}

function TransformGridDiagram() {
  const [mode, setMode] = useState<'reflect' | 'translate' | 'enlarge'>('reflect');
  // Coordinate plane x in [-5, 8], y in [-4, 6] -> 360x240
  const toX = (x: number) => 136 + x * 24;
  const toY = (y: number) => 148 - y * 20;

  const original = [
    { name: 'A', x: 1, y: 1 },
    { name: 'B', x: 4, y: 1 },
    { name: 'C', x: 1, y: 3 },
  ];

  const image =
    mode === 'reflect'
      ? [
          { name: "A'", x: -1, y: 1 },
          { name: "B'", x: -4, y: 1 },
          { name: "C'", x: -1, y: 3 },
        ]
      : mode === 'translate'
        ? [
            { name: "A'", x: 2, y: -3 },
            { name: "B'", x: 5, y: -3 },
            { name: "C'", x: 2, y: -1 },
          ]
        : [
            { name: "A'", x: 2, y: 2 },
            { name: "B'", x: 8, y: 2 },
            { name: "C'", x: 2, y: 6 },
          ];

  const caption =
    mode === 'reflect'
      ? "Reflection across y-axis: (x; y) → (−x; y). A'(−1; 1), B'(−4; 1), C'(−1; 3). Same size and area."
      : mode === 'translate'
        ? "Translation (x + 1; y − 4): right 1, down 4. A'(2; −3), B'(5; −3), C'(2; −1). Congruent image."
        : "Enlargement from origin (k = 2): A'(2; 2), B'(8; 2), C'(2; 6). Lengths × 2, area × 4 (3 → 12 sq units).";

  const pts = (list: typeof original) => list.map(p => `${toX(p.x)},${toY(p.y)}`).join(' ');

  return (
    <figure className="clg-diagram">
      <div className="clg-diagram-controls" role="group" aria-label="Choose transformation type">
        <button type="button" aria-pressed={mode === 'reflect'} onClick={() => setMode('reflect')}>Reflect (y-axis)</button>
        <button type="button" aria-pressed={mode === 'translate'} onClick={() => setMode('translate')}>Translate (+1; −4)</button>
        <button type="button" aria-pressed={mode === 'enlarge'} onClick={() => setMode('enlarge')}>Enlarge (k = 2)</button>
      </div>
      <svg
        viewBox="0 0 360 240"
        role="img"
        aria-label={`Coordinate grid showing original triangle ABC at A(1,1), B(4,1), C(1,3) and its transformed image. ${caption}`}
      >
        {[-4, -2, 0, 2, 4, 6, 8].map(gx => (
          <line key={'tx' + gx} x1={toX(gx)} y1={toY(6)} x2={toX(gx)} y2={toY(-4)} className="clg-svg-grid" />
        ))}
        {[-4, -2, 0, 2, 4, 6].map(gy => (
          <line key={'ty' + gy} x1={toX(-5)} y1={toY(gy)} x2={toX(8.5)} y2={toY(gy)} className="clg-svg-grid" />
        ))}
        <line x1={toX(-5)} y1={toY(0)} x2={toX(8.6)} y2={toY(0)} className="clg-svg-axis" />
        <line x1={toX(0)} y1={toY(-4.2)} x2={toX(0)} y2={toY(6.3)} className="clg-svg-axis" />
        <text x={toX(8.6) + 6} y={toY(0) + 4} className="clg-svg-tiny">x</text>
        <text x={toX(0) - 10} y={toY(6.3) + 4} className="clg-svg-tiny">y</text>

        {/* Image polygon */}
        <polygon points={pts(image)} className="clg-svg-accent-soft" />
        {/* Original polygon */}
        <polygon points={pts(original)} className="clg-svg-fill-soft" />

        {original.map(p => (
          <g key={p.name}>
            <circle cx={toX(p.x)} cy={toY(p.y)} r="3.5" className="clg-svg-point" />
            <text x={toX(p.x) + (p.name === 'B' ? 8 : -10)} y={toY(p.y) + (p.name === 'C' ? -6 : 12)} className="clg-svg-tiny">{p.name}</text>
          </g>
        ))}
        {image.map(p => (
          <g key={p.name}>
            <circle cx={toX(p.x)} cy={toY(p.y)} r="3.5" className="clg-svg-point-accent" />
            <text x={toX(p.x) + (p.name === "B'" ? 8 : -12)} y={toY(p.y) + (p.name === "C'" ? -6 : 12)} className="clg-svg-tiny">{p.name}</text>
          </g>
        ))}
      </svg>
      <figcaption aria-live="polite">{caption}</figcaption>
    </figure>
  );
}

export function Grade9TopicDiagram({ diagramId }: { diagramId: DiagramId }) {
  switch (diagramId) {
    case 'patterns-tiles':
      return <PatternsTilesDiagram />;
    case 'functions-machine':
      return <FunctionsMachineDiagram />;
    case 'linear-graph':
      return <LinearGraphDiagram />;
    case 'parallel-transversal':
      return <ParallelTransversalDiagram />;
    case 'triangle-angles':
      return <TriangleAnglesDiagram />;
    case 'composite-area':
      return <CompositeAreaDiagram />;
    case 'prism-net':
      return <PrismNetDiagram />;
    case 'transform-grid':
      return <TransformGridDiagram />;
  }
}
