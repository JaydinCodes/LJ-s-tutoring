"""Score a reviewed sample against original sources and bind approval to its evidence."""

from __future__ import annotations

import hashlib
import json
import re
from collections import Counter
from pathlib import Path

from .inventory import read_json, write_json
from .segmentation import normalize

THRESHOLDS = {
    "boundary_precision": 0.90,
    "boundary_recall": 0.90,
    "prompt_accuracy": 0.90,
    "math_accuracy": 0.95,
    "memo_accuracy": 1.0,
    "memo_abstention_accuracy": 1.0,
    "diagram_accuracy": 0.90,
}
MIN_CASES = {
    "boundaries": 15,
    "prompts": 12,
    "math": 8,
    "memo": 3,
    "memo_abstention": 1,
    "diagram": 3,
}


def inventory_key(manifest: dict) -> str:
    files = [
        (entry["root"], entry["path"], entry.get("sha256"))
        for entry in manifest["files"]
    ]
    return hashlib.sha256(json.dumps(files).encode()).hexdigest()


def score_text(text: str) -> str:
    return re.sub(r"\s+", "", normalize(text).replace("−", "-"))


def evaluate(
    output: Path,
    report: dict,
    manifest: dict,
    version: str,
    benchmark: Path,
    *,
    write_gate: bool = True,
) -> dict:
    spec = read_json(benchmark)
    run = output / report["run"]
    documents = read_json(run / "documents.json")
    provenance = read_json(run / "provenance.json")
    questions = read_json(run / "questions.json")
    found: dict[tuple[str, str], list[dict]] = {}
    documents_by_path = {doc["path"]: doc for doc in documents}
    for question, origin in zip(questions, provenance):
        found.setdefault((origin["path"], question["id"]), []).append(question)
    expected: Counter[str] = Counter()
    recovered: Counter[str] = Counter()
    results: list[dict] = []
    failures: list[str] = []

    def check(metric: str, passed: bool, **evidence: str) -> None:
        expected[metric] += 1
        recovered[metric] += int(passed)
        results.append({"metric": metric, "passed": passed, **evidence})

    for worksheet in spec["worksheets"]:
        path = worksheet["path"]
        doc = documents_by_path.get(path)
        if not doc or doc["sha256"] != worksheet["sha256"]:
            failures.append(f"Missing or changed benchmark worksheet: {path}")
        identifiers = set(worksheet["labels"])
        regions = set(worksheet.get("scopes", []))
        pages = set(worksheet.get("pages", []))
        actual = {
            identifier
            for (question_path, identifier), items in found.items()
            if question_path == path
            and any(
                (not regions or item["scope"] in regions)
                and (not pages or item["start"].get("page") in pages)
                for item in items
            )
        }
        expected["boundaries"] += len(identifiers)
        recovered["boundaries"] += len(identifiers & actual)
        expected["produced_boundaries"] += len(actual)
        results.append(
            {
                "metric": "boundaries",
                "path": path,
                "missing": sorted(identifiers - actual),
                "unexpected": sorted(actual - identifiers),
            }
        )
        for audited in worksheet["items"]:
            candidates = found.get((path, audited["id"]), [])
            item = candidates[0] if len(candidates) == 1 else {}
            text = item.get("text", "")
            for metric in ("prompts", "math"):
                if metric not in audited:
                    continue
                value = audited[metric]
                actual_text = score_text(
                    text
                    if not audited.get("include_shared")
                    else "\n".join([*item.get("shared_instructions", []), text])
                )
                passed = (
                    actual_text == score_text(value)
                    if metric == "prompts"
                    else score_text(value) in actual_text
                )
                check(metric, passed, path=path, id=audited["id"])
            if "diagram" in audited:
                # Compare against independently marked source region, not the pixel file name.
                box = audited["diagram"]["bbox"]
                assets = [
                    asset
                    for asset in (doc or {}).get("assets", [])
                    if asset["file"] in item.get("assets", [])
                    and asset.get("page") == audited["diagram"]["page"]
                ]
                passed = any(
                    asset["kind"] not in {"page_reference", "scan"}
                    and box_overlap(box, asset["bbox"]) >= 0.55
                    for asset in assets
                )
                check("diagram", passed, path=path, id=audited["id"])
            if "memo" in audited:
                source = item.get("answers", {}).get("source_answer")
                memo = audited["memo"]
                attached = bool(
                    source
                    and source["path"] == memo["path"]
                    and score_text(source["text"]) == score_text(memo["text"])
                )
                check("memo", attached, path=path, id=audited["id"])
            if audited.get("no_source_answer"):
                check(
                    "memo_abstention",
                    bool(item and not item["answers"]["source_answer"]),
                    path=path,
                    id=audited["id"],
                )
    # A wrong-worksheet answer is a release blocker even when aggregate accuracy passes.
    for item, origin in zip(questions, provenance):
        doc = documents_by_path.get(origin["path"], {})
        benchmark_worksheet: dict = next(
            (ws for ws in spec["worksheets"] if ws["path"] == doc.get("path")), {}
        )
        source = item["answers"]["source_answer"]
        if source and benchmark_worksheet.get("expected_memo") is None:
            failures.append(f"Unexpected source answer: {origin['path']} {item['id']}")
        elif source and source["path"] != benchmark_worksheet.get("expected_memo"):
            failures.append(f"Wrong memorandum: {origin['path']} {item['id']}")
    if manifest["discovery_errors"] or any(
        entry["status"] == "inventory_error" for entry in manifest["files"]
    ):
        failures.append("Source inventory has discovery errors")
    metrics = {}
    for metric, minimum in THRESHOLDS.items():
        count_key = {
            "boundary_recall": "boundaries",
            "boundary_precision": "produced_boundaries",
            "prompt_accuracy": "prompts",
            "math_accuracy": "math",
            "memo_accuracy": "memo",
            "memo_abstention_accuracy": "memo_abstention",
            "diagram_accuracy": "diagram",
        }[metric]
        correct_key = "boundaries" if metric.startswith("boundary_") else count_key
        denominator = expected[count_key]
        numerator = recovered[correct_key]
        accuracy = numerator / denominator if denominator else None
        metrics[metric] = {
            "correct": numerator,
            "total": denominator,
            "accuracy": accuracy,
            "minimum": minimum,
        }
        if accuracy is None or accuracy < minimum:
            failures.append(f"{metric} below threshold")
    for metric, minimum_cases in MIN_CASES.items():
        if expected[metric] < minimum_cases:
            failures.append(f"Insufficient reviewed cases for {metric}")
    if spec.get("reviewer") in {None, ""}:
        failures.append("Benchmark reviewer required")
    outcome = {
        "passed": not failures,
        "mode": "automated" if write_gate else "reviewer_assisted",
        "reviewer": spec.get("reviewer"),
        "metrics": metrics,
        "failures": failures,
        "cases": results,
        "pipeline": version,
        "inventory": inventory_key(manifest),
        "run": report["run"],
    }
    write_json(run / "pilot-quality.json", outcome)
    # A failed pilot invalidates an earlier gate for this output directory.
    if write_gate:
        write_json(output / "pilot-gate.json", outcome)
    return {
        "passed": outcome["passed"],
        "metrics": metrics,
        "failures": failures,
        "report": (run / "pilot-quality.json").relative_to(output).as_posix(),
    }


def box_overlap(expected: list, actual: list) -> float:
    left, top, right, bottom = (
        max(expected[0], actual[0]),
        max(expected[1], actual[1]),
        min(expected[2], actual[2]),
        min(expected[3], actual[3]),
    )
    intersection = max(0, right - left) * max(0, bottom - top)
    area_expected = (expected[2] - expected[0]) * (expected[3] - expected[1])
    area_actual = (actual[2] - actual[0]) * (actual[3] - actual[1])
    union = area_expected + area_actual - intersection
    return intersection / union if union else 0.0


def valid_gate(output: Path, manifest: dict, version: str) -> bool:
    path = output / "pilot-gate.json"
    if not path.is_file():
        return False
    gate = read_json(path)
    return bool(
        gate.get("passed")
        and gate.get("mode", "automated") == "automated"
        and gate.get("pipeline") == version
        and gate.get("inventory") == inventory_key(manifest)
    )
