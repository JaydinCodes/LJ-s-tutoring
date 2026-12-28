"""Compare review intake and canonical question-bank metadata without database writes."""

from __future__ import annotations

import argparse
import csv
import io
import json
from collections import Counter, defaultdict
from pathlib import Path
from typing import Any

from .__main__ import DuplicateIndex
from .inventory import digest, read_json, write_bytes, write_json

PRACTICE_TYPES = {
    "retrieval",
    "guided_practice",
    "independent_practice",
    "interleaved_review",
    "representation_translation",
    "delayed_retention",
    "error_analysis",
}


def grade_label(value: int | str | None) -> str:
    if value is None:
        return "Unknown grade"
    return f"Grade {value}" if str(value).isdigit() else str(value)


def read_snapshot(path: Path) -> dict:
    with path.open(encoding="utf-8-sig") as stream:
        snapshot = json.load(stream)
    if snapshot.get("schema_version") != 1:
        raise ValueError("Unsupported curriculum snapshot schema")
    if not all(
        isinstance(snapshot.get(key), list)
        for key in ("versions", "skills", "bank", "topics")
    ):
        raise ValueError(
            "Snapshot must contain curriculum versions, topics, skills, and question-bank rows"
        )
    return snapshot


def summarize(bank: list[dict], extracts: list[dict]) -> dict:
    active_practice = [
        row
        for row in bank
        if row["status"] == "approved"
        and row["activity_type"] in PRACTICE_TYPES
        and row["has_answer"]
        and row["has_solution"]
    ]
    bank_statuses = Counter(row["status"] for row in bank)
    return {
        "bank_by_status": dict(sorted(bank_statuses.items())),
        "approved_questions": bank_statuses["approved"],
        "draft_questions": bank_statuses["draft"],
        "approved_usable_practice": len(active_practice),
        "studio_linked_approved_practice": sum(
            row["studio_linked"] for row in active_practice
        ),
        "bank_with_answer": sum(row["has_answer"] for row in bank),
        "bank_with_solution": sum(row["has_solution"] for row in bank),
        "bank_cognitive_by_status": distribution(bank, "cognitive_level"),
        "bank_difficulty_by_status": distribution(bank, "difficulty"),
        "extraction_candidates": len(extracts),
        "extraction_with_source_answer": sum(
            bool(q["answers"]["source_answer"]) for q in extracts
        ),
        "extraction_with_verified_answer": sum(
            q["answers"]["status"] == "verified_equivalent" for q in extracts
        ),
        "extraction_with_independent_calculation": sum(
            bool(q["answers"]["calculated_answer"]) for q in extracts
        ),
        "extraction_cognitive": dict(
            sorted(
                Counter(
                    q["classification"]["cognitive_level"] or "unclassified"
                    for q in extracts
                ).items()
            )
        ),
        "extraction_difficulty": dict(
            sorted(
                Counter(
                    str(q.get("difficulty") or "unclassified") for q in extracts
                ).items()
            )
        ),
    }


def distribution(rows: list[dict], field: str) -> dict:
    result: dict[str, Counter[str]] = defaultdict(Counter)
    for row in rows:
        result[row["status"]][
            str(row[field]) if row[field] is not None else "unclassified"
        ] += 1
    return {
        state: dict(sorted(values.items())) for state, values in sorted(result.items())
    }


def cross_library_duplicates(
    questions: list[dict], provenance: list[dict]
) -> list[dict]:
    """Retain cross-root matches as review evidence, including legitimate variants."""
    index = DuplicateIndex()
    by_id = {q["record_id"]: (q, p) for q, p in zip(questions, provenance, strict=True)}
    scopes = {
        record: (p["root"], grade_label(q["grade"])) for record, (q, p) in by_id.items()
    }
    scope_records: dict[tuple[str, str], set[str]] = defaultdict(set)
    for record, scope in scopes.items():
        scope_records[scope].add(record)
    matches = []
    for record, (question, origin) in by_id.items():
        parents = []
        parent = question["parent_id"]
        while parent:
            parent_id = f"Q.INGEST.{origin['sha256'][:24].upper()}.{parent}"
            ancestor, _ = by_id[parent_id]
            parents.append(ancestor["text"])
            parent = ancestor["parent_id"]
        signature = "\n".join(
            [
                *parents,
                *question["shared_instructions"],
                question["text"],
                json.dumps(question["options"], ensure_ascii=False),
            ]
        ).strip()
        duplicate = index.add(
            record,
            signature,
            bool(question["assets"]),
            exclude_candidates=scope_records[scopes[record]],
        )
        exact = duplicate["exact"]
        near = duplicate["near"]
        if exact and scopes[exact] == scopes[record]:
            exact = None
        if exact or near:
            matches.append(
                {
                    "id": record,
                    "root": origin["root"],
                    "grade": scopes[record][1],
                    "exact": exact,
                    "near": near,
                }
            )
    return matches


def assess(row: dict, target: int) -> dict | None:
    count = row["approved_usable_practice"]
    gap = max(0, target - count)
    reasons = []
    if gap:
        reasons.append(
            f"{count}/{target} approved practice questions with answers and solutions"
        )
    if not row["studio_lesson"]:
        reasons.append("No approved Learning Studio lesson")
    if not row["studio_activities"] or not row["studio_linked_approved_practice"]:
        reasons.append(
            "No approved practice questions linked to Learning Studio activities"
        )
    if row["placement"] != "mapped":
        reasons.append("CAPS term or topic placement needs confirmation")
    if not reasons:
        return None
    score = (
        min(gap, 10)
        + (4 if row["assessment_critical"] else 0)
        + min(row["assessment_forms"], 3)
        + min(row["direct_dependents"], 4)
        + (3 if not row["studio_lesson"] else 0)
        + (3 if not row["studio_linked_approved_practice"] else 0)
        + (2 if row["placement"] != "mapped" else 0)
    )
    if row["placement"] != "mapped":
        action = "Confirm the skill's term and topic in the active curriculum version."
    elif (
        gap
        and row["draft_questions"] + row["bank_by_status"].get("in_review", 0) >= gap
    ):
        action = "Prioritise academic review of existing drafts and verify their answers and scope."
    elif gap and row["extraction_candidates"] >= gap:
        action = "Review the worksheet candidates and check source rights, notation, answers and marks."
    elif gap:
        action = f"Source permission-cleared worksheets or author at least {gap} practice items with worked solutions."
    else:
        action = "Author the missing lesson or link approved practice through the Learning Studio review workflow."
    return {
        "grade": row["grade"],
        "term": row["term"],
        "topic": row["topic"],
        "version": row["version"],
        "skill": row["skill_code"],
        "title": row["title"],
        "score": score,
        "practice_gap": gap,
        "reasons": reasons,
        "action": action,
        "direct_dependents": row["direct_dependents"],
        "assessment_forms": row["assessment_forms"],
        "assessment_critical": row["assessment_critical"],
        "drafts": row["draft_questions"],
        "extraction_candidates": row["extraction_candidates"],
    }


def build_coverage(
    snapshot: dict,
    questions: list[dict],
    provenance: list[dict],
    grades: set[str],
    target: int,
) -> tuple[dict, list[dict]]:
    versions = {
        row["code"]: row for row in snapshot["versions"] if row["grade"] in grades
    }
    skill_rows = [row for row in snapshot["skills"] if row["version"] in versions]
    # Version ambiguity never uses the first row as an implicit mapping.
    mappings: dict[tuple[str, str, str], list[dict]] = defaultdict(list)
    bank_by_skill: dict[tuple[str, str], list[dict]] = defaultdict(list)
    extracts_by_skill: dict[tuple[str, str], list[dict]] = defaultdict(list)
    unmapped = []
    for skill in skill_rows:
        mappings[skill["grade"], skill["subject"], skill["skill_code"]].append(skill)

    bank = [row for row in snapshot["bank"] if row["version"] in versions]
    keys = {(row["version"], row["skill_code"]) for row in skill_rows}
    for row in bank:
        bank_by_skill[row["version"], row["skill_code"]].append(row)
    extraction_totals: Counter[str] = Counter()
    duplicate_totals: Counter[str] = Counter()
    for question, origin in zip(questions, provenance, strict=True):
        if question["record_id"] != origin["id"]:
            raise ValueError("Question and source IDs do not match")
        if question["children"]:
            continue
        grade, subject = grade_label(question["grade"]), question["subject"]
        label = question["classification"].get("skill_code")
        candidates = mappings[grade, subject, label]
        extraction_totals[grade] += 1
        if question["duplicate"]["exact"]:
            duplicate_totals[grade] += 1
            continue
        if len(candidates) == 1:
            skill = candidates[0]
            extracts_by_skill[skill["version"], label].append(question)
        else:
            reason = (
                "missing_grade_or_subject"
                if not subject or question["grade"] is None
                else "unsupported_grade_or_subject"
                if not any(
                    v["grade"] == grade and v["subject"] == subject
                    for v in versions.values()
                )
                else "ambiguous_version"
                if len(candidates) > 1
                else "skill_mapping_required"
            )
            unmapped.append(
                {
                    "id": origin["id"],
                    "root": origin["root"],
                    "path": origin["path"],
                    "grade": grade,
                    "subject": subject,
                    "topic_proposal": question["classification"]["topic"],
                    "skill_proposal": label,
                    "reason": reason,
                }
            )

    skills, priorities = [], []
    topic_buckets: dict[tuple[str, int | None, str], list[tuple[str, str]]] = (
        defaultdict(list)
    )
    for row in skill_rows:
        key = row["version"], row["skill_code"]
        summary = summarize(bank_by_skill[key], extracts_by_skill[key])
        item = row | summary
        skills.append(item)
        action = assess(item, target)
        if action:
            priorities.append(action)
        topic_buckets[
            row["version"], row["term"], row["topic_code"] or row["topic"]
        ].append(key)

    topics = []
    topic_meta = {
        (row["version"], row["term"], row["code"]): row
        for row in snapshot["topics"]
        if row["version"] in versions
    }
    for topic_key in topic_meta:
        topic_buckets.setdefault(topic_key, [])
    for (version, term, topic), members in sorted(
        topic_buckets.items(),
        key=lambda item: (item[0][0], item[0][1] or 9, item[0][2]),
    ):
        meta = topic_meta.get((version, term, topic), {})
        topics.append(
            {
                "version": version,
                "grade": versions[version]["grade"],
                "term": term,
                "topic_code": meta.get("code"),
                "topic": meta.get("topic", topic),
                "skills": len(members),
                **summarize(
                    [q for key in members for q in bank_by_skill[key]],
                    [q for key in members for q in extracts_by_skill[key]],
                ),
            }
        )
    aggregate = []
    for version, scope in versions.items():
        for term in [1, 2, 3, 4, None]:
            members = [
                (s["version"], s["skill_code"])
                for s in skill_rows
                if s["version"] == version and s["term"] == term
            ]
            aggregate.append(
                {
                    "version": version,
                    "grade": scope["grade"],
                    "term": term,
                    "skills": len(members),
                    **summarize(
                        [q for key in members for q in bank_by_skill[key]],
                        [q for key in members for q in extracts_by_skill[key]],
                    ),
                }
            )
    grades_report = [
        {
            "version": version,
            "grade": scope["grade"],
            **summarize(
                [q for q in bank if q["version"] == version],
                [
                    q
                    for key, items in extracts_by_skill.items()
                    if key[0] == version
                    for q in items
                ],
            ),
        }
        for version, scope in versions.items()
    ]
    priorities.sort(
        key=lambda row: (-row["score"], row["grade"], row["term"] or 9, row["skill"])
    )
    return (
        {
            "snapshot_date": snapshot.get("snapshot_date"),
            "practice_target": target,
            "versions": list(versions.values()),
            "grades": grades_report,
            "terms": aggregate,
            "topics": topics,
            "skills": skills,
            "insufficient_practice_skills": sum(
                row["approved_usable_practice"] < target for row in skills
            ),
            "unplaced_skills": sum(
                row["placement"] != "mapped" or row["term"] is None for row in skills
            ),
            "extracted_leaf_by_grade": dict(sorted(extraction_totals.items())),
            "exact_duplicate_leaves_by_grade": dict(sorted(duplicate_totals.items())),
            "unmapped_extraction_by_reason": dict(
                sorted(Counter(item["reason"] for item in unmapped).items())
            ),
            "unscoped_bank_by_grade": dict(
                sorted(
                    Counter(
                        row["grade"]
                        for row in bank
                        if (row["version"], row["skill_code"]) not in keys
                    ).items()
                )
            ),
            "unmapped_extraction": unmapped,
        },
        priorities,
    )


def emit(output: Path, coverage: dict, priorities: list[dict]) -> None:
    output.mkdir(parents=True, exist_ok=True)
    write_json(output / "curriculum-coverage.json", coverage)
    write_json(output / "coverage-priorities.json", priorities)
    fields = [
        "grade",
        "term",
        "topic",
        "skill",
        "title",
        "score",
        "practice_gap",
        "drafts",
        "extraction_candidates",
        "direct_dependents",
        "assessment_forms",
        "assessment_critical",
        "action",
        "reasons",
    ]
    buf = io.StringIO(newline="")
    w = csv.DictWriter(buf, fieldnames=fields, extrasaction="ignore")
    w.writeheader()
    for row in priorities:
        cells = {key: value for key, value in row.items() if key in fields}
        cells["reasons"] = " | ".join(row["reasons"])
        # These reports may be opened in a spreadsheet.
        w.writerow(
            {
                key: "'" + value
                if isinstance(value, str) and value.startswith(("=", "+", "-", "@"))
                else value
                for key, value in cells.items()
            }
        )
    write_bytes(output / "coverage-priorities.csv", buf.getvalue().encode("utf-8-sig"))


def main() -> int:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--snapshot", type=Path, required=True)
    parser.add_argument("--run", action="append", type=Path, required=True)
    parser.add_argument("--grade", action="append", required=True)
    parser.add_argument("--practice-target", type=int, default=6)
    parser.add_argument("--output", type=Path, required=True)
    args = parser.parse_args()
    if not 1 <= args.practice_target <= 100:
        parser.error("Practice target must be between 1 and 100")
    output = args.output.resolve()
    repository = Path(__file__).resolve().parents[2]
    if output.is_relative_to(repository) and not output.is_relative_to(
        repository / ".odysseus-ingestion"
    ):
        parser.error(
            "Use the ignored .odysseus-ingestion directory or an output outside Git"
        )
    questions, provenance = [], []
    seen = set()
    for run in args.run:
        data = read_json(run / "questions.json")
        evidence = read_json(run / "provenance.json")
        for question, origin in zip(data, evidence, strict=True):
            if question["record_id"] not in seen:
                questions.append(question)
                provenance.append(origin)
                seen.add(question["record_id"])
    snapshot = read_snapshot(args.snapshot)
    coverage, priorities = build_coverage(
        snapshot,
        questions,
        provenance,
        {grade_label(g) for g in args.grade},
        args.practice_target,
    )
    coverage["inputs"] = {
        "snapshot_sha256": digest(args.snapshot),
        "runs": [
            {"run": run.name, "questions_sha256": digest(run / "questions.json")}
            for run in args.run
        ],
    }
    matches = cross_library_duplicates(questions, provenance)
    coverage["cross_scope_duplicates"] = {
        "file": "cross-scope-duplicates.json",
        "exact": sum(row["exact"] is not None for row in matches),
        "near": sum(bool(row["near"]) for row in matches),
    }
    write_json(output / "cross-scope-duplicates.json", matches)
    emit(output, coverage, priorities)
    summary: dict[str, Any] = {
        key: coverage[key]
        for key in (
            "versions",
            "insufficient_practice_skills",
            "unplaced_skills",
            "extracted_leaf_by_grade",
            "unmapped_extraction_by_reason",
        )
    }
    summary["priorities"] = len(priorities)
    print(json.dumps(summary, indent=2))
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
