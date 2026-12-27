export const independentPracticePath = '/dashboard/student/learning/practice';

export function independentPracticeLink(topic?: string, skill?: string) {
  if (!topic) return independentPracticePath;
  const query = new URLSearchParams({ topic });
  if (skill) query.set('skill', skill);
  return `${independentPracticePath}?${query}`;
}
