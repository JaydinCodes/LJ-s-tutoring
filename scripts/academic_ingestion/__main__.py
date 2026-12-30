"""Inventory, extract and export offline review artifacts."""

from __future__ import annotations

import argparse
import fnmatch
import hashlib
import importlib.metadata
import inspect
import json
import re
import sqlite3
from collections import Counter, defaultdict
from collections.abc import Collection
from difflib import SequenceMatcher
from pathlib import Path
from typing import Any

from .classification import classify, classify_question, label_key, match_memo
from .extraction import LocalOCR, extract
from .inventory import (
    EXTRACTABLE,
    digest,
    inventory,
    read_json,
    write_bytes,
    write_json,
)
from .segmentation import normalize, segment
from .validation import import_draft, validate_answer

REPO = Path(__file__).resolve().parents[2]
PACKET = Path(__file__).resolve().parent


def fingerprint(ocr_enabled: bool, *, extraction_only: bool = False) -> str:
    versions = [
        "pdfplumber",
        "pypdfium2",
        "pdfminer.six",
        "defusedxml",
        "Pillow",
        "sympy",
    ]
    if ocr_enabled:
        versions += ["rapidocr_onnxruntime", "onnxruntime", "opencv-python"]
    facts = [(name, importlib.metadata.version(name)) for name in versions]
    paths = (
        [PACKET / "extraction.py"] if extraction_only else sorted(PACKET.glob("*.py"))
    )
    code = [(path.name, digest(path)) for path in paths]
    return hashlib.sha256(json.dumps([ocr_enabled, facts, code]).encode()).hexdigest()


def document_version(engine: str) -> str:
    facts = [
        engine,
        inspect.getsource(prepare),
        *(
            digest(PACKET / name)
            for name in ("classification.py", "segmentation.py", "orchestration.py")
        ),
    ]
    return hashlib.sha256(json.dumps(facts).encode()).hexdigest()


def prepare(
    entry: dict,
    output: Path,
    version: str,
    engine_version: str,
    ocr: LocalOCR,
    page_limit: int | None,
) -> dict:
    key = entry["sha256"]
    engine_key = engine_version[:16]
    if page_limit and entry["format"] == "pdf":
        engine_key += f"-first-{page_limit}"
    store = output / "evidence" / engine_key / key
    cache = store / "extraction.json"
    source = Path(entry["root"], entry["path"])
    before = source.stat()
    signature = (entry["bytes"], entry["mtime_ns"], entry["ctime_ns"])
    if signature != (before.st_size, before.st_mtime_ns, before.st_ctime_ns):
        raise ValueError("Source changed since inventory")
    extracted = read_json(cache) if cache.exists() else None
    if extracted is None or any(
        not (store / asset["file"]).is_file() for asset in extracted["assets"]
    ):
        extracted = extract(source, entry["format"], store, ocr, page_limit)
        after = source.stat()
        if signature != (after.st_size, after.st_mtime_ns, after.st_ctime_ns):
            raise ValueError("Source changed during extraction")
        if not any(
            issue["code"] == "page_extraction_error" for issue in extracted["issues"]
        ):
            write_json(cache, extracted)
    classification = classify(entry["path"], entry["root"], entry["format"], extracted)
    sections = segment(extracted, classification["role"] == "memorandum")
    if classification["role"] == "uncertain" and sections["questions"]:
        classification["role"] = "worksheet_candidate"
    if not extracted["lines"] and not extracted["assets"]:
        sections["issues"].append({"code": "empty_extraction"})
    issues = sections["issues"]
    review = [*classification["review"], *sorted({issue["code"] for issue in issues})]
    entry.update(
        classification=classification,
        status="partial"
        if any(
            issue["code"]
            in {
                "page_extraction_error",
                "ocr_required",
                "empty_extraction",
                "no_numbered_items",
                "pilot_page_sample",
            }
            for issue in issues
        )
        else "extracted",
        processing={
            "pipeline": version,
            "evidence": cache.relative_to(output).as_posix()
            if cache.exists()
            else None,
            "metadata": extracted["metadata"],
            "review": list(dict.fromkeys(review)),
        },
    )
    if not cache.exists():
        write_json(store / "partial-extraction.json", extracted)
        entry["processing"]["evidence"] = (
            (store / "partial-extraction.json").relative_to(output).as_posix()
        )
    return {
        "root": entry["root"],
        "path": entry["path"],
        "sha256": key,
        "classification": classification,
        "assets": extracted["assets"],
        "segments": sections,
        "evidence": entry["processing"]["evidence"],
        "heading": "\n".join(line["text"] for line in extracted["lines"][:8]),
    }


class DuplicateIndex:
    """Keep all variants. Exact matching preserves signs, case and numerical values."""

    NEAR_PROMPT_LIMIT = 800

    def __init__(self) -> None:
        self.exact: dict[str, str] = {}
        self.grams: dict[str, set[str]] = defaultdict(set)
        self.previous: dict[str, str] = {}

    def add(
        self,
        identifier: str,
        prompt: str,
        visual: bool,
        *,
        exclude_candidates: Collection[str] = (),
    ) -> dict:
        if not prompt or visual:
            return {"exact": None, "near": []}
        exact = self.exact.setdefault(prompt, identifier)
        # Inherited worksheet instructions can repeat across thousands of
        # characters. Exact comparison stays available without quadratic fuzzy work.
        if len(prompt) > self.NEAR_PROMPT_LIMIT:
            return {"exact": exact if exact != identifier else None, "near": []}
        parts = normalize(prompt).casefold().split()
        grams = {" ".join(parts[i : i + 3]) for i in range(len(parts) - 2)}
        if len(parts) < 3 and re.search(r"[=^+*/×÷]", prompt):
            compact = re.sub(r"\s+", "", prompt)
            grams.update(compact[i : i + 4] for i in range(len(compact) - 3))
        # Limit expensive similarity calls to records with overlapping text trigrams.
        candidates: Counter = Counter()
        for gram in grams:
            if len(self.grams[gram]) <= 150:
                candidates.update(
                    prior
                    for prior in self.grams[gram]
                    if prior not in exclude_candidates
                )
        near = []
        for prior, overlap in sorted(
            candidates.items(), key=lambda item: (-item[1], item[0])
        )[:25]:
            if overlap < 2 or prior == exact:
                continue
            comparison = SequenceMatcher(
                None, prompt, self.previous[prior], autojunk=False
            )
            if comparison.real_quick_ratio() < 0.86 or comparison.quick_ratio() < 0.86:
                continue
            ratio = comparison.ratio()
            if ratio >= 0.86:
                near.append({"id": prior, "similarity": round(ratio, 3)})
        self.previous[identifier] = prompt
        for gram in grams:
            self.grams[gram].add(identifier)
        return {"exact": exact if exact != identifier else None, "near": near[:5]}


def records(
    documents: list[dict], tiers: dict[str, str] | None = None
) -> tuple[list[dict], list[dict], list[dict]]:
    memos = [doc for doc in documents if doc["classification"]["role"] == "memorandum"]
    by_hash = {(doc["root"], doc["sha256"]): doc for doc in documents}
    questions, drafts, provenance = [], [], []
    duplicates = DuplicateIndex()
    for doc in documents:
        role = doc["classification"]["role"]
        if role not in {"worksheet", "worksheet_candidate", "uncertain"}:
            continue
        pairing = match_memo(doc, memos)
        memo = by_hash.get((doc["root"], pairing.get("document")))
        source_rows: dict[tuple[int, str], list[dict]] = defaultdict(list)
        if memo:
            for answer in memo["segments"]["answers"]:
                source_rows[label_key(answer)].append(answer)
        question_rows = doc["segments"]["questions"]
        by_id = {question["id"]: question for question in question_rows}
        labels = Counter(label_key(question) for question in question_rows)
        for entry in question_rows:
            question = entry.copy()
            identifier = f"Q.INGEST.{doc['sha256'][:24].upper()}.{question['id']}"
            parents = []
            parent = question["parent_id"]
            while parent:
                parents.append(by_id[parent]["text"])
                parent = by_id[parent]["parent_id"]
            inherited = "\n".join([*parents, *question["shared_instructions"]])
            question["classification"] = classify_question(question, doc, inherited)
            flags = set(question["flags"])
            if "uncertain_document_role" in doc["classification"]["review"]:
                flags.add("uncertain_document_role")
            if not question["classification"]["skill_code"]:
                flags.add("skill_review")
            if not question["classification"]["cognitive_level"]:
                flags.add("cognitive_level_review")
            if question["marks"] is None:
                flags.add("marks_missing")
            candidates = source_rows[label_key(question)]
            source = None
            if (
                len(candidates) == 1
                and labels[label_key(question)] == 1
                and candidates[0]["text"]
                and memo
            ):
                answer = candidates[0]
                source = {
                    "kind": "source",
                    "document": memo["sha256"],
                    "path": memo["path"],
                    "label": answer["label"],
                    "text": answer["text"],
                    "raw": answer["raw"],
                    "locations": answer["locations"],
                    "assets": answer["assets"],
                    "flags": answer["flags"],
                    "evidence": memo["evidence"],
                }
                if source["flags"] or any(
                    loc.get("method") == "ocr" for loc in source["locations"]
                ):
                    flags.add("source_answer_review")
            elif len(candidates) > 1 or (
                candidates and labels[label_key(question)] > 1
            ):
                flags.add("ambiguous_answer_label")
            elif pairing["status"] == "ambiguous":
                flags.add("ambiguous_memorandum")
            if not source and not question["children"]:
                flags.add("missing_source_answer")
            question["answers"] = validate_answer(question, source, inherited)
            if question["answers"]["status"].startswith("source_"):
                flags.add(question["answers"]["status"])
            dedup_key = "\n".join(
                (
                    inherited,
                    question["text"],
                    json.dumps(question["options"], ensure_ascii=False),
                )
            )
            question["duplicate"] = duplicates.add(
                identifier, dedup_key.strip(), bool(question["assets"])
            )
            if question["duplicate"]["near"]:
                flags.add("near_duplicate_review")
            source_tier = (tiers or {}).get(doc["sha256"])
            if not source_tier:
                flags.add("source_tier_review")
            question.update(
                flags=sorted(flags),
                record_id=identifier,
                grade=doc["classification"]["grade"],
                subject=doc["classification"]["subject"],
                memorandum=pairing,
                confidence="low"
                if flags.intersection(
                    {
                        "ocr_text_review",
                        "image_math_review",
                        "missing_prompt_text",
                        "source_answer_conflict",
                        "unmapped_pdf_glyph",
                        "math_layout_review",
                        "ambiguous_answer_label",
                    }
                )
                else "medium",
                review_required=True,
            )
            notes = f"{doc['path']} | SHA-256 {doc['sha256']} | {question['label']}"
            draft = import_draft(question, identifier, notes, source_tier)
            if draft:
                drafts.append(draft)
            question["import_candidate"] = draft is not None
            questions.append(question)
            provenance.append(
                {
                    "id": identifier,
                    "root": doc["root"],
                    "path": doc["path"],
                    "sha256": doc["sha256"],
                    "locations": question["locations"],
                    "assets": question["assets"],
                    "document_evidence": doc["evidence"],
                    "answer_evidence": source,
                }
            )
    return questions, drafts, provenance


def export_run(
    output: Path,
    manifest: dict,
    documents: list[dict],
    errors: list[dict],
    batch_size: int,
    version: str,
    tiers: dict[str, str],
    *,
    library_metrics: dict | None = None,
) -> dict:
    questions, drafts, provenance = records(documents, tiers)
    if library_metrics is not None:
        # A broad extraction run is a review intake. Only source-reviewed
        # packages produced by adjudication may be handed to draft import.
        drafts = []
        for question in questions:
            question["import_candidate"] = False
    run_id = hashlib.sha256(
        json.dumps(
            {
                "sources": [
                    (doc["root"], doc["path"], doc["sha256"], doc["evidence"])
                    for doc in documents
                ],
                "errors": errors,
                "source_tiers": tiers,
                "batch_size": batch_size,
                "version": version,
                "review_only": library_metrics is not None,
            },
            sort_keys=True,
        ).encode()
    ).hexdigest()[:20]
    run = output / "runs" / run_id
    write_json(run / "questions.json", questions)
    write_json(run / "provenance.json", provenance)
    write_json(run / "documents.json", documents)
    write_json(run / "extraction-errors.json", errors)
    write_bytes(
        run / "review-queue.jsonl",
        "".join(
            json.dumps(
                {
                    "id": q["record_id"],
                    "flags": q["flags"],
                    "path": p["path"],
                    "label": q["label"],
                },
                ensure_ascii=False,
            )
            + "\n"
            for q, p in zip(questions, provenance)
        ).encode("utf-8"),
    )
    batches = []
    for start in range(0, len(drafts), batch_size):
        name = f"import/batch-{start // batch_size + 1:04}.json"
        write_json(run / name, drafts[start : start + batch_size])
        batches.append(name)
    if not batches:
        write_json(run / "import/batch-0001.json", [])
        batches.append("import/batch-0001.json")

    def counts(values: Any) -> dict:
        return dict(sorted(Counter(values).items()))

    leaves = [question for question in questions if not question["children"]]
    coverage = {
        "topics": counts(
            question["classification"]["topic"] or "unmapped" for question in leaves
        ),
        "skills": counts(
            question["classification"]["skill_code"] or "unmapped"
            for question in leaves
        ),
        "grades": counts(str(question["grade"] or "unknown") for question in leaves),
        "cognitive_levels": counts(
            question["classification"]["cognitive_level"] or "unmapped"
            for question in leaves
        ),
        "question_types": counts(
            question["classification"]["question_type"] for question in leaves
        ),
    }
    write_json(run / "curriculum-coverage.json", coverage)
    report = {
        "run": run.relative_to(output).as_posix(),
        "source_files": len(manifest["files"]),
        "inventory_formats": counts(entry["format"] for entry in manifest["files"]),
        "inventory_status": counts(entry["status"] for entry in manifest["files"]),
        "processed_documents": len(documents),
        "questions": len(questions),
        "leaf_questions": len(leaves),
        "import_candidates": len(drafts),
        "import_batches": batches,
        "missing_source_answers": sum(
            q["answers"]["source_answer"] is None for q in leaves
        ),
        "symbolic_calculations": sum(
            q["answers"]["calculated_answer"] is not None for q in leaves
        ),
        "answer_status": counts(q["answers"]["status"] for q in leaves),
        "review_flags": counts(flag for q in questions for flag in q["flags"]),
        "document_issues": counts(issue["code"] for issue in errors),
        "visual_assets": sum(len(doc["assets"]) for doc in documents),
    }
    write_json(run / "quality-report.json", report)
    if library_metrics is not None:
        from .library_reporting import write_library_reports

        report["library_review"] = write_library_reports(
            run, questions, provenance, documents, errors, library_metrics
        )
        write_json(run / "quality-report.json", report)
    write_json(output / "latest.json", report)
    return report


def main() -> int:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument(
        "mode", choices=("inventory", "pilot", "bulk", "library-review")
    )
    parser.add_argument("--source", action="append", type=Path, required=True)
    parser.add_argument("--output", type=Path, default=REPO / ".odysseus-ingestion")
    parser.add_argument("--legacy-inventory", action="append", type=Path)
    parser.add_argument(
        "--include", action="append", default=[], help="Pilot-only relative path glob"
    )
    parser.add_argument(
        "--ocr", action="store_true", help="Enable bundled offline RapidOCR models"
    )
    parser.add_argument(
        "--benchmark", type=Path, help="Reviewed pilot ground truth JSON"
    )
    parser.add_argument(
        "--pilot-pages", type=int, help="First N pages of each PDF in the pilot"
    )
    parser.add_argument("--batch-size", type=int, default=100)
    parser.add_argument(
        "--document-batch-size",
        type=int,
        help="Maximum new or retried documents in this library pass",
    )
    parser.add_argument(
        "--hash-timeout",
        type=int,
        help="Optional timeout in seconds for reading each new or changed source",
    )
    parser.add_argument(
        "--workers",
        type=int,
        default=2,
        help="Concurrent local document workers for library review (1–8)",
    )
    parser.add_argument(
        "--retries",
        type=int,
        default=1,
        help="Independent retries per failed document in library review (0–3)",
    )
    parser.add_argument(
        "--ocr-limit",
        type=int,
        help="Maximum new OCR documents in one review pass (0 reuses completed evidence only)",
    )
    parser.add_argument(
        "--source-tiers",
        type=Path,
        help="JSON mapping of reviewed document SHA-256 hashes to source tiers",
    )
    args = parser.parse_args()
    roots = sorted({path.resolve() for path in args.source})
    output = args.output.resolve()
    if not 1 <= args.batch_size <= 100:
        parser.error("--batch-size must be between 1 and 100")
    if args.hash_timeout is not None and args.hash_timeout < 1:
        parser.error("--hash-timeout must be positive")
    if args.document_batch_size is not None and (
        args.mode != "library-review" or args.document_batch_size < 1
    ):
        parser.error(
            "--document-batch-size requires library-review and a positive document count"
        )
    if not 1 <= args.workers <= 8 or not 0 <= args.retries <= 3:
        parser.error("--workers must be 1–8 and --retries must be 0–3")
    if args.ocr_limit is not None and (
        args.mode != "library-review" or not args.ocr or args.ocr_limit < 0
    ):
        parser.error(
            "--ocr-limit requires library-review, --ocr, and a non-negative document count"
        )
    if any(root == output or root in output.parents for root in roots):
        parser.error("Place the output directory outside the source roots")
    try:
        relative_output = output.relative_to(REPO)
    except ValueError:
        relative_output = None
    if relative_output is not None and (
        not relative_output.parts or relative_output.parts[0] != ".odysseus-ingestion"
    ):
        parser.error(
            "Use the Git-ignored .odysseus-ingestion directory or a location outside the repository"
        )
    if args.mode == "pilot" and not args.include:
        if not args.benchmark:
            parser.error("The pilot requires --include or --benchmark")
        spec = read_json(args.benchmark)
        args.include = [item["path"] for item in spec["worksheets"]] + spec.get(
            "additional_documents", []
        )
    if args.mode != "pilot" and args.include:
        parser.error("--include is only used for the pilot")
    if args.pilot_pages is not None and (args.mode != "pilot" or args.pilot_pages <= 0):
        parser.error("--pilot-pages requires a positive page count and pilot mode")
    output.mkdir(parents=True, exist_ok=True)
    lock = sqlite3.connect(output / "pipeline-lock.sqlite", timeout=0)
    try:
        try:
            lock.execute("BEGIN IMMEDIATE")
        except sqlite3.OperationalError as error:
            parser.error(f"Cannot acquire the output directory lock: {error}")
        return run_pipeline(parser, args, roots, output)
    finally:
        lock.close()


def run_pipeline(
    parser: argparse.ArgumentParser,
    args: argparse.Namespace,
    roots: list[Path],
    output: Path,
) -> int:
    manifest_path = output / "manifest.json"
    legacy = (
        args.legacy_inventory
        if args.legacy_inventory is not None
        else [
            path
            for path in sorted(REPO.glob("grade*-source-inventory.csv"))
            if path.is_file()
        ]
    )
    previous = read_json(manifest_path) if manifest_path.exists() else {}
    manifest = inventory(roots, previous, legacy, hash_timeout=args.hash_timeout)
    for entry in manifest["files"]:
        if "classification" not in entry:
            entry["classification"] = classify(
                entry["path"], entry["root"], entry["format"]
            )
    write_json(manifest_path, manifest)
    if args.mode == "inventory":
        print(
            json.dumps(
                {"files": len(manifest["files"]), "manifest": str(manifest_path)},
                indent=2,
            )
        )
        return int(
            bool(manifest["discovery_errors"])
            or any(entry["status"] == "inventory_error" for entry in manifest["files"])
        )
    version = fingerprint(args.ocr)
    engine_version = fingerprint(args.ocr, extraction_only=True)
    page_limits = (
        read_json(args.benchmark).get("pdf_page_limits", {}) if args.benchmark else {}
    )
    if page_limits and (
        args.mode != "pilot"
        or any(type(limit) is not int or limit <= 0 for limit in page_limits.values())
    ):
        parser.error(
            "Benchmark PDF page limits must be positive integers in pilot mode"
        )
    if args.mode == "bulk":
        from .pilot import valid_gate

        if not valid_gate(output, manifest, version):
            parser.error(
                "Bulk extraction requires a passing, current pilot benchmark for this inventory and pipeline"
            )
    if args.mode == "library-review":
        from .orchestration import process_library

        native_engine = fingerprint(False, extraction_only=True)
        documents, errors, metrics = process_library(
            manifest,
            output,
            document_version(engine_version),
            engine_version,
            ocr=args.ocr,
            workers=args.workers,
            retries=args.retries,
            native_version=document_version(native_engine),
            native_engine=native_engine,
            ocr_limit=args.ocr_limit,
            document_batch_size=args.document_batch_size,
        )
        write_json(manifest_path, manifest)
        report = export_run(
            output,
            manifest,
            documents,
            errors,
            args.batch_size,
            version,
            {},
            library_metrics=metrics,
        )
        print(json.dumps(report, ensure_ascii=True, indent=2))
        return 0
    documents = []
    errors = [
        {"code": "inventory_discovery_error", "detail": error}
        for error in manifest["discovery_errors"]
    ]
    seen: dict[tuple[str, str], dict] = {}
    ocr = LocalOCR(args.ocr)
    for entry in manifest["files"]:
        if entry["status"] == "inventory_error":
            errors.append(
                {
                    "path": entry["path"],
                    "code": "inventory_error",
                    "detail": entry["error"],
                }
            )
        if "sha256" not in entry or entry["format"] not in EXTRACTABLE:
            continue
        if args.mode == "pilot" and not any(
            fnmatch.fnmatchcase(entry["path"].casefold(), glob.casefold())
            for glob in args.include
        ):
            continue
        identifier = entry["format"], entry["sha256"]
        if identifier in seen:
            selected = seen[identifier]
            entry["status"] = "duplicate_source"
            entry["processing"] = {
                "pipeline": version,
                "duplicate_result": {
                    "root": selected["root"],
                    "path": selected["path"],
                    "evidence": selected["evidence"],
                },
            }
            continue
        try:
            limit = page_limits.get(entry["path"], args.pilot_pages)
            document = prepare(entry, output, version, engine_version, ocr, limit)
            documents.append(document)
            errors.extend(
                {"path": entry["path"], "sha256": entry["sha256"], **issue}
                for issue in document["segments"]["issues"]
            )
            seen[identifier] = document
        except Exception as error:  # noqa: BLE001 - Isolate malformed sources and preserve the rest of the run.
            entry["status"] = "extraction_error"
            entry["processing"] = {
                "pipeline": version,
                "error": f"{type(error).__name__}: {error}",
            }
            errors.append(
                {
                    "path": entry["path"],
                    "sha256": entry["sha256"],
                    "code": "extraction_error",
                    "detail": entry["processing"]["error"],
                }
            )
        write_json(manifest_path, manifest)
    if not documents and not errors:
        parser.error("No supported files matched the selected paths")
    write_json(manifest_path, manifest)
    tiers = read_json(args.source_tiers) if args.source_tiers else {}
    if not isinstance(tiers, dict) or any(
        not re.fullmatch(r"[0-9a-f]{64}", digest_key)
        or tier not in ("DBE", "approved_external", "Odysseus_authored")
        for digest_key, tier in tiers.items()
    ):
        parser.error(
            "Source tiers must map SHA-256 hashes to DBE, approved_external or Odysseus_authored"
        )
    report = export_run(
        output, manifest, documents, errors, args.batch_size, version, tiers
    )
    if args.mode == "pilot" and args.benchmark:
        from .pilot import evaluate

        result = evaluate(output, report, manifest, version, args.benchmark)
        report["pilot"] = result
        write_json(output / "latest.json", report)
    print(json.dumps(report, ensure_ascii=True, indent=2))
    return int(bool(report.get("pilot") and not report["pilot"]["passed"]))


if __name__ == "__main__":
    raise SystemExit(main())
