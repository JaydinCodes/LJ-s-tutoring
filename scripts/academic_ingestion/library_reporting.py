"""Write targeted queues and traceable source manifests for library review."""

from __future__ import annotations

from collections import Counter, defaultdict
from pathlib import Path

from .inventory import write_json

REVIEW_FLAGS = {
    "mathematical_notation": {
        "math_layout_review",
        "inferred_script_position",
        "unmapped_pdf_glyph",
        "ocr_text_review",
        "image_math_review",
        "missing_prompt_text",
    },
    "memorandum": {
        "missing_source_answer",
        "ambiguous_memorandum",
        "ambiguous_answer_label",
        "source_answer_conflict",
        "source_answer_review",
        "source_answer_unverified",
        "source_required_form_review",
    },
    "curriculum": {"skill_review", "cognitive_level_review", "uncertain_document_role"},
    "visual_evidence": {"visual_association_review", "image_math_review"},
    "attribution_and_permission": {"source_tier_review"},
    "mark_allocation": {"conflicting_marks", "possible_marks", "marks_missing"},
}


def write_library_reports(
    run: Path,
    questions: list[dict],
    provenance: list[dict],
    documents: list[dict],
    errors: list[dict],
    metrics: dict,
) -> dict:
    evidence = {doc["sha256"]: doc for doc in documents}
    review: dict[str, list[dict]] = defaultdict(list)
    for question, origin in zip(questions, provenance, strict=True):
        flags = set(question["flags"])
        groups = {name for name, labels in REVIEW_FLAGS.items() if flags & labels}
        duplicate = question["duplicate"]
        if duplicate["exact"] or duplicate["near"]:
            groups.add("duplicates")
        if flags - set().union(*REVIEW_FLAGS.values(), {"near_duplicate_review"}):
            groups.add("other")
        entry = {
            "id": question["record_id"],
            "source_sha256": origin["sha256"],
            "root": origin["root"],
            "path": origin["path"],
            "label": question["label"],
            "grade": question["grade"],
            "topic": question["classification"]["topic"],
            "skill": question["classification"]["skill_code"],
            "flags": sorted(flags),
            "locations": question["locations"],
            "answer_status": question["answers"]["status"],
            "duplicate": duplicate,
        }
        for group in groups:
            review[group].append(entry)

    for key in sorted(set(REVIEW_FLAGS) | {"duplicates", "other"}):
        write_json(run / "queues" / (key + ".json"), review[key])
    # A failure is actionable at document or page level. Other extraction
    # notices remain available in extraction-errors.json without hiding errors.
    severe = {
        "extraction_error",
        "inventory_error",
        "inventory_discovery_error",
        "worker_error",
        "worker_pool_stopped",
        "page_extraction_error",
        "ocr_required",
        "no_numbered_items",
        "empty_extraction",
    }
    failed = [error for error in errors if error["code"] in severe]
    by_code = Counter(issue["code"] for issue in failed)
    write_json(run / "failed-documents.json", failed)
    write_json(run / "processing-metrics.json", metrics)
    write_json(
        run / "source-attribution.json",
        [
            {
                "sha256": sha,
                "root": document["root"],
                "path": document["path"],
                "aliases": document.get("aliases", []),
                "document_evidence": document["evidence"],
                "ownership": None,
                "publication_permission": "requires_review",
            }
            for sha, document in evidence.items()
        ],
    )
    return {
        "metrics": "processing-metrics.json",
        "failed_documents": "failed-documents.json",
        "failure_types": dict(sorted(by_code.items())),
        "targeted_queues": {key: len(items) for key, items in sorted(review.items())},
        "byte_duplicate_aliases": sum(len(doc.get("aliases", [])) for doc in documents),
        "exact_question_duplicates": sum(
            bool(q["duplicate"]["exact"]) for q in questions
        ),
        "near_question_matches": sum(bool(q["duplicate"]["near"]) for q in questions),
    }
