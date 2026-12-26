import { useEffect, useMemo, useState } from 'react';
import { ArrowLeft, ArrowRight, Bookmark, Check, ChevronRight, Compass, GraduationCap, MessageCircle, Search } from 'lucide-react';
import { EmptyState } from '../../components/dashboard/DashboardDesignSystem';
import { TextInput } from '../../components/ui/FormField';
import { careerFields } from '../../data/odie-careers/careerFields';
import { careerSubjectOptions } from '../../data/odie-careers/careerCatalogue';
import { CareerArtwork, careerArtworkId } from './CareerArtwork';
import { CareerPagination, resultRange } from './CareerPagination';
import { CareerSchoolSubjects, CareerTrainingOptions } from './CareerTrainingPathway';
import { availableCareerWorlds, careersInWorld, matchCareers, matchesCareerSearch, type CareerWorld } from './careerDiscovery';
import { programmeRequirements } from './careerPathway';
import type { CareerProgramme, CareerSummary, StudentCareerProfile } from './studentCareersRepository';

const starters = [
  'What does a software developer actually do?',
  'What subjects should I consider for engineering?',
  'What can I study after Grade 12?',
  "What if I don't qualify for my first choice?",
];

function OdiePrompts({ prompts, onAskOdie }: { prompts: string[]; onAskOdie: (prompt: string) => void }) {
  return <div className="discovery-prompts">
    <p>Choose a question to edit before sending it.</p>
    {prompts.map(prompt => <button key={prompt} onClick={() => onAskOdie(prompt)} type="button">
      <MessageCircle aria-hidden="true" />{prompt}
    </button>)}
  </div>;
}

export function CareersHome({ careers, profile, grade, onNavigate, onToggleSave, onAskOdie }: {
  careers: CareerSummary[];
  profile: StudentCareerProfile;
  grade?: string;
  onNavigate: (view: string, values?: Record<string, string>) => void;
  onToggleSave: (id: string) => void;
  onAskOdie: (prompt?: string) => void;
}) {
  const worlds = availableCareerWorlds(careers);
  const saved = profile.savedCareers.map((id) => careers.find((career) => career.id === id)).filter((career): career is CareerSummary => Boolean(career));
  const targets = careers.filter(career => profile.targetCareers.includes(career.id));
  return <>
    <section className="discovery-intro discovery-home-hero">
      <CareerArtwork className="discovery-hero-art" id="careers-horizon" sizes="100vw" eager />
      <div className="discovery-hero-copy">
        <h2>Let’s explore your future together.</h2>
        <p>{gradeMessage(grade)}</p>
        <div className="discovery-actions">
          <button className="discovery-primary" onClick={() => onNavigate('compass')} type="button">
            <Compass aria-hidden="true" /> Discover with Odie
          </button>
          <button type="button" onClick={() => onNavigate('worlds', { focus: 'search' })}>
            <Search aria-hidden="true" /> Browse careers
          </button>
          <button type="button" onClick={() => onNavigate('study')}>
            <GraduationCap aria-hidden="true" /> Explore study options
          </button>
        </div>
      </div>
    </section>
    <div className="discovery-layout">
      <div>
        <div className="discovery-line">
          <h2>Explore career worlds</h2>
          <button type="button" onClick={() => onNavigate('worlds')}>See all <ArrowRight aria-hidden="true" /></button>
        </div>
        <WorldList worlds={worlds.slice(0, 4)} careers={careers} onSelect={world => onNavigate('worlds', { world })} />
      </div>
      <aside>
        <section>
          <h2>Your saved careers</h2>
          {saved.length ? saved.map(career => <CareerRow key={career.id} career={career} saved
            onOpen={() => onNavigate('career', { career: career.id })} onToggleSave={() => onToggleSave(career.id)} />)
            : <p>Use the bookmark beside a career to keep it here for later.</p>}
        </section>
        <section>
          <h2>My Future Plan</h2>
          {targets.map(career => <button className="discovery-row" key={career.id} type="button"
            onClick={() => onNavigate('pathway', { career: career.id })}>{career.title}<ArrowRight aria-hidden="true" /></button>)}
          <button type="button" onClick={() => onNavigate('pathway')}>Choose a career target <ChevronRight aria-hidden="true" /></button>
        </section>
        <section>
          <h2>Explore an idea with Odie</h2>
          {profile.interests.length > 0 && <p>Your interests include {profile.interests.map((interest, index) =>
            <span key={interest}>{index > 0 && ', '}<strong>{interest}</strong></span>)}.</p>}
          <OdiePrompts prompts={starters} onAskOdie={onAskOdie} />
        </section>
      </aside>
    </div>
  </>;
}

function gradeMessage(grade?: string) {
  const match = grade?.match(/(\d{1,2})/);
  const value = match ? Number(match[1]) : null;
  if (value != null && value <= 9) return 'Start with what you enjoy. Discover the subjects and study options behind each career.';
  if (value === 10 || value === 11) return 'Explore subject choices, study routes and the entry requirements worth planning for.';
  if (value === 12) return 'Compare your available results with programme evidence and verify application requirements.';
  return 'Explore careers first, then open subjects and study routes whenever they become useful.';
}
function WorldList({ worlds, careers, onSelect }: {
  worlds: CareerWorld[]; careers: CareerSummary[]; onSelect: (id: string) => void;
}) {
  if (!worlds.length) return <p>No career worlds are available yet.</p>;
  return <div className="discovery-worlds">{worlds.map(world => {
    const matches = careersInWorld(careers, world);
    return <button className="discovery-row" key={world.id} type="button" onClick={() => onSelect(world.id)}>
      {matches[0] && <CareerArtwork id={careerArtworkId(matches[0].id, matches[0].artworkId)} sizes="(min-width: 1024px) 144px, 70px" className="discovery-thumb" />}
      <span><strong>{world.title}</strong><small>{matches.slice(0, 2).map(career => career.title).join(' · ')}</small></span>
      <span className="discovery-count">{matches.length} {matches.length === 1 ? 'career' : 'careers'}</span>
      <ChevronRight aria-hidden="true" />
    </button>;
  })}</div>;
}

export function CareerCompass({ careers, profile, subjects, onSaveAnswers, onNavigate, onAskOdie }: {
  careers: CareerSummary[]; profile: StudentCareerProfile; subjects: string[];
  onSaveAnswers: (interests: string[], subjects: string[]) => void;
  onNavigate: (view: string, values?: Record<string, string>) => void;
  onAskOdie: (prompt?: string) => void;
}) {
  const [step, setStep] = useState(0);
  const [interests, setInterests] = useState(profile.interests);
  const [preferredSubjects, setPreferredSubjects] = useState(profile.preferredSubjects);
  const questions = [
    { title: 'What kinds of activities do you enjoy?', options: ['Solving problems', 'Helping people', 'Designing and creating', 'Working with technology', 'Understanding science', 'Organising and leading', 'Not sure yet'], values: interests, setValues: setInterests },
    { title: 'Which subjects would you like to use more?', options: subjects, values: preferredSubjects, setValues: setPreferredSubjects },
  ];
  const matches = useMemo(() => matchCareers(careers, interests.filter((item) => item !== 'Not sure yet'), preferredSubjects), [careers, interests, preferredSubjects]);
  const selectedChoices = [...new Set([...interests.filter((item) => item !== 'Not sure yet'), ...preferredSubjects])];
  if (step >= questions.length) return <>
    <h2>Your career ideas</h2>
    <p>These ideas are based on your choices. They are not a prediction of what you should become.</p>
    {selectedChoices.length > 0 && <p>You selected <strong>{selectedChoices.join(', ')}</strong>.</p>}
    {matches.slice(0, 6).map(({ career, reasons }) => <article className="discovery-line discovery-entry" key={career.id}>
      <div><small>{career.category}</small><h3>{career.title}</h3><p>{reasons[0]}</p></div>
      <button type="button" onClick={() => onNavigate('career', { career: career.id })}>Explore career <ArrowRight aria-hidden="true" /></button>
    </article>)}
    {!matches.length && <EmptyState title="No strong text matches yet" description="Browse every career world or try different interests."
      actionLabel="Explore all careers" actionHref="/dashboard/student/careers?view=worlds" icon={Compass} />}
    <div className="discovery-actions">
      <button type="button" onClick={() => setStep(0)}><ArrowLeft aria-hidden="true" /> Change answers</button>
      <button type="button" onClick={() => onAskOdie('Help me understand these career ideas without assuming they determine what I should become.')}>
        <MessageCircle aria-hidden="true" /> Discuss with Odie
      </button>
    </div>
  </>;
  const question = questions[step];
  const toggle = (value: string) => {
    if (value === 'Not sure yet') {
      question.setValues(question.values.includes(value) ? [] : [value]);
      return;
    }
    question.setValues(question.values.includes(value) ? question.values.filter((item) => item !== value) : [...question.values.filter((item) => item !== 'Not sure yet'), value]);
  };
  const advance = () => {
    // Persist the complete draft at every transition. This keeps earlier answers
    // when the learner skips the final question or returns to edit them.
    onSaveAnswers(interests, preferredSubjects);
    setStep(step + 1);
  };
  return <section className="discovery-quiz">
    <div className="discovery-line"><h2>Odie’s Career Compass</h2>
      <button type="button" onClick={() => onNavigate('home')}>Careers home <ArrowRight aria-hidden="true" /></button>
    </div>
    <div className="discovery-line"><span>Question {step + 1} of {questions.length}</span>
      <button type="button" onClick={advance}>Skip this question</button>
    </div>
    <progress aria-label="Career Compass" max={questions.length} value={step + 1} />
    <h3 aria-live="polite">{question.title}</h3>
    <p>Choose as many as you like.</p>
    <div className="discovery-options">{question.options.map(option =>
      <button type="button" aria-pressed={question.values.includes(option)} key={option} onClick={() => toggle(option)}>
        {option}{question.values.includes(option) && <Check aria-hidden="true" />}
      </button>)}</div>
    <div className="discovery-line">
      <button disabled={step === 0} type="button" onClick={() => setStep(step - 1)}><ArrowLeft aria-hidden="true" /> Back</button>
      <button className="discovery-primary" type="button" onClick={advance}>{step === questions.length - 1 ? 'See career ideas' : 'Continue'} <ArrowRight aria-hidden="true" /></button>
    </div>
  </section>;
}

const careerResultsPageSize = 6;

export function CareerWorlds({ careers, selectedWorldId, selectedFieldId, savedIds, focusSearch = false, onNavigate, onToggleSave }: {
  careers: CareerSummary[];
  selectedWorldId: string;
  selectedFieldId: string;
  savedIds: string[];
  focusSearch?: boolean;
  onNavigate: (view: string, values?: Record<string, string>) => void;
  onToggleSave: (id: string) => void;
}) {
  const worlds = availableCareerWorlds(careers);
  const selectedWorld = worlds.find((world) => world.id === selectedWorldId);
  const [query, setQuery] = useState('');
  const [subject, setSubject] = useState('');
  const [page, setPage] = useState(1);
  const [showAll, setShowAll] = useState(false);
  const candidates = selectedWorld ? careersInWorld(careers, selectedWorld) : careers;
  const fields = Object.entries(careerFields).filter(([id, field]) =>
    field.sector === selectedWorld?.id && candidates.some(career => career.fieldId === id),
  );
  const selectedField = fields.find(([id]) => id === selectedFieldId);
  const hasFilters = Boolean(query.trim() || subject);
  const matches = candidates.filter(career =>
    (!selectedField || career.fieldId === selectedField[0]) &&
    (!subject || career.suggestedSubjects?.includes(subject)) &&
    matchesCareerSearch(career, query),
  );
  const currentPage = Math.min(page, Math.max(1, Math.ceil(matches.length / careerResultsPageSize)));
  const firstResult = (currentPage - 1) * careerResultsPageSize;
  const lastResult = Math.min(firstResult + careerResultsPageSize, matches.length);
  useEffect(() => {
    if (focusSearch) document.getElementById('career-world-search')?.focus();
  }, [focusSearch]);

  function openDirectory(values?: Record<string, string>) {
    setPage(1);
    setShowAll(false);
    onNavigate('worlds', values);
  }

  return <section>
    <button type="button" onClick={() => selectedField && selectedWorld ? openDirectory({ world: selectedWorld.id }) : selectedWorld ? openDirectory() : onNavigate('home')}>
      <ArrowLeft aria-hidden="true" />{selectedField && selectedWorld ? selectedWorld.title : selectedWorld ? 'All career worlds' : 'Careers home'}
    </button>
    <div className="discovery-line discovery-browser">
      <div>
        <h2>{selectedField?.[1].title ?? selectedWorld?.title ?? 'Explore career worlds'}</h2>
        <p>{selectedField?.[1].why ?? selectedWorld?.description ?? `Explore ${careers.length} careers by sector, subject or job title.`}</p>
      </div>
      <label htmlFor="career-world-search"><span>Search careers</span>
        <TextInput id="career-world-search" value={query} onChange={event => { setQuery(event.target.value); setPage(1); }}
          placeholder="e.g. nail technician or call centre" />
      </label>
      <label htmlFor="career-subject-filter">Explore by subject
        <select id="career-subject-filter" value={subject} onChange={event => { setSubject(event.target.value); setPage(1); }}>
          <option value="">All subjects</option>
          {careerSubjectOptions.map(option => <option key={option}>{option}</option>)}
        </select>
      </label>
    </div>
    {!selectedWorld && !hasFilters && !showAll ? <>
      <WorldList worlds={worlds} careers={careers} onSelect={world => openDirectory({ world })} />
      <button type="button" onClick={() => setShowAll(true)}>Browse all careers <ArrowRight aria-hidden="true" /></button>
    </> :
      selectedWorld && !selectedField && fields.length > 0 && !hasFilters ? <>
        <h3>Fields in {selectedWorld.title}</h3>
        <div className="discovery-worlds">
          {fields.map(([id, field]) => <button className="discovery-row" key={id} type="button" onClick={() => openDirectory({ world: selectedWorld.id, field: id })}>
            <CareerArtwork id={field.artwork} sizes="(min-width: 1024px) 144px, 70px" className="discovery-thumb" />
            <span><strong>{field.title}</strong><small>{candidates.filter(career => career.fieldId === id).length} careers</small></span>
            <ChevronRight aria-hidden="true" />
          </button>)}
        </div>
      </> :
      <div>
        <p className="discovery-result-count" id="career-results" role="status" tabIndex={-1}>
          {matches.length > careerResultsPageSize ? `Showing ${resultRange(firstResult + 1, lastResult)} of ${matches.length} careers` : `${matches.length} ${matches.length === 1 ? 'result' : 'results'}`}
        </p>
        {subject && <p>These careers can use {subject}. Check each programme for its entry requirements.</p>}
        <div className="discovery-career-results">
          {matches.slice(firstResult, lastResult).map(career => <CareerRow career={career} key={career.id} onOpen={() => onNavigate('career', { career: career.id })}
            onToggleSave={() => onToggleSave(career.id)} saved={savedIds.includes(career.id)} />)}
        </div>
        <CareerPagination page={currentPage} pageSize={careerResultsPageSize} total={matches.length} label="Career results pages"
          resultsId="career-results" onPageChange={setPage} />
        {!matches.length && <div><h3>No careers match those filters</h3>
          <button type="button" onClick={() => { setQuery(''); setSubject(''); setPage(1); }}>Clear filters <ArrowRight aria-hidden="true" /></button>
        </div>}
      </div>}
  </section>;
}

function CareerRow({ career, saved, onOpen, onToggleSave }: { career: CareerSummary; saved: boolean; onOpen: () => void; onToggleSave: () => void }) {
  return <article className="discovery-entry">
    <button type="button" onClick={onOpen}>
      <CareerArtwork id={careerArtworkId(career.id, career.artworkId)} sizes="(min-width: 1024px) 168px, 70px" className="discovery-thumb" />
      <span><strong>{career.title}</strong>
      <small>{career.description ?? 'Explore this career'}</small></span><ChevronRight aria-hidden="true" />
    </button>
    <button aria-label={`${saved ? 'Remove' : 'Save'} ${career.title}`} aria-pressed={saved} type="button" onClick={onToggleSave}>
      <Bookmark fill={saved ? 'currentColor' : 'none'} aria-hidden="true" />
    </button>
  </article>;
}

export function CareerDetail({ career, careers, programmes, saved, onNavigate, onToggleSave, onAskOdie }: { career: CareerSummary; careers: CareerSummary[]; programmes: CareerProgramme[]; saved: boolean; onNavigate: (view: string, values?: Record<string, string>) => void; onToggleSave: () => void; onAskOdie: (prompt?: string) => void }) {
  const subjects = [...new Set(programmes.flatMap((programme) => programmeRequirements(programme).map((requirement) => requirement.label)))];
  const field = Object.entries(careerFields).find(([id]) => id === career.fieldId);
  const relatedIds = new Set(career.relatedCareerIds);
  if (career.fieldId) {
    for (const item of careers) if (item.id !== career.id && item.fieldId === career.fieldId) relatedIds.add(item.id);
  }
  const relatedCareers = [...relatedIds].map(id => careers.find(item => item.id === id))
    .filter((item): item is CareerSummary => Boolean(item)).slice(0, 5);
  const questions = [
    `What does a ${career.title} actually do?`,
    `What subjects should I consider for ${career.title}?`,
    `What can I study after Grade 12 to work toward ${career.title}?`,
    `What other careers are similar to ${career.title}?`,
  ];
  return <>
    <button onClick={() => onNavigate('worlds')} type="button"><ArrowLeft aria-hidden="true" /> Explore careers</button>
    <div className="discovery-line discovery-head">
      <div>
        {field ? <button type="button" onClick={() => onNavigate('worlds', { world: field[1].sector, field: field[0] })}>
          {field[1].title} <ChevronRight aria-hidden="true" />
        </button> : <small>{career.category}</small>}
        <h2>{career.title}</h2>
      </div>
      <div className="discovery-actions">
        <button type="button" aria-pressed={saved} onClick={onToggleSave}>
          <Bookmark aria-hidden="true" fill={saved ? 'currentColor' : 'none'} />{saved ? 'Saved career' : 'Save career'}
        </button>
        <button type="button" className="discovery-primary" onClick={() => onNavigate('pathway', { career: career.id })}>
          Open My Future Plan <ArrowRight aria-hidden="true" />
        </button>
      </div>
    </div>
    <CareerArtwork id={careerArtworkId(career.id, career.artworkId)} className="discovery-career-banner" sizes="(max-width: 760px) 100vw, 960px" eager />
    <div className="discovery-layout">
      <div>
        <section><h3>What does this career involve?</h3>
          <p>{career.description ?? 'Ask a careers adviser about the work and the skills it involves.'}</p>
        </section>
        {Boolean(career.suggestedSubjects?.length || career.pathCategories?.length || subjects.length) && <section>
          <h3>Subjects that might matter</h3>
          <CareerSchoolSubjects careerId={career.id} />
          {career.pathCategories?.length ? <p>Related fields include {career.pathCategories.join(', ')}.</p> : null}
          {subjects.length > 0 && <>
            <p>Subject requirements vary by programme. These are the options listed across the study routes.</p>
            <ul className="subject-options">{subjects.map(subject => <li key={subject}>{subject}</li>)}</ul>
            <p>Compare minimum marks and alternatives in My Future Plan.</p>
          </>}
        </section>}
        <section>
          <h3>How could I get there?</h3>
          {career.educationRoutes?.length ? <ul>{career.educationRoutes.map(route =>
            <li key={route}><GraduationCap aria-hidden="true" />{route}</li>)}</ul>
            : null}
          <CareerTrainingOptions careerId={career.id} />
          <button type="button" onClick={() => onNavigate('study')}>
            Explore universities and other study options <ArrowRight aria-hidden="true" />
          </button>
        </section>
      </div>
      <aside>
        {relatedCareers.length > 0 && <section><h3>Related careers</h3>
          {relatedCareers.map(related => <button className="discovery-row" key={related.id} type="button"
            onClick={() => onNavigate('career', { career: related.id })}>{related.title}<ChevronRight aria-hidden="true" /></button>)}
        </section>}
        <section><h3>Ask Odie about this career</h3><OdiePrompts prompts={questions} onAskOdie={onAskOdie} /></section>
      </aside>
    </div>
  </>;
}
