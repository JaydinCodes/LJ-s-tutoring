import { useState } from 'react';
import { MathEquation } from './LearnerMath';
import type { ExponentVisualKind } from './exponentsPathwayContent';

function ExponentGrowthVisual() {
  const [base, setBase] = useState(2);
  const [exp, setExp] = useState(4);
  const powerVal = base ** exp;
  const multVal = base * exp;
  const expanded = Array.from({ length: exp }, () => String(base)).join(' \\times ');

  return (
    <div className="int-visual">
      <div className="int-slider-grid">
        <label className="int-slider-label" htmlFor="exp-base">
          <span>Base (a)</span><strong>{base}</strong>
        </label>
        <input id="exp-base" className="int-slider" type="range" min={2} max={5} value={base} onChange={(e) => setBase(Number(e.target.value))} />
        <label className="int-slider-label" htmlFor="exp-power">
          <span>Exponent (n)</span><strong>{exp}</strong>
        </label>
        <input id="exp-power" className="int-slider" type="range" min={1} max={5} value={exp} onChange={(e) => setExp(Number(e.target.value))} />
      </div>
      <div className="int-compare-grid" aria-live="polite">
        <div className="int-compare-card">
          <span className="int-chip-label">Exponential growth</span>
          <MathEquation value={`${base}^${exp} = ${expanded} = ${powerVal}`} display />
        </div>
        <div className="int-compare-card">
          <span className="int-chip-label">Common trap (base × exp)</span>
          <MathEquation value={`${base} \\times ${exp} = ${multVal}`} display />
        </div>
      </div>
      <span className="int-badge is-accent">
        {powerVal === multVal
          ? 'Only matches here by coincidence — move n up to see powers pull away!'
          : `${base}^${exp} is ${powerVal} (${powerVal - multVal} larger than ${base} × ${exp})`}
      </span>
    </div>
  );
}

function ExponentLawsVisual() {
  const [law, setLaw] = useState<'mul' | 'div' | 'pow'>('mul');
  const [m, setM] = useState(4);
  const [n, setN] = useState(2);

  const exprTex =
    law === 'mul'
      ? `a^${m} \\times a^${n} = a^{${m}+${n}} = a^${m + n}`
      : law === 'div'
        ? `\\dfrac{a^${Math.max(m, n)}}{a^${Math.min(m, n)}} = a^{${Math.max(m, n)}-${Math.min(m, n)}} = a^${Math.abs(m - n)}`
        : `(a^${m})^${n} = a^{${m} \\times ${n}} = a^${m * n}`;

  const note =
    law === 'mul'
      ? 'Same base multiplied → add exponents.'
      : law === 'div'
        ? 'Same base divided → subtract exponents.'
        : 'Power raised to a power → multiply exponents.';

  return (
    <div className="int-visual">
      <div className="int-toggle-row" role="group" aria-label="Choose exponent law">
        <button type="button" aria-pressed={law === 'mul'} onClick={() => setLaw('mul')}>Multiply</button>
        <button type="button" aria-pressed={law === 'div'} onClick={() => setLaw('div')}>Divide</button>
        <button type="button" aria-pressed={law === 'pow'} onClick={() => setLaw('pow')}>Power of power</button>
      </div>
      <div className="int-slider-grid">
        <label className="int-slider-label" htmlFor="law-m">
          <span>First exponent (m)</span><strong>{m}</strong>
        </label>
        <input id="law-m" className="int-slider" type="range" min={1} max={5} value={m} onChange={(e) => setM(Number(e.target.value))} />
        <label className="int-slider-label" htmlFor="law-n">
          <span>Second exponent (n)</span><strong>{n}</strong>
        </label>
        <input id="law-n" className="int-slider" type="range" min={1} max={5} value={n} onChange={(e) => setN(Number(e.target.value))} />
      </div>
      <div className="int-eq-banner" aria-live="polite">
        <MathEquation value={exprTex} display />
        <span className="int-badge is-accent">{note}</span>
      </div>
    </div>
  );
}

const RUNGS = [3, 2, 1, 0, -1, -2, -3] as const;

function NegativeExponentLadderVisual() {
  const [base, setBase] = useState<2 | 3 | 10>(2);
  const [activeExp, setActiveExp] = useState<number>(-2);

  const rungTex = (e: number) => {
    if (e > 0) return `${base}^${e} = ${base ** e}`;
    if (e === 0) return `${base}^0 = 1`;
    return `${base}^{${e}} = \\dfrac{1}{${base}^{${Math.abs(e)}}} = \\dfrac{1}{${base ** Math.abs(e)}}`;
  };

  return (
    <div className="int-visual">
      <div className="int-toggle-row" role="group" aria-label="Choose base">
        {([2, 3, 10] as const).map((b) => (
          <button key={b} type="button" aria-pressed={base === b} onClick={() => setBase(b)}>Base {b}</button>
        ))}
      </div>
      <div className="int-toggle-row" role="group" aria-label="Step down the exponent ladder">
        {RUNGS.map((r) => (
          <button key={r} type="button" aria-pressed={activeExp === r} onClick={() => setActiveExp(r)}>
            {base}^{r < 0 ? `(${r})` : r}
          </button>
        ))}
      </div>
      <div className="int-eq-banner" aria-live="polite">
        <MathEquation value={rungTex(activeExp)} display />
        <span className="int-badge is-accent">
          {activeExp === 0
            ? `Dividing ${base} by ${base} gives 1.`
            : activeExp < 0
              ? `Each step down divides by ${base} — the value stays positive!`
              : `Each step down divides by ${base}.`}
        </span>
      </div>
    </div>
  );
}

const SCALES = [
  { label: 'Earth–Sun', coeff: '1.5', exp: 8, unit: 'km', standard: '150 000 000 km' },
  { label: 'SA power grid', coeff: '3.5', exp: 7, unit: 'kW', standard: '35 000 000 kW' },
  { label: 'Red blood cell', coeff: '7.5', exp: -6, unit: 'm', standard: '0.0000075 m' },
  { label: 'Virus width', coeff: '1.2', exp: -7, unit: 'm', standard: '0.00000012 m' },
] as const;

function ScientificNotationVisual() {
  const [idx, setIdx] = useState(2);
  const item = SCALES[idx];

  return (
    <div className="int-visual">
      <div className="int-toggle-row" role="group" aria-label="Choose a real scale">
        {SCALES.map((s, i) => (
          <button key={s.label} type="button" aria-pressed={idx === i} onClick={() => setIdx(i)}>
            {s.label}
          </button>
        ))}
      </div>
      <div className="int-eq-banner" aria-live="polite">
        <MathEquation value={`${item.coeff} \\times 10^{${item.exp}}\\text{ ${item.unit}}`} display />
        <p className="int-step-focus">Ordinary form: <strong>{item.standard}</strong></p>
        <span className="int-badge is-accent">
          {item.exp > 0 ? `Decimal shifts ${item.exp} places right (large value)` : `Decimal shifts ${Math.abs(item.exp)} places left (tiny value)`}
        </span>
      </div>
    </div>
  );
}

export function ExponentDiscoveryVisual({ kind }: { kind: ExponentVisualKind }) {
  if (kind === 'exponentGrowth') return <ExponentGrowthVisual />;
  if (kind === 'exponentLaws') return <ExponentLawsVisual />;
  if (kind === 'negativeLadder') return <NegativeExponentLadderVisual />;
  return <ScientificNotationVisual />;
}
