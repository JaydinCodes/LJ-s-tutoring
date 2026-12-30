import { Link, useLocation, useParams, useSearchParams } from 'react-router-dom';
import { ArrowRight, Trophy } from 'lucide-react';
import { AnimatedProgressBar, ErrorState, PageShell, SkeletonCard } from '../../components/dashboard/DashboardDesignSystem';
import { EmptyState } from '../../components/ui/EmptyState';
import { formatDate } from '../../lib/utils/format';
import {
  cognitiveLevelOrder,
  type CognitiveLevelName,
  type StudentResultCognitiveLevel,
  type StudentResultItem,
  type StudentResultsAnalyticsView,
  type StudentResultTopic,
} from './studentResultsRepository';
import { useStudentResultsQuery } from './studentQueries';
import { projectReleasedCognitivePaperBand, useMoodleGradebook } from './moodleGradebook';
import { MathText } from '../learning/LearnerMath';
import { StudentProgressRoute } from './StudentProgressRoute';

const recordPath = '/dashboard/student/results';
const views = [
  { key: 'marks', label: 'Marks', to: recordPath },
  { key: 'skills', label: 'Skills', to: recordPath + '?view=skills' },
  { key: 'school', label: 'School records', to: recordPath + '?view=school' },
] as const;

function formatPercent(value: number | null | undefined) {
  return value == null || !Number.isFinite(Number(value)) ? '--' : `${Number(value).toFixed(Number.isInteger(value) ? 0 : 1)}%`;
}

function formatMark(value: number | null | undefined) {
  return value == null || !Number.isFinite(Number(value)) ? '--' : Number(value).toFixed(Number.isInteger(value) ? 0 : 1);
}

function releasedResults(items: StudentResultItem[]) {
  return items.filter((item) => Number.isFinite(item.percentage));
}

function sortByDate(items: StudentResultItem[]) {
  return [...items].sort((left, right) => new Date(right.completedAt || right.markedAt || 0).getTime() - new Date(left.completedAt || left.markedAt || 0).getTime());
}

function getBestSubject(items: StudentResultItem[]) {
  const bySubject = groupBySubject(items);
  return [...bySubject.entries()]
    .map(([subject, subjectItems]) => ({ subject, average: average(subjectItems.map((item) => item.percentage)), count: subjectItems.length }))
    .filter((item) => item.average != null)
    .sort((left, right) => Number(right.average) - Number(left.average) || left.subject.localeCompare(right.subject))[0] || null;
}

function getWeakestTopic(items: StudentResultItem[]) {
  return items
    .flatMap((item) => item.topicBreakdown.map((topic) => ({ ...topic, subject: topic.subject || item.subject })))
    .filter((topic) => Number.isFinite(topic.score))
    .sort((left, right) => Number(left.score) - Number(right.score) || left.topic.localeCompare(right.topic))[0] || null;
}

function groupBySubject(items: StudentResultItem[]) {
  const bySubject = new Map<string, StudentResultItem[]>();
  for (const item of items) {
    bySubject.set(item.subject, [...(bySubject.get(item.subject) || []), item]);
  }
  return bySubject;
}

function average(values: number[]) {
  const finite = values.filter(Number.isFinite);
  return finite.length ? Math.round((finite.reduce((total, value) => total + value, 0) / finite.length) * 10) / 10 : null;
}

export function StudentResultsRoute() {
  const [params] = useSearchParams();
  const location = useLocation();
  const requested = params.get('view') ?? (location.pathname.replace(/\/$/, '').endsWith('/progress') ? 'skills' : 'marks');
  const view = views.find(item => item.key === requested)?.key ?? 'marks';
  return (
    <PageShell title="Progress" subtitle="Released assignment marks, learning skills and school records." section="student">
      <div className="student-record">
        <nav className="record-nav" aria-label="Progress views">
          {views.map(item => <Link key={item.key} to={item.to} aria-current={view === item.key ? 'page' : undefined}>{item.label}</Link>)}
        </nav>
        {view === 'marks' ? <ReleasedMarks /> : <StudentProgressRoute view={view} />}
      </div>
    </PageShell>
  );
}

function ReleasedMarks() {
  const { data, loading, error, refetching, reload } = useStudentResultsQuery();
  const items = releasedResults(data?.items || []);
  const latest = sortByDate(items)[0] || null;
  const bestSubject = getBestSubject(items);
  const weakestTopic = getWeakestTopic(items);
  if (loading) return <SkeletonCard />;
  if (error) return <ErrorState title="Results unavailable" description={error} onRetry={() => void reload()} />;
  if (!data || !latest) return <>
    <MarkTrend items={[]} />
    <MoodleGradebookSection />
  </>;
  return (
    <>
      {refetching && <p role="status">Refreshing results…</p>}
      <ResultsHero average={data.summary.averageAcrossAssessments} bestSubject={bestSubject} latest={latest}
        status={data.summary.currentAcademicStatus} totalResults={data.summary.releasedMarksCount} />
      <SubjectResultRows items={items} />
      <WeakTopicInsight topic={weakestTopic} />
      <MarkTrend items={items} />
      <ClassAnalyticsSummary data={data.classAnalytics} />
      <MoodleGradebookSection />
    </>
  );
}

function MoodleGradebookSection() {
  const gradebook = useMoodleGradebook();
  if (!gradebook || gradebook.state === 'unlinked') return null;
  return (
    <section className="record-section" aria-labelledby="moodle-gradebook-title">
      <h2 id="moodle-gradebook-title">Moodle gradebook &amp; feedback</h2>
      <p className="record-note">
        Read-only preview from your linked Moodle course. Official portal averages, school records and skill mastery remain authoritative on Supabase.
      </p>
      {gradebook.state === 'loading' && <p role="status">Loading Moodle gradebook…</p>}
      {gradebook.state === 'error' && (
        <p role="alert">
          Moodle gradebook is unavailable.{' '}
          <button type="button" className="record-link" onClick={() => void gradebook.retry()}>Try again</button>
        </p>
      )}
      {gradebook.state === 'ready' && gradebook.entries.length === 0 && (
        <p className="record-note" role="status">No released Moodle gradebook items yet.</p>
      )}
      {gradebook.state === 'ready' && gradebook.entries.map(entry => (
        <article className="record-row" key={`${entry.classId}-${entry.itemId}`}>
          <span>
            <strong>{entry.title}</strong>
            <small>{entry.feedbackReleased && entry.feedback ? <MathText value={entry.feedback} /> : 'No written feedback released yet.'}</small>
          </span>
          <span>
            {entry.marksReleased && entry.percentage != null
              ? `${formatPercent(entry.percentage)} (${formatMark(entry.marksObtained)} / ${formatMark(entry.marksAvailable)})`
              : 'Mark withheld'}
          </span>
        </article>
      ))}
    </section>
  );
}

export function ResultsHero({
  average,
  bestSubject,
  latest,
  status,
  totalResults,
}: {
  average: number | null | undefined;
  bestSubject: { subject: string; average: number | null; count: number } | null;
  latest: StudentResultItem;
  status: string;
  totalResults: number;
}) {
  return (
    <section className="record-lead" aria-label="Results insight">
      <div>
        <p className="record-caption">Latest released work · {latest.subject}</p>
        <h2>{latest.title}</h2>
        {latest.feedbackSummary && <p className="record-excerpt"><MathText value={latest.feedbackSummary} /></p>}
        <Link className="record-link" to={recordPath + '/' + encodeURIComponent(latest.id)}>View result <ArrowRight aria-hidden="true" /></Link>
      </div>
      <div className="record-score">
        <strong>{formatPercent(latest.percentage)}</strong>
        <span>{totalResults === 1 ? 'First released mark' : 'Latest mark'}</span>
      </div>
      {totalResults > 1 && <p className="record-context">
        {formatPercent(average)} average across {totalResults} released marks. {status}
        {bestSubject && <> · Highest average in {bestSubject.subject} ({formatPercent(bestSubject.average)})</>}
      </p>}
    </section>
  );
}

export function MarkTrend({ items }: { items: StudentResultItem[] }) {
  const chronological = sortByDate(items).reverse();
  if (!chronological.length) {
    return <div className="record-section"><h2>No released marks yet</h2>
      <p>Marks appear here when your tutor releases them.</p>
      <Link className="record-link" to="/dashboard/student/assignments">View assignments <ArrowRight aria-hidden="true" /></Link>
    </div>;
  }
  if (chronological.length === 1) return <p className="record-note">A trend line needs at least two released marks.</p>;
  return <details className="record-section">
    <summary>Mark history · {items.length} assignments</summary>
    <p className="record-note">Released marks in submission order. Each point represents one assignment.</p>
    <svg className="record-trend" viewBox="0 0 600 116" role="img" aria-label="Released marks in submission order, listed below">
      <polyline fill="none" stroke="currentColor" strokeWidth="3" strokeLinejoin="round"
        points={chronological.map((item, i) => `${5 + i * 590 / (items.length - 1)},${108 - item.percentage}`).join(' ')} />
    </svg>
    <ResultList items={items} emptyTitle="No marks available" />
  </details>;
}

export function SubjectResultRows({ items }: { items: StudentResultItem[] }) {
  const subjects = [...groupBySubject(items).entries()]
    .map(([subject, subjectItems]) => ({
      subject,
      items: subjectItems,
      average: average(subjectItems.map((item) => item.percentage)),
    }))
    .sort((a, b) => a.subject.localeCompare(b.subject));
  if (!subjects.length) return null;
  return (
    <section className="record-section" aria-labelledby="subject-results-title">
      <h2 id="subject-results-title">Subject breakdown</h2>
      {subjects.map(({ subject, average, items: marks }) => (
        <Link key={subject} className="record-row" to={recordPath + '/subjects/' + encodeURIComponent(subject)}>
          <span><strong>{subject}</strong><small>{marks.length} released {marks.length === 1 ? 'mark' : 'marks'}</small></span>
          <span>{formatPercent(average)} average</span><ArrowRight aria-hidden="true" />
        </Link>
      ))}
    </section>
  );
}

export function WeakTopicInsight({ topic }: { topic: (StudentResultTopic & { subject?: string }) | null }) {
  if (!topic) return null;
  return <section className="record-section" aria-label="Weakest topic recommendation">
    <h2>Practise {topic.topic}</h2>
    <p>Your lowest topic mark was {formatPercent(topic.score)}.</p>
    <Link className="record-link" to="/dashboard/student/learning">Find a lesson <ArrowRight aria-hidden="true" /></Link>
  </section>;
}

function ClassAnalyticsSummary({ data }: { data: StudentResultsAnalyticsView['classAnalytics'] }) {
  if (!data.available || !data.overview || data.overview.numberOfLearners < data.privacyThreshold) return null;
  return <details className="record-section">
    <summary>Anonymous class comparison</summary>
    <p>Your report keeps class context anonymous. Class average {formatPercent(data.overview.classAverage)} across {data.overview.numberOfLearners} learners.</p>
    <p>{data.positioning}</p>
  </details>;
}

export function StudentResultDetailRoute() {
  const { resultId } = useParams();
  const { data, loading, error, reload } = useStudentResultsQuery();
  const result = releasedResults(data?.items || []).find((item) => item.id === resultId) || null;

  return (
    <PageShell title="Result details" subtitle="Your released mark and tutor feedback." section="student">
      <BackToResults />
      {loading ? <SkeletonCard /> : null}
      {error ? <ErrorState title="Result unavailable" description={error} onRetry={() => void reload()} /> : null}
      {data && !result ? (

          <EmptyState
            title="Result not found"
            description="This result is not available for the signed-in learner. Return to your private results overview to choose another released mark."
            actionLabel="Back to Progress"
            actionHref="/dashboard/student/results"
            icon={Trophy}
          />

      ) : null}
      {result ? <ResultDetail result={result} /> : null}
    </PageShell>
  );
}

export function StudentResultsSubjectRoute() {
  const { subject } = useParams();
  const decodedSubject = subject || '';
  const { data, loading, error, reload } = useStudentResultsQuery();
  const items = releasedResults(data?.items || []).filter((item) => item.subject === decodedSubject);

  return (
    <PageShell title={`${decodedSubject || 'Subject'} Results`} subtitle="Your released marks in submission order." section="student">
      <BackToResults />
      {loading ? <SkeletonCard /> : null}
      {error ? <ErrorState title="Subject results unavailable" description={error} onRetry={() => void reload()} /> : null}
      {data ? (
        <section className="student-record">
          {items.length > 0 && <h2>{formatPercent(average(items.map(item => item.percentage)))} average</h2>}
          <ResultList items={items} emptyTitle="No released results for this subject" />
        </section>
      ) : null}
    </PageShell>
  );
}

function ResultDetail({ result }: { result: StudentResultItem }) {
  return (
    <article className="student-record">
      <div className="record-lead">
        <div>
          <p className="record-caption">{result.subject}{result.submittedAt && <> · Submitted {formatDate(result.submittedAt)}</>}</p>
          <h2>{result.title}</h2>
          {result.levelBand && <p>{result.levelBand}</p>}
        </div>
        <div className="record-score">
          <strong>{formatPercent(result.percentage)}</strong>
          <span>{formatMark(result.score)} / {formatMark(result.total)}</span>
        </div>
      </div>
      <section className="record-section">
        <h2>Tutor feedback</h2>
        <p className="whitespace-pre-wrap">{result.feedbackSummary ? <MathText value={result.feedbackSummary} /> : 'No written feedback released yet.'}</p>
      </section>
      {result.topicBreakdown.length > 0 && <section className="record-section">
        <h2>Topic breakdown</h2>
        {result.topicBreakdown.map(topic => <p key={topic.topic}>{topic.topic} · {formatPercent(topic.score)}</p>)}
      </section>}
      <details className="record-section">
        <summary>CAPS cognitive levels</summary>
        <CognitiveBreakdown levels={result.cognitiveBreakdown} />
      </details>
      <section className="record-section">
        <h2>What to practise</h2>
        <PracticeRecommendation levels={result.cognitiveBreakdown} fallbackSteps={result.recommendedNextSteps} />
        <Link className="record-link" to="/dashboard/student/learning">Find a lesson <ArrowRight aria-hidden="true" /></Link>
      </section>
    </article>
  );
}

function CognitiveBreakdown({ levels }: { levels: StudentResultCognitiveLevel[] }) {
  if (!levels.length) return <p>Older results may not include CAPS cognitive-level marks.</p>;
  const projection = projectReleasedCognitivePaperBand(levels);
  return <>
    {cognitiveLevelOrder.map(level => {
      const score = levels.find(item => item.level === level)?.score ?? null;
      const weak = score != null && score < 50;
      return <div key={level} className="py-2">
        <p>{level} · {formatPercent(score)} {weak && '· Practise this level'}</p>
        {score != null && <AnimatedProgressBar value={score} />}
      </div>;
    })}
    {projection && (
      <div className="record-section" aria-label="Projected CAPS exam paper band">
        <p><strong>Projected CAPS paper band: {projection.projectedLow}%–{projection.projectedHigh}%</strong></p>
        <p className="record-note">{projection.summary}</p>
        <p className="record-note">Weighted by CAPS exam shares (25% Knowledge, 45% Routine, 20% Complex, 10% Problem Solving). Official marks remain authoritative.</p>
      </div>
    )}
  </>;
}

function PracticeRecommendation({ levels, fallbackSteps }: { levels: StudentResultCognitiveLevel[]; fallbackSteps: string[] }) {
  const weak = [...levels].filter((item) => item.score != null && item.score < 50).sort((left, right) => Number(left.score) - Number(right.score))[0];
  if (weak) {
    return (
      <p className="record-note">
        Practice more {questionTypeForLevel(weak.level)} questions first. This targets {weak.level}, currently at {formatPercent(weak.score)}.
      </p>
    );
  }
  if (fallbackSteps.length) {
    return <ul className="record-note">{fallbackSteps.map((step) => <li key={step}>{step}</li>)}</ul>;
  }
  return <p className="record-note">Try one question again without looking at your notes. Then check each step against your working.</p>;
}

function questionTypeForLevel(level: CognitiveLevelName) {
  const map: Record<CognitiveLevelName, string> = {
    Knowledge: 'definition, fact recall, and formula recognition',
    'Routine Procedure': 'standard method and substitution',
    'Complex Procedure': 'multi-step application',
    'Problem Solving': 'unfamiliar, exam-style problem-solving',
  };
  return map[level] || 'targeted practice';
}

function ResultList({ items, emptyTitle }: { items: StudentResultItem[]; emptyTitle: string }) {
  if (!items.length) return <p className="record-note">{emptyTitle}</p>;
  return sortByDate(items).map(item => (
    <Link key={item.id} className="record-row" to={recordPath + '/' + encodeURIComponent(item.id)}>
      <span><strong>{item.title}</strong>{item.submittedAt && <small>Submitted {formatDate(item.submittedAt)}</small>}</span>
      <span>{formatPercent(item.percentage)}</span><ArrowRight aria-hidden="true" />
    </Link>
  ));
}

function BackToResults() {
  return <Link className="record-link" to={recordPath}>Back to Progress</Link>;
}
