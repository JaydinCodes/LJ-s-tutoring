# Academic document ingestion

Packet 01 adds an offline Python CLI for source discovery, extraction and draft review. The CLI reads originals in place and writes JSON, JSONL and image evidence under a Git-ignored directory. Keep worksheets, memoranda, reviewed benchmarks and generated evidence in approved local storage. Use the default ignored output location or a directory outside the checkout.

## Run locally

From the repository root, use Python 3.11 or newer. Install dependencies once. The OCR package includes the local CPU models. Subsequent ingestion runs work offline.

```powershell
uv venv .venv-ingestion
uv pip install --python .venv-ingestion/Scripts/python.exe -r scripts/academic_ingestion/requirements-ocr.txt
$python = '.venv-ingestion/Scripts/python.exe'
$source = 'C:/path/to/local/Grade 9'
$output = '.odysseus-ingestion/packet01'
& $python -m scripts.academic_ingestion inventory --source $source --output $output
& $python -m scripts.academic_ingestion pilot --source $source --output $output --ocr --benchmark "$output/benchmark.json"
```

Repeat `--source` for additional directories. An exploratory pilot accepts repeatable `--include` path globs and optional `--pilot-pages`. A scored pilot can select files directly from `benchmark.json`, which records the reviewed worksheet hashes, scopes, labels, expected prompts, mathematical notation, source answers and visual regions. The benchmark and evidence generated from the local source library stay in the local output directory.

Use the same input directories, output directory and OCR setting for an eligible bulk run.

```powershell
& $python -m scripts.academic_ingestion bulk --source $source --output $output --ocr
```

`bulk` checks the passing score against the current inventory, extractor code and dependency versions. An interrupted run reuses completed extractions by file hash and extractor version, and retries partially extracted documents with page errors. Inventory hashes are reused when file size and timestamps agree. The output directory uses a process lock to prevent competing runs from changing the manifest. Source aliases remain in the manifest. Draft export accepts `--source-tiers` with an independently reviewed mapping from lowercase SHA-256 to `DBE`, `approved_external` or `Odysseus_authored`.

## Read the outputs

| File | Contents |
| --- | --- |
| `manifest.json` | Relative paths, SHA-256 hashes, file type, metadata, provisional classification, processing status, source aliases and reconciliation with the existing Grade 8 and 9 CSV inventories |
| `latest.json` and `runs/<id>/quality-report.json` | Run location, processed counts, answer coverage, flags and extraction issue counts |
| `runs/<id>/questions.json` and `provenance.json` | Raw lines and normalized questions, parent-child links, instructions, options, marks, source coordinates, candidate curriculum tags and answer evidence |
| `runs/<id>/documents.json` and `extraction-errors.json` | Document classifications, memo context, unassigned text, unsupported layouts and source-level errors |
| `runs/<id>/review-queue.jsonl` and `curriculum-coverage.json` | Record-level review flags and counts by grade, topic, skill, cognitive level and type |
| `evidence/` | PDF glyphs and bounding boxes, OCR detections, source page or crop images, Office Math XML, and XML paragraph and table locators |
| `runs/<id>/import/batch-*.json` | Arrays using the existing `import_learning_question_drafts` contract |
| `runs/<id>/pilot-quality.json` | Reviewed cases, thresholds, numerators, denominators and the gate decision |

The review records distinguish source answers from SymPy results. AI suggestions are empty. The import export requires a supported verified source answer, complete standalone question, marks, curriculum metadata and a reviewed source tier. This CLI produces files for review and has no database client. Staff draft intake and learner publication have their own authorization and review steps.

## Interpretation and limitations

- Discovery covers all file extensions. PDF, DOCX, ODT, standalone raster scans and plain text have extractors. Presentations, video, generators and unsupported formats stay in the manifest. Files linked outside the source tree are skipped. The pipeline never executes source generators or Office macros.
- PDF coordinates use top-left page points. Standalone scans use pixels. Word and ODT use XML locations with table row and cell indices. Word pagination depends on the rendering environment. Complex Office Math retains raw OMML with review flags. Generic OCR captures text and coordinates. Fractions, superscripts and operators from raster or layered PDF content need visual review.
- Visual candidates include diagrams, graphs, formula crops and full raster question blocks. Proximity or XML location suggests an association. A full question block may be useful to a reviewer when a diagram can only be viewed in context.
- Grade and subject are inferred from scope, text and metadata. Grade 9 Mathematics skill proposals use existing curriculum codes. Unsupported or ambiguous mappings stay unassigned. Cognitive levels inferred from question wording require teacher review. Coverage counts represent recovered draft material.
- The symbolic checker supports bounded rational arithmetic, GCD and LCM, polynomials, and single-variable linear equations. Variable denominators, multi-root equations, word problems, diagrams and worked memo chains need review. Repeated labels can identify different tasks in compilations. The pipeline keeps ambiguous answers unresolved.
- Source bytes and exact question matches are indexed separately. Similarity flags support review and preserve question variants.

## Pilot quality checks

The gate requires 90% precision and recall on audited question boundaries, 90% exact prompt fidelity, 95% notation fidelity, 100% correct source-answer links and safe abstentions, and 90% diagram localization. Minimum reviewed samples are 15 boundaries, 12 prompts, eight expressions, three positive source-answer links, one abstention, and three diagrams. An absent denominator fails the gate.

### Grade 9 pilot, 26 December 2026

The recursive inventory found **237 files**, including 110 PDFs, 56 DOCX files, 13 ODT files, and one plain-text file. The other 57 files were presentations, videos and worksheet generators. The inventory reconciled all 237 paths with the existing Grade 9 CSV and recorded 56 additional paths to byte-identical files.

The pilot processed eight documents across patterns, linear graphs, ratio, algebraic expansion and straight-line geometry. It included native PDF, raster PDF and Word tables with Office Math. The reference audit used rendered PDF pages and direct DOCX XML inspection. Where the benchmark lists a page or worksheet section, the metric covers that sample only.

| Metric | Correct / checked | Gate |
| --- | ---: | ---: |
| Question boundary precision | 144 / 144 | 90% |
| Question boundary recall | 144 / 144 | 90% |
| Prompt fidelity | 16 / 16 | 90% |
| Mathematical notation fidelity | 14 / 19 | 95% |
| Correct source-answer links | 0 / 3 | 100% |
| Safe abstentions | 7 / 7 | 100% |
| Diagram localisation | 0 / 5 | 90% |

The pilot recovered 335 question and subquestion records, including 324 leaves. SymPy calculated 213 independent results and found no automatically linked source answers to verify. The run produced 30 image assets, curriculum coverage and an empty import batch. The notation misses came from stacked fractions split across PDF or OCR text lines. The three confirmed memorandum answers appear in unnumbered worked examples and need expression-level matching. Geometry assets preserved the source blocks, but each crop was larger than the expected diagram region. One worked example showed a conflicting sign on an earlier slide and the corrected value on a later slide. Both remain source evidence for review.

The pilot did not pass, and the bulk command refused this inventory. The local run directory is `.odysseus-ingestion/packet01/runs/5c48ee07a8aeb72262c8`. See `pilot-quality.json` for the reviewed cases and `extraction-errors.json` for document-level issues.

The cached rerun took 7.79 seconds and produced the same run ID and question JSON hash. All 237 source hashes matched the initial inventory. Eleven focused Python tests, Ruff lint and formatting, and mypy passed during that pilot.

### Source-reviewed closeout

The owner authorised source review and local draft intake. Fifteen records received targeted corrections or evidence links. Seven transcriptions were checked against the printed fractions and neighbouring cells, five geometry crops were checked against their original pages, and three unnumbered worked examples were matched by their source expressions. The first expansion uses the corrected constant on memorandum page 3. The earlier sign remains available in the original evidence. SymPy independently verified all three answers.

| Reviewed pilot measure | Correct / checked |
| --- | ---: |
| Boundary precision and recall | 144 / 144 each |
| Prompt fidelity | 16 / 16 |
| Mathematical notation fidelity | 19 / 19 |
| Correct source-answer links | 3 / 3 |
| Safe abstentions | 7 / 7 |
| Diagram localisation | 5 / 5 |

The reviewer-assisted sample passed and produced three real draft candidates. These scores measure the corrected sample. The automated pilot report remains the result for unattended extraction and continues to gate bulk mode. Other records retain their unresolved review flags.

The correction file and generated preview remain in the Git-ignored output directory. The review command checks the live file hashes for each touched PDF, writes a separate snapshot and exports draft batches only after the reviewed sample passes. Reviewer-assigned practice marks are identified separately from source marks.

```powershell
$output = '.odysseus-ingestion/packet01'
& $python -m scripts.academic_ingestion.adjudication --output $output --run "$output/runs/5c48ee07a8aeb72262c8" --corrections "$output/source-review.json" --benchmark "$output/benchmark.json"
```

The output for this closeout is `.odysseus-ingestion/packet01/reviewed-runs/34c045fb2f7cb3679369`. `corrections.json` and `provenance.json` link the recorded observations to original PDFs and page regions. `review-evidence/` contains the PNG crops.

## Verification

```powershell
uv pip install --python .venv-ingestion/Scripts/python.exe ruff mypy
& $python -m unittest discover -s tests/academic_ingestion -v
.venv-ingestion/Scripts/ruff.exe check scripts/academic_ingestion tests/academic_ingestion
.venv-ingestion/Scripts/ruff.exe format --check scripts/academic_ingestion tests/academic_ingestion
& $python -m mypy scripts/academic_ingestion tests/academic_ingestion --explicit-package-bases --ignore-missing-imports --check-untyped-defs
```

The tests use synthetic sources for PDF coordinates, DOCX numbering and Office Math, raster fallback, question hierarchies, duplicate variants, memo matching and symbolic checks. The Word and PDF sources used in the pilot stay outside Git. There are no migrations or deployment steps.
