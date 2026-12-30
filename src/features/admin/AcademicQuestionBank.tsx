import { useState, type FormEvent } from 'react';
import { useSearchParams } from 'react-router-dom';
import { Card } from '../../components/ui/Card';
import { useAsyncResource } from '../../hooks/useAsyncResource';
import { loadAcademicCatalog, loadAcademicFilters, type BankFilters } from './academicQuestionBankRepository';
import { humanise } from './academicQuestionIntake';
import { buttonStyle, ExtractionWorkspace, ImportWorkspace, inputStyle, QuestionMath } from './AcademicQuestionIntakePanels';
import { ReviewPanel } from './AcademicQuestionReviewPanel';

const blankFilters: BankFilters = { search: '', grade: '', subject: '', topic: '', skill: '', difficulty: '', cognitiveLevel: '', status: '' };
const pageSize = 25;

export function AcademicQuestionBank({ reloadVersion }: { reloadVersion: number }) {
  const [params] = useSearchParams();
  const [mode, setMode] = useState<'catalog' | 'imports' | 'extraction'>('catalog');
  const initialSearch = params.get('search')?.slice(0, 160) ?? '';
  const [filters, setFilters] = useState<BankFilters>(() => ({ ...blankFilters, search: initialSearch.trim() }));
  const [search, setSearch] = useState(initialSearch);
  const [page, setPage] = useState(1);
  const exactVersion = params.get('questionVersion') ?? params.get('version');
  const validExactVersion = exactVersion && /^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i.test(exactVersion)
    ? exactVersion
    : null;
  const [selected, setSelected] = useState<string | null>(validExactVersion);
  const invalidVersionLink = Boolean(exactVersion && !validExactVersion);
  const catalogue = useAsyncResource(() => loadAcademicCatalog(filters, page), [filters, page, reloadVersion]);
  const filterOptions = useAsyncResource(loadAcademicFilters, []);

  function filter(name: keyof BankFilters, value: string) {
    setPage(1);
    setFilters((current) => ({ ...current, [name]: value }));
  }

  function submitSearch(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    filter('search', search.trim());
  }

  const options = filterOptions.data ?? [];
  const unique = (values: string[]) => Array.from(new Set(values)).sort((left, right) => left.localeCompare(right, undefined, { numeric: true }));
  const select = (label: string, name: keyof BankFilters, values: string[], format = (value: string) => value) => {
    const id = `question-bank-filter-${name}`;
    return <div className="grid gap-1 text-sm font-medium" key={name}>
      <label htmlFor={id}>{label}</label>
      <select id={id} className={inputStyle} value={filters[name]} onChange={(event) => filter(name, event.target.value)}>
        <option value="">All</option>
        {values.map((value) => <option value={value} key={value}>{format(value)}</option>)}
      </select>
    </div>;
  };

  return <section id="question-bank" className="space-y-4" aria-labelledby="question-bank-heading">
    <div className="flex flex-wrap items-center justify-between gap-3">
      <h2 id="question-bank-heading" className="text-2xl font-semibold">Academic question bank</h2>
      <nav aria-label="Question bank views" className="flex flex-wrap gap-2">
        <button className={buttonStyle} aria-pressed={mode === 'catalog'} onClick={() => setMode('catalog')}>Catalogue</button>
        <button className={buttonStyle} aria-pressed={mode === 'imports'} onClick={() => setMode('imports')}>Draft imports</button>
        <button className={buttonStyle} aria-pressed={mode === 'extraction'} onClick={() => setMode('extraction')}>Local extraction review</button>
      </nav>
    </div>
    {invalidVersionLink && <p role="alert">This question version link is invalid. Use the catalogue to find the item.</p>}
    {mode === 'imports' && <ImportWorkspace onImported={(first) => {
      if (first) setSelected(first);
      void catalogue.reload();
    }} />}
    {mode === 'extraction' && <ExtractionWorkspace />}
    {mode === 'catalog' && <Card className="space-y-4">
      <form className="flex flex-wrap items-end gap-2" onSubmit={submitSearch}>
        <label className="grid min-w-0 basis-full gap-1 text-sm font-medium sm:flex-1">Search questions
          <input className={inputStyle} type="search" maxLength={200} value={search} placeholder="Code, prompt or skill"
            onChange={(event) => setSearch(event.target.value)} />
        </label>
        <button className={buttonStyle}>Search</button>
        <button type="button" className={buttonStyle} onClick={() => { setSearch(''); setFilters(blankFilters); setPage(1); }}>Clear filters</button>
      </form>
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        {select('Grade', 'grade', unique(options.map((option) => option.grade)))}
        {select('Subject', 'subject', unique(options.map((option) => option.subject)))}
        {select('Topic', 'topic', unique(options.map((option) => option.topic)))}
        {select('Skill', 'skill', unique(options.map((option) => option.code)))}
        {select('Difficulty', 'difficulty', ['1','2','3','4','5'])}
        {select('Cognitive level', 'cognitiveLevel', ['knowledge','routine','complex','problem_solving'], humanise)}
        {select('Review status', 'status', ['draft','in_review','approved','rejected','retired'], humanise)}
      </div>
      {filterOptions.error && <p role="alert">{filterOptions.error} <button className={buttonStyle} onClick={() => void filterOptions.reload()}>Retry filters</button></p>}
      {catalogue.loading && <p role="status">Loading question versions…</p>}
      {catalogue.error && <p role="alert">{catalogue.error} <button className={buttonStyle} onClick={() => void catalogue.reload()}>Retry catalogue</button></p>}
      {!catalogue.loading && catalogue.data && <>
        {catalogue.data.items.length === 0 ? <p>No question versions match these filters.</p> : <>
          <ul className="divide-y sm:hidden" aria-label="Question versions">
            {catalogue.data.items.map((item) => <li key={item.id} className="space-y-2 py-3 text-sm">
              <p className="break-all font-semibold">{item.item_code} · v{item.version_number}</p>
              <p className="break-words"><QuestionMath value={item.prompt.length > 400 ? item.prompt.slice(0, 400) + '…' : item.prompt} /></p>
              <p>{item.grade} · {item.subject_name} · {item.topic ?? 'Topic unassigned'}</p>
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span>{humanise(item.review_status)}{item.confidence && ' · ' + humanise(item.confidence) + ' confidence'}</span>
                <button className={buttonStyle} aria-label={'Review ' + item.item_code + ' version ' + item.version_number}
                  onClick={() => setSelected(item.id)}>Review</button>
              </div>
            </li>)}
          </ul>
          <div className="hidden overflow-x-auto sm:block">
          <table className="w-full min-w-[45rem] text-left text-sm">
            <caption className="sr-only">Question versions matching the catalogue filters</caption>
            <thead><tr>
              <th scope="col" className="py-2 pr-3">Question</th><th scope="col" className="pr-3">Curriculum</th>
              <th scope="col" className="pr-3">Review status</th><th scope="col">Action</th>
            </tr></thead>
            <tbody>{catalogue.data.items.map((item) => <tr key={item.id} className="border-t align-top">
              <td className="max-w-xl py-2 pr-3"><p className="font-semibold break-all">{item.item_code} · v{item.version_number}</p>
                <p className="mt-1 break-words"><QuestionMath value={item.prompt.length > 400 ? item.prompt.slice(0, 400) + '…' : item.prompt} /></p></td>
              <td className="py-2 pr-3">{item.grade} · {item.subject_name}<br />{item.topic ?? 'Topic unassigned'}<br />
                <span className="text-xs">{item.primary_skill_code ?? 'Skill unassigned'}</span></td>
              <td className="py-2 pr-3">{humanise(item.review_status)}{item.confidence && <p className="text-xs">{humanise(item.confidence)} confidence</p>}</td>
              <td className="py-2"><button className={buttonStyle} aria-label={'Review ' + item.item_code + ' version ' + item.version_number}
                onClick={() => setSelected(item.id)}>Review</button></td>
            </tr>)}</tbody>
          </table>
          </div>
        </>}
        <div className="flex flex-wrap items-center gap-2">
          <button className={buttonStyle} disabled={page === 1} onClick={() => setPage(page - 1)}>Previous page</button>
          <span className="text-sm" aria-live="polite">Page {page} · {catalogue.data.total} {catalogue.data.total === 1 ? 'version' : 'versions'}</span>
          <button className={buttonStyle} disabled={page * pageSize >= catalogue.data.total} onClick={() => setPage(page + 1)}>Next page</button>
        </div>
      </>}
    </Card>}
    {selected && mode !== 'extraction' && <ReviewPanel key={selected} version={selected} onOpen={setSelected}
      onClose={() => setSelected(null)} onChanged={catalogue.reload} />}
  </section>;
}
