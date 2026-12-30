import { useState } from 'react';
import { ArrowLeft, ArrowRight } from 'lucide-react';
import { Link } from 'react-router-dom';
import { DashboardShell } from '../../components/dashboard/DashboardShell';
import { Card } from '../../components/ui/Card';
import { EmptyState } from '../../components/ui/EmptyState';
import { ErrorState, LoadingState } from '../../components/ui/State';
import { useAsyncResource } from '../../hooks/useAsyncResource';
import { authoredPathwayCoverage } from './educationalPathwayCoverage';
import { wholeNumbersPreviewEnabled } from '../learning/wholeNumbersPreview';
import { MathText } from '../learning/LearnerMath';
import {
  loadGrade9EducationalQuality, measureLabels, questionSignals,
  type QualityMeasure, type QualityQuestion, type QualityReport, type QualitySkill,
} from './educationalQualityRepository';

const contentPath = '/dashboard/admin/learning-content';
const assessmentPath = '/dashboard/admin/assessments';
const selectStyle = 'min-h-11 w-full rounded-lg border border-slate-300 bg-white px-3 dark:border-white/20 dark:bg-slate-900';
const muted = 'text-sm leading-6 text-slate-600 dark:text-slate-300';
const action = 'inline-flex min-h-11 items-center gap-2 font-semibold text-brand-aegean underline underline-offset-4 dark:text-brand-gold';

function sampleText(measure: QualityMeasure, minimum: number, pointChange = false) {
  if (measure.status === 'empty') return 'No observations';
  if (measure.status === 'insufficient') return 'Insufficient data (fewer than ' + minimum + ' learners)';
  const value = pointChange
    ? (Number(measure.value) > 0 ? '+' : '') + measure.value + ' pp'
    : measure.value + '%';
  return value + ' from ' + measure.observations + ' observations across ' + measure.learners + ' learners';
}

function weak(measure: QualityMeasure, limit: number) {
  return measure.status === 'available' && measure.value !== null && measure.value < limit;
}

function high(measure: QualityMeasure, limit: number) {
  return measure.status === 'available' && measure.value !== null && measure.value >= limit;
}

function recommendations(skill: QualitySkill) {
  const result: string[] = [];
  if (skill.theory !== 'approved') {
    result.push(skill.theory === 'missing' ? 'Write a conceptual explanation' : 'Review the explanation for publication');
  } else if (!skill.objective || !skill.misconceptionNote || skill.misconceptions.length || weak(skill.measures.independent, 60)) {
    result.push('Improve the conceptual explanation and address likely errors');
  }
  const pathway = skill.theory === 'approved' && wholeNumbersPreviewEnabled ? authoredPathwayCoverage(skill.code) : undefined;
  if (!skill.diagram && !pathway?.visual && (skill.misconceptions.length || high(skill.measures.hints, 60))) result.push('Add a visual representation and test it with learners');
  if ((!skill.guided && !pathway?.examples) || !skill.workedExample || high(skill.measures.hints, 60)) result.push('Expand guided examples and fade help gradually');
  if (!skill.application || weak(skill.measures.transfer, 50)) result.push('Add higher-order questions in unfamiliar contexts');
  if (skill.practice < 3 || skill.formats < 2 || skill.duplicatePrompts > 0) result.push('Add distinct questions in another format');
  if (skill.missingPrerequisites) result.push('Strengthen coverage of mapped prerequisites');
  if (high(skill.measures.unanswered, 35) || high(skill.measures.unfinishedActivity, 50)) result.push('Inspect where learners pause and check wording and step length');
  if (weak(skill.measures.afterInstruction, 0)) result.push('Compare the before and after question demands and review guided work');
  return result;
}

function SkillDetails({ skill, minimum }: { skill: QualitySkill; minimum: number }) {
  const tasks = recommendations(skill);
  const pathway = authoredPathwayCoverage(skill.code);
  const pathwayAvailable = wholeNumbersPreviewEnabled && skill.theory === 'approved';
  const theory = skill.theory === 'approved' ? 'Approved' : skill.theory === 'missing' ? 'Missing' : 'Unpublished';
  return <details className="border-t border-slate-200 dark:border-white/10">
    <summary className="min-h-12 cursor-pointer py-3">
      <span className="font-semibold">{skill.title}</span>
      <span className="mt-1 block pl-4 text-sm text-slate-600 dark:text-slate-300">
        {theory} theory &middot; {skill.practice} bank questions &middot; {skill.application} application items
      </span>
    </summary>
    <div className="grid gap-5 py-3 lg:grid-cols-2">
      <div>
        <h4 className="font-semibold">Curriculum coverage</h4>
        <dl className={'mt-2 grid grid-cols-[minmax(0,1fr)_auto] gap-x-4 gap-y-2 ' + muted}>
          <dt>Lesson objective, worked example and misconception note</dt>
          <dd>{[skill.objective, skill.workedExample, skill.misconceptionNote].filter(Boolean).length} of 3</dd>
          <dt>Approved guided activity questions</dt><dd>{skill.guided}</dd>
          <dt>Bank formats</dt><dd>{skill.formats}</dd>
          <dt>Unpublished learning questions</dt><dd>{skill.pendingQuestions}</dd>
          <dt>Prerequisites without approved theory</dt><dd>{skill.missingPrerequisites}</dd>
          <dt>Published baseline / endline or challenge forms</dt><dd>{skill.baselineForms} / {skill.endlineForms}</dd>
        </dl>
        <p className={'mt-3 ' + muted}>Bank thinking levels {skill.cognitive.map((count, index) => 'L' + (index + 1) + ' ' + count).join(' · ')}</p>
        {pathway && <p className={'mt-2 ' + muted}>Studio pathway includes {pathway.sections} sections, {pathway.examples} guided examples,
          and {pathway.application} Apply activities. {pathwayAvailable ? 'Pathway enabled with approved theory.' : 'Pathway delivery is gated.'}</p>}
        {tasks.length > 0 && <div className="mt-4">
          <h4 className="font-semibold">Suggested content changes</h4>
          <ul className={'mt-2 list-disc space-y-1 pl-5 ' + muted}>{tasks.map((task) => <li key={task}>{task}</li>)}</ul>
        </div>}
        <div className="mt-2 flex flex-wrap gap-x-4">
          <Link className={action} to={contentPath + '?' + new URLSearchParams({ skill: skill.code }) + '#skill-content'}>Inspect theory</Link>
          <Link className={action} to={contentPath + '?' + new URLSearchParams({ search: skill.code }) + '#question-bank'}>Inspect question bank</Link>
        </div>
      </div>
      <div>
        <h4 className="font-semibold">Learner evidence</h4>
        <dl className={'mt-2 grid gap-2 ' + muted}>
          {(Object.keys(measureLabels) as Array<keyof typeof measureLabels>).map((key) => <div key={key} className="flex flex-wrap justify-between gap-x-3">
            <dt className="font-medium">{measureLabels[key]}</dt><dd>{sampleText(skill.measures[key], minimum, key === 'afterInstruction')}</dd>
          </div>)}
        </dl>
        {skill.misconceptions.length ? <div className="mt-4">
          <h4 className="font-semibold">Repeated misconceptions</h4>
          <ul className={muted}>{skill.misconceptions.map((pattern) => <li key={pattern.code}>{pattern.name} ({pattern.learners} learners)</li>)}</ul>
        </div> : <p className={'mt-3 ' + muted}>No repeated misconception met the reporting threshold.</p>}
      </div>
    </div>
  </details>;
}

function QuestionQueue({ questions, minimum }: { questions: QualityQuestion[]; minimum: number }) {
  return <Card>
    <h2 className="text-xl font-semibold">Questions to inspect</h2>
    <p className={muted}>Use these signals to choose what to inspect. Compare the prompt, required knowledge and memorandum with the actual learner task.</p>
    {questions.length ? <ul className="mt-3 divide-y divide-slate-200 dark:divide-white/10">
      {questions.map((q) => <li className="py-4" key={q.versionId}>
        <p className="break-all font-mono text-xs">{q.itemCode} &middot; version {q.version}</p>
        <p className="mt-2 whitespace-pre-wrap"><MathText value={q.prompt} /></p>
        <ul className={'mt-2 list-disc pl-5 ' + muted}>{q.signals.map((signal) => <li key={signal}>{questionSignals[signal]}</li>)}</ul>
        <p className={'mt-2 ' + muted}>First-attempt accuracy {sampleText(q.first, minimum)}.</p>
        <p className={muted}>Hint use {sampleText(q.hints, minimum)}. Inactive unanswered {sampleText(q.unanswered, minimum)}.</p>
        <Link className={action} to={contentPath + '?' + new URLSearchParams({ search: q.itemCode, version: q.versionId }) + '#question-bank'}>
          Inspect question version <ArrowRight size={16} aria-hidden="true" />
        </Link>
      </li>)}
    </ul> : <p className={'mt-3 ' + muted}>No item met the screening criteria in this view. Small samples may leave signals unreported.</p>}
  </Card>;
}

function ReportBody({ report }: { report: QualityReport }) {
  const [topic, setTopic] = useState('');
  const [skill, setSkill] = useState('');
  const topicSkills = report.skills.filter((item) => !topic || item.topicCode === topic);
  const skills = topicSkills.filter((item) => !skill || item.code === skill);
  const topicRows = report.topics.filter((item) => !topic || item.code === topic);
  const skillCodes = new Set(skills.map((item) => item.code));
  return <>
    <Card>
      <div className="grid gap-3 sm:grid-cols-2">
        <label className="grid gap-1 text-sm font-medium">Topic
          <select className={selectStyle} value={topic} onChange={(event) => { setTopic(event.target.value); setSkill(''); }}>
            <option value="">All topics</option>
            {report.topics.map((item) => <option key={item.code} value={item.code}>{item.name}</option>)}
          </select>
        </label>
        <label className="grid gap-1 text-sm font-medium">Skill
          <select className={selectStyle} value={skill} onChange={(event) => setSkill(event.target.value)}>
            <option value="">All skills</option>
            {topicSkills.map((item) => <option key={item.code} value={item.code}>{item.title}</option>)}
          </select>
        </label>
      </div>
      <p className={'mt-4 ' + muted}>{skills.filter((item) => item.theory === 'approved').length} of {skills.length} skills have approved theory.
        {' '}{skills.filter((item) => item.application > 0).length} have recorded application items.
        {' '}{skills.filter((item) => item.endlineForms > 0).length} appear in an approved endline or challenge.</p>
    </Card>
    {topicRows.map((item) => {
      const rows = skills.filter((entry) => entry.topicCode === item.code);
      if (!rows.length) return null;
      return <Card key={item.code}>
        <h2 className="text-xl font-semibold">{item.name}</h2>
        <p className={'my-2 ' + muted}>{item.baselineForms} published baselines &middot; {item.endlineForms} published endlines or challenges &middot; {item.unpublishedForms} unpublished forms</p>
        {item.endlineForms === 0 && <Link className={action} to={assessmentPath}>Review assessment coverage</Link>}
        {rows.map((entry) => <SkillDetails key={entry.code} skill={entry} minimum={report.minimumLearners} />)}
      </Card>;
    })}
    <QuestionQueue questions={report.questions.filter((q) => skillCodes.has(q.skillCode))} minimum={report.minimumLearners} />
  </>;
}

export function AdminEducationalQuality() {
  const [term, setTerm] = useState(1);
  const [days, setDays] = useState(90);
  const report = useAsyncResource(() => loadGrade9EducationalQuality(term, days), [term, days]);
  const current = report.data?.term === term && report.data.days === days ? report.data : null;
  return <DashboardShell title="Educational quality" subtitle="Grade 9 Mathematics" section="admin">
    <Link className={action} to="/dashboard/admin/reports"><ArrowLeft size={16} aria-hidden="true" /> Progress Reports</Link>
    <Card>
      <p className={muted}>Use curriculum coverage to plan content work. Learner outcomes describe observed performance and can reflect different questions, prior knowledge and who attempted the work.</p>
      <div className="mt-3 grid gap-3 sm:grid-cols-2">
        <label className="grid gap-1 text-sm font-medium">Term
          <select className={selectStyle} value={term} onChange={(event) => setTerm(Number(event.target.value))}>
            {[1, 2, 3, 4].map((number) => <option value={number} key={number}>Term {number}</option>)}
          </select>
        </label>
        <label className="grid gap-1 text-sm font-medium">Evidence window
          <select className={selectStyle} value={days} onChange={(event) => setDays(Number(event.target.value))}>
            {[30, 90, 180].map((number) => <option value={number} key={number}>Last {number} days</option>)}
          </select>
        </label>
      </div>
      <details className={'mt-3 ' + muted}>
        <summary className="min-h-11 cursor-pointer py-2 font-semibold">How to read this report</summary>
        <p>Rates need at least 10 learners. Independent accuracy uses first unassisted encounters with bank items. Change after guided work compares fresh independent answers on either side of recorded guided activity. Inactive unanswered slots are older than 24 hours and can still be resumed.</p>
        <p>Bank thinking levels count questions. Formal paper proportions are measured in marks in Assessment management. Coverage counts approved database content and lists unpublished material separately.</p>
      </details>
    </Card>
    {report.error ? <ErrorState title="Educational quality is unavailable" description={report.error} onRetry={() => void report.reload()} dashboardHref="/dashboard/admin/reports" />
      : report.loading || !current ? <LoadingState title="Loading educational quality" description="Checking approved content and aggregated evidence..." />
        : current.skills.length ? <ReportBody key={term} report={current} />
          : <EmptyState title="No mapped skills" description="No active Grade 9 Mathematics skills were found for this term." />}
  </DashboardShell>;
}
