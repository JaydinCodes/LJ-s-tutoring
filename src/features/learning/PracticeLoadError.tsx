import { ErrorState } from '../../components/dashboard/DashboardDesignSystem';
import { getPracticeLoadFailure } from './independentPracticeRepository';

export function PracticeLoadError({ error, title, onRetry }: { error: unknown; title: string; onRetry: () => void }) {
  const failure = getPracticeLoadFailure(error);

  if (failure === 'eligibility') {
    return <ErrorState title="Grade 9 practice is unavailable for this account"
      description="Use an active Grade 9 learner account. If this is your Grade 9 account, ask your tutor to check your enrolment." />;
  }
  if (failure === 'session') {
    return <ErrorState title="Sign in again to continue" description="Your student portal session has expired. Sign out, then sign in again." />;
  }
  return <ErrorState title={title} description="The practice service could not load this page. Try again in a moment." onRetry={onRetry} />;
}
