"""Prepare local, review-ready batches for the existing draft import workflow."""

from __future__ import annotations

import argparse
import hashlib
import json
import re
from collections import Counter
from pathlib import Path

from .coverage import grade_label, read_snapshot
from .inventory import digest, read_json, write_json
from .validation import expression


def bank_item_code(code: str) -> str:
    # Packet 02 normalizes ingestion codes before checking the global item key.
    return (
        code.replace(":", "-").replace("#", "_D").upper()
        if code.startswith("Q.INGEST.")
        else code
    )


def validate_row(row: dict, question: dict, origin: dict, run: Path) -> list[str]:
    errors = []
    answers = question["answers"]
    memo = answers.get("source_answer") or {}
    metadata = row.get("source")
    if not question["import_candidate"] or question["flags"]:
        errors.append("unresolved_review")
    if (
        not isinstance(metadata, dict)
        or metadata.get("path") != origin["path"]
        or metadata.get("sha256") != origin["sha256"]
        or not re.fullmatch(r"[0-9a-f]{64}", origin["sha256"])
        or metadata.get("locations") != origin["locations"]
        or not origin["locations"]
    ):
        errors.append("invalid_worksheet_provenance")
    evidence = (run / memo.get("evidence", "")).resolve()
    if (
        answers["status"] != "verified_equivalent"
        or origin.get("answer_evidence") != memo
        or (run / "review-evidence").resolve() not in evidence.parents
        or not evidence.is_file()
        or not isinstance(metadata, dict)
        or metadata.get("sourceAnswer") != memo.get("text")
    ):
        errors.append("invalid_memorandum_evidence")
    config = row.get("answerConfig")
    accepted = config.get("accepted") if isinstance(config, dict) else None
    if (
        not isinstance(config, dict)
        or config.get("type") != "algebraic_expression"
        or not isinstance(accepted, list)
        or not accepted
    ):
        errors.append("unsupported_answer_configuration")
    else:
        try:
            expected = expression(answers["expected"])
            if any(
                not isinstance(value, str)
                or (expression(value) - expected).expand() != 0
                for value in accepted
            ):
                errors.append("conflicting_answer")
        except (ValueError, SyntaxError, ArithmeticError, TypeError, KeyError):
            errors.append("malformed_answer")
    if (
        not re.fullmatch(r"[A-Z0-9._-]{1,128}", bank_item_code(row["itemCode"]))
        or any(
            not isinstance(row.get(field), str) or not row[field].strip()
            for field in ("prompt", "solution", "sourceNotes")
        )
        or type(row.get("marks")) is not int
        or not 1 <= row["marks"] <= 10
        or row.get("activityType") != "independent_practice"
        or row.get("cognitiveLevel") != "routine"
        or row.get("representation") != "symbolic"
        or row.get("calculatorPolicy") != "not_applicable"
        or type(row.get("difficulty")) is not int
        or not 1 <= row["difficulty"] <= 5
        or row.get("reasoningClassification") != "procedural"
        or row.get("sourceTier")
        not in {"DBE", "approved_external", "Odysseus_authored"}
        or row.get("sourceTier") != question["academic_review"].get("source_tier")
    ):
        errors.append("invalid_draft_fields")
    return errors


def prepare_packages(
    run: Path, snapshot_path: Path, output: Path, batch_size: int
) -> dict:
    if not 1 <= batch_size <= 100:
        raise ValueError("Batch size must be between 1 and 100")
    run = run.resolve()
    output = output.resolve()
    repository = Path(__file__).resolve().parents[2]
    if output.is_relative_to(repository) and not output.is_relative_to(
        repository / ".odysseus-ingestion"
    ):
        raise ValueError(
            "Use the ignored .odysseus-ingestion directory or an output outside Git"
        )
    if not read_json(run / "review-summary.json")["reviewed_quality"]["passed"]:
        raise ValueError("The source-reviewed run has not passed the quality gate")
    snapshot = read_snapshot(snapshot_path)
    versions = {row["code"] for row in snapshot["versions"]}
    skills = Counter(
        (row["grade"], row["subject"], row["skill_code"])
        for row in snapshot["skills"]
        if row["version"] in versions
    )
    existing = set(snapshot.get("existing_item_codes", []))
    existing.update(row["item_code"] for row in snapshot["bank"])
    questions, provenance = {}, {}
    question_path, provenance_path = run / "questions.json", run / "provenance.json"
    for question, origin in zip(
        read_json(question_path), read_json(provenance_path), strict=True
    ):
        key = question["record_id"]
        if key in questions or key != origin["id"]:
            raise ValueError(
                "Reviewed question and provenance IDs must match and be unique"
            )
        questions[key], provenance[key] = question, origin

    batch_paths = sorted((run / "import").glob("batch-*.json"))
    if not batch_paths:
        raise ValueError("No reviewed import batches were produced")
    rows = [row for path in batch_paths for row in read_json(path)]
    item_codes = Counter(
        bank_item_code(record_code)
        for row in rows
        if isinstance(row, dict) and isinstance(record_code := row.get("itemCode"), str)
    )
    ready, rejected = [], []
    unchanged: list[str] = []
    for row in rows:
        code = row.get("itemCode") if isinstance(row, dict) else None
        if not isinstance(code, str) or code not in questions:
            rejected.append({"id": code, "errors": ["unknown_question"]})
            continue
        question = questions[code]
        origin = provenance[code]
        normalized = bank_item_code(code)
        if item_codes[normalized] != 1:
            errors = ["duplicate_import_item"]
        else:
            errors = validate_row(row, question, origin, run)
        skill = row.get("skillCode")
        if (
            not isinstance(skill, str)
            or skills[grade_label(question["grade"]), question["subject"], skill] != 1
        ):
            errors.append("invalid_or_ambiguous_skill_mapping")
        if errors:
            rejected.append({"id": code, "errors": errors, "source": origin})
        elif normalized in existing:
            unchanged.append(normalized)
        else:
            ready.append(row)

    inputs = {
        "snapshot_sha256": digest(snapshot_path),
        "reviewed_run": run.name,
        "questions_sha256": digest(question_path),
        "provenance_sha256": digest(provenance_path),
        "batch_sha256": {path.name: digest(path) for path in batch_paths},
        "batch_size": batch_size,
        "packager_sha256": digest(Path(__file__)),
    }
    package = hashlib.sha256(json.dumps(inputs, sort_keys=True).encode()).hexdigest()[
        :20
    ]
    target = output / "packages" / package
    batches = []
    traceability = {}
    ready.sort(key=lambda row: row["itemCode"])
    for start in range(0, len(ready), batch_size):
        path = target / f"batch-{start // batch_size + 1:04}.json"
        chunk = ready[start : start + batch_size]
        write_json(path, chunk)
        batches.append({"file": path.name, "rows": len(chunk), "sha256": digest(path)})
        for row in chunk:
            code = row["itemCode"]
            traceability[code] = {
                "batch": path.name,
                "reviewed_source": provenance[code],
                "publication_permission": "requires_review",
            }
    report = {
        "package": package,
        "inputs": inputs,
        "database_import_requires_explicit_authorization": True,
        "approval_performed": False,
        "ready": len(ready),
        "already_in_bank": sorted(unchanged),
        "rejected": len(rejected),
        "batches": batches,
    }
    write_json(target / "traceability.json", traceability)
    write_json(target / "rejected.json", rejected)
    write_json(target / "package.json", report)
    write_json(output / "latest-package.json", report)
    return report


def main() -> int:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--snapshot", type=Path, required=True)
    parser.add_argument("--reviewed-run", type=Path, required=True)
    parser.add_argument("--output", type=Path, required=True)
    parser.add_argument("--batch-size", type=int, default=50)
    args = parser.parse_args()
    print(
        json.dumps(
            prepare_packages(
                args.reviewed_run, args.snapshot, args.output, args.batch_size
            ),
            indent=2,
        )
    )
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
