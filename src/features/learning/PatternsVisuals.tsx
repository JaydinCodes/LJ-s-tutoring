import { useState } from 'react';
import { MathEquation } from './LearnerMath';
import type { PatternVisualKind } from './patternsPathwayContent';

const SEQUENCES = [
  {
    key: 'diff',
    label: 'Constant difference',
    terms: [4, 7, 10, 13, 16],
    gap: '+3 each step',
    ruleTex: 'd = 3 \\quad \\Rightarrow \\quad T_n = 3n + 1',
  },
  {
    key: 'ratio',
    label: 'Constant ratio',
    terms: [3, 6, 12, 24, 48],
    gap: '×2 each step',
    ruleTex: 'r = 2 \\quad \\Rightarrow \\quad T_{n+1} = 2T_n',
  },
  {
    key: 'neither',
    label: 'Growing differences',
    terms: [1, 4, 9, 16, 25],
    gap: '+3, +5, +7, +9',
    ruleTex: 'T_n = n^2 \\quad (\\text{neither constant } d \\text{ nor } r)',
  },
] as const;

function SequenceInspectorVisual() {
  const [selected, setSelected] = useState<(typeof SEQUENCES)[number]['key']>('diff');
  const seq = SEQUENCES.find((s) => s.key === selected) ?? SEQUENCES[0];

  return (
    <div className="int-visual">
      <div className="int-toggle-row" role="group" aria-label="Choose a sequence type">
        {SEQUENCES.map((item) => (
          <button key={item.key} type="button" aria-pressed={selected === item.key} onClick={() => setSelected(item.key)}>
            {item.label}
          </button>
        ))}
      </div>
      <div className="pat-seq-row" aria-live="polite">
        {seq.terms.map((val, i) => (
          <div className="pat-term" key={i}>
            <span className="int-chip-label">T{i + 1}</span>
            <strong>{val}</strong>
          </div>
        ))}
      </div>
      <div className="int-eq-banner" aria-live="polite">
        <MathEquation value={seq.ruleTex} display />
        <span className="int-badge is-accent">Consecutive jump: {seq.gap}</span>
      </div>
    </div>
  );
}

function GrowingTileBuilderVisual() {
  const [step, setStep] = useState(3);
  const total = 3 * step + 1;

  return (
    <div className="int-visual">
      <div className="int-slider-grid">
        <label className="int-slider-label" htmlFor="pat-step">
          <span>Diagram step (n)</span><strong>Step {step}</strong>
        </label>
        <input id="pat-step" className="int-slider" type="range" min={1} max={6} value={step} onChange={(e) => setStep(Number(e.target.value))} />
      </div>

      <svg
        className="int-svg"
        viewBox="0 0 360 116"
        role="img"
        aria-label={`Step ${step} tile diagram with 1 fixed anchor tile and ${step} columns of 3 tiles, total ${total} tiles`}
      >
        {/* Fixed gold anchor tile */}
        <rect x="20" y="42" width="28" height="28" rx="6" className="pat-tile-anchor" />
        <text x="34" y="60" className="pat-tile-text">+1</text>

        {/* n columns of 3 growing tiles */}
        {Array.from({ length: step }, (_, col) => {
          const x = 66 + col * 44;
          return (
            <g key={col}>
              <rect x={x} y="10" width="28" height="28" rx="6" className="pat-tile-grow" />
              <rect x={x} y="42" width="28" height="28" rx="6" className="pat-tile-grow" />
              <rect x={x} y="74" width="28" height="28" rx="6" className="pat-tile-grow" />
              <text x={x + 14} y="114" className="int-tick-label">n={col + 1}</text>
            </g>
          );
        })}
      </svg>

      <div className="int-eq-banner" aria-live="polite">
        <MathEquation value={`T_{${step}} = 3(${step}) + 1 = ${total}\\text{ tiles}`} display />
        <span className="int-badge is-accent">1 fixed anchor + {step} × 3 growing tiles</span>
      </div>

      <table className="pat-table" aria-label="Step position and tile count table">
        <thead>
          <tr>
            <th scope="row">Position (n)</th>
            {[1, 2, 3, 4, 5, 6].map((n) => (
              <th key={n} scope="col" className={n === step ? 'is-active' : undefined}>{n}</th>
            ))}
          </tr>
        </thead>
        <tbody>
          <tr>
            <th scope="row">Tiles (Tn)</th>
            {[1, 2, 3, 4, 5, 6].map((n) => (
              <td key={n} className={n === step ? 'is-active' : undefined}>{3 * n + 1}</td>
            ))}
          </tr>
        </tbody>
      </table>
    </div>
  );
}

function GeneralRuleTesterVisual() {
  const [d, setD] = useState(3);
  const [c, setC] = useState(1);
  const [target, setTarget] = useState(50);

  const solvedN = (target - c) / d;
  const validStep = Number.isInteger(solvedN) && solvedN >= 1;
  const cPart = c === 0 ? '' : c > 0 ? ` + ${c}` : ` - ${Math.abs(c)}`;
  const ruleTex = `T_n = ${d}n${cPart}`;
  const t20 = d * 20 + c;

  return (
    <div className="int-visual">
      <div className="int-slider-grid">
        <label className="int-slider-label" htmlFor="pat-d">
          <span>Constant difference (d)</span><strong>{d}</strong>
        </label>
        <input id="pat-d" className="int-slider" type="range" min={1} max={6} value={d} onChange={(e) => setD(Number(e.target.value))} />
        <label className="int-slider-label" htmlFor="pat-c">
          <span>Fixed adjustment (c)</span><strong>{c}</strong>
        </label>
        <input id="pat-c" className="int-slider" type="range" min={-4} max={8} value={c} onChange={(e) => setC(Number(e.target.value))} />
        <label className="int-slider-label" htmlFor="pat-target">
          <span>Test target term value</span><strong>{target}</strong>
        </label>
        <input id="pat-target" className="int-slider" type="range" min={10} max={70} value={target} onChange={(e) => setTarget(Number(e.target.value))} />
      </div>
      <div className="int-eq-banner" aria-live="polite">
        <MathEquation value={`${ruleTex} \\qquad \\Rightarrow \\qquad T_{20} = ${t20}`} display />
        <p className="int-step-focus">
          First 4 terms: {[1, 2, 3, 4].map((n) => d * n + c).join(', ')}
        </p>
        <span className={`int-badge ${validStep ? 'is-accent' : ''}`}>
          {validStep
            ? `Target ${target} IS valid: occurs at Step n = ${solvedN}`
            : `Target ${target} is impossible: n = ${solvedN.toFixed(2)} is not a whole step number`}
        </span>
      </div>
    </div>
  );
}

export function PatternDiscoveryVisual({ kind }: { kind: PatternVisualKind }) {
  if (kind === 'sequenceInspector') return <SequenceInspectorVisual />;
  if (kind === 'growingTiles') return <GrowingTileBuilderVisual />;
  return <GeneralRuleTesterVisual />;
}
