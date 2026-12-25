import { useState } from 'react';
import { ArrowLeft, ExternalLink } from 'lucide-react';
import { CareerArtwork } from './CareerArtwork';
import guide from './careersStudyGuide.json';
import type { CareerInstitution, CareerProgramme } from './studentCareersRepository';

const sections = [
  { id: 'universities', label: 'Universities and colleges' },
  { id: 'entry', label: 'Routes into study' },
  { id: 'courses', label: 'Short courses' },
] as const;
type SectionId = typeof sections[number]['id'];

const providerArt = new Set(['eduvos', 'boston', 'uwc', 'uct', 'stellenbosch', 'false-bay', 'northlink', 'rosebank']);
const areas = [...new Set(guide.universities.map(item => item.region))].sort();
const routeGroups = [...new Set(guide.routes.map(item => item.group))];
const courseTopics = [...new Set(guide.shortCourses.map(item => item.topic))];
const cardSizes = '(max-width: 580px) 100vw, (max-width: 1024px) 50vw, 360px';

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

function Universities({ institutions, programmes }: { institutions: CareerInstitution[]; programmes: CareerProgramme[] }) {
  const [area, setArea] = useState('');
  const [query, setQuery] = useState('');
  const search = query.trim().toLowerCase();
  const universities = guide.universities.filter(item => (!area || item.region === area)
    && `${item.name} ${item.code} ${item.region}`.toLowerCase().includes(search));
  const updatedLinks: Record<string, string> = guide.providerLinks;

  return <section className="discovery-study-section">
    <h3>Public university directory</h3>
    <p>Find an official prospectus. Locations refer to the main area for browsing. Some universities also teach in other provinces.</p>
    <div className="discovery-study-filters">
      <StudyFilter label="Main location" options={areas} value={area} onChange={setArea} />
      <label>Search public universities<input type="search" value={query} onChange={event => setQuery(event.target.value)} placeholder="e.g. UCT or Pretoria" /></label>
    </div>
    <p role="status">{universities.length ? `${universities.length} of ${guide.universities.length} public universities` : 'No universities match those filters.'}</p>
    <ul className="discovery-directory">
      {universities.map(item => <li key={item.code}>
        <img src={`/images/careers/universities/${item.code.toLowerCase()}.webp`} width="480" height="228" alt="" loading="lazy" decoding="async" />
        <div><SourceLink href={item.url} label={item.name} /><small>{item.code} · {item.region}</small></div>
      </li>)}
    </ul>
    <div className="discovery-actions">
      <SourceLink href={guide.directories.universities} label="Universities South Africa" />
      <SourceLink href={guide.directories.dhet} label="DHET university list" />
    </div>
    <section className="discovery-study-section">
      <h3>Providers in your Careers catalogue</h3>
      <p>Confirm the current qualification name, campus and requirements with the provider.</p>
      {!institutions.length && <p>No providers are currently listed in the Careers catalogue.</p>}
      <div className="discovery-study-grid">
        {institutions.map(institution => {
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
    </section>
  </section>;
}

function EntryRoutes() {
  const [group, setGroup] = useState('');
  const routes = guide.routes.filter(route => !group || route.group === group);
  return <section className="discovery-study-section">
    <h3>Routes into university study</h3>
    <p>Find an option based on your school results, previous study, vocational qualifications or experience.</p>
    <div className="discovery-study-filters">
      <StudyFilter label="Starting point" options={routeGroups} value={group} onChange={setGroup} />
    </div>
    <p role="status">{routes.length} of {guide.routes.length} routes</p>
    <div className="discovery-study-grid">
      {routes.map(route => <article className="discovery-study-card" key={route.title}>
        <CareerArtwork id={route.image} sizes={cardSizes} />
        <div>
          <h4>{route.title}</h4><p>{route.summary}</p><p><strong>Next step.</strong> {route.action}</p>
          {route.links.map(([label, url]) => <SourceLink key={url} href={url} label={label} />)}
        </div>
      </article>)}
    </div>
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
  const courses = guide.shortCourses.filter(course => !topic || course.topic === topic);
  return <section className="discovery-study-section">
    <h3>Short courses and practice</h3>
    <p>Explore a skill and check registration, fees and the award with the provider. Ask the receiving institution whether it recognises the course for admission or credit.</p>
    <div className="discovery-study-filters">
      <StudyFilter label="Skill area" options={courseTopics} value={topic} onChange={setTopic} />
    </div>
    <p role="status">{courses.length} of {guide.shortCourses.length} short courses</p>
    <div className="discovery-study-grid">
      {courses.map(course => <article className="discovery-study-card" key={course.title}>
        <CareerArtwork id={course.image} sizes={cardSizes} />
        <div><small>{course.provider}</small><h4>{course.title}</h4><p>{course.skill}</p>
          <SourceLink href={course.link} label="Official course details" />
        </div>
      </article>)}
    </div>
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
      <div><h2>Study options</h2><p>Explore universities, find a route into further study, or try a new skill with a short course.</p></div>
      <CareerArtwork id="study-hero" className="discovery-cover" sizes="(max-width: 760px) 100vw, 42vw" eager />
    </section>
    <nav aria-label="Study options" className="discovery-actions discovery-study-nav">
      {sections.map(item => <button key={item.id} type="button" aria-current={item.id === active ? 'page' : undefined}
        onClick={() => onSectionChange(item.id)}>{item.label}</button>)}
    </nav>
    {active === 'universities' && <Universities institutions={institutions} programmes={programmes} />}
    {active === 'entry' && <EntryRoutes />}
    {active === 'courses' && <ShortCourses />}
    <small>Study sources checked {guide.reviewed}. Check current requirements with the institution when you apply.</small>
  </>;
}
