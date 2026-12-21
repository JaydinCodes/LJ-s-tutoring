import { Navigate, useParams, useSearchParams } from 'react-router-dom';

/**
 * Keep old deep links working while the topic route owns the single lesson
 * experience. Maintaining two renderers caused learner-facing wording and
 * teaching flow to drift apart.
 */
export function StudentLearningLessonRoute() {
  const [search] = useSearchParams();
  const topicCode = useParams().topicCode ?? '';
  const skillCode = useParams().skillCode ?? '';

  if (!topicCode || !skillCode) return <Navigate replace to="/dashboard/student/learning" />;

  const params = new URLSearchParams({ lesson: skillCode });
  for (const key of ['section', 'step', 'example', 'subtopic', 'discovery', 'retentionCheck', 'question', 'legacy']) {
    const value = search.get(key);
    if (value) params.set(key, value);
  }
  const route = `/dashboard/student/learning/topic/${encodeURIComponent(topicCode)}?${params}`;
  return <Navigate replace to={route} />;
}
