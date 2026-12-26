import { useEffect, useRef, useState, type KeyboardEvent, type ReactNode } from 'react';
import { ArrowLeft, ArrowRight, BookOpen, CheckCircle2, CircleHelp, ExternalLink, GraduationCap, Lightbulb, MessageCircle, Route, Search, Target, TrendingUp } from 'lucide-react';
import { buildSubjectRequirementOverview, type ApsSummary, type ImprovementAction, type ProgrammeEligibility, type SubjectEvidence } from './careerPathway';
import { EligibilityBadge, ImprovementActionRow } from './StudentPathwayBuilderComponents';
import { CareerSchoolSubjects, CareerTrainingOptions } from './CareerTrainingPathway';
import type { CareerSummary } from './studentCareersRepository';



type FuturePathwayProps = {
  career: CareerSummary;
  grade?: string;
  eligibility: ProgrammeEligibility[];
  aps: ApsSummary;
  targetAps: number | null;
  targetBusy: boolean;
  relevantSubjects: SubjectEvidence[];
  improvementActions: ImprovementAction[];
  onTargetChange: (value: number | null) => void;
  onAskOdie: (prompt?: string) => void;
};

const stages = [
  { id: 'overview', title: 'Career overview', icon: Search },
  { id: 'subjects', title: 'Subjects that matter', icon: BookOpen },
  { id: 'routes', title: 'Study routes', icon: Route },
  { id: 'requirements', title: 'Entry requirements', icon: GraduationCap },
  { id: 'next', title: 'Next steps', icon: Target },
] as const;

export function StudentFuturePathway(props: FuturePathwayProps) {
  const [activeStage, setActiveStage] = useState<(typeof stages)[number]['id']>('overview');
  const stageToRevealRef = useRef<(typeof stages)[number]['id'] | null>(null);
  const { career } = props;
  const activeStageIndex = stages.findIndex((stage) => stage.id === activeStage);
  const gradeNumber = Number(props.grade?.match(/\d{1,2}/)?.[0] ?? Number.NaN);
  const recommendedStage = gradeNumber !== 12 ? 'subjects' : props.eligibility.length ? 'requirements' : 'routes';

  function selectStage(index: number, reveal = false) {
    const stage = stages[index];
    if (!stage) return;
    if (reveal) stageToRevealRef.current = stage.id;
    setActiveStage(stage.id);
  }

  useEffect(() => {
    if (stageToRevealRef.current !== activeStage) return;
    stageToRevealRef.current = null;
    const panel = document.getElementById(`pathway-${activeStage}-panel`);
    if (!panel) return;
    panel.focus({ preventScroll: true });
    panel.scrollIntoView({
      behavior: window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth',
      block: 'start',
    });
  }, [activeStage]);

  function handleStageKeyDown(event: KeyboardEvent<HTMLButtonElement>, index: number) {
    const keyToIndex: Partial<Record<string, number>> = {
      ArrowLeft: (index - 1 + stages.length) % stages.length,
      ArrowRight: (index + 1) % stages.length,
      Home: 0,
      End: stages.length - 1,
    };
    const nextIndex = keyToIndex[event.key];
    if (nextIndex == null) return;
    event.preventDefault();
    selectStage(nextIndex);
    document.getElementById(`pathway-${stages[nextIndex].id}-tab`)?.focus();
  }

  return <>
    <div className="discovery-line discovery-head">
      <div><small>My Future Plan</small><h2>{career.title}</h2></div>
      <button className="discovery-primary" data-testid="pathway-primary-action" onClick={() => selectStage(stages.findIndex((stage) => stage.id === recommendedStage), true)} type="button">{recommendedStage === 'requirements' ? 'Review entry requirements' : recommendedStage === 'routes' ? 'Explore study routes' : 'Start with subjects'} <ArrowRight aria-hidden="true" /></button>
    </div>
    <nav aria-label="Your career pathway">
      <ol role="tablist" aria-label="Future pathway sections">
        {stages.map((stage, index) => (
          <li key={stage.id} role="presentation">
            <button aria-controls={`pathway-${stage.id}-panel`} aria-selected={activeStage === stage.id}
              id={`pathway-${stage.id}-tab`} onClick={() => selectStage(index)}
              onKeyDown={event => handleStageKeyDown(event, index)} role="tab"
              tabIndex={activeStage === stage.id ? 0 : -1} type="button">
              {stage.title}
            </button>
          </li>
        ))}
      </ol>
    </nav>
    <div className="discovery-panels">
      <PathwaySection active={activeStage === 'overview'} id="overview" title="Career overview" icon={Search}><CareerOverview career={career} onAskOdie={props.onAskOdie} /></PathwaySection>
      <PathwaySection active={activeStage === 'subjects'} id="subjects" title="Subjects that matter" icon={BookOpen}><SubjectsSection career={career} eligibility={props.eligibility} evidence={props.relevantSubjects} /></PathwaySection>
      <PathwaySection active={activeStage === 'routes'} id="routes" title="Study routes" icon={Route}><StudyRoutes career={career} eligibility={props.eligibility} /></PathwaySection>
      <PathwaySection active={activeStage === 'requirements'} id="requirements" title="Entry requirements" icon={GraduationCap}><EntryRequirements {...props} /></PathwaySection>
      <PathwaySection active={activeStage === 'next'} id="next" title="Next steps" icon={Target}><NextSteps actions={props.improvementActions} career={career} onAskOdie={props.onAskOdie} /></PathwaySection>
      <div className="discovery-line discovery-block">
        <button disabled={activeStageIndex === 0} onClick={() => selectStage(activeStageIndex - 1, true)} type="button"><ArrowLeft aria-hidden="true" />Previous</button>
        <p aria-live="polite">Section {activeStageIndex + 1} of {stages.length}</p>
        <button disabled={activeStageIndex === stages.length - 1} onClick={() => selectStage(activeStageIndex + 1, true)} type="button">Next<ArrowRight aria-hidden="true" /></button>
      </div>
    </div>
  </>;
}

function PathwaySection({ active, id, title, icon: Icon, children }: { active: boolean; id: string; title: string; icon: typeof Search; children: ReactNode }) {
  return <section aria-labelledby={`pathway-${id}-tab`} hidden={!active} id={`pathway-${id}-panel`} role="tabpanel" tabIndex={0}>
    <h2><Icon aria-hidden="true" />{title}</h2>
    {children}
  </section>;
}

function CareerOverview({ career, onAskOdie }: { career: CareerSummary; onAskOdie: (prompt?: string) => void }) {
  return <div className="discovery-layout">
    <div>
      <p>{career.description ?? 'The catalogue does not yet include a detailed overview for this career.'}</p>
      {career.pathCategories?.length ? <strong>{career.pathCategories.join(' · ')}</strong> : null}
    </div>
    <aside>
      <h3>Curious about the work?</h3>
      <p>Review Odie’s question before sending it.</p>
      <button type="button" onClick={() => onAskOdie(`What does a typical day look like for a ${career.title}?`)}>
        <MessageCircle aria-hidden="true" />Ask Odie
      </button>
    </aside>
  </div>;
}

function SubjectsSection({ career, eligibility, evidence }: { career: CareerSummary; eligibility: ProgrammeEligibility[]; evidence: SubjectEvidence[] }) {
  const overviews = buildSubjectRequirementOverview(eligibility, evidence);
  return <>
    <CareerSchoolSubjects careerId={career.id} />
    <p>Each programme sets its own subject requirements. Check Entry requirements for the exact marks.</p>
    {overviews.length ? overviews.map(item => {
    const institutionCount = new Set(item.programmeRequirements.map((requirement) => requirement.institutionName)).size;
    const programmeCount = item.programmeRequirements.length;
    const hasDifferentThresholds = new Set(item.programmeRequirements.map((requirement) => requirement.minimumPercentage)).size > 1;
    const evidenceSummary = item.availableEvidence.filter((result) => result.score != null).map((result) => `${result.subject}: ${Math.round(Number(result.score))}%`).join(' · ');
      return <article className="discovery-block" key={item.key}>
        <h3>{item.label}</h3>
        {item.acceptedSubjects.length > 1 && <p>A programme may accept {item.acceptedSubjects.join(' or ')}.</p>}
        <p>Listed by {programmeCount} programme{programmeCount === 1 ? '' : 's'} across {institutionCount} institution{institutionCount === 1 ? '' : 's'}.
          {hasDifferentThresholds && ' Minimum marks vary by programme.'}</p>
        <p>{evidenceSummary || 'No released marks for these subjects yet.'}</p>
      </article>;
    }) : <p>Check the subject requirements directly with each institution. These programme listings do not include them.</p>}
  </>;
}

function StudyRoutes({ career, eligibility }: { career: CareerSummary; eligibility: ProgrammeEligibility[] }) {
  return <div className="discovery-layout">
    <div>
      <p>These are some of the ways into the field. Check the full list with your chosen institution.</p>
      <ul>{career.educationRoutes?.map(route => <li key={route}><BookOpen aria-hidden="true" />{route}</li>)}</ul>
      <CareerTrainingOptions careerId={career.id} />
    </div>
    {eligibility.length > 0 && <aside><h3>Where could I study?</h3>
      {eligibility.map(({ programme }) => <article key={programme.id} className="discovery-block">
        <small>{programme.qualificationType}</small><h4>{programme.programmeName}</h4><p>{programme.institutionName}</p>
      </article>)}
    </aside>}
  </div>;
}

function EntryRequirements({ aps, targetAps, targetBusy, eligibility, onTargetChange }: FuturePathwayProps) {
  const [targetDraft, setTargetDraft] = useState(targetAps == null ? '' : String(targetAps));
  const [showAllProgrammes, setShowAllProgrammes] = useState(false);
  const visibleEligibility = showAllProgrammes ? eligibility : eligibility.slice(0, 4);
  useEffect(() => setTargetDraft(targetAps == null ? '' : String(targetAps)), [targetAps]);
  return <>
    <div className="discovery-metrics">
      <Metric label="Guidance APS" value={aps.current == null ? 'Not ready' : String(aps.current)}
        detail={aps.current == null ? `${aps.missingCount} more released result${aps.missingCount === 1 ? '' : 's'} needed.` : 'Based on six released subjects.'} />
      <div>
        <label htmlFor="future-pathway-target">Target APS</label>
        <input id="future-pathway-target" inputMode="numeric" max={60} min={0} onBlur={() => {
          const value = targetDraft ? Number(targetDraft) : null;
          if (value !== targetAps) onTargetChange(value);
        }} onChange={event => setTargetDraft(event.target.value)} placeholder="Set target" type="number" value={targetDraft} />
        <small>{targetBusy ? 'Saving…' : 'Optional personal target'}</small>
      </div>
      <Metric label="Evidence status" value={aps.enoughResults ? 'Available' : 'Incomplete'} detail="Missing results are never counted as failed subjects." />
    </div>
    <details>
      <summary>How the guidance APS is calculated</summary>
      <p>The six strongest distinct released subject averages are converted to 1–7 points. Life Orientation and missing marks are excluded. Institutions may use different methods.</p>
    </details>
    <h3>Could I meet the requirements?</h3>
    <p>Use this comparison as a guide. Only the institution can confirm admission.</p>
    {eligibility.length ? <>
      {visibleEligibility.map(result => <ProgrammeCard key={result.programme.id} result={result} />)}
      {eligibility.length > 4 && <button onClick={() => setShowAllProgrammes(current => !current)} type="button">
        {showAllProgrammes ? 'Show fewer programmes' : `Show all ${eligibility.length} programmes`}
      </button>}
    </> : <p>No matching programmes are stored in the current catalogue.</p>}
    <p><CircleHelp aria-hidden="true" /> Requirements may change. Check each programme with the institution.</p>
  </>;
}

function Metric({ label, value, detail }: { label: string; value: string; detail: string }) {
  return <div><span>{label}</span><strong>{value}</strong><small>{detail}</small></div>;
}

function ProgrammeCard({ result }: { result: ProgrammeEligibility }) {
  const listedAps = result.programme.requirements?.minimumAps;
  return <details>
    <summary>
      <div className="discovery-line">
        <div><small>{result.programme.institutionName}</small><h4>{result.programme.programmeName}</h4>
          <p>{result.programme.qualificationType} · Listed APS {listedAps ?? 'not recorded'}</p></div>
        <EligibilityBadge result={result} />
      </div>
      <span>View programme details</span><span>Hide programme details</span>
    </summary>
    <p>{result.apsComparison}</p>
    <p>{result.explanation}</p>
    <h4>Listed subject requirements</h4>
    {result.requirements.length ? result.requirements.map(requirement =>
      <p key={`${result.programme.id}-${requirement.label}`}>{requirement.label} · {requirement.minimumPercentage}% minimum
        {requirement.acceptedSubjects.length > 1 && ` (one of ${requirement.acceptedSubjects.join(' or ')})`}</p>)
      : <p>No subject requirements are recorded here. Check with the institution.</p>}
    <h4>Information to check</h4>
    {result.gaps.length ? <ul>{result.gaps.map(gap => <li key={gap}>{gap}</li>)}</ul>
      : <p>No gap was identified from the available evidence. Admission is still not guaranteed.</p>}
    <p>Catalogue confidence is {result.programme.requirementConfidence ?? 'not recorded'}. The last update date is unavailable.</p>
    {result.programme.sourceUrl ?
      <a href={result.programme.sourceUrl} rel="noreferrer" target="_blank">Verify on the official institution page <ExternalLink aria-hidden="true" /></a>
      : <p>No official verification link is available yet.</p>}
  </details>;
}

function NextSteps({ actions, career, onAskOdie }: { actions: ImprovementAction[]; career: CareerSummary; onAskOdie: (prompt?: string) => void }) {
  return <div className="discovery-layout">
    <div>
      <p>These steps reflect your available results and the programme requirements.</p>
      {actions.length ? actions.map(action => <ImprovementActionRow item={action} key={action.id} />) : (
        <p><CheckCircle2 aria-hidden="true" /> No suggested actions yet. Check a programme or review your next released marks.</p>
      )}
    </div>
    <aside>
      <h3><Lightbulb aria-hidden="true" /> Plan with Odie</h3>
      <p>Ask for realistic next steps, then review the prompt before sending.</p>
      <button type="button" onClick={() => onAskOdie(`Help me understand realistic next steps toward ${career.title}. Use only my saved Careers information and remind me what to verify.`)}>
        <TrendingUp aria-hidden="true" />Review next steps
      </button>
    </aside>
  </div>;
}
