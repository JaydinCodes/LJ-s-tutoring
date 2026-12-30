import { ArrowLeft, ArrowRight } from 'lucide-react';
import { Link } from 'react-router-dom';
import { EmptyState, ErrorState, PageShell } from '../../components/dashboard/DashboardDesignSystem';
import { independentPracticeLink } from './independentPracticeLinks';
import { MathText } from './LearnerMath';
import { revisionActivityLink } from './revisionLinks';
import { useRevisionOverview } from './studentLearningQueries';
import type { RevisionHistoryItem, RevisionOverview } from './studentLearningRepository';

const signalLabels: Record<RevisionHistoryItem['signal'], string> = {
  strong: 'Recalled independently',
  partial: 'Worth another look',
  weak: 'Needs a refresher',
};

const reviewDate = new Intl.DateTimeFormat('en-ZA', { dateStyle: 'medium' });

function correctionLink(review: RevisionHistoryItem) {
  if (!review.topicCode) return '/dashboard/student/learning';
  if (review.signal === 'partial') return independentPracticeLink(review.topicCode, review.skillCode);
  return '/dashboard/student/learning/topic/' + encodeURIComponent(review.topicCode)
    + '?' + new URLSearchParams({ lesson: review.skillCode, step: 'discover' });
}

function PrerequisiteLink({ review }: { review: RevisionOverview['focus'][number] }) {
  const prerequisite = review.prerequisite;
  if (!prerequisite) return null;
  const route = prerequisite.bridge
    ? '/dashboard/student/learning/bridge/' + encodeURIComponent(prerequisite.skillCode) + '?'
      + new URLSearchParams({ returnTopic: review.topicCode ?? '' })
    : '/dashboard/student/learning/topic/' + encodeURIComponent(prerequisite.topicCode ?? '') + '?'
      + new URLSearchParams({ lesson: prerequisite.skillCode, step: 'discover' });
  return <Link className="learning-text-link" to={route}>Review prerequisite: {prerequisite.skillName}</Link>;
}

export function StudentRevisionArea() {
  const overview = useRevisionOverview();
  const data = overview.data;
  const first = data?.recommended[0];
  const furtherReviews = data ? data.dueCount - data.recommended.length : 0;

  return <PageShell title="Spaced revision" subtitle="Grade 9 Mathematics" section="student">
    <div className="learning-overview learning-lesson">
      <Link className="learning-text-link" to="/dashboard/student/learning"><ArrowLeft size={16} aria-hidden="true" /> Learning Studio</Link>
      {overview.isPending ? <p role="status">Checking your revision schedule...</p>
        : overview.isError ? <ErrorState title="Revision could not be loaded"
          description="Check your connection and try again." onRetry={() => void overview.refetch()} />
          : data ? <>
            <section className="learning-question" aria-labelledby="revision-due-heading">
              <h2 id="revision-due-heading">Ready to revise</h2>
              {first ? <>
                <p>Start with {data.recommended.length === 1 ? 'one question' : `${data.recommended.length} short questions`}. Try each one from memory before reviewing the working.</p>
                <Link className="learning-primary" to={revisionActivityLink(first, data.recommended.length)}>
                  Start short revision <ArrowRight size={16} aria-hidden="true" />
                </Link>
                <ul className="learning-action-list">
                  {data.recommended.map((review) => <li key={review.retentionCheckId}>
                    <h3>{review.targetSkillName}</h3>
                    <Link className="learning-text-link" to={revisionActivityLink(review)}>
                      Revise this skill <span className="sr-only">{review.targetSkillName}</span><ArrowRight size={16} aria-hidden="true" />
                    </Link>
                  </li>)}
                </ul>
                {furtherReviews > 0 && <p className="learning-muted">{furtherReviews} more {furtherReviews === 1 ? 'skill is' : 'skills are'} ready whenever you want another session.</p>}
              </> : <EmptyState title="You are up to date" description="Your next check will appear here when it is due." />}
            </section>
            {data.focus.length > 0 && <section className="learning-question" aria-labelledby="revision-focus-heading">
              <h2 id="revision-focus-heading">What to revisit</h2>
              <ul className="learning-action-list">
                {data.focus.map((review) => <li key={review.id}>
                  <div><h3>{review.skillName}</h3><p className="learning-muted">{signalLabels[review.signal]}</p></div>
                  <Link className="learning-text-link" to={correctionLink(review)}>
                    {review.signal === 'weak' ? 'Review the concept' : 'Try corrective practice'} <ArrowRight size={16} aria-hidden="true" />
                  </Link>
                  <PrerequisiteLink review={review} />
                </li>)}
              </ul>
            </section>}
            <section className="learning-question" aria-labelledby="revision-recent-heading">
              <h2 id="revision-recent-heading">Recently reviewed</h2>
              {data.recent.length > 0 ? <ul className="learning-action-list">
                {data.recent.map((review) => <li key={review.id} className="flex-wrap">
                  <div>
                    <h3>{review.skillName}</h3>
                    <p className="learning-muted">{signalLabels[review.signal]} <span aria-hidden="true">&middot;</span>{' '}
                      <time dateTime={review.completedAt}>{reviewDate.format(new Date(review.completedAt))}</time>
                    </p>
                  </div>
                  {review.solution && <details className="learning-lesson-resources w-full">
                    <summary>Compare the worked answer</summary>
                    <p className="whitespace-pre-wrap"><MathText value={review.solution} /></p>
                  </details>}
                </li>)}
              </ul> : <p className="learning-muted">Completed revision checks will appear here.</p>}
            </section>
          </> : null}
    </div>
  </PageShell>;
}
