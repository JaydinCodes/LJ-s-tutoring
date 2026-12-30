"""Grade library queues can be reviewed as bounded, traceable source packets."""

import csv
import tempfile
import unittest
from pathlib import Path

from scripts.academic_ingestion.inventory import read_json, write_json
from scripts.academic_ingestion.review_packets import (
    prepare_review_packets,
    records_by_id,
)

SOURCE_HASH = "a" * 64
WORKSHEET = "=autofill/Grade 9 exponents worksheet.pdf"


def question(
    label: str,
    *,
    children: list[str] | None = None,
    parent: str | None = None,
    exact: str | None = None,
) -> tuple[dict, dict]:
    identifier = f"Q.TEST.{label}"
    locations = [{"page": 1, "bbox": [0, 0, 20, 30]}]
    return (
        {
            "record_id": identifier,
            "id": label,
            "children": children or [],
            "parent_id": parent,
            "raw": label,
            "text": label,
            "import_candidate": False,
            "answers": {"status": "missing_source_answer"},
            "duplicate": {"exact": exact, "near": [{"id": "Q.TEST.other"}]},
            "flags": ["missing_source_answer", "source_tier_review"],
        },
        {
            "id": identifier,
            "root": "Grade 9",
            "path": WORKSHEET,
            "sha256": SOURCE_HASH,
            "locations": locations,
        },
    )


class ReviewPacketTests(unittest.TestCase):
    def test_source_worklist_keeps_memo_unresolved_and_groups_question_packets(
        self,
    ) -> None:
        with tempfile.TemporaryDirectory() as temp:
            base = Path(temp)
            run, reviewed, output = base / "run", base / "reviewed", base / "output"
            pairs = [
                question("1", children=["1.1", "1.2"]),
                question("1.1", parent="1"),
                question("1.2", parent="1"),
                question("2", exact="Q.TEST.1.1"),
                question("3"),
                question("4"),
            ]
            questions, provenance = map(list, zip(*pairs, strict=True))
            write_json(run / "questions.json", questions)
            write_json(run / "provenance.json", provenance)
            write_json(
                run / "documents.json",
                [
                    {
                        **provenance[0],
                        "classification": {"role": "worksheet", "grade": 9},
                    },
                    {
                        **provenance[0],
                        "path": "=autofill/Grade 9 exponents solutions.pdf",
                        "sha256": "b" * 64,
                        "classification": {"role": "memorandum", "grade": 9},
                    },
                ],
            )
            write_json(
                run / "failed-documents.json",
                [
                    {
                        "path": WORKSHEET,
                        "root": "Grade 9",
                        "page": page,
                        "code": "ocr_required",
                    }
                    for page in (3, 2, 2)
                ],
            )
            verified = [
                q
                | {
                    "import_candidate": True,
                    "answers": {"status": "verified_equivalent"},
                }
                for q in questions[-2:]
            ]
            verified[0]["raw"] = "Prior source extraction"
            write_json(reviewed / "questions.json", verified)
            write_json(reviewed / "provenance.json", provenance[-2:])
            write_json(
                reviewed / "review-summary.json", {"reviewed_quality": {"passed": True}}
            )

            result = prepare_review_packets(run, output, 2, reviewed)
            target = output / result["worklist"]
            self.assertEqual(result["worksheet_reviews"], 1)
            self.assertEqual(result["memorandum_checks"], 1)
            self.assertEqual(result["pending_target_questions"], 3)
            self.assertEqual(result["question_packets"], 2)
            self.assertEqual(
                result["held_records"], {"exact_duplicate": 1, "source_checked": 1}
            )
            worklist = read_json(target / "source-worklist.json")
            self.assertTrue(worklist[0]["memo_candidates"][0]["exact_stem"])
            self.assertEqual(worklist[0]["unresolved_answers"], 3)
            packet = read_json(target / "question-packets.json")[0]
            payload = read_json(target / packet["packet"])
            self.assertEqual(payload["schema"], "odysseus.source-review.v1")
            contents = {
                q["record_id"]: (q, p)
                for q, p in zip(
                    payload["questions"], payload["provenance"], strict=True
                )
                if q["record_id"] == p["id"]
            }
            self.assertEqual(list(contents), ["Q.TEST.1", "Q.TEST.1.1", "Q.TEST.1.2"])
            self.assertEqual(packet["context"], 1)
            self.assertTrue(
                all(not q["import_candidate"] for q, _ in contents.values())
            )
            self.assertEqual(
                contents["Q.TEST.1.1"][0]["answers"]["status"], "missing_source_answer"
            )
            with (target / "source-worklist.csv").open(
                encoding="utf-8-sig", newline=""
            ) as file:
                self.assertEqual(next(csv.DictReader(file))["source"], "'" + WORKSHEET)
            with (target / "recovery-worklist.csv").open(
                encoding="utf-8-sig", newline=""
            ) as file:
                recovery = list(csv.DictReader(file))
            self.assertEqual(
                [(row["pages"], row["entries"]) for row in recovery], [("2, 3", "3")]
            )
            self.assertEqual(prepare_review_packets(run, output, 2, reviewed), result)

    def test_mismatched_provenance_cannot_produce_a_worklist(self) -> None:
        with tempfile.TemporaryDirectory() as temp:
            run = Path(temp)
            row, origin = question("1")
            write_json(run / "questions.json", [row])
            write_json(run / "provenance.json", [origin | {"id": "another question"}])
            with self.assertRaisesRegex(ValueError, "matching provenance"):
                records_by_id(run)
