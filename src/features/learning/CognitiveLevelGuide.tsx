import { useState } from 'react';
import { MathText } from './LearnerMath';
import {
  CAPS_COGNITIVE_LEVELS,
  getTopicCognitiveGuide,
  projectCapsPaperMark,
  type CognitiveLevel,
  type LevelEvidence,
  type SelfCheckReadiness,
} from './grade9CognitiveLevels';
import { Grade9TopicDiagram } from './Grade9TopicDiagrams';
import type { MoodleLevelGuide } from './useGrade9StudyNotes';
import guideStyles from './cognitive-level-guide.css?inline';

type MoodleGuideState =
  | null
  | { state: 'loading' }
  | { state: 'unlinked' }
  | { state: 'error'; retry: () => void }
  | { state: 'ready'; guides: readonly MoodleLevelGuide[] };

export type CognitiveLevelGuideProps = {
  topicCode: string;
  initialLevel?: CognitiveLevel;
  recordedEvidence?: Partial<Record<CognitiveLevel, LevelEvidence>>;
  moodleState?: MoodleGuideState;
};

const readinessChoices: ReadonlyArray<{ value: SelfCheckReadiness; label: string }> = [
  { value: 'not_yet', label: 'Not tried' },
  { value: 'practising', label: 'Practising' },
  { value: 'ready', label: 'Can solve' },
];

export function CognitiveLevelGuide({
  topicCode,
  initialLevel = 1,
  recordedEvidence,
  moodleState = null,
}: CognitiveLevelGuideProps) {
  const [selectedLevel, setSelectedLevel] = useState<CognitiveLevel>(initialLevel);
  const [revealedSteps, setRevealedSteps] = useState<number>(1);
  const [selfChecks, setSelfChecks] = useState<Partial<Record<CognitiveLevel, SelfCheckReadiness>>>({});

  const topic = getTopicCognitiveGuide(topicCode);
  if (!topic) return null;

  const levelSpec = CAPS_COGNITIVE_LEVELS[selectedLevel - 1];
  const walkthrough = topic.levels[selectedLevel];
  const allRevealed = revealedSteps >= walkthrough.thinkingSteps.length;

  const combinedEvidence: Partial<Record<CognitiveLevel, LevelEvidence>> = {};
  for (const spec of CAPS_COGNITIVE_LEVELS) {
    const recorded = recordedEvidence?.[spec.level];
    if (recorded) {
      combinedEvidence[spec.level] = recorded;
    } else if (selfChecks[spec.level]) {
      combinedEvidence[spec.level] = { kind: 'self_check', readiness: selfChecks[spec.level]! };
    }
  }
  const projection = projectCapsPaperMark(combinedEvidence);

  const matchingMoodleGuides =
    moodleState?.state === 'ready'
      ? moodleState.guides.filter(item => item.topicCode === topicCode && item.level === selectedLevel)
      : [];

  function selectLevel(next: CognitiveLevel) {
    setSelectedLevel(next);
    setRevealedSteps(1);
  }

  return (
    <section className="clg-root" aria-label={`${topic.title} Level 1 to 4 thinking guide`}>
      <style>{guideStyles}</style>
      <div className="clg-header">
        <p className="learning-eyebrow">CAPS Cognitive Levels · Level 1 to Level 4</p>
        <h3>How to think through {topic.title.toLowerCase()} questions</h3>
        <p className="learning-muted">
          A South African Grade 9 exam paper mixes four thinking levels: 25% Knowledge, 45% Routine Procedures, 20% Complex Procedures and 10% Problem-Solving.
        </p>
      </div>

      <div className="clg-weight-bar" aria-hidden="true">
        {CAPS_COGNITIVE_LEVELS.map(item => (
          <span
            key={item.level}
            data-active={selectedLevel === item.level}
            data-ready={selfChecks[item.level] === 'ready' || recordedEvidence?.[item.level]?.kind === 'recorded'}
          />
        ))}
      </div>

      <div className="clg-tabs" role="group" aria-label="Choose cognitive level">
        {CAPS_COGNITIVE_LEVELS.map(item => (
          <button
            key={item.level}
            type="button"
            aria-pressed={selectedLevel === item.level}
            onClick={() => selectLevel(item.level)}
          >
            <strong>Level {item.level} · {item.shortName}</strong>
            <small>{item.paperWeight}% of exam paper</small>
          </button>
        ))}
      </div>

      <div className="clg-panel">
        <div className="clg-meta">
          <span><strong>Focus:</strong> {levelSpec.name} ({levelSpec.paperWeight}%)</span>
          <span><strong>Where you build it:</strong> {levelSpec.lessonStageLink}</span>
        </div>
        <p className="learning-muted">{levelSpec.capsSummary}</p>

        <h4>Your thinking process for a Level {selectedLevel} question</h4>
        <ol className="clg-checklist" aria-label={`Level ${selectedLevel} thinking process`}>
          {levelSpec.thinkingProcess.map((stepText, idx) => (
            <li key={idx}>
              <span aria-hidden="true">{idx + 1}</span>
              <div>{stepText}</div>
            </li>
          ))}
        </ol>

        {topic.diagramId && (
          <div>
            <h4>Visual diagram</h4>
            <Grade9TopicDiagram diagramId={topic.diagramId} />
          </div>
        )}

        <div className="clg-example">
          <p className="learning-eyebrow">Level {selectedLevel} example · {topic.title}</p>
          <p className="clg-example-prompt"><MathText value={walkthrough.prompt} /></p>

          <ol className="clg-checklist" aria-label={`Worked Level ${selectedLevel} thinking steps`}>
            {walkthrough.thinkingSteps.slice(0, revealedSteps).map((stepText, idx) => (
              <li key={`${selectedLevel}-${idx}`}>
                <span aria-hidden="true">{idx + 1}</span>
                <div><MathText value={stepText} /></div>
              </li>
            ))}
          </ol>

          <div className="clg-actions">
            {!allRevealed ? (
              <button
                type="button"
                className="learning-secondary"
                onClick={() => setRevealedSteps(count => Math.min(count + 1, walkthrough.thinkingSteps.length))}
              >
                Show next thinking step ({revealedSteps}/{walkthrough.thinkingSteps.length})
              </button>
            ) : (
              <button
                type="button"
                className="learning-text-link"
                onClick={() => setRevealedSteps(1)}
              >
                Restart steps
              </button>
            )}
            {selectedLevel < 4 && (
              <button
                type="button"
                className="learning-text-link"
                onClick={() => selectLevel((selectedLevel + 1) as CognitiveLevel)}
              >
                Try Level {selectedLevel + 1} thinking →
              </button>
            )}
          </div>

          {allRevealed && (
            <div className="clg-answer" role="status">
              <strong>Answer</strong>
              <div><MathText value={walkthrough.answer} /></div>
              <p className="clg-why"><strong>Why this is Level {selectedLevel}:</strong> {walkthrough.whyThisLevel}</p>
            </div>
          )}

          {moodleState?.state === 'loading' && <p role="status" className="learning-muted">Loading Moodle course level check…</p>}
          {moodleState?.state === 'error' && (
            <p role="alert" className="learning-muted">
              Moodle course level checks are unavailable.{' '}
              <button type="button" className="learning-text-link" onClick={moodleState.retry}>Try again</button>
            </p>
          )}
          {matchingMoodleGuides.map(entry => (
            <aside key={`${entry.subtopic}-${entry.level}`} className="clg-moodle-note">
              <strong>From your Moodle course (Level {entry.level})</strong>
              <span>{entry.prompt}</span>
            </aside>
          ))}
        </div>
      </div>

      <div className="clg-projection" aria-label="Projected CAPS exam paper readiness">
        <h4>Paper readiness &amp; projected mark guide</h4>
        <p className="learning-muted">
          Mark which levels you can solve independently to see how much of a typical CAPS paper you cover.
        </p>

        <div className="clg-readiness-grid">
          {CAPS_COGNITIVE_LEVELS.map(spec => {
            const current = selfChecks[spec.level] ?? 'not_yet';
            return (
              <div key={spec.level} className="clg-readiness-row">
                <span>
                  <strong>Level {spec.level} · {spec.shortName}</strong>
                  <small>{spec.paperWeight}% of exam paper</small>
                </span>
                <div className="clg-readiness-buttons" role="group" aria-label={`Readiness for Level ${spec.level} ${spec.name}`}>
                  {readinessChoices.map(choice => (
                    <button
                      key={choice.value}
                      type="button"
                      aria-pressed={current === choice.value}
                      onClick={() => setSelfChecks(prev => ({ ...prev, [spec.level]: choice.value }))}
                    >
                      {choice.label}
                    </button>
                  ))}
                </div>
              </div>
            );
          })}
        </div>

        <div className="clg-projection-summary" aria-live="polite" role="status">
          {projection.state === 'projected' ? (
            <>
              <span className="clg-projection-band">
                Projected CAPS paper band: {projection.projectedLow}%–{projection.projectedHigh}% ({projection.coveredPaperWeight}% of paper evidenced)
              </span>
              <p>{projection.summary}</p>
            </>
          ) : (
            <p>{projection.summary}</p>
          )}
          <p className="clg-disclaimer">{projection.disclaimer}</p>
        </div>
      </div>
    </section>
  );
}

export function ApplyLevelScaffold({ topicCode }: { topicCode: string }) {
  const [openGuide, setOpenGuide] = useState(false);
  const level3 = CAPS_COGNITIVE_LEVELS[2];
  const level4 = CAPS_COGNITIVE_LEVELS[3];

  return (
    <section className="clg-apply-scaffold" aria-label="Level 3 and Level 4 Apply thinking guide">
      <style>{guideStyles}</style>
      <p className="clg-apply-badge">Apply targets Level 3 (Complex · 20%) &amp; Level 4 (Problem-Solving · 10%)</p>
      <p className="learning-muted">
        Levels 1 and 2 build your foundation (70% of a CAPS paper). Use this thinking process here to unlock the top 30%:
      </p>
      <ol className="clg-checklist" aria-label="Apply Level 3 and 4 thinking checklist">
        <li><span aria-hidden="true">1</span><div><strong>Unpack &amp; link (Level 3):</strong> {level3.thinkingProcess[0]}</div></li>
        <li><span aria-hidden="true">2</span><div><strong>Choose your method (Level 3):</strong> {level3.thinkingProcess[1]}</div></li>
        <li><span aria-hidden="true">3</span><div><strong>Test constraints &amp; claims (Level 4):</strong> {level4.thinkingProcess[2]}</div></li>
        <li><span aria-hidden="true">4</span><div><strong>Justify your answer (Level 4):</strong> {level4.thinkingProcess[3]}</div></li>
      </ol>
      <details
        className="clg-apply-details"
        open={openGuide || undefined}
        onToggle={event => setOpenGuide(event.currentTarget.open)}
      >
        <summary>Compare all 4 levels (Level 1–4) &amp; check projected CAPS mark</summary>
        {openGuide && <CognitiveLevelGuide topicCode={topicCode} initialLevel={3} />}
      </details>
    </section>
  );
}
