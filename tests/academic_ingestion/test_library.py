"""Regression tests for library checkpoints, coverage and offline packaging."""

import subprocess
import tempfile
import unittest
from pathlib import Path
from unittest.mock import patch

from scripts.academic_ingestion.__main__ import DuplicateIndex
from scripts.academic_ingestion.classification import classify_question
from scripts.academic_ingestion.coverage import build_coverage, cross_library_duplicates
from scripts.academic_ingestion.inventory import (
    digest,
    inventory,
    read_json,
    write_json,
)
from scripts.academic_ingestion.orchestration import process_library
from scripts.academic_ingestion.packages import prepare_packages


def skill(grade: str, code: str, term: int | None) -> dict:
    return {
        "version": f"CAPS-{grade}",
        "grade": grade,
        "subject": "Mathematics",
        "skill_code": code,
        "title": code,
        "topic": "Algebra",
        "topic_code": "ALG" if term else None,
        "term": term,
        "placement": "mapped" if term else "missing_term_topic_placement",
        "direct_dependents": 3,
        "assessment_forms": 1,
        "assessment_critical": True,
        "studio_lesson": False,
        "studio_activities": 0,
    }


def extracted(code: str, grade: int, *, label: str = "a") -> tuple[dict, dict]:
    return (
        {
            "record_id": label,
            "grade": grade,
            "subject": "Mathematics",
            "classification": {
                "skill_code": code,
                "topic": "Algebra",
                "cognitive_level": None,
            },
            "children": [],
            "parent_id": None,
            "options": [],
            "assets": [],
            "shared_instructions": [],
            "text": "Simplify 4x - 3x.",
            "duplicate": {"exact": None, "near": []},
            "answers": {
                "source_answer": None,
                "calculated_answer": None,
                "status": "missing_source_answer",
            },
        },
        {
            "id": label,
            "path": "worksheet.pdf",
            "root": f"Grade {grade}",
            "sha256": "a" * 64,
        },
    )


class LibraryTests(unittest.TestCase):
    def test_long_shared_instructions_use_bounded_duplicate_work(self) -> None:
        duplicates = DuplicateIndex()
        prompt = "Show each step of your working. " * 1000
        duplicates.add("first", prompt + "Solve x = 2.", False)
        distinct = duplicates.add("distinct", prompt + "Solve x = 3.", False)
        repeated = duplicates.add("repeated", prompt + "Solve x = 2.", False)
        self.assertEqual(distinct, {"exact": None, "near": []})
        self.assertEqual(repeated, {"exact": "first", "near": []})

    def test_grade8_uses_its_own_skill_codes_and_leaves_generic_items_unmapped(
        self,
    ) -> None:
        question, _ = extracted("G8.ALG", 8)
        question["locations"] = []
        classification = {"grade": 8, "subject": "Mathematics", "topic": None}
        source = {
            "path": "Worksheet about like terms.docx",
            "classification": classification,
        }
        self.assertIsNone(classify_question(question, source, "")["skill_code"])
        mapped = classify_question(question, source, "Collect like terms.")
        self.assertEqual(mapped["skill_code"], "G8-ALG-SIMPLIFY-LIKE-TERMS")
        classification["grade"] = 10
        self.assertIsNone(
            classify_question(question, source, "Collect like terms.")["skill_code"]
        )

    def test_inventory_keeps_other_files_when_a_source_read_times_out(self) -> None:
        with tempfile.TemporaryDirectory() as directory:
            root = Path(directory)
            (root / "a.docx").write_bytes(b"document")
            available = root / "b.pdf"
            available.write_bytes(b"another document")
            with patch(
                "scripts.academic_ingestion.inventory.subprocess.run",
                side_effect=[
                    subprocess.TimeoutExpired("hash", 5),
                    subprocess.CompletedProcess(
                        "hash", 0, stdout=digest(available) + "\n"
                    ),
                ],
            ):
                rows = inventory([root], {}, [], hash_timeout=5)["files"]
            self.assertEqual(rows[0]["status"], "inventory_error")
            self.assertIn("timed out", rows[0]["error"])
            self.assertEqual(rows[1]["sha256"], digest(available))

    def test_resume_skips_success_and_retries_bad_document(self) -> None:
        with tempfile.TemporaryDirectory() as folder:
            root = Path(folder, "Grade 9")
            root.mkdir()
            good = root / "Grade 9 maths worksheet.txt"
            good.write_text(
                "Grade 9 Mathematics worksheet\n1. Expand (x+2)^2", encoding="utf-8"
            )
            (root / "copy.txt").write_bytes(good.read_bytes())
            bad = root / "damaged.docx"
            bad.write_bytes(b"invalid docx")
            hashes = (digest(good), digest(bad))
            target = Path(folder, "output")
            manifest = inventory([root], {}, [])
            docs, errors, first = process_library(
                manifest,
                target,
                "v1",
                "engine",
                ocr=False,
                workers=2,
                retries=1,
            )
            again = inventory([root], manifest, [])
            _, resumed_errors, second = process_library(
                again,
                target,
                "v1",
                "engine",
                ocr=False,
                workers=2,
                retries=1,
            )
            self.assertEqual(
                (first["eligible_documents"], len(docs), len(docs[0]["aliases"])),
                (2, 1, 1),
            )
            self.assertEqual(
                (
                    first["retry_attempts"],
                    second["cache_hits"],
                    second["retry_attempts"],
                ),
                (1, 1, 1),
            )
            self.assertTrue(any(row["code"] == "extraction_error" for row in errors))
            self.assertEqual(errors, resumed_errors)
            self.assertEqual((digest(good), digest(bad)), hashes)
            new_source = root / "z additional worksheet.txt"
            new_source.write_text(
                "Grade 9 Mathematics worksheet\n1. Find the HCF of 4 and 6.",
                encoding="utf-8",
            )
            enlarged = inventory([root], again, [])
            completed, deferred_errors, bounded = process_library(
                enlarged,
                target,
                "v1",
                "engine",
                ocr=False,
                workers=2,
                retries=1,
                document_batch_size=1,
            )
            self.assertIn(new_source.name, {doc["path"] for doc in completed})
            self.assertEqual(bounded["documents_deferred_by_batch_limit"], 1)
            self.assertEqual(deferred_errors, errors)

    def test_coverage_keeps_grade_scope_and_cross_grade_duplicates(self) -> None:
        grade8 = extracted("G8.ALG", 8)
        grade9 = extracted("G9.ALG", 9, label="b")
        wrong = extracted("G9.ALG", 8, label="c")
        questions, origins = map(list, zip(grade8, grade9, wrong, strict=True))
        snapshot = {
            "versions": [
                {
                    "code": f"CAPS-Grade {g}",
                    "grade": f"Grade {g}",
                    "subject": "Mathematics",
                }
                for g in (8, 9)
            ],
            "topics": [],
            "skills": [skill("Grade 8", "G8.ALG", None), skill("Grade 9", "G9.ALG", 1)],
            "bank": [
                {
                    "grade": "Grade 9",
                    "version": "CAPS-Grade 9",
                    "skill_code": "G9.ALG",
                    "status": "approved",
                    "activity_type": "independent_practice",
                    "has_answer": True,
                    "has_solution": False,
                    "studio_linked": False,
                    "cognitive_level": "routine",
                    "difficulty": 2,
                },
            ],
        }
        coverage, priorities = build_coverage(
            snapshot, questions, origins, {"Grade 8", "Grade 9"}, 6
        )
        self.assertEqual(coverage["unplaced_skills"], 1)
        self.assertEqual(
            coverage["unmapped_extraction_by_reason"], {"skill_mapping_required": 1}
        )
        self.assertEqual(
            [
                (row["extraction_candidates"], row["approved_usable_practice"])
                for row in coverage["skills"]
            ],
            [(1, 0), (1, 0)],
        )
        self.assertTrue(priorities[0]["action"].startswith("Confirm the skill"))
        self.assertEqual(cross_library_duplicates(questions, origins)[0]["exact"], "a")
        grade8[0]["text"] = "Show each step as you simplify the expression 4x - 3x."
        grade9[0]["text"] = "Show each step as you simplify the expression 4x - 2x."
        variants = cross_library_duplicates(
            [grade8[0], grade9[0]], [grade8[1], grade9[1]]
        )
        self.assertIsNone(variants[0]["exact"])
        self.assertEqual(variants[0]["near"][0]["id"], "a")

    def test_packages_isolate_conflicts_and_reuse_existing_item_codes(self) -> None:
        with tempfile.TemporaryDirectory() as folder:
            base = Path(folder)
            run = base / "review"
            evidence = run / "review-evidence" / "memo.png"
            evidence.parent.mkdir(parents=True)
            evidence.write_bytes(b"evidence")
            write_json(
                run / "review-summary.json", {"reviewed_quality": {"passed": True}}
            )
            rows, questions, origins = [], [], []
            for code in ("Q.INGEST.SOURCE.0:1", "VALID", "CONFLICTING"):
                question, origin = extracted("G9.ALG", 9, label=code)
                memo = {"text": "x^2+2*x+1", "evidence": "review-evidence/memo.png"}
                origin.update(locations=[{"page": 1}], answer_evidence=memo)
                question.update(
                    answers={
                        "source_answer": memo,
                        "status": "verified_equivalent",
                        "expected": memo["text"],
                    },
                    import_candidate=True,
                    flags=[],
                    academic_review={"source_tier": "approved_external"},
                )
                rows.append(
                    {
                        "itemCode": code,
                        "skillCode": "G9.ALG",
                        "prompt": "Expand (x+1)^2.",
                        "marks": 1,
                        "difficulty": 2,
                        "sourceNotes": "worksheet.pdf",
                        "activityType": "independent_practice",
                        "cognitiveLevel": "routine",
                        "representation": "symbolic",
                        "calculatorPolicy": "not_applicable",
                        "reasoningClassification": "procedural",
                        "sourceTier": "approved_external",
                        "solution": "Multiply each pair and collect like terms.",
                        "answerConfig": {
                            "type": "algebraic_expression",
                            "accepted": [
                                "x" if code == "CONFLICTING" else memo["text"]
                            ],
                        },
                        "source": {
                            "path": origin["path"],
                            "sha256": origin["sha256"],
                            "locations": origin["locations"],
                            "sourceAnswer": memo["text"],
                        },
                    }
                )
                questions.append(question)
                origins.append(origin)
            write_json(run / "questions.json", questions)
            write_json(run / "provenance.json", origins)
            write_json(run / "import/batch-0001.json", rows)
            snapshot = base / "caps.json"
            write_json(
                snapshot,
                {
                    "schema_version": 1,
                    "versions": [{"code": "CAPS-Grade 9"}],
                    "topics": [],
                    "skills": [skill("Grade 9", "G9.ALG", 1)],
                    "bank": [],
                    "existing_item_codes": ["Q.INGEST.SOURCE.0-1"],
                },
            )
            result = prepare_packages(run, snapshot, base, 1)
            self.assertEqual(result["ready"], 1)
            self.assertEqual(result["already_in_bank"], ["Q.INGEST.SOURCE.0-1"])
            self.assertEqual(result["rejected"], 1)
            package = base / "packages" / result["package"]
            self.assertEqual(
                read_json(package / "rejected.json")[0]["errors"],
                ["conflicting_answer"],
            )
            self.assertEqual(
                read_json(package / "traceability.json")["VALID"][
                    "publication_permission"
                ],
                "requires_review",
            )
            self.assertEqual(prepare_packages(run, snapshot, base, 1), result)
