"""Turn a completed library run into a source-first academic review worklist."""

from __future__ import annotations

import argparse
import csv
import hashlib
import io
import json
from collections import Counter, defaultdict
from pathlib import Path, PurePosixPath

from .classification import name_key, tokens
from .inventory import digest, read_json, write_bytes, write_json

SourceKey = tuple[str, str, str]
PACKET_SCHEMA = "odysseus.source-review.v1"


def source_key(row: dict) -> SourceKey:
    return row["root"], row["path"], row["sha256"]


def records_by_id(run: Path) -> dict[str, tuple[dict, dict]]:
    result = {}
    for question, origin in zip(
        read_json(run / "questions.json"),
        read_json(run / "provenance.json"),
        strict=True,
    ):
        record_id = question["record_id"]
        if record_id != origin["id"] or record_id in result:
            raise ValueError("Review worklists require unique, matching provenance IDs")
        result[record_id] = question, origin
    return result


def verified_review(run: Path | None) -> dict[str, tuple[dict, dict]]:
    if run is None:
        return {}
    if not read_json(run / "review-summary.json")["reviewed_quality"]["passed"]:
        raise ValueError("The supplied source review has not passed its quality gate")
    return {
        record_id: (question, origin)
        for record_id, (question, origin) in records_by_id(run).items()
        if question["import_candidate"]
        and question["answers"]["status"] == "verified_equivalent"
    }


def memo_leads(worksheet: dict, memorandums: list[dict]) -> list[dict]:
    folder = PurePosixPath(worksheet["path"]).parent
    name = name_key(worksheet["path"])
    name_tokens = tokens(name)
    leads = []
    for memo in memorandums:
        if (
            memo["root"] != worksheet["root"]
            or memo["classification"]["grade"] != worksheet["classification"]["grade"]
        ):
            continue
        memo_name = name_key(memo["path"])
        exact = bool(name and name == memo_name)
        same_folder = folder == PurePosixPath(memo["path"]).parent
        memo_tokens = tokens(memo_name)
        similarity = len(name_tokens & memo_tokens) / max(
            1, len(name_tokens | memo_tokens)
        )
        if exact or same_folder or similarity >= 0.5:
            leads.append(
                {
                    "path": memo["path"],
                    "sha256": memo["sha256"],
                    "exact_stem": exact,
                    "same_folder": same_folder,
                    "name_similarity": round(similarity, 3),
                }
            )
    return sorted(
        leads,
        key=lambda row: (
            -row["exact_stem"],
            -row["name_similarity"],
            -row["same_folder"],
            row["path"],
        ),
    )[:3]


def write_worklist(path: Path, fields: list[str], rows: list[dict]) -> None:
    buffer = io.StringIO(newline="")
    writer = csv.DictWriter(buffer, fieldnames=fields, extrasaction="ignore")
    writer.writeheader()
    for row in rows:
        writer.writerow(
            {
                field: "'" + value
                if isinstance(value, str)
                and value.lstrip().startswith(("=", "+", "-", "@"))
                else value
                for field, value in row.items()
                if field in fields
            }
        )
    write_bytes(path, buffer.getvalue().encode("utf-8-sig"))


def recovery_worklist(issues: list[dict]) -> list[dict]:
    grouped: dict[tuple[str, str], list[dict]] = defaultdict(list)
    for issue in issues:
        grouped[issue.get("root", ""), issue.get("path", "")].append(issue)
    return [
        {
            "root": root,
            "source": path,
            "issues": " | ".join(
                f"{code} ({count})"
                for code, count in sorted(Counter(row["code"] for row in rows).items())
            ),
            "pages": ", ".join(
                str(page)
                for page in sorted(
                    {row["page"] for row in rows if isinstance(row.get("page"), int)}
                )
            ),
            "entries": len(rows),
        }
        for (root, path), rows in sorted(grouped.items())
    ]


def with_multipart_context(
    targets: list[str], local_ids: dict[str, str], records: dict[str, tuple[dict, dict]]
) -> list[str]:
    packet_ids: dict[str, None] = {}
    for record_id in targets:
        ancestors = []
        current = record_id
        while parent := records[current][0]["parent_id"]:
            if parent not in local_ids:
                raise ValueError(f"Missing multipart context for {record_id}")
            current = local_ids[parent]
            if current in ancestors or current == record_id:
                raise ValueError(f"Invalid multipart relationships for {record_id}")
            ancestors.append(current)
        for context_id in reversed(ancestors):
            packet_ids[context_id] = None
        packet_ids[record_id] = None
    return list(packet_ids)


def prepare_review_packets(
    run: Path, output: Path, batch_size: int, reviewed_run: Path | None = None
) -> dict:
    if not 1 <= batch_size <= 100:
        raise ValueError("Review packet size must be between 1 and 100")
    run, output = run.resolve(), output.resolve()
    if output.is_relative_to(run) or (
        reviewed_run and output.is_relative_to(reviewed_run.resolve())
    ):
        raise ValueError("Use a separate output directory to preserve the source runs")
    repository = Path(__file__).resolve().parents[2]
    if output.is_relative_to(repository) and not output.is_relative_to(
        repository / ".odysseus-ingestion"
    ):
        raise ValueError(
            "Use the ignored .odysseus-ingestion directory or an output outside Git"
        )

    records = records_by_id(run)
    reviewed = verified_review(reviewed_run)
    documents = {source_key(doc): doc for doc in read_json(run / "documents.json")}
    memorandums = [
        doc
        for doc in documents.values()
        if doc["classification"]["role"] == "memorandum"
    ]
    recovery = recovery_worklist(read_json(run / "failed-documents.json"))
    grouped: dict[SourceKey, list[str]] = defaultdict(list)
    local_ids: dict[SourceKey, dict[str, str]] = defaultdict(dict)
    on_hold = []
    for record_id, (question, origin) in records.items():
        key = source_key(origin)
        local_ids[key][question["id"]] = record_id
        if question["children"]:
            continue
        previous = reviewed.get(record_id)
        # Keep earlier source comparisons only when the original evidence agrees.
        if (
            previous
            and source_key(previous[1]) == key
            and previous[1]["locations"] == origin["locations"]
            and previous[0]["raw"] == question["raw"]
        ):
            on_hold.append(
                {"id": record_id, "reason": "source_checked", "source": origin}
            )
        elif question["duplicate"]["exact"]:
            on_hold.append(
                {
                    "id": record_id,
                    "reason": "exact_duplicate",
                    "canonical_id": question["duplicate"]["exact"],
                    "source": origin,
                }
            )
        else:
            grouped[key].append(record_id)

    source_rows: list[dict] = []
    packet_rows: list[dict] = []
    inputs = {
        "packet_schema": PACKET_SCHEMA,
        "questions_sha256": digest(run / "questions.json"),
        "provenance_sha256": digest(run / "provenance.json"),
        "documents_sha256": digest(run / "documents.json"),
        "recovery_sha256": digest(run / "failed-documents.json"),
        "reviewed_questions_sha256": digest(reviewed_run / "questions.json")
        if reviewed_run
        else None,
        "reviewed_provenance_sha256": digest(reviewed_run / "provenance.json")
        if reviewed_run
        else None,
        "batch_size": batch_size,
    }
    identity = hashlib.sha256(json.dumps(inputs, sort_keys=True).encode()).hexdigest()[
        :12
    ]
    target = output / f"{run.name}-review-{identity}"
    for key, ids in grouped.items():
        root, source, checksum = key
        rows = [records[record_id][0] for record_id in ids]
        document = documents[key]
        leads = memo_leads(document, memorandums)
        flags = Counter(flag for row in rows for flag in row["flags"])
        unresolved_answers = sum(
            row["answers"]["status"] != "verified_equivalent" for row in rows
        )
        if flags["source_answer_conflict"]:
            next_action = "Resolve conflicting memorandum answers"
        elif not unresolved_answers:
            next_action = "Review question text, skill and marks"
        elif leads:
            next_action = "Check possible memorandum"
        else:
            next_action = "Find the source memorandum"
        source_rows.append(
            {
                "source": source,
                "root": root,
                "sha256": checksum,
                "next_action": next_action,
                "check_attribution": bool(flags["source_tier_review"]),
                "pending_target_questions": len(ids),
                "unresolved_answers": unresolved_answers,
                "notation_flags": sum(
                    bool(
                        set(row["flags"])
                        & {
                            "math_layout_review",
                            "ocr_text_review",
                            "image_math_review",
                            "unmapped_pdf_glyph",
                            "missing_prompt_text",
                        }
                    )
                    for row in rows
                ),
                "memo_candidates": leads,
                "memo_leads": " | ".join(lead["path"] for lead in leads),
                "packet_folder": f"packets/{checksum}",
            }
        )
        for start in range(0, len(ids), batch_size):
            targets = ids[start : start + batch_size]
            packet_ids = with_multipart_context(targets, local_ids[key], records)
            batch = start // batch_size + 1
            folder = f"packets/{checksum}/batch-{batch:03}"
            packet_path = f"{folder}/review-packet.json"
            write_json(
                target / packet_path,
                {
                    "schema": PACKET_SCHEMA,
                    "questions": [
                        records[item][0] | {"import_candidate": False}
                        for item in packet_ids
                    ],
                    "provenance": [records[item][1] for item in packet_ids],
                },
            )
            packet_rows.append(
                {
                    "source": source,
                    "root": root,
                    "source_sha256": checksum,
                    "packet": packet_path,
                    "targets": len(targets),
                    "context": len(packet_ids) - len(targets),
                    "target_ids": targets,
                }
            )

    source_rows.sort(
        key=lambda row: (
            row["next_action"] != "Resolve conflicting memorandum answers",
            not row["memo_leads"],
            row["pending_target_questions"],
            row["source"],
            row["root"],
        )
    )
    write_worklist(
        target / "source-worklist.csv",
        [
            "next_action",
            "source",
            "pending_target_questions",
            "unresolved_answers",
            "memo_leads",
            "check_attribution",
            "notation_flags",
            "packet_folder",
            "root",
            "sha256",
        ],
        source_rows,
    )
    write_worklist(
        target / "question-packets.csv",
        [
            "source",
            "targets",
            "context",
            "packet",
            "root",
            "source_sha256",
        ],
        packet_rows,
    )
    write_worklist(
        target / "recovery-worklist.csv",
        [
            "source",
            "issues",
            "pages",
            "entries",
            "root",
        ],
        recovery,
    )
    write_json(target / "source-worklist.json", source_rows)
    write_json(target / "question-packets.json", packet_rows)
    write_json(target / "held-records.json", on_hold)
    report = {
        "worklist": target.name,
        "source_run": run.name,
        "inputs": inputs,
        "reviewed_run": reviewed_run.name if reviewed_run else None,
        "worksheet_reviews": len(source_rows),
        "memorandum_checks": sum(
            bool(row["unresolved_answers"]) for row in source_rows
        ),
        "worksheets_with_memo_leads": sum(
            bool(row["memo_leads"]) for row in source_rows
        ),
        "pending_target_questions": sum(row["targets"] for row in packet_rows),
        "max_target_questions_per_packet": max(
            (row["targets"] for row in packet_rows), default=0
        ),
        "question_packets": len(packet_rows),
        "held_records": dict(sorted(Counter(row["reason"] for row in on_hold).items())),
        "recovery_sources": len(recovery),
    }
    write_json(target / "summary.json", report)
    write_json(output / "latest-review.json", report)
    return report


def main() -> int:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--run", type=Path, required=True)
    parser.add_argument("--output", type=Path, required=True)
    parser.add_argument("--batch-size", type=int, default=15)
    parser.add_argument("--reviewed-run", type=Path)
    args = parser.parse_args()
    try:
        report = prepare_review_packets(
            args.run, args.output, args.batch_size, args.reviewed_run
        )
    except ValueError as error:
        parser.error(str(error))
    print(json.dumps(report, indent=2))
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
