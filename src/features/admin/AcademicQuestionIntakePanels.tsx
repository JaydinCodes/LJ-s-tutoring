import { useEffect, useState, type FormEvent } from 'react';
import { Card } from '../../components/ui/Card';
import { MathEquation, MathText } from '../learning/LearnerMath';
import { useAsyncResource } from '../../hooks/useAsyncResource';
import { academicMessage, asRecord, humanise, parseDraftBatch, parseLocalReview, parseLocalProvenance,
  type LocalExtraction, type LocalProvenance } from './academicQuestionIntake';
import {
  importAcademicBatch, listAcademicEvidence, loadImportBatches, readAcademicEvidence, uploadAcademicEvidence, type ImportPreview,
} from './academicQuestionBankRepository';

export const inputStyle = 'min-w-0 rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-950';
export const buttonStyle = 'min-h-10 rounded-lg border border-slate-300 px-3 py-2 text-sm font-medium disabled:opacity-50 dark:border-slate-700';
export const primaryStyle = 'min-h-10 rounded-lg bg-brand-aegean px-4 py-2 text-sm font-semibold text-white disabled:opacity-50';

export function QuestionMath({ value }: { value: string }) {
  const text = value.trim();
  if (text.includes('\\(') || text.includes('\\[')) return <MathText value={value} />;
  // The extractor emits standalone formulas alongside ordinary sentences. Existing
  // authored text continues to use the shared explicit math delimiters.
  if (text.length <= 500 && /^[\w\\{}()[\]+*/^=−×÷.,\s-]+$/u.test(text)
    && /\d/.test(text) && /[+*/^=−×÷-]|\\frac/.test(text)
    && !/[a-z]{4,}/i.test(text.replace(/\\(?:frac|sqrt)/g, ''))) {
    const notation = text.replaceAll('−', '-').replaceAll('**', '^')
      .replaceAll('*', '\\cdot ').replaceAll('×', '\\times ').replaceAll('÷', '\\div ');
    return <MathEquation value={notation} />;
  }
  return <MathText value={value} />;
}

export function ImportWorkspace({ onImported }: { onImported: (first: string | null) => void }) {
  const batches = useAsyncResource(loadImportBatches, []);
  const [input, setInput] = useState('');
  const [label, setLabel] = useState('');
  const [request, setRequest] = useState('');
  const [preview, setPreview] = useState<ImportPreview | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [result, setResult] = useState('');

  function invalidate() {
    setPreview(null);
    setRequest('');
    setError('');
    setResult('');
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError('');
    setResult('');
    setBusy(true);
    const key = request || crypto.randomUUID();
    const apply = (event.nativeEvent as SubmitEvent).submitter?.getAttribute('value') === 'import';
    try {
      if (apply && !preview?.valid) return;
      const rows = parseDraftBatch(input);
      setRequest(key);
      const response = await importAcademicBatch(rows, label.trim(), key, !apply);
      setPreview(response);
      if (apply && response.valid) {
        setResult(response.replayed ? 'Existing batch recovered. No duplicate drafts were created.' : 'Drafts imported.');
        await batches.reload();
        onImported(response.created[0] ?? null);
      }
    } catch (cause) {
      setError(academicMessage(cause));
    } finally {
      setBusy(false);
    }
  }

  return <Card className="space-y-4">
    <h2 className="text-xl font-semibold">Draft imports</h2>
    <form onSubmit={(event) => void submit(event)} className="grid gap-3">
      <label className="grid gap-1 text-sm font-medium">Batch name
        <input className={inputStyle} maxLength={120} required disabled={busy} value={label}
          onChange={(event) => { setLabel(event.target.value); invalidate(); }} />
      </label>
      <label className="grid gap-1 text-sm font-medium">Import JSON file
        <input className={inputStyle} type="file" accept=".json,application/json" disabled={busy}
          onChange={(event) => {
            const file = event.target.files?.[0];
            if (!file) return;
            invalidate();
            if (file.size > 1500000) { setError('Choose a batch file smaller than 1.5 MB.'); return; }
            setBusy(true);
            void file.text().then((value) => {
              setInput(value);
              setLabel(file.name.replace(/\.json$/i, '').slice(0, 120));
            }).catch((cause: unknown) => setError(academicMessage(cause))).finally(() => setBusy(false));
          }} />
      </label>
      <label className="grid gap-1 text-sm font-medium">Draft records
        <textarea className={inputStyle + ' min-h-32 font-mono'} value={input} required disabled={busy}
          spellCheck={false} onChange={(event) => { setInput(event.target.value); invalidate(); }} />
      </label>
      <div className="flex flex-wrap gap-2">
        <button className={buttonStyle} value="preview" disabled={busy}>Preview dry run</button>
        <button className={primaryStyle} value="import" disabled={busy || !preview?.valid || Boolean(result)}>
          Import as drafts
        </button>
      </div>
    </form>
    {busy && <p role="status">Checking the draft batch…</p>}
    {error && <p role="alert" className="text-red-700 dark:text-red-300">{error}</p>}
    {result && <p role="status" className="text-emerald-700 dark:text-emerald-300">{result}</p>}
    {preview && !result && <section aria-label="Import preview" className="space-y-2">
      <p className="font-medium" role="status">{preview.replayed ? 'This batch has already been imported.' :
        preview.valid ? 'All records passed draft validation.' : 'Resolve the validation errors before importing.'}</p>
      <ul className="max-h-64 space-y-2 overflow-y-auto text-sm">
        {preview.preview.map((row) => <li key={row.index} className="rounded-lg border p-3">
          <p className="font-medium break-all">{row.index}. {row.itemCode || 'Invalid record'} {row.skillCode && <>· {row.skillCode}</>}</p>
          {row.prompt && <p className="break-words"><QuestionMath value={row.prompt} /></p>}
          {row.warnings.length > 0 && <p>Warnings · {row.warnings.map(humanise).join(', ')}</p>}
        </li>)}
        {preview.errors.map((entry, index) => <li key={index} className="text-red-700 dark:text-red-300">
          {entry.index > 0 ? 'Record ' + entry.index + ' · ' : ''}{humanise(entry.code)}
        </li>)}
      </ul>
    </section>}
    <section aria-label="Recent import batches" className="border-t pt-4">
      <h3 className="font-semibold">Recent batches</h3>
      {batches.loading && <p role="status">Loading batches…</p>}
      {batches.error && <p role="alert">{batches.error} <button className={buttonStyle} onClick={() => void batches.reload()}>Retry</button></p>}
      {!batches.loading && batches.data?.length === 0 && <p className="text-sm">No draft batches have been imported.</p>}
      <ul className="mt-2 divide-y">
        {batches.data?.map((batch) => <li className="flex flex-wrap justify-between gap-2 py-2 text-sm" key={batch.id}>
          <span className="font-medium">{batch.label}</span><span>{batch.item_count} drafts · {new Date(batch.created_at).toLocaleString()}</span>
        </li>)}
      </ul>
    </section>
  </Card>;
}

function LocationList({ locations }: { locations: unknown[] }) {
  if (!locations.length) return null;
  return <ul className="max-h-36 overflow-y-auto text-sm">
    {locations.slice(0, 30).map((row, index) => {
      const value = asRecord(row);
      if (!value) return null;
      const page = typeof value.page === 'number' ? 'Page ' + value.page : '';
      const locator = typeof value.locator === 'string' ? value.locator : '';
      const box = Array.isArray(value.bbox) ? value.bbox.filter((coordinate) => typeof coordinate === 'number').join(', ') : '';
      return <li key={index} className="break-all">{[page, locator, box].filter(Boolean).join(' · ')}</li>;
    })}
  </ul>;
}

export { LocationList };

export function ExtractionWorkspace() {
  const [rows, setRows] = useState<LocalExtraction[]>([]);
  const [selected, setSelected] = useState<LocalExtraction | null>(null);
  const [error, setError] = useState('');
  const [search, setSearch] = useState('');
  const [offset, setOffset] = useState(0);
  const [loading, setLoading] = useState(false);
  const [provenance, setProvenance] = useState(() => new Map<string, LocalProvenance>());
  const [localFile, setLocalFile] = useState<{ name: string; url: string; image: boolean } | null>(null);
  useEffect(() => () => { if (localFile) URL.revokeObjectURL(localFile.url); }, [localFile]);
  const origin = selected ? provenance.get(selected.id) : undefined;
  const query = search.trim().toLowerCase();
  const filtered = rows.filter((row) => !query || [row.id, row.prompt, row.skill, ...row.flags].some((value) => value.toLowerCase().includes(query)));

  async function load(file: File) {
    setError('');
    setLoading(true);
    setRows([]);
    setSelected(null);
    setLocalFile(null);
    setSearch('');
    setOffset(0);
    try {
      if (file.size > 30000000) throw new Error('Choose a question review file smaller than 30 MB.');
      const raw: unknown = JSON.parse(await file.text());
      const review = parseLocalReview(raw);
      setRows(review.rows);
      if (review.provenance) setProvenance(review.provenance);
    } catch (cause) {
      setError(academicMessage(cause));
    } finally {
      setLoading(false);
    }
  }

  async function loadProvenance(file: File) {
    setError('');
    try {
      if (file.size > 30000000) throw new Error('Choose a provenance file smaller than 30 MB.');
      const raw: unknown = JSON.parse(await file.text());
      setProvenance(parseLocalProvenance(raw));
    } catch (cause) {
      setError(academicMessage(cause));
    }
  }

  return <Card className="space-y-4">
    <h2 className="text-xl font-semibold">Local extraction review</h2>
    <p className="text-sm">Open a review packet to inspect its questions and source evidence together.</p>
    <label className="grid gap-1 text-sm font-medium">Review packet or Packet 01 questions.json
      <input className={inputStyle} type="file" disabled={loading} accept=".json,application/json" onChange={(event) => {
        const file = event.target.files?.[0];
        if (file) void load(file);
      }} />
    </label>
    <label className="grid gap-1 text-sm font-medium">Packet 01 provenance.json
      <input className={inputStyle} type="file" accept=".json,application/json" onChange={(event) => {
        const file = event.target.files?.[0];
        if (file) void loadProvenance(file);
      }} />
    </label>
    {loading && <p role="status">Opening question records…</p>}
    {error && <p role="alert" className="text-red-700 dark:text-red-300">{error}</p>}
    {rows.length > 0 && <>
      <p role="status" className="text-sm">{rows.length} records · {rows.filter((row) => row.candidate).length} import candidates</p>
      <input aria-label="Search extracted questions" type="search" className={inputStyle} value={search}
        onChange={(event) => { setSearch(event.target.value); setOffset(0); }} />
      <ul className="divide-y">
        {filtered.slice(offset, offset + 15).map((row) => <li key={row.id} className="flex items-start justify-between gap-3 py-2 text-sm">
          <span className="min-w-0 break-words">{row.prompt.slice(0, 180) || row.id}</span>
          <button className={buttonStyle} onClick={() => { setSelected(row); setLocalFile(null); }}>Inspect</button>
        </li>)}
      </ul>
      {filtered.length === 0 && <p>No extracted records match.</p>}
      <div className="flex gap-2">
        <button className={buttonStyle} disabled={offset === 0} onClick={() => setOffset(offset - 15)}>Previous</button>
        <button className={buttonStyle} disabled={offset + 15 >= filtered.length} onClick={() => setOffset(offset + 15)}>Next</button>
      </div>
    </>}
    {selected && <section aria-label="Extraction evidence" className="space-y-3 rounded-xl border p-4 text-sm">
      <h3 className="break-all font-semibold">{selected.id}</h3>
      <p className="whitespace-pre-wrap break-words"><QuestionMath value={selected.prompt} /></p>
      <p>{humanise(selected.confidence)} confidence · {selected.skill || 'Skill needs review'}</p>
      {origin && <div className="space-y-1 break-all"><p>{origin.path}</p><p className="text-xs">SHA-256 {origin.sha256}</p></div>}
      <p>Source answer · {selected.sourceAnswer ? <QuestionMath value={selected.sourceAnswer} /> : 'Unresolved'}</p>
      <p>Independent calculation · {selected.calculated ? <QuestionMath value={selected.calculated} /> : 'Unavailable'}</p>
      {!!selected.flags.length && <ul className="list-disc pl-5">{selected.flags.map((flag) => <li key={flag}>{humanise(flag)}</li>)}</ul>}
      <LocationList locations={selected.locations} />
      {!!selected.assets.length && <p className="break-words">Local evidence files · {(origin?.assets ?? selected.assets).join(', ')}</p>}
      <label className="grid gap-1 text-sm font-medium">Open local source or diagram
        <input type="file" className={inputStyle} accept=".pdf,.png,.jpeg,.jpg,.webp" onChange={(event) => {
          const file = event.target.files?.[0];
          if (!file) return;
          const image = ['image/png', 'image/jpeg', 'image/webp'].includes(file.type);
          if (image || file.type === 'application/pdf') {
            setLocalFile({ url: URL.createObjectURL(file), name: file.name, image });
          } else setError('Choose a supported PDF or raster image.');
        }} />
      </label>
      {localFile && <div className="space-y-2">
        {localFile.image && <img className="max-h-96 max-w-full rounded-lg object-contain" src={localFile.url} alt={localFile.name} />}
        <a className="underline" href={localFile.url} download={localFile.name}>Download local evidence</a>
      </div>}
      <details><summary>Raw source text</summary><p className="whitespace-pre-wrap break-words">{selected.raw}</p></details>
    </section>}
  </Card>;
}

export function EvidenceViewer({ item }: { item: string }) {
  const evidence = useAsyncResource(() => listAcademicEvidence(item), [item]);
  const [error, setError] = useState('');
  const [uploading, setUploading] = useState(false);
  const [selection, setSelection] = useState<{ url: string; name: string; image: boolean } | null>(null);
  useEffect(() => () => { if (selection) URL.revokeObjectURL(selection.url); }, [selection]);

  async function view(name: string) {
    setError('');
    try {
      const bytes = await readAcademicEvidence(item, name);
      const image = ['image/png', 'image/jpeg', 'image/webp'].includes(bytes.type);
      setSelection({ url: URL.createObjectURL(bytes), name, image });
    } catch (cause) {
      setError(academicMessage(cause));
    }
  }

  async function upload(file: File) {
    setUploading(true);
    setError('');
    try {
      await uploadAcademicEvidence(item, file);
      await evidence.reload();
    } catch (cause) {
      setError(academicMessage(cause));
    } finally {
      setUploading(false);
    }
  }

  return <section aria-label="Private source files" className="space-y-2">
    <h4 className="font-semibold">Private source files</h4>
    {evidence.loading && <p role="status">Loading source files…</p>}
    {evidence.error && <p role="alert">{evidence.error} <button className={buttonStyle} onClick={() => void evidence.reload()}>Retry</button></p>}
    {!evidence.loading && evidence.data?.length === 0 && <p className="text-sm">No source files have been attached.</p>}
    {error && <p role="alert" className="text-red-700 dark:text-red-300">{error}</p>}
    <ul className="space-y-2">{evidence.data?.map((file) => <li key={file.id}>
      <button type="button" className={buttonStyle + ' max-w-full break-all text-left'} onClick={() => void view(file.name)}>{file.name}</button>
    </li>)}</ul>
    {selection && <div className="space-y-2">
      {selection.image && <img className="max-h-96 max-w-full rounded-lg object-contain" src={selection.url} alt={selection.name} />}
      <a className="inline-block font-medium underline" href={selection.url} download={selection.name}>Download selected evidence</a>
    </div>}
    <label className="grid gap-1 text-sm font-medium">Attach authorised source or diagram
      <input type="file" className={inputStyle} disabled={uploading} accept=".pdf,.png,.jpg,.jpeg,.webp"
        onChange={(event) => {
          const file = event.target.files?.[0];
          event.target.value = '';
          if (file) void upload(file);
        }} />
    </label>
    {uploading && <p role="status">Uploading private evidence…</p>}
  </section>;
}
