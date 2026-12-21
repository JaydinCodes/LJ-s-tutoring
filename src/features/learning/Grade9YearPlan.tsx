import { ArrowRight, BookOpen, ChevronDown } from 'lucide-react';
import { useState } from 'react';
import { Link } from 'react-router-dom';

import { grade9YearPlan, type Grade9Topic } from './grade9LearningSubtopics';
import { useGrade9StudyNotes } from './useGrade9StudyNotes';

type PlanProps = { activeTerm: number; publishedCodes: readonly string[] };

function TopicOutline({ topic, notes, published }: {
  topic: Grade9Topic;
  notes?: ReadonlyMap<string, string>;
  published: boolean;
}) {
  return (
    <details className="year-topic border-b last:border-0">
      <summary className="flex min-h-[52px] cursor-pointer list-none items-center gap-1.5 py-3.5 text-left font-semibold md:gap-3">
        <span>{topic.title}</span>
        <small className="learning-muted ml-auto whitespace-nowrap text-[13px] font-normal">{topic.subtopics.length} subtopics</small>
        <ChevronDown aria-hidden="true" size={18} />
      </summary>
      <ol aria-label={topic.title + ' subtopics'}>
        {topic.subtopics.map(item => {
          const note = notes?.get(item.id);
          return (
            <li key={item.id} className="grid gap-x-3 gap-y-1 py-3 md:gap-4">
              <h3>{item.title}</h3>
              <div className="col-start-2 max-w-[68ch] md:col-start-auto">
                <p className="learning-muted">{item.goal}</p>
                {note && <p className="year-example"><strong className="mr-1">Example</strong> {note}</p>}
              </div>
            </li>
          );
        })}
      </ol>
      {published && (
        <Link className="learning-text-link mb-2" to={'/dashboard/student/learning/topic/' + encodeURIComponent(topic.topicCode)}>
          Open {topic.title} <ArrowRight size={16} aria-hidden="true" />
        </Link>
      )}
    </details>
  );
}

function YearOutline({ activeTerm, publishedCodes }: PlanProps) {
  const [term, setTerm] = useState(activeTerm);
  const examples = useGrade9StudyNotes();
  const topics = grade9YearPlan.filter(topic => topic.term === term);
  return (
    <div id="year-outline">
      <p className="learning-muted">Explore what you’ll learn in 2026. Your class may cover topics in a different order.</p>
      <div role="group" aria-label="Year plan terms" className="year-terms mb-2 mt-4 grid max-w-lg grid-cols-4">
        {[1, 2, 3, 4].map(number => (
          <button key={number} type="button"
            className="min-h-[46px] text-[13.5px] font-semibold md:text-sm"
            aria-pressed={term === number} onClick={() => setTerm(number)}>
            Term {number}
          </button>
        ))}
      </div>
      {examples?.state === 'loading' && <p role="status">Loading study examples…</p>}
      {examples?.state === 'error' && (
        <p role="alert">Study examples are unavailable. <button type="button" className="learning-text-link"
          onClick={() => void examples.retry()}>Try again</button></p>
      )}
      {examples?.state === 'ready' && !examples.notes.size && <p className="learning-muted" role="status">No study examples are available yet.</p>}
      <div aria-label={'Term ' + term + ' topics'} role="group">
        {topics.map(topic => (
          <TopicOutline
            key={term + '-' + topic.topicCode}
            topic={topic}
            notes={examples?.state === 'ready' ? examples.notes : undefined}
            published={term === activeTerm && publishedCodes.includes(topic.topicCode)}
          />
        ))}
      </div>
    </div>
  );
}

export function Grade9YearPlan(props: PlanProps) {
  const [open, setOpen] = useState(false);
  return (
    <section className="year-plan min-w-0 [overflow-wrap:anywhere]" aria-labelledby="year-plan-heading">
      <h2 id="year-plan-heading">
        <button className="flex min-h-[52px] w-full items-center gap-3 text-left"
          type="button" aria-expanded={open} onClick={() => setOpen(!open)}>
          <BookOpen size={21} aria-hidden="true" />Grade 9 year plan<ChevronDown size={20} className="ml-auto" aria-hidden="true" />
        </button>
      </h2>
      {open && <YearOutline {...props} />}
    </section>
  );
}
