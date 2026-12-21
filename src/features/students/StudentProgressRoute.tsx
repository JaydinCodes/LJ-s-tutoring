import { ArrowRight } from 'lucide-react';
import { useState } from 'react';
import { Link } from 'react-router-dom';
import { AnimatedProgressBar, ErrorState, SkeletonCard } from '../../components/dashboard/DashboardDesignSystem';
import { formatDate } from '../../lib/utils/format';
import { useLearnerMasterySummary } from '../learning/studentLearningQueries';
import { useStudentDashboardQuery } from './studentQueries';
import type { StudentProgress } from '../../types/lms';

const labels: Record<string, string> = {
  unassessed: 'Not assessed yet',
  emerging: 'Starting',
  developing: 'Making progress',
  secure: 'Strong understanding',
  retained: 'Remembered over time',
};

export function StudentProgressRoute({ view }: { view: 'skills' | 'school' }) {
  return view === 'school' ? <SchoolRecords /> : <Skills />;
}

function Skills() {
  const mastery = useLearnerMasterySummary();
  if (mastery.isPending) return <SkeletonCard />;
  if (mastery.isError) return <ErrorState title="Progress unavailable" description="Check your connection and try again." onRetry={() => void mastery.refetch()} />;
  const skills = mastery.data;
  const focus = skills.find(skill => skill.state === 'emerging');
  return (
    <>
      <section className="record-lead">
        <div>
          <p className="record-caption">{focus ? 'Next practice' : 'Learning progress'}</p>
          <h2>{focus?.skillName ?? (skills.length ? 'Keep building your skills' : 'No progress recorded yet')}</h2>
          <p>{focus ? 'Revisit a worked example, then try a question on your own.' : 'Your skill levels update as you complete independent work.'}</p>
          <Link className="record-link" to="/dashboard/student/learning">Open learning path <ArrowRight aria-hidden="true" /></Link>
        </div>
      </section>
      {skills.length > 0 && <section className="record-section">
        <h2>{skills.length} {skills.length === 1 ? 'skill' : 'skills'} tracked</h2>
        <div>
          {skills.map(skill => <article className="record-row" key={skill.skillCode}>
            <span><strong>{skill.skillName}</strong>
              {skill.determinedAt && <small>Updated {formatDate(skill.determinedAt)}</small>}
            </span>
            <span className="record-state" data-state={skill.state}>{labels[skill.state]}</span>
          </article>)}
        </div>
        <details>
          <summary>How skill levels work</summary>
          <p>Starting means you have begun showing this skill independently. As you practise, your evidence can move from making progress to strong understanding. A later check shows whether you remember it over time.</p>
        </details>
      </section>}
    </>
  );
}

function SchoolRecords() {
  const dashboard = useStudentDashboardQuery();
  const [activeSubject, setActiveSubject] = useState('All subjects');
  if (dashboard.loading) return <SkeletonCard />;
  if (dashboard.error) return <ErrorState title="School records unavailable" description={dashboard.error} onRetry={() => void dashboard.reload()} />;
  const progress = dashboard.data?.progress ?? [];
  const subjects = Array.from(new Set(progress.map(item => item.subject || 'General')));
  const selected = subjects.includes(activeSubject) ? activeSubject : 'All subjects';
  return (
    <section className="record-section">
      <h2>School results</h2>
      <p className="record-note">{progress.length ? 'These marks come from your school records. Your assignment average is calculated separately.' : 'No school results have been recorded yet.'}</p>
      {subjects.length > 1 && <SubjectFilterChips subjects={subjects} activeSubject={selected} onSelect={setActiveSubject} />}
      <TopicProgressList progress={filterProgressBySubject(progress, selected)} />
    </section>
  );
}

export function filterProgressBySubject(progress: StudentProgress[], activeSubject: string) {
  return activeSubject === 'All subjects' ? progress : progress.filter((item) => (item.subject || 'General') === activeSubject);
}

export function SubjectFilterChips({
  subjects,
  activeSubject,
  onSelect,
}: {
  subjects: string[];
  activeSubject: string;
  onSelect: (subject: string) => void;
}) {
  return <div className="school-subjects" role="group" aria-label="Filter school progress by subject">
    {['All subjects', ...subjects].map(subject => (
      <button key={subject} type="button" aria-pressed={activeSubject === subject} onClick={() => onSelect(subject)}>{subject}</button>
    ))}
  </div>;
}

export function TopicProgressList({ progress }: { progress: StudentProgress[] }) {
  return <div>{progress.map(item => <TopicProgressRow key={item.id} progress={item} />)}</div>;
}

export function TopicProgressRow({ progress }: { progress: StudentProgress }) {
  const score = progress.score;
  return (
    <article className="school-row">
      <div className="record-row">
        <span><strong>{progress.topic}</strong>
          <small>{progress.subject || 'General'} · {progress.cognitive_level || 'General learning context'} · {formatDate(progress.recorded_at)}</small>
        </span>
        <span>{score == null ? 'No mark' : `${score}%`}</span>
      </div>
      {score != null && <AnimatedProgressBar value={score} color="var(--studio-link)" />}
    </article>
  );
}
