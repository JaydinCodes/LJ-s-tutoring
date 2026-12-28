"""Checkpointed, bounded processing for the offline library review."""

from __future__ import annotations

import hashlib
import json
import sys
from collections import defaultdict
from concurrent.futures import FIRST_COMPLETED, ProcessPoolExecutor, wait
from pathlib import Path
from time import perf_counter
from typing import Any

from .classification import classify
from .extraction import LocalOCR
from .inventory import EXTRACTABLE, read_json, write_json

_ocr: LocalOCR | None = None
RETRYABLE = {"page_extraction_error"}


def process_document(
    entry: dict, output: Path, version: str, engine: str, ocr: bool
) -> dict:
    from .__main__ import prepare

    global _ocr
    if _ocr is None or _ocr.enabled != ocr:
        _ocr = LocalOCR(ocr)
    result = entry.copy()
    started = perf_counter()
    document = None
    try:
        document = prepare(result, output, version, engine, _ocr, None)
        retryable = any(
            issue["code"] in RETRYABLE for issue in document["segments"]["issues"]
        )
        errors = document["segments"]["issues"]
    except Exception as error:  # noqa: BLE001 - A broken document must not stop other documents.
        result.update(status="extraction_error", processing={"pipeline": version})
        retryable = True
        errors = [
            {"code": "extraction_error", "detail": f"{type(error).__name__}: {error}"}
        ]
    return {
        "document": document,
        "entry": result,
        "retryable": retryable,
        "issues": errors,
        "seconds": round(perf_counter() - started, 4),
        "ocr": ocr,
    }


def checkpoint_path(output: Path, entry: dict, version: str) -> Path:
    identity = [version, entry["format"], entry["sha256"], entry["root"], entry["path"]]
    token = hashlib.sha256(
        json.dumps(identity, ensure_ascii=False).encode()
    ).hexdigest()
    return output / "checkpoints" / token[:2] / (token + ".json")


def usable_checkpoint(saved: dict, output: Path) -> bool:
    doc = saved.get("document")
    if saved.get("retryable") or not doc or not doc.get("evidence"):
        return False
    path = output / doc["evidence"]
    return path.is_file() and all(
        (path.parent / asset["file"]).is_file() for asset in doc["assets"]
    )


def duplicate_rank(entry: dict) -> tuple:
    inferred = classify(entry["path"], entry["root"], entry["format"])
    name = Path(entry["path"])
    topic = inferred["topic"]
    first = name.parts[0].lower()
    # Prefer a topic directory over combined copies whose path is incidental.
    is_combined = any(
        "combined" in part.lower() or part.lower() == "videos"
        for part in name.parts[:-1]
    )
    return (
        inferred["grade_evidence"] != "document",
        is_combined,
        not topic,
        len(name.parts),
        "copy" in first or "copy" in name.stem.lower(),
        entry["path"].casefold(),
        entry["root"],
    )


def process_library(
    manifest: dict,
    output: Path,
    version: str,
    engine: str,
    *,
    ocr: bool,
    workers: int,
    retries: int,
    native_version: str | None = None,
    native_engine: str | None = None,
    ocr_limit: int | None = None,
    document_batch_size: int | None = None,
) -> tuple[list[dict], list[dict], dict]:
    if ocr and (native_version is None or native_engine is None):
        raise ValueError("Selective OCR requires a native version and engine")
    started = perf_counter()
    groups: dict[tuple[str, str], list[dict]] = defaultdict(list)
    failures = [
        {"code": "inventory_discovery_error", "detail": error}
        for error in manifest["discovery_errors"]
    ]
    for row in manifest["files"]:
        if row["status"] == "inventory_error":
            failures.append(
                {
                    "root": row["root"],
                    "path": row["path"],
                    "code": "inventory_error",
                    "detail": row["error"],
                }
            )
        if row.get("sha256") and row["format"] in EXTRACTABLE:
            groups[(row["format"], row["sha256"])].append(row)

    files = [sorted(aliases, key=duplicate_rank) for aliases in groups.values()]
    by_key: dict[tuple[str, str], dict] = {}
    failed_before: dict[tuple[str, str], dict] = {}
    pending = []
    cache_hits = 0
    fresh_seconds = 0.0
    retry_count = 0
    native_kept = 0
    ocr_scheduled = 0
    ocr_new_jobs = 0
    ocr_deferred = 0
    for aliases in files:
        entry = aliases[0]
        checkpoint = checkpoint_path(output, entry, version)
        if checkpoint.is_file():
            saved = read_json(checkpoint)
            if usable_checkpoint(saved, output):
                by_key[(entry["format"], entry["sha256"])] = saved
                cache_hits += 1
                continue
            if saved.get("retryable"):
                failed_before[(entry["format"], entry["sha256"])] = saved
        if not ocr:
            pending.append((aliases, 0, False))
            continue
        ocr_store = output / "evidence" / engine[:16] / entry["sha256"]
        cached_ocr = (ocr_store / "extraction.json").is_file() and all(
            (ocr_store / asset["file"]).is_file()
            for asset in read_json(ocr_store / "extraction.json")["assets"]
        )
        limit_reached = ocr_limit is not None and ocr_new_jobs >= ocr_limit
        # Selective upgrades keep native evidence accessible while the slower
        # OCR queue drains across separate, bounded runs.
        native = None
        for pipeline in dict.fromkeys(
            (native_version, entry.get("processing", {}).get("pipeline"))
        ):
            if pipeline:
                path = checkpoint_path(output, entry, pipeline)
                saved = read_json(path) if path.is_file() else None
                if (
                    saved
                    and not saved.get("ocr", False)
                    and usable_checkpoint(saved, output)
                ):
                    native = saved
                    break
        if native:
            needed = any(
                issue["code"] == "ocr_required" for issue in native["issues"]
            ) or any(
                asset["kind"] == "image_math_candidate"
                for asset in native["document"]["assets"]
            )
            if not needed or (limit_reached and not cached_ocr):
                by_key[(entry["format"], entry["sha256"])] = native
                native_kept += 1
                ocr_deferred += int(needed)
                continue
        elif limit_reached and not cached_ocr:
            pending.append((aliases, 0, False))
            continue
        ocr_scheduled += 1
        ocr_new_jobs += int(not cached_ocr)
        pending.append((aliases, 0, True))

    # Keep at most a small window of document jobs in flight. Results are
    # committed as they finish, then emitted in deterministic inventory order.
    if document_batch_size is not None:
        # Repeatedly unreadable documents must not starve new documents in a small batch.
        pending.sort(
            key=lambda job: (job[0][0]["format"], job[0][0]["sha256"]) in failed_before
        )
    deferred = pending[document_batch_size:] if document_batch_size is not None else []
    pending = pending[:document_batch_size]
    for aliases, _, _ in deferred:
        key = aliases[0]["format"], aliases[0]["sha256"]
        if key in failed_before:
            by_key[key] = failed_before[key]
    ocr_jobs_deferred = sum(use_ocr for _, _, use_ocr in deferred)
    job_queue = iter(pending)
    workers_used = min(workers, len(pending))
    if workers_used:
        with ProcessPoolExecutor(max_workers=workers_used) as pool:
            finished = 0
            futures: dict[Any, tuple[list[dict], int, bool]] = {}

            def enqueue(job: tuple[list[dict], int, bool]) -> None:
                aliases, _, use_ocr = job
                job_version = version if use_ocr or not ocr else native_version
                job_engine = engine if use_ocr or not ocr else native_engine
                assert job_version is not None and job_engine is not None
                futures[
                    pool.submit(
                        process_document,
                        aliases[0],
                        output,
                        job_version,
                        job_engine,
                        use_ocr,
                    )
                ] = job

            for _ in range(workers_used):
                enqueue(next(job_queue))
            while futures:
                complete, _ = wait(futures, return_when=FIRST_COMPLETED)
                for future in complete:
                    aliases, attempt, use_ocr = futures.pop(future)
                    entry = aliases[0]
                    try:
                        result = future.result()
                    except Exception as error:  # noqa: BLE001 - Preserve all existing per-document checkpoints.
                        result = {
                            "document": None,
                            "entry": entry | {"status": "extraction_error"},
                            "retryable": True,
                            "ocr": use_ocr,
                            "seconds": 0,
                            "issues": [
                                {
                                    "code": "worker_error",
                                    "detail": f"{type(error).__name__}: {error}",
                                }
                            ],
                        }
                    fresh_seconds += result["seconds"]
                    result["attempts"] = attempt + 1
                    current = version if use_ocr or not ocr else native_version
                    assert current is not None
                    write_json(checkpoint_path(output, entry, current), result)
                    by_key[(entry["format"], entry["sha256"])] = result
                    if (
                        result["retryable"]
                        and attempt < retries
                        and not any(
                            issue["code"] == "worker_error"
                            for issue in result["issues"]
                        )
                    ):
                        retry_count += 1
                        enqueue((aliases, attempt + 1, use_ocr))
                        continue
                    finished += 1
                    if finished % 10 == 0 or finished == len(pending):
                        print(
                            f"Library checkpoints: {finished}/{len(pending)} jobs completed",
                            file=sys.stderr,
                            flush=True,
                        )
                    job = next(job_queue, None)
                    if job is not None:
                        try:
                            enqueue(job)
                        except RuntimeError:
                            # The pool stopped unexpectedly. Outstanding jobs
                            # are recorded and all unfinished files can resume.
                            job_aliases, _, _ = job
                            row = job_aliases[0]
                            failures.append(
                                {
                                    "root": row["root"],
                                    "path": row["path"],
                                    "code": "worker_pool_stopped",
                                }
                            )
    documents = []
    metrics = []
    for aliases in files:
        entry = aliases[0]
        found = by_key.get((entry["format"], entry["sha256"]))
        if found is None:
            entry["status"] = "pending"
            continue
        entry.update(found["entry"])
        document = found["document"]
        if document:
            document = document | {
                "aliases": [
                    {
                        "root": row["root"],
                        "path": row["path"],
                        "classification": classify(
                            row["path"], row["root"], row["format"]
                        ),
                    }
                    for row in aliases[1:]
                ]
            }
            documents.append(document)
            for alias in aliases[1:]:
                alias.update(
                    status="duplicate_source",
                    processing={
                        "pipeline": version,
                        "canonical": {
                            "root": entry["root"],
                            "path": entry["path"],
                            "evidence": document["evidence"],
                        },
                    },
                )
        failures.extend(
            {
                "root": entry["root"],
                "path": entry["path"],
                "sha256": entry["sha256"],
                **issue,
            }
            for issue in found["issues"]
        )
        metrics.append(
            {
                "root": entry["root"],
                "path": entry["path"],
                "sha256": entry["sha256"],
                "status": entry["status"],
                "attempts": found["attempts"],
                "elapsed_seconds": found["seconds"],
                "external_cost": 0,
                "ocr": found.get("ocr", False),
                "issues": sorted({issue["code"] for issue in found["issues"]}),
            }
        )
    return (
        documents,
        failures,
        {
            "eligible_documents": len(files),
            "completed_documents": len(documents),
            "cache_hits": cache_hits,
            "retry_attempts": retry_count,
            "workers_used": workers_used,
            "elapsed_seconds": round(perf_counter() - started, 3),
            "fresh_worker_seconds": round(fresh_seconds, 3),
            "external_cost": 0,
            "ocr_enabled": ocr,
            "native_baseline_kept": native_kept,
            "ocr_documents_scheduled": ocr_scheduled - ocr_jobs_deferred,
            "ocr_documents_deferred": ocr_deferred + ocr_jobs_deferred,
            "documents_deferred_by_batch_limit": len(deferred),
            "documents": metrics,
        },
    )
