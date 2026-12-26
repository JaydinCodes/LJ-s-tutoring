import { useState } from 'react';
import { ArrowLeft, ExternalLink } from 'lucide-react';
import { CareerArtwork } from './CareerArtwork';
import { CareerPagination, resultRange } from './CareerPagination';
import guide from './careersStudyGuide.json';
import type { CareerInstitution, CareerProgramme } from './studentCareersRepository';

const sections = [
  { id: 'universities', label: 'Public universities' },
  { id: 'providers', label: 'Colleges and providers' },
  { id: 'entry', label: 'Routes into study' },
  { id: 'courses', label: 'Short courses' },
] as const;
type SectionId = typeof sections[number]['id'];

const providerArt = new Set(['eduvos', 'boston', 'uwc', 'uct', 'stellenbosch', 'false-bay', 'northlink', 'rosebank']);
const areas = [...new Set(guide.universities.map(item => item.region))].sort();
const routeGroups = [...new Set(guide.routes.map(item => item.group))];
const courseTopics = [...new Set(guide.shortCourses.map(item => item.topic))];
const cardSizes = '(max-width: 580px) 100vw, (max-width: 1024px) 50vw, 33vw';
const studyPageSize = 6;

function SourceLink({ href, label }: { href: string; label: string }) {
  return <a href={href}>{label}<ExternalLink aria-hidden="true" /></a>;
}

function StudyFilter({ label, options, value, onChange }: {
  label: string;
  options: string[];
  value: string;
  onChange: (value: string) => void;
}) {
  return <label>{label}<select value={value} onChange={event => onChange(event.target.value)}>
    <option value="">All</option>
    {options.map(option => <option key={option}>{option}</option>)}
  </select></label>;
}

function Universities() {
  const [area, setArea] = useState('');
  const [query, setQuery] = useState('');
  const [page, setPage] = useState(1);
  const search = query.trim().toLowerCase();
  const universities = guide.universities.filter(item => (!area || item.region === area)
    && `${item.name} ${item.code} ${item.region}`.toLowerCase().includes(search));
  const firstResult = (page - 1) * studyPageSize;
  const lastResult = Math.min(firstResult + studyPageSize, universities.length);
  const resultCount = universities.length > studyPageSize
    ? `Showing ${resultRange(firstResult + 1, lastResult)} of ${universities.length} public universities`
    : `${universities.length} of ${guide.universities.length} public universities`;

  return <section className="discovery-study-section">
    <h3>Public university directory</h3>
    <div className="discovery-study-filters discovery-university-filters">
      <label>Search public universities<input id="university-search" type="search" value={query}
        onChange={event => { setQuery(event.target.value); setPage(1); }} placeholder="e.g. UCT" /></label>
      <StudyFilter label="Main location" options={areas} value={area} onChange={value => { setArea(value); setPage(1); }} />
    </div>
    <p className="discovery-result-count" id="university-results" role="status" tabIndex={-1}>
      {universities.length ? resultCount : 'No universities match those filters.'}
    </p>
    {universities.length ? <ul className="discovery-study-grid" aria-label="Public university results">
      {universities.slice(firstResult, lastResult).map(item => <li className="discovery-study-card discovery-university-card" key={item.code}>
        <a href={item.url} aria-labelledby={`university-${item.code}`} aria-describedby={`university-location-${item.code}`}>
          <img src={`/images/careers/universities/${item.code.toLowerCase()}.webp`} width="480" height="228" alt="" loading="lazy" decoding="async" />
          <div>
            <small id={`university-location-${item.code}`}>{item.code} · {item.region}</small>
            <h4 id={`university-${item.code}`}>{item.name}</h4>
            <span>Official website <ExternalLink aria-hidden="true" /></span>
          </div>
        </a>
      </li>)}
    </ul> : <button type="button" onClick={() => {
      setArea(''); setQuery(''); setPage(1);
      document.getElementById('university-search')?.focus();
    }}>Clear university filters</button>}
    <CareerPagination page={page} pageSize={studyPageSize} total={universities.length} resultsId="university-results"
      label="University results pages" onPageChange={setPage} />
    <div className="discovery-actions">
      <SourceLink href={guide.directories.universities} label="Universities South Africa" />
      <SourceLink href={guide.directories.dhet} label="DHET university list" />
    </div>
    <small>Some universities have campuses in other provinces. Check the official website for campus details.</small>
  </section>;
}

function Providers({ institutions, programmes }: { institutions: CareerInstitution[]; programmes: CareerProgramme[] }) {
  const [page, setPage] = useState(1);
  const currentPage = Math.min(page, Math.max(1, Math.ceil(institutions.length / studyPageSize)));
  const firstResult = (currentPage - 1) * studyPageSize;
  const updatedLinks: Record<string, string> = guide.providerLinks;
  return <section className="discovery-study-section">
    <h3>Providers in your Careers catalogue</h3>
    <p>Confirm the current qualification name, campus and requirements with the provider.</p>
    {!institutions.length && <p>No providers are currently listed in the Careers catalogue.</p>}
    {institutions.length > 0 && <p className="discovery-result-count" id="provider-results" role="status" tabIndex={-1}>
      Showing {resultRange(firstResult + 1, Math.min(firstResult + studyPageSize, institutions.length))} of {institutions.length} providers
    </p>}
    <div className="discovery-study-grid">
      {institutions.slice(firstResult, firstResult + studyPageSize).map(institution => {
        const entries = programmes.filter(programme => programme.institutionId === institution.id);
        const url = updatedLinks[institution.id] ?? institution.sourceUrl;
        return <article className="discovery-study-card" key={institution.id}>
          <CareerArtwork id={providerArt.has(institution.id) ? `provider-${institution.id}` : 'study-hero'} sizes={cardSizes} />
          <div>
            <h4>{institution.name}</h4>
            {entries.length > 0 && <details>
              <summary>{entries.length} programme {entries.length === 1 ? 'reference' : 'references'}</summary>
              <ul>{entries.map(programme => <li key={programme.id}>{programme.programmeName}</li>)}</ul>
            </details>}
            {url && <SourceLink href={url} label="Provider website" />}
          </div>
        </article>;
      })}
    </div>
    <CareerPagination page={currentPage} pageSize={studyPageSize} total={institutions.length} resultsId="provider-results"
      label="Provider results pages" onPageChange={setPage} />
  </section>;
}

function EntryRoutes() {
  const [group, setGroup] = useState('');
  const [page, setPage] = useState(1);
  const routes = guide.routes.filter(route => !group || route.group === group);
  const firstResult = (page - 1) * studyPageSize;
  return <section className="discovery-study-section">
    <h3>Routes into university study</h3>
    <p>Find an option based on your school results, previous study, vocational qualifications or experience.</p>
    <div className="discovery-study-filters">
      <StudyFilter label="Starting point" options={routeGroups} value={group} onChange={value => { setGroup(value); setPage(1); }} />
    </div>
    <p className="discovery-result-count" id="study-route-results" role="status" tabIndex={-1}>
      {routes.length > studyPageSize
        ? `Showing ${resultRange(firstResult + 1, Math.min(firstResult + studyPageSize, routes.length))} of ${routes.length} routes`
        : `${routes.length} of ${guide.routes.length} routes`}
    </p>
    <div className="discovery-study-grid">
      {routes.slice(firstResult, firstResult + studyPageSize).map(route => <article className="discovery-study-card" key={route.title}>
        <CareerArtwork id={route.image} sizes={cardSizes} />
        <div>
          <h4>{route.title}</h4><p>{route.summary}</p><p><strong>Next step.</strong> {route.action}</p>
          {route.links.map(([label, url]) => <SourceLink key={url} href={url} label={label} />)}
        </div>
      </article>)}
    </div>
    <CareerPagination page={page} pageSize={studyPageSize} total={routes.length} resultsId="study-route-results"
      label="Study route pages" onPageChange={setPage} />
    <section className="discovery-study-section">
      <h3>{guide.selection.title}</h3>
      <div className="discovery-study-note">
        <CareerArtwork id={guide.selection.image} sizes="(max-width: 580px) 100vw, 280px" />
        <div><p>{guide.selection.summary}</p>
          {guide.selection.links.map(([label, url]) => <SourceLink key={url} href={url} label={label} />)}
        </div>
      </div>
      <h4 className="mt-5">Before you apply</h4>
      <p>Compare subject requirements, closing dates, the qualification’s registration and funding eligibility for your intended intake.</p>
      <div className="discovery-actions">
        <SourceLink href={guide.directories.qualifications} label="Search registered qualifications" />
        <SourceLink href={guide.directories.privateProviders} label="Check private provider registration" />
        <SourceLink href="https://www.nsfas.org.za/content/bursary-scheme.html" label="Check NSFAS funding" />
      </div>
    </section>
  </section>;
}

function ShortCourses() {
  const [topic, setTopic] = useState('');
  const [page, setPage] = useState(1);
  const courses = guide.shortCourses.filter(course => !topic || course.topic === topic);
  const firstResult = (page - 1) * studyPageSize;
  return <section className="discovery-study-section">
    <h3>Short courses and practice</h3>
    <p>Explore a skill and check registration, fees and the award with the provider. Ask the receiving institution whether it recognises the course for admission or credit.</p>
    <div className="discovery-study-filters">
      <StudyFilter label="Skill area" options={courseTopics} value={topic} onChange={value => { setTopic(value); setPage(1); }} />
    </div>
    <p className="discovery-result-count" id="short-course-results" role="status" tabIndex={-1}>
      {courses.length > studyPageSize
        ? `Showing ${resultRange(firstResult + 1, Math.min(firstResult + studyPageSize, courses.length))} of ${courses.length} short courses`
        : `${courses.length} of ${guide.shortCourses.length} short courses`}
    </p>
    <div className="discovery-study-grid">
      {courses.slice(firstResult, firstResult + studyPageSize).map(course => <article className="discovery-study-card" key={course.title}>
        <CareerArtwork id={course.image} sizes={cardSizes} />
        <div><small>{course.provider}</small><h4>{course.title}</h4><p>{course.skill}</p>
          <SourceLink href={course.link} label="Official course details" />
        </div>
      </article>)}
    </div>
    <CareerPagination page={page} pageSize={studyPageSize} total={courses.length} resultsId="short-course-results"
      label="Short course pages" onPageChange={setPage} />
    <div className="discovery-actions mt-5">
      {guide.openPractice.map(item => <SourceLink key={item.url} href={item.url} label={`${item.title} · ${item.provider}`} />)}
    </div>
  </section>;
}

export default function CareerStudyGuide({ section, institutions, programmes, onBack, onSectionChange }: {
  section: string | null;
  institutions: CareerInstitution[];
  programmes: CareerProgramme[];
  onBack: () => void;
  onSectionChange: (id: SectionId) => void;
}) {
  const active = sections.find(item => item.id === section)?.id ?? 'universities';
  return <>
    <button onClick={onBack} type="button"><ArrowLeft aria-hidden="true" /> Careers home</button>
    <section className="discovery-intro discovery-study-intro">
      <div><h2>Study options</h2><p>Compare institutions, study routes and short courses.</p></div>
      <CareerArtwork id="study-hero" className="discovery-cover" sizes="(max-width: 760px) 100vw, 42vw" eager />
    </section>
    <nav aria-label="Study options" className="discovery-actions discovery-study-nav">
      {sections.map(item => <button key={item.id} type="button" aria-current={item.id === active ? 'page' : undefined}
        onClick={() => onSectionChange(item.id)}>{item.label}</button>)}
    </nav>
    {active === 'universities' && <Universities />}
    {active === 'providers' && <Providers institutions={institutions} programmes={programmes} />}
    {active === 'entry' && <EntryRoutes />}
    {active === 'courses' && <ShortCourses />}
    <small>Study sources checked {guide.reviewed}. Check current requirements with the institution when you apply.</small>
  </>;
}
