"""Apply source-checked corrections to an extraction snapshot for local draft review."""

from __future__ import annotations

import argparse
import hashlib
import json
from pathlib import Path
from typing import Any

import pdfplumber

from .extraction import image_asset
from .inventory import digest, read_json, write_json
from .pilot import evaluate
from .validation import import_draft, validate_answer

REVIEWABLE_FLAGS = {
    "inferred_script_position",
    "math_layout_review",
    "ocr_text_review",
    "visual_association_review",
    "ambiguous_visual",
    "missing_source_answer",
    "ambiguous_memorandum",
    "marks_missing",
    "source_tier_review",
    "near_duplicate_review",
    "skill_review",
    "cognitive_level_review",
}


class Sources:
    def __init__(self, manifest: dict, documents: list[dict]):
        self.files = {
            (row["root"], row["path"], row["sha256"]): row
            for row in manifest["files"]
            if "sha256" in row
        }
        self.documents = {row["sha256"]: row for row in documents}
        self.checked: dict[str, Path] = {}

    def checked_pdf(self, sha: str) -> Path:
        if sha not in self.checked:
            doc = self.documents.get(sha)
            if doc is None or (doc["root"], doc["path"], sha) not in self.files:
                raise ValueError("Review refers to a source outside the recorded run")
            root = Path(doc["root"]).resolve()
            path = (root / doc["path"]).resolve()
            if (
                root not in path.parents
                or path.suffix.lower() != ".pdf"
                or digest(path) != sha
            ):
                raise ValueError(
                    f"Source changed or is outside the PDF library: {doc['path']}"
                )
            self.checked[sha] = path
        return self.checked[sha]


def evidence(
    sources: Sources,
    source_sha: str,
    region: dict,
    destination: Path,
    identifier: str,
    kind: str,
) -> dict:
    page_number, box = region["page"], tuple(region["bbox"])
    if type(page_number) is not int or page_number < 1 or len(box) != 4:
        raise ValueError("Evidence must identify a PDF page and four coordinates")
    path = sources.checked_pdf(source_sha)
    with pdfplumber.open(path) as original:
        if page_number > len(original.pages):
            raise ValueError("Evidence page is outside the PDF")
        page = original.pages[page_number - 1]
        x0, top, x1, bottom = box
        if not (0 <= x0 < x1 <= page.width and 0 <= top < bottom <= page.height):
            raise ValueError("Evidence box is outside the page")
        picture = page.crop(box).to_image(resolution=150).original
    asset = image_asset(
        picture,
        destination,
        identifier,
        page=page_number,
        bbox=list(box),
        kind=kind,
        document=source_sha,
    )
    asset["file"] = "review-evidence/" + asset["file"]
    return asset


def apply_review(
    question: dict,
    origin: dict,
    correction: dict,
    reviewer: str,
    sources: Sources,
    destination: Path,
) -> dict | None:
    if correction["sha256"] != origin["sha256"] or not correction["note"].strip():
        raise ValueError(
            "Every correction needs matching source evidence and a review note"
        )
    sources.checked_pdf(origin["sha256"])
    detected_flags = set(question["flags"])
    resolved = set(correction.get("resolvedFlags", []))
    if resolved - detected_flags or resolved - REVIEWABLE_FLAGS:
        raise ValueError(f"Unexpected resolved flags for {question['record_id']}")
    review: dict[str, Any] = {
        "reviewer": reviewer,
        "note": correction["note"],
        "resolved_flags": sorted(resolved),
    }
    if "transcription" in correction:
        review["previous_text"] = question["text"]
        question["text"] = correction["transcription"]
    question["flags"] = sorted(detected_flags - resolved)
    key = hashlib.sha256(question["record_id"].encode()).hexdigest()[:20]
    if "diagram" in correction:
        diagram = evidence(
            sources,
            origin["sha256"],
            correction["diagram"],
            destination,
            key + "-diagram",
            "reviewed_diagram",
        )
        sources.documents[origin["sha256"]]["assets"].append(diagram)
        question["assets"].append(diagram["file"])
        origin["assets"] = question["assets"]
        review["diagram"] = diagram
    if "draft" not in correction:
        question["academic_review"] = origin["academic_review"] = review
        return None

    draft = correction["draft"]
    if (
        question["children"]
        or question["parent_id"]
        or question["options"]
        or question["duplicate"]["exact"]
    ):
        raise ValueError(
            "Reviewed draft export requires a standalone, nonduplicate question"
        )
    if draft["sourceTier"] not in {"DBE", "approved_external", "Odysseus_authored"}:
        raise ValueError("Reviewed draft needs a valid source tier")
    if question["marks"] is None:
        marks = draft["practiceMarks"]
        if type(marks) is not int or not 1 <= marks <= 10:
            raise ValueError(
                "Author-assigned practice marks must be an integer from 1 to 10"
            )
        review["marks"] = {"value": marks, "origin": "reviewer_assigned_practice"}
    else:
        marks = question["marks"]
    memo = correction["memo"]
    memo_asset = evidence(
        sources, memo["sha256"], memo, destination, key + "-memo", "reviewed_memorandum"
    )
    memo_doc = sources.documents[memo["sha256"]]
    if memo_doc["classification"]["role"] != "memorandum":
        raise ValueError("The selected answer source is not a memorandum")
    if question["assets"] and not correction.get("noDiagramRequired"):
        raise ValueError(
            "Resolve required question diagrams before exporting a standalone draft"
        )

    formula = question["text"]
    source_answer = {
        "kind": "source",
        "text": memo["value"],
        "path": memo_doc["path"],
        "document": memo["sha256"],
        "locations": [{"page": memo["page"], "bbox": memo["bbox"]}],
        "evidence": memo_asset["file"],
        "method": "reviewed_source_link",
    }
    review["non_question_assets"] = question["assets"]
    candidate: dict[str, Any] = question | {
        "text": "Expand " + formula,
        "marks": marks,
        "assets": [],
        "shared_instructions": [],
        "classification": {
            "skill_code": draft["skillCode"],
            "cognitive_level": "routine",
            "representation": "symbolic",
            "question_type": "algebraic_expression",
        },
    }
    candidate["answers"] = validate_answer(candidate, source_answer, "")
    question["answers"] = candidate["answers"]
    question["memorandum"] = {"status": "reviewed_match", "document": memo["sha256"]}
    origin["answer_evidence"] = source_answer
    review["source_tier"] = draft["sourceTier"]
    question["academic_review"] = origin["academic_review"] = review
    packet = import_draft(
        candidate, question["record_id"], origin["path"], draft["sourceTier"]
    )
    if packet is None:
        raise ValueError(
            f"Draft still has validation blockers: {question['record_id']}"
        )
    question["import_candidate"] = True
    packet.update(
        prompt="Expand \\(" + formula.replace("−", "-") + "\\).",
        solution=draft["solution"],
        difficulty=2,
        reasoningClassification="procedural",
        source={
            "path": origin["path"],
            "sha256": origin["sha256"],
            "locations": origin["locations"],
            "confidence": question["confidence"],
            "warnings": ["reviewer_verified_extraction"],
            "sourceAnswer": source_answer["text"],
            "note": (
                f"{memo_doc['path']} | SHA-256 {memo['sha256']} | page {memo['page']}; "
                f"{correction['note']}"
            ),
        },
    )
    return packet


def adjudicate(
    output: Path, run: Path, review_path: Path, benchmark: Path
) -> dict[str, Any]:
    review = read_json(review_path)
    reviewer = review["reviewer"].strip()
    corrections = review["corrections"]
    if not reviewer or not isinstance(corrections, list) or not corrections:
        raise ValueError(
            "Provide a reviewer and at least one source-checked correction"
        )
    run = run.resolve()
    output = output.resolve()
    repository = Path(__file__).resolve().parents[2]
    if output.is_relative_to(repository) and not output.is_relative_to(
        repository / ".odysseus-ingestion"
    ):
        raise ValueError(
            "Use the ignored .odysseus-ingestion directory or an output outside Git"
        )
    if run.parent != output / "runs":
        raise ValueError("Run must be a raw Packet 01 run under the output directory")
    manifest = read_json(output / "manifest.json")
    documents = read_json(run / "documents.json")
    questions = read_json(run / "questions.json")
    provenance = read_json(run / "provenance.json")
    pairs = {
        question["record_id"]: (question, origin)
        for question, origin in zip(questions, provenance, strict=True)
    }
    if len(pairs) != len(questions) or {
        key for key, (_, origin) in pairs.items() if key != origin["id"]
    }:
        raise ValueError("Question and provenance IDs do not match")
    ids = [correction["recordId"] for correction in corrections]
    if len(ids) != len(set(ids)) or set(ids) - pairs.keys():
        raise ValueError("Corrections must reference unique existing records")
    sources = Sources(manifest, documents)
    inputs = [
        digest(run / name)
        for name in ("questions.json", "provenance.json", "documents.json")
    ]
    fingerprint = hashlib.sha256(
        json.dumps(
            [
                *inputs,
                digest(review_path),
                digest(benchmark),
                digest(Path(__file__)),
                digest(Path(__file__).with_name("pilot.py")),
                digest(Path(__file__).with_name("validation.py")),
            ]
        ).encode()
    ).hexdigest()
    target = output / "reviewed-runs" / fingerprint[:20]
    candidates = []
    for correction in corrections:
        question, origin = pairs[correction["recordId"]]
        candidate = apply_review(
            question, origin, correction, reviewer, sources, target / "review-evidence"
        )
        if candidate:
            candidates.append(candidate)

    write_json(target / "documents.json", documents)
    write_json(target / "questions.json", questions)
    write_json(target / "provenance.json", provenance)
    write_json(target / "corrections.json", review)
    report = {
        "run": target.relative_to(output).as_posix(),
        "raw_run": run.relative_to(output).as_posix(),
        "reviewed_records": len(corrections),
        "drafts": len(candidates),
        "automatic_gate_unchanged": True,
    }
    quality = evaluate(
        output, report, manifest, fingerprint, benchmark, write_gate=False
    )
    report["reviewed_quality"] = quality
    if quality["passed"]:
        for index in range(0, max(1, len(candidates)), 100):
            write_json(
                target / f"import/batch-{1 + index // 100:04}.json",
                candidates[index : index + 100],
            )
    write_json(target / "review-summary.json", report)
    return report


def main() -> int:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--output", type=Path, required=True)
    parser.add_argument("--run", type=Path, required=True)
    parser.add_argument("--corrections", type=Path, required=True)
    parser.add_argument("--benchmark", type=Path, required=True)
    args = parser.parse_args()
    report = adjudicate(args.output, args.run, args.corrections, args.benchmark)
    print(json.dumps(report, indent=2))
    return 0 if report["reviewed_quality"]["passed"] else 1


if __name__ == "__main__":
    raise SystemExit(main())
