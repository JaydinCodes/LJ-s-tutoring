import { type ReactNode } from 'react';
import { MathEquation, MathText } from './LearnerMath';
import type { ConceptTeaching, LessonInstructionBlock, NotationEntry, TransferActivity } from './lessonInstruction';

function Notation({ entries }: { entries: readonly NotationEntry[] }) {
  return <dl className="int-notation">
    {entries.map(({ term, meaning }) => (
      <div key={term}>
        <dt><MathText value={term} /></dt>
        <dd><MathText value={meaning} /></dd>
      </div>
    ))}
  </dl>;
}

export function LessonDiscover({ blocks, formula, renderIllustration }: {
  blocks: readonly LessonInstructionBlock[];
  formula: string;
  renderIllustration: () => ReactNode;
}) {
  return blocks.map((block, index) => {
    switch (block.kind) {
      case 'concept':
        return <section className="int-instruction" key={index}>
          <h3>{block.title}</h3>
          <p><MathText value={block.body} /></p>
        </section>;
      case 'prerequisite':
        return <section className="int-instruction" key={index}>
          <h3>Before you start</h3>
          <p><MathText value={block.prompt} /></p>
          <details className="int-disclosure">
            <summary>Check the prerequisite</summary>
            <p><MathText value={block.explanation} /></p>
          </details>
        </section>;
      case 'notation':
        return <section className="int-instruction" key={index}>
          <h3>{block.title}</h3>
          <Notation entries={block.entries} />
        </section>;
      case 'formula':
        return <section className="int-instruction" key={index}>
          <h3>Read the formula</h3>
          <div className="int-math-box"><MathEquation value={formula} display /></div>
          <Notation entries={block.symbols} />
          <p><strong>When it works</strong> <MathText value={block.conditions} /></p>
          {block.units && <p><strong>Units</strong> <MathText value={block.units} /></p>}
        </section>;
      case 'illustration':
        return <section className="int-instruction" key={index}>
          <h3>Explore the pattern</h3>
          <p><MathText value={block.prompt} /></p>
          {renderIllustration()}
        </section>;
      case 'misconception':
        return <section className="int-instruction" key={index}>
          <h3>{block.title}</h3>
          <ul className="int-reasons">
            <li><MathText value={block.example} /></li>
            <li><MathText value={block.counterexample} /></li>
          </ul>
        </section>;
    }
  });
}

export function UnscoredCheck({ prompt, hint, solution }: {
  prompt: string;
  hint?: string;
  solution: string;
}) {
  return <div className="int-check">
    <p><MathText value={prompt} /></p>
    {hint && <details className="int-disclosure">
      <summary>Show a hint</summary>
      <p><MathText value={hint} /></p>
    </details>}
    <details className="int-disclosure">
      <summary>Compare your working</summary>
      <p><MathText value={solution} /></p>
    </details>
  </div>;
}

export function LessonTransfer({ activity, summary }: {
  activity: TransferActivity;
  summary?: readonly string[];
}) {
  return <>
    <section className="int-instruction">
      <h3>{activity.title}</h3>
      <p><MathText value={activity.scenario} /></p>
      <ol className="int-reasons">
        {activity.tasks.map((task) => <li key={task}><MathText value={task} /></li>)}
      </ol>
      <p className="learning-muted">Write or explain your reasoning before opening the comparison. This check is unscored.</p>
      <details className="int-disclosure">
        <summary>Compare your reasoning</summary>
        <ul className="int-reasons">
          {activity.reasoning.map((reason) => <li key={reason}><MathText value={reason} /></li>)}
        </ul>
      </details>
    </section>
    {summary?.length ? <section className="int-instruction">
      <h3>What to remember</h3>
      <ul className="int-reasons">
        {summary.map((point) => <li key={point}><MathText value={point} /></li>)}
      </ul>
    </section> : null}
  </>;
}

export function ConceptTeachingNotes({ teaching, formula }: {
  teaching: ConceptTeaching;
  formula: string;
}) {
  return <>
    <section className="int-instruction">
      <h3>Why it works</h3>
      <p><MathText value={teaching.reasoning} /></p>
    </section>
    <details className="int-instruction int-disclosure">
      <summary>Read the notation and check the conditions</summary>
      <div className="int-math-box"><MathEquation value={formula} display /></div>
      <p><MathText value={teaching.notation} /></p>
      <p><MathText value={teaching.conditions} /></p>
    </details>
    <section className="int-instruction">
      <h3>A common mistake</h3>
      <p><MathText value={teaching.misconception} /></p>
    </section>
  </>;
}
