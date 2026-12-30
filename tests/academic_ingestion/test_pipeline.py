"""Focused regressions for the local academic document pipeline."""

from __future__ import annotations

import io
import tempfile
import unittest
from pathlib import Path
from zipfile import ZipFile

from PIL import Image

from scripts.academic_ingestion.__main__ import DuplicateIndex, records
from scripts.academic_ingestion.adjudication import Sources, apply_review
from scripts.academic_ingestion.classification import classify, match_memo
from scripts.academic_ingestion.extraction import LocalOCR, extract
from scripts.academic_ingestion.inventory import (
    digest,
    inventory,
    read_json,
    write_json,
)
from scripts.academic_ingestion.pilot import evaluate, inventory_key, valid_gate
from scripts.academic_ingestion.segmentation import normalize, segment
from scripts.academic_ingestion.validation import expression, validate_answer


def document(lines: list[str]) -> dict:
    return {
        "lines": [
            {"text": value, "raw": value, "locator": f"line:{index}", "method": "test"}
            for index, value in enumerate(lines)
        ],
        "issues": [],
        "assets": [],
    }


def material(path: str, lines: list[str], document_hash: str) -> dict:
    extracted = document(lines)
    classification = classify(path, "Grade 9", "pdf", extracted)
    return {
        "path": path,
        "root": "Grade 9",
        "sha256": document_hash,
        "heading": lines[0],
        "classification": classification,
        "evidence": "evidence.json",
        "assets": [],
        "segments": segment(extracted, classification["role"] == "memorandum"),
    }


class InventoryTests(unittest.TestCase):
    def test_inventory_reuses_matching_legacy_records_and_tracks_aliases(self) -> None:
        with tempfile.TemporaryDirectory() as directory:
            root = Path(directory, "Grade 9")
            ordinary = root / "arbitrary"
            ordinary.mkdir(parents=True)
            filename = ordinary / "worksheet.pdf"
            filename.write_bytes(b"maths")
            (root / "copy.pdf").write_bytes(filename.read_bytes())
            (root / "slides.pptx").write_bytes(b"slides")
            prior = Path(directory, "inventory.csv")
            prior.write_text(
                'FullName,Extension,Length\n"D:/old/Grade 9/arbitrary/worksheet.pdf",.pdf,5\n',
                encoding="utf-8",
            )
            first = inventory([root], {}, [prior])
            second = inventory([root], first, [prior])
            self.assertEqual(first, second)
            self.assertEqual(len(first["files"]), 3)
            self.assertEqual(
                sum("duplicate_of" in entry for entry in first["files"]), 1
            )
            entry = next(
                item
                for item in first["files"]
                if item["path"] == "arbitrary/worksheet.pdf"
            )
            self.assertEqual(entry["legacy_inventories"], ["inventory.csv"])
            filename.write_bytes(b"new source")
            self.assertNotEqual(
                inventory_key(first), inventory_key(inventory([root], first, [prior]))
            )
            self.assertFalse(valid_gate(Path(directory), second, "version"))


class GateTests(unittest.TestCase):
    def test_gate_binds_source_hashes_and_rejects_unscored_pilot(self) -> None:
        with tempfile.TemporaryDirectory() as directory:
            output = Path(directory)
            manifest = {
                "files": [
                    {
                        "root": "Grade 9",
                        "path": "test.pdf",
                        "sha256": "hash",
                        "status": "extracted",
                    }
                ],
                "discovery_errors": [],
            }
            gate = {
                "passed": True,
                "pipeline": "version",
                "inventory": inventory_key(manifest),
            }
            write_json(output / "pilot-gate.json", gate)
            self.assertTrue(valid_gate(output, manifest, "version"))
            self.assertFalse(valid_gate(output, manifest, "changed"))
            changed = manifest | {
                "files": [manifest["files"][0] | {"sha256": "changed"}]
            }
            self.assertFalse(valid_gate(output, changed, "version"))
            run = output / "runs/empty"
            for name in ("documents.json", "provenance.json", "questions.json"):
                write_json(run / name, [])
            benchmark = output / "benchmark.json"
            write_json(benchmark, {"reviewer": "Synthetic fixture", "worksheets": []})
            evaluate(
                output,
                {"run": "runs/empty"},
                manifest,
                "version",
                benchmark,
                write_gate=False,
            )
            self.assertEqual(read_json(output / "pilot-gate.json"), gate)
            self.assertEqual(
                read_json(run / "pilot-quality.json")["mode"], "reviewer_assisted"
            )
            result = evaluate(
                output, {"run": "runs/empty"}, manifest, "version", benchmark
            )
            self.assertFalse(result["passed"])
            self.assertFalse(valid_gate(output, manifest, "version"))


class ParserTests(unittest.TestCase):
    def test_word_numbering_tables_images_and_omml(self) -> None:
        word = "http://schemas.openxmlformats.org/wordprocessingml/2006/main"
        math = "http://schemas.openxmlformats.org/officeDocument/2006/math"
        rel = "http://schemas.openxmlformats.org/officeDocument/2006/relationships"
        image = io.BytesIO()
        Image.new("RGB", (40, 20), "white").save(image, "PNG")
        with tempfile.TemporaryDirectory() as directory:
            filename = Path(directory, "arbitrary.docx")
            out = filename.parent / "out"
            with ZipFile(filename, "w") as zipfile:
                zipfile.writestr(
                    "word/document.xml",
                    f"""
                <w:document xmlns:w="{word}" xmlns:m="{math}" xmlns:r="{rel}" xmlns:a="urn:draw">
                <w:body><w:tbl><w:tr><w:tc><w:p>
                  <w:pPr><w:numPr><w:ilvl w:val="0"/><w:numId w:val="2"/></w:numPr></w:pPr>
                  <w:r><w:t>Calculate </w:t></w:r><m:oMath>
                    <m:f><m:num><m:r><m:t>1</m:t></m:r></m:num>
                         <m:den><m:r><m:t>2</m:t></m:r></m:den></m:f>
                    <m:r><m:t>+</m:t></m:r>
                    <m:sSup><m:e><m:r><m:t>x</m:t></m:r></m:e>
                      <m:sup><m:r><m:t>2</m:t></m:r></m:sup></m:sSup>
                  </m:oMath><w:r><w:drawing><a:blip r:embed="img"/></w:drawing></w:r>
                </w:p></w:tc></w:tr></w:tbl></w:body></w:document>""",
                )
                zipfile.writestr(
                    "word/numbering.xml",
                    f"""
                <w:numbering xmlns:w="{word}">
                 <w:abstractNum w:abstractNumId="1"><w:lvl w:ilvl="0">
                 <w:start w:val="3"/><w:numFmt w:val="decimal"/><w:lvlText w:val="%1."/>
                 </w:lvl></w:abstractNum>
                 <w:num w:numId="2"><w:abstractNumId w:val="1"/></w:num>
                </w:numbering>""",
                )
                zipfile.writestr(
                    "word/_rels/document.xml.rels",
                    """
                <Relationships><Relationship Id="img" Target="media/drawing.png"/></Relationships>""",
                )
                zipfile.writestr("word/media/drawing.png", image.getvalue())
            result = extract(filename, "docx", out, LocalOCR(False))
            line = result["lines"][0]
            self.assertEqual(line["text"], r"3. Calculate \frac{1}{2}+x^{2}")
            self.assertIn("oMath", line["equations"][0]["omml"])
            self.assertIn("/tbl[1]/tr[1]/tc[1]", line["locator"])
            self.assertTrue((out / result["assets"][0]["file"]).is_file())
            question = segment(result)["questions"][0]
            self.assertEqual(question["assets"], ["image-1.png"])

    @staticmethod
    def pdf_fixture(stream: bytes) -> bytes:
        objects = [
            b"<< /Type /Catalog /Pages 2 0 R >>",
            b"<< /Type /Pages /Kids [3 0 R] /Count 1 >>",
            (
                b"<< /Type /Page /Parent 2 0 R /MediaBox [0 0 250 150] /Resources "
                b"<< /Font << /F1 4 0 R >> >> /Contents 5 0 R >>"
            ),
            b"<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>",
            f"<< /Length {len(stream)} >>\nstream\n".encode() + stream + b"\nendstream",
        ]
        pdf = bytearray(b"%PDF-1.4\n")
        offsets = []
        for index, obj in enumerate(objects, start=1):
            offsets.append(len(pdf))
            pdf.extend(f"{index} 0 obj\n".encode() + obj + b"\nendobj\n")
        xref = len(pdf)
        pdf.extend(b"xref\n0 6\n0000000000 65535 f \n")
        for offset in offsets:
            pdf.extend(f"{offset:010d} 00000 n \n".encode())
        pdf.extend(
            f"trailer\n<< /Root 1 0 R /Size 6 >>\nstartxref\n{xref}\n%%EOF\n".encode()
        )
        return bytes(pdf)

    def test_numbered_pdf_grid_retains_separate_cells(self) -> None:
        # Four grid rows are available. The last one is empty.
        stream = [f"10 {y} m 240 {y} l S" for y in (30, 50, 70, 90, 110)]
        stream += [f"{x} 30 m {x} 110 l S" for x in (10, 25, 125, 140, 240)]
        stream += ["10 30 m 10 50 l S", "125 30 m 125 50 l S"]
        for index, y in enumerate((96, 76, 56), start=1):
            for x, value in (
                (14, str(index)),
                (28, f"{index}x + 2"),
                (129, str(index + 3)),
                (150, f"{index + 3}x + 2"),
            ):
                stream.append(f"BT /F1 10 Tf {x} {y} Td ({value}) Tj ET")
        with tempfile.TemporaryDirectory() as directory:
            root = Path(directory)
            source = root / "grid.pdf"
            source.write_bytes(self.pdf_fixture("\n".join(stream).encode()))
            data = extract(source, "pdf", root / "output", LocalOCR(False))
            questions = segment(data)["questions"]
            self.assertEqual(
                {q["label"]: q["text"] for q in questions},
                {str(index): f"{index}x + 2" for index in range(1, 7)},
            )
            self.assertTrue(data["pages"][0]["native_text_lines"])

    def test_native_pdf_layout_and_standalone_scan(self) -> None:
        pdf = self.pdf_fixture(b"BT /F1 16 Tf 30 100 Td (1. Calculate 2 + 2.) Tj ET")
        with tempfile.TemporaryDirectory() as directory:
            root = Path(directory)
            path = root / "paper.pdf"
            path.write_bytes(pdf)
            data = extract(path, "pdf", root / "pdf", LocalOCR(False))
            self.assertEqual(data["lines"][0]["raw"], "1. Calculate 2 + 2.")
            self.assertAlmostEqual(data["lines"][0]["bbox"][0], 30)
            self.assertEqual(data["pages"][0]["unit"], "pdf_points")
            self.assertTrue(data["lines"][0]["glyphs"])
            scan = root / "photo.png"
            Image.new("RGB", (50, 50), "white").save(scan)
            data = extract(scan, "scan", root / "scan", LocalOCR(False))
            self.assertEqual(data["issues"][0]["code"], "ocr_required")
            self.assertEqual(data["assets"][0]["bbox"], [0, 0, 50, 50])


class AdjudicationTests(unittest.TestCase):
    def test_reviewed_draft_preserves_source_and_rejects_memo_conflict(self) -> None:
        with tempfile.TemporaryDirectory() as directory:
            root = Path(directory)
            worksheet, memo = root / "worksheet.pdf", root / "memo.pdf"
            worksheet.write_bytes(
                ParserTests.pdf_fixture(b"BT /F1 11 Tf 10 48 Td ((2x+1)^2) Tj ET")
            )
            memo.write_bytes(
                ParserTests.pdf_fixture(b"BT /F1 11 Tf 10 48 Td (4x^2+4x+1) Tj ET")
            )
            sheet_hash, memo_hash = digest(worksheet), digest(memo)
            docs = [
                {
                    "root": str(root),
                    "path": name,
                    "sha256": sha,
                    "classification": {"role": role},
                }
                for name, sha, role in [
                    (worksheet.name, sheet_hash, "worksheet"),
                    (memo.name, memo_hash, "memorandum"),
                ]
            ]
            sources = Sources(inventory([root], {}, []), docs)
            question = {
                "record_id": "Q.INGEST.TEST.0:1",
                "text": "(2x+1)^{2}",
                "raw": "(2x+1)2",
                "flags": ["missing_source_answer", "marks_missing"],
                "marks": None,
                "assets": [],
                "children": [],
                "parent_id": None,
                "options": [],
                "duplicate": {"exact": None},
                "confidence": "medium",
            }
            origin = {
                "sha256": sheet_hash,
                "path": worksheet.name,
                "locations": [{"page": 1}],
            }
            correction: dict = {
                "sha256": sheet_hash,
                "note": "Compared the matching source expressions.",
                "resolvedFlags": question["flags"],
                "memo": {
                    "sha256": memo_hash,
                    "page": 1,
                    "bbox": [5, 90, 140, 110],
                    "value": "4x^2+4x+1",
                },
                "draft": {
                    "skillCode": "G9.ALG.EXPAND.BINOMIAL_SQUARE",
                    "sourceTier": "approved_external",
                    "practiceMarks": 1,
                    "solution": "Distribute and combine like terms.",
                },
            }
            review_dir = root / "review-evidence"
            result = apply_review(
                question.copy(),
                origin.copy(),
                correction,
                "Reviewer",
                sources,
                review_dir,
            )
            assert result is not None
            self.assertEqual(result["source"]["sourceAnswer"], "4x^2+4x+1")
            self.assertEqual(result["marks"], 1)
            self.assertIsNone(question["marks"])
            self.assertEqual(question["raw"], "(2x+1)2")
            self.assertTrue(list(review_dir.glob("*-memo.png")))
            bad = correction | {"memo": correction["memo"] | {"value": "4x^2-4x+1"}}
            with self.assertRaisesRegex(ValueError, "validation blockers"):
                apply_review(
                    question.copy(), origin.copy(), bad, "Reviewer", sources, review_dir
                )


class SegmentationTests(unittest.TestCase):
    def test_ocr_fragments_share_a_question_row_and_keep_marks(self) -> None:
        data = document(["(2)", "Calculate the value.", "1.1", "1.2", "Next question?"])
        boxes = [
            [210, 19, 227, 30],
            [60, 20, 180, 30],
            [30, 21, 55, 31],
            [30, 48, 54, 57],
            [60, 49, 155, 59],
        ]
        for line, box in zip(data["lines"], boxes):
            line.update(
                page=1, bbox=box, method="ocr", region="p1-block1", region_scope=1001
            )
        questions = segment(data)["questions"]
        self.assertEqual([question["label"] for question in questions], ["1.1", "1.2"])
        self.assertEqual(questions[0]["text"], "Calculate the value.")
        self.assertEqual(questions[0]["marks"], 2)
        self.assertIn("ocr_text_review", questions[0]["flags"])

    def test_sections_shared_context_marks_options_nested_and_memo(self) -> None:
        data = document(
            [
                "Read these instructions.",
                "Section A",
                "Use the following data.",
                "1. Calculate the value.",
                "1.1. Which value? [2]",
                "A. 4  B. 8",
                "1.2. Justify the answer. (2)",
                "Section B",
                "1. Calculate 2 + 2.",
                "Answers",
                "1. 4",
            ]
        )
        out = segment(data)
        questions = out["questions"]
        self.assertEqual(
            [item["id"] for item in questions], ["1:1", "1:1.1", "1:1.2", "2:1"]
        )
        self.assertEqual(questions[0]["children"], ["1:1.1", "1:1.2"])
        self.assertEqual(questions[1]["marks"], 2)
        self.assertEqual(questions[2]["marks"], 2)
        self.assertEqual(
            [option["label"] for option in questions[1]["options"]], ["A", "B"]
        )
        self.assertIn("Use the following data.", questions[1]["shared_instructions"])
        self.assertEqual(out["answers"][0]["text"], "4")
        self.assertEqual(normalize("𝑥² − y"), "x^{2} − y")

    def test_table_grid_numbers_do_not_swallow_new_sections(self) -> None:
        data = document(
            [
                "Section 1 Maths",
                "1",
                "2x",
                "2",
                "3x",
                "3",
                "4x",
                "Section 1 Maths continued",
                "1",
                "5x",
                "2",
                "6x",
                "3",
                "7x",
            ]
        )
        for index, line in enumerate(data["lines"]):
            section, position = divmod(index, 7)
            row = (position + 1) // 2 + 1 + section * 4
            col = 2 if position == 0 or position % 2 else 3
            line["locator"] = f"doc/tbl[1]/tr[{row}]/tc[{col}]/p[1]"
        expected = ["1:1", "1:2", "1:3", "2:1", "2:2", "2:3"]
        self.assertEqual([item["id"] for item in segment(data)["questions"]], expected)

    def test_marks_can_be_math_and_duplicate_variations_are_preserved(self) -> None:
        questions = segment(document(["1. Calculate 3 × (2)", "2. Calculate 3 × (3)"]))[
            "questions"
        ]
        self.assertIsNone(questions[0]["marks"])
        self.assertIn("(2)", questions[0]["text"])
        index = DuplicateIndex()
        self.assertIsNone(
            index.add(
                "first", "Calculate the square of 12 and state your answer", False
            )["exact"]
        )
        variant = index.add(
            "second", "Calculate the square of 13 and state your answer", False
        )
        self.assertIsNone(variant["exact"])
        self.assertEqual(variant["near"][0]["id"], "first")
        self.assertEqual(
            index.add(
                "third", "Calculate the square of 12 and state your answer", False
            )["exact"],
            "first",
        )


class ValidationTests(unittest.TestCase):
    def test_symbols_equivalence_and_rejection_of_untrusted_or_domain_sensitive_forms(
        self,
    ) -> None:
        self.assertEqual(str(expression(r"\frac{1}{2}+0,25")), "3/4")
        with self.assertRaises(ValueError):
            expression("__import__('os').getcwd()")
        with self.assertRaises(ValueError):
            expression("x/x")
        question = {
            "text": "Expand 2(x + 1)",
            "classification": {"question_type": "algebraic_expression"},
            "assets": [],
            "flags": [],
        }
        self.assertEqual(
            validate_answer(question, {"text": "2x+2"}, "")["status"],
            "verified_equivalent",
        )
        self.assertEqual(
            validate_answer(question, {"text": "2x+1"}, "")["status"],
            "source_answer_conflict",
        )
        missing = validate_answer(question, None, "")
        self.assertIsNone(missing["source_answer"])
        self.assertEqual(missing["calculated_answer"]["value"], "2*x + 2")

    def test_candidates_require_source_and_use_existing_import_contract(self) -> None:
        worksheet = material(
            "Grade 9 HCF Questions.pdf", ["1. Find the HCF of 12 and 18. [1]"], "1" * 64
        )
        memo = material("Grade 9 HCF Solutions.pdf", ["1. 6"], "2" * 64)
        selected = match_memo(worksheet, [memo])
        self.assertEqual(selected["status"], "matched")
        self.assertEqual(records([worksheet, memo])[1], [])
        extracted, drafts, _ = records(
            [worksheet, memo], {worksheet["sha256"]: "Odysseus_authored"}
        )
        self.assertEqual(extracted[0]["answers"]["source_answer"]["kind"], "source")
        self.assertEqual(drafts[0]["skillCode"], "G9-NUM-WHOLE-HCF-LCM")
        self.assertEqual(drafts[0]["sourceTier"], "Odysseus_authored")
        self.assertEqual(
            drafts[0]["answerConfig"], {"type": "numeric", "accepted": ["6"]}
        )
        self.assertEqual(records([worksheet])[1], [])
        competing = material("Grade 9 HCF Memo.pdf", ["1. 9"], "3" * 64)
        self.assertEqual(
            match_memo(worksheet, [memo, competing])["status"], "ambiguous"
        )
        extracted, drafts, _ = records([worksheet, memo, competing])
        self.assertIn("ambiguous_memorandum", extracted[0]["flags"])
        self.assertEqual(drafts, [])


if __name__ == "__main__":
    unittest.main()
