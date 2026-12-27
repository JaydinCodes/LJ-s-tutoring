export const independentPracticePath = '/dashboard/student/learning/practice';

export function independentPracticeLink(
  topic?: string, skill?: string, lessonSection?: string, subtopic?: string,
  returnStep: 'practise' | 'apply' | 'application' = 'practise',
) {
  if (!topic) return independentPracticePath;
  const query = new URLSearchParams({ topic });
  if (skill) {
    query.set('skill', skill);
    if (lessonSection) query.set('section', lessonSection);
    if (subtopic) query.set('subtopic', subtopic);
    if (returnStep !== 'practise') query.set('step', returnStep);
  }
  return `${independentPracticePath}?${query}`;
}

export function practiceLessonReturn(params: URLSearchParams) {
  const topic = params.get('topic');
  const lesson = params.get('skill');
  const section = params.get('section');
  if (!topic || !lesson || !section) return undefined;
  const requestedStep = params.get('step');
  const step = requestedStep === 'apply' || requestedStep === 'application' ? requestedStep : 'practise';
  const query = new URLSearchParams({ lesson, section, step });
  return '/dashboard/student/learning/topic/' + encodeURIComponent(topic) + '?' + query;
}
