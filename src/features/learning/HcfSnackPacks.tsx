import { useState } from 'react';
import { MathEquation } from './LearnerMath';
import { highestCommonFactor } from './wholeNumbersStudioMath';

function items(fruit: number, juice: number) {
  return `${fruit} ${fruit === 1 ? 'naartjie' : 'naartjies'} and ${juice} ${juice === 1 ? 'juice box' : 'juice boxes'}`;
}

function PackContents({ amount, item }: { amount: number; item: 'fruit' | 'juice' }) {
  return <div className="hcf-quantity">
    <span>{amount} {item === 'fruit' ? amount === 1 ? 'naartjie' : 'naartjies' : amount === 1 ? 'juice box' : 'juice boxes'}</span>
    <div className="hcf-items" aria-hidden="true">
      {Array.from({ length: amount }, (_, i) => <i key={i} className={item} />)}
    </div>
  </div>;
}

export function HcfDiscovery({ packs, onChange }: { packs: number; onChange: (value: number) => void }) {
  const works = 24 % packs === 0 && 36 % packs === 0;
  return <div className="wn-explorer hcf-discovery">
    <div className="wn-choices" role="group" aria-label="Try a pack count">
      {[5, 6, 8].map(count => <button key={count} type="button" aria-pressed={packs === count} onClick={() => onChange(count)}>{count} packs</button>)}
    </div>
    <div>
      <label className="wn-slider-label" htmlFor="hcf-packs">Number of identical packs <strong>{packs}</strong></label>
      <input id="hcf-packs" className="wn-slider" type="range" min="1" max="24" value={packs} onChange={event => onChange(Number(event.target.value))} />
    </div>
    <div className="hcf-sample" aria-hidden="true">
      <h4>Inside each pack</h4>
      <PackContents amount={Math.floor(24 / packs)} item="fruit" />
      <PackContents amount={Math.floor(36 / packs)} item="juice" />
    </div>
    <div aria-live="polite" aria-atomic="true">
      <p className="sr-only">Each pack gets {items(Math.floor(24 / packs), Math.floor(36 / packs))}.</p>
      <p>Left over: {items(24 % packs, 36 % packs)}.</p>
      <p className="wn-result">{works ? packs === 12 ? '12 works and is the greatest possible number of packs.' : `${packs} works. Can you find a greater number that also works?` : 'This count leaves some items out. Try a factor of both totals.'}</p>
      {works && packs < 12 && <p>A common factor works for both totals. The highest common factor is the largest one that works.</p>}
    </div>
  </div>;
}

const treeSteps = [
  'Start with 24 and 36. Both totals must divide by the number of packs.',
  'Split 24 into 4 × 6, and 36 into 6 × 6. Other valid first splits are possible.',
  'Split each branch into primes. 24 = 2 × 2 × 2 × 3 and 36 = 2 × 3 × 2 × 3.',
  'Match the shared primes by count. Each tree has two 2s and one 3 in common. Multiply them to find the HCF.',
  '12 packs use everything. 24 ÷ 12 = 2 naartjies and 36 ÷ 12 = 3 juice boxes per pack.',
];

function FactorTree({ root, step }: { root: 24 | 36; step: number }) {
  const branches = root === 24 ? [4, 6] : [6, 6];
  const leaves = root === 24 ? [2, 2, 2, 3] : [2, 3, 2, 3];
  const extra = root === 24 ? 2 : 3;
  const shared = leaves.filter((_, i) => i !== extra);
  const description = [
    String(root),
    step >= 1 && branches.join(' times '),
    step >= 2 && leaves.join(' times '),
    step >= 3 && 'Shared prime factors ' + shared.join(', '),
  ].filter(Boolean).join('. ');

  return <figure className="hcf-tree">
    <svg viewBox="0 0 192 164" role="img" aria-label={description}>
      {step >= 1 && <path d="M96 23 L48 81 M96 23 L144 81" />}
      {step >= 2 && <path d="M48 81 L24 140 M48 81 L72 140 M144 81 L120 140 M144 81 L168 140" />}
      <g className="hcf-root"><circle cx="96" cy="23" r="21" /><text x="96" y="23">{root}</text></g>
      {step >= 1 && branches.map((n, i) => <g key={'branch' + i} transform={`translate(${48 + i * 96} 81)`}>
        <circle r="18" /><text>{n}</text>
      </g>)}
      {step >= 2 && leaves.map((n, i) => <g key={'prime' + i} transform={`translate(${24 + i * 48} 140)`} className={step >= 3 && i !== extra ? 'hcf-match' : undefined}>
        <circle r="17" /><text>{n}</text>
      </g>)}
    </svg>
    {step >= 2 && <figcaption><MathEquation value={root === 24 ? '24 = 2^3 \\times 3' : '36 = 2^2 \\times 3^2'} /></figcaption>}
  </figure>;
}

export function HcfFactorTrees() {
  const [step, setStep] = useState(0);
  return <section className="wn-explorer" aria-labelledby="hcf-tree-title">
    <h3 id="hcf-tree-title">Build the factor trees</h3>
    <div className="hcf-trees">
      <FactorTree root={24} step={step} />
      <FactorTree root={36} step={step} />
    </div>
    <p aria-live="polite" aria-atomic="true">Step {step + 1} of {treeSteps.length}: {treeSteps[step]}</p>
    {step >= 3 && <p className="wn-result">Shared: 2 × 2 × 3 = 12</p>}
    <div className="wn-choices">
      <button type="button" disabled={step === 0} onClick={() => setStep(step - 1)}>Previous</button>
      <button type="button" disabled={step === treeSteps.length - 1} onClick={() => setStep(step + 1)}>Next</button>
      <button type="button" onClick={() => setStep(0)}>Restart</button>
    </div>
  </section>;
}

function packFeedback(count: number) {
  if (!Number.isInteger(count) || count < 1) return 'Enter a positive whole number.';
  if (count === highestCommonFactor(18, 30)) return 'Correct: 6 packs each contain 3 naartjies and 5 juice boxes.';
  if (18 % count === 0 && 30 % count === 0) {
    return `Both totals must divide evenly. ${count} works, but a larger common factor also works. Try a multiple of ${count}.`;
  }
  return `With ${count} packs you have ${items(18 % count, 30 % count)} left over. Find a number that divides both totals.`;
}

export function HcfPractice({ answer, onChange }: { answer: string; onChange: (value: string) => void }) {
  const [feedback, setFeedback] = useState('');
  return <section className="wn-self-check">
    <h3>Try another pack problem</h3>
    <p>There are 18 naartjies and 30 juice boxes. What is the greatest number of identical packs that uses everything?</p>
    <label htmlFor="hcf-answer">Greatest number of packs</label>
    <input id="hcf-answer" type="number" inputMode="numeric" min="1" step="1" value={answer} onChange={event => { onChange(event.target.value); setFeedback(''); }} />
    <button type="button" className="learning-secondary" onClick={() => setFeedback(packFeedback(Number(answer)))}>Check answer</button>
    {feedback && <p role="status">{feedback}</p>}
    <details><summary>Show a hint</summary><p>List the factors of 18, then check which also divide 30.</p></details>
  </section>;
}

export function HcfApply({ explanation, onChange }: { explanation: string; onChange: (value: string) => void }) {
  return <section className="wn-self-check">
    <h3>Explain a claim</h3>
    <p>A friend says six identical packs can use all 24 naartjies and 40 juice boxes. Does the claim work? Find the greatest number of packs and what goes in each. Explain how you know.</p>
    <label htmlFor="hcf-explanation">Your explanation (not automatically marked or saved)</label>
    <textarea id="hcf-explanation" rows={4} value={explanation} onChange={event => onChange(event.target.value)} />
    <details><summary>Show the model solution</summary><p>Six does not work: 40 ÷ 6 leaves 4 juice boxes. The HCF of 24 and 40 is 8, so make 8 packs with 3 naartjies and 5 juice boxes in each.</p></details>
  </section>;
}
