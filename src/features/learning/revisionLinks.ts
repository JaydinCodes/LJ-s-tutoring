export const revisionPath = '/dashboard/student/learning?view=revision';
export const revisionActivityCode = 'REVISION-G9';

export function revisionActivityLink(
  review: { activityCode: string; retentionCheckId: string }, remaining = 1,
) {
  const query = new URLSearchParams({
    retentionCheck: review.retentionCheckId,
    revisionRemaining: String(remaining),
  });
  return '/dashboard/student/learning/activity/' + encodeURIComponent(review.activityCode) + '?' + query;
}
