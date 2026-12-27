export const independentPracticePath = '/dashboard/student/learning/practice';

export function independentPracticeLink(topic?: string, skill?: string, lessonSection?: string) {
  if (!topic) return independentPracticePath;
  const query = new URLSearchParams({ topic });
  if (skill) {
    query.set('skill', skill);
    if (lessonSection) query.set('section', lessonSection);
  }
  return `${independentPracticePath}?${query}`;
}

export function practiceLessonReturn(params: URLSearchParams) {
  const topic = params.get('topic');
  const lesson = params.get('skill');
  const section = params.get('section');
  if (!topic || !lesson || !section) return undefined;
  const query = new URLSearchParams({ lesson, section, step: 'practise' });
  return '/dashboard/student/learning/topic/' + encodeURIComponent(topic) + '?' + query;
}
