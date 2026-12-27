import { useQuery } from '@tanstack/react-query';
import { useState } from 'react';
import { EmptyState } from '../../components/dashboard/DashboardDesignSystem';
import { useStudentScope } from '../students/studentQueries';
import { loadWorksheetQuestionPage } from './independentPracticeRepository';
import { MathText } from './LearnerMath';
import { PracticeLoadError } from './PracticeLoadError';

const pageSize = 24;

export function WorksheetQuestionLibrary({ initialTopic }: { initialTopic: string }) {
  const studentScope = useStudentScope();
  const [topic, setTopic] = useState(initialTopic);
  const [page, setPage] = useState(1);
  const { data, isPending, isError, error, refetch } = useQuery({
    queryKey: ['grade9-worksheet-questions', studentScope, topic, page],
    queryFn: () => loadWorksheetQuestionPage(topic, page),
    retry: false,
  });
  const changeTopic = (value: string) => { setTopic(value); setPage(1); };

  return <section className="learning-question min-w-0" aria-labelledby="worksheet-questions-heading">
    <h2 id="worksheet-questions-heading">Worksheet questions</h2>
    <p className="learning-muted">Choose a topic and work through the questions in your notebook.</p>
    {isPending && <p role="status">Loading worksheet questions…</p>}
    {isError && <PracticeLoadError title="Worksheet questions could not be loaded"
      error={error} onRetry={() => { void refetch(); }} />}
    {data && <>
      <label className="grid max-w-lg gap-1 text-sm font-medium">Topic
        <select className="min-h-11 min-w-0 rounded-lg border border-slate-300 bg-white px-3 py-2 dark:border-white/20 dark:bg-slate-900"
          value={topic} onChange={(event) => changeTopic(event.target.value)}>
          <option value="">All topics</option>
          {topic && !data.topics.some((entry) => entry.code === topic) && <option value={topic}>Current topic</option>}
          {data.topics.map((entry) => <option key={entry.code} value={entry.code}>
            {entry.term ? `Term ${entry.term} · ` : ''}{entry.name} ({entry.total})
          </option>)}
        </select>
      </label>
      {data.questions.length > 0 ? <>
        <p className="learning-muted" role="status">Showing {(page - 1) * pageSize + 1}–{(page - 1) * pageSize + data.questions.length} of {data.total}</p>
        <ol className="divide-y divide-slate-200 dark:divide-white/15" aria-label="Worksheet prompts">
          {data.questions.map((question, index) => <li key={question.id} className="min-w-0 py-4">
            <p className="learning-muted text-sm">Question {(page - 1) * pageSize + index + 1}{question.topic ? ` · ${question.topic}` : ''}</p>
            <div className="mt-1 min-w-0 overflow-x-auto whitespace-pre-wrap [overflow-wrap:anywhere]">
              <MathText value={question.prompt} />
            </div>
          </li>)}
        </ol>
      </> : <EmptyState title="No worksheet questions here yet" description="Choose another topic to see more questions." />}
      {(page > 1 || data.total > pageSize) && <div className="flex flex-wrap gap-3" aria-label="Worksheet pages">
        <button type="button" className="learning-secondary" disabled={page === 1} onClick={() => setPage(page - 1)}>Previous questions</button>
        <button type="button" className="learning-secondary" disabled={page * pageSize >= data.total} onClick={() => setPage(page + 1)}>Next questions</button>
      </div>}
    </>}
  </section>;
}
