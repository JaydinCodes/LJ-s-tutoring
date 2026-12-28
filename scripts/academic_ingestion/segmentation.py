"""Conservative worksheet structure recovery with source evidence on every item."""

from __future__ import annotations

import re
import unicodedata
from itertools import pairwise

SECTION = re.compile(
    r"^\s*(?:(?:section|part|exercise|worksheet)\s+([A-Z]|\d+[a-z]?)|question\s+(\d+))\b\s*[:. –-]*\s*(.*)$",
    re.IGNORECASE,
)
MEMO = re.compile(
    r"^\s*(?:(?:answer|solution)\s*(?:key|sheet)|(?:marking\s+)?memo(?:randum)?|(?:worked\s+)?solutions|answers|memoranda)\s*[:.\-–]?\s*$",
    re.IGNORECASE,
)
ITEM = re.compile(
    r"^\s*(\d{1,3}(?:\.\d{1,3})+(?:\.[a-z])?)(?:[.) :]|\s|$)\s*(.*)$", re.IGNORECASE
)
ROOT = re.compile(r"^\s*(\d{1,3})[.)](?:\s+|(?=[A-Za-z(−–-])|$)(.*)$")
PAREN = re.compile(
    r"^\s*(?:\(([a-z]{1,4}|\d{1,3})\)|([a-z]{1,4})[.)])(?:\s+|(?=[A-Za-z(−–-])|$)(.*)$"
)
OPTION = re.compile(r"^\s*(?:\(([A-H])\)|([A-H])[.):])\s+(.+)$")
MARKS = re.compile(
    r"\s*(?:\[(\d{1,2})\]|\((\d{1,2})\)|(\d{1,2})\s+marks?)\s*(?:[✓✔]+)?\s*$",
    re.IGNORECASE,
)
FOOTER = re.compile(
    r"^(?:page\s+\d+(?:\s+of\s+\d+)?|\d+\s*/\s*\d+|(?:grand\s+)?total[: ]+\d+|copyright\b.*)$",
    re.IGNORECASE,
)
INLINE_OPTION = re.compile(r"(?<!\S)(?:\(([A-H])\)|([A-H])[.):])\s+")
INDENT_NUM = re.compile(r"^\s*(\d{1,3})\s{2,}(\S.*)$")
TABLE_CELL = re.compile(r"(.*/tr\[\d+\])/tc\[(\d+)\]/p\[\d+\]")
SUPERSCRIPTS = str.maketrans("⁰¹²³⁴⁵⁶⁷⁸⁹⁻⁺", "0123456789-+")


def normalize(value: str) -> str:
    value = (
        unicodedata.normalize("NFC", value).replace("\u00a0", " ").replace("\u00ad", "")
    )
    value = re.sub(
        r"[⁰¹²³⁴⁵⁶⁷⁸⁹⁻⁺]+",
        lambda part: "^{" + part[0].translate(SUPERSCRIPTS) + "}",
        value,
    )
    value = re.sub(
        r"[\U0001D400-\U0001D7FF]",
        lambda glyph: unicodedata.normalize("NFKC", glyph[0]),
        value,
    )
    return re.sub(r"[^\S\n]+", " ", value).strip()


def marker(value: str, section: str, current: dict | None) -> tuple[str, str] | None:
    match = ITEM.match(value) or ROOT.match(value) or INDENT_NUM.match(value)
    if match:
        number = match[1]
        if section and "." not in number and section != number:
            number = f"{section}.{number}"
        return number, match[2]
    match = PAREN.match(value)
    if match:
        token = match[1] or match[2]
        base = current["label"] if current else section
        if not base:
            return token, match[3]
        parts = base.split(".")
        roman = re.fullmatch(r"i{1,3}|iv|v|vi{0,3}|ix|x", token)
        if roman and any(part.isalpha() and len(part) == 1 for part in parts):
            if len(parts) >= 2 and parts[-2].isalpha():
                parts.pop()
        elif parts[-1].isalpha():
            while len(parts) > 1 and parts[-1].isalpha():
                parts.pop()
        return ".".join([*parts, token]), match[3]
    return None


def location(line: dict) -> dict:
    return {
        key: line[key]
        for key in ("page", "bbox", "locator", "line", "method", "region")
        if key in line
    }


def word_table_labels(lines: list[dict]) -> list[dict]:
    rows: dict[tuple[int, str], list[tuple[int, int]]] = {}
    scope = 0
    for index, line in enumerate(lines):
        value = line["text"].strip()
        if SECTION.match(value):
            scope += 1
        cell = TABLE_CELL.fullmatch(line.get("locator", ""))
        if cell and value:
            rows.setdefault((scope, cell[1]), []).append((int(cell[2]), index))
    labels: set[int] = set()
    numeric_columns: dict[tuple[int, str], dict[int, list[tuple[int, int]]]] = {}
    for (scope, row), cells in rows.items():
        table = scope, row.rsplit("/tr", 1)[0]
        columns = numeric_columns.setdefault(table, {})
        for (column, index), (next_column, next_index) in pairwise(cells):
            value = lines[index]["text"].strip()
            content = lines[next_index]["text"].strip()
            if (
                next_column == column + 1
                and re.fullmatch(r"\d{1,3}", value)
                and (
                    re.search(r"[a-z+\-−=^]", content, re.IGNORECASE)
                    or re.fullmatch(r"\d{2,5}", content)
                )
            ):
                columns.setdefault(column, []).append((int(value), index))
        column, index = cells[-1]
        trailing = lines[index]["text"].strip()
        known = columns.get(column, [])
        if (
            known
            and re.fullmatch(r"\d{1,3}", trailing)
            and int(trailing) == known[-1][0] + 1
        ):
            known.append((int(trailing), index))
    for columns in numeric_columns.values():
        anchored = False
        for sequence in columns.values():
            numbers = [number for number, _ in sequence]
            if len(numbers) < 3 or any(b != a + 1 for a, b in pairwise(numbers)):
                continue
            if not anchored and numbers[0] != 1:
                continue
            labels.update(index for _, index in sequence)
            anchored = True
    return [
        line | {"text": line["text"].strip() + "."} if index in labels else line
        for index, line in enumerate(lines)
    ]


def ocr_reading_lines(lines: list[dict]) -> list[dict]:
    rows: list[list[dict]] = []
    for line in lines:
        if not rows or line["method"] != "ocr" or not line.get("region"):
            rows.append([line])
            continue
        anchor = rows[-1][0]
        if anchor.get("region") != line["region"]:
            rows.append([line])
            continue
        _, top, _, bottom = line["bbox"]
        _, prior_top, _, prior_bottom = anchor["bbox"]
        if (
            abs((top + bottom) - (prior_top + prior_bottom))
            <= min(bottom - top, prior_bottom - prior_top) * 0.75
        ):
            rows[-1].append(line)
        else:
            rows.append([line])
    merged = []
    for row in rows:
        if len(row) == 1:
            merged.append(row[0])
            continue
        row.sort(key=lambda line: line["bbox"][0])
        last = row[-1]
        mark = re.fullmatch(r"\((\d{1,2})\)", last["text"].strip())
        isolated = mark is not None and last["bbox"][0] - row[-2]["bbox"][2] > 10
        parts = row[:-1] if isolated else row
        merged.append(
            row[0]
            | {
                "raw": " ".join(part["raw"].strip() for part in row),
                "text": " ".join(part["text"].strip() for part in parts),
                "bbox": [
                    min(part["bbox"][0] for part in row),
                    min(part["bbox"][1] for part in row),
                    max(part["bbox"][2] for part in row),
                    max(part["bbox"][3] for part in row),
                ],
                "isolated_marks": int(mark[1]) if mark and isolated else None,
            }
        )
    return merged


def segment(document: dict, memo_document: bool = False) -> dict:
    questions: list[dict] = []
    answers: list[dict] = []
    unassigned: list[dict] = []
    issues: list[dict] = list(document["issues"])
    memo = memo_document
    section = ""
    scope = 0
    shared: list[str] = []
    current: dict | None = None
    last_page = None
    active_region = None
    sequence_number = 0
    region_boxes = {
        asset["region"]: asset["bbox"]
        for asset in document["assets"]
        if asset.get("region")
    }

    def open_item(label: str, value: str, line: dict) -> dict:
        pool = answers if memo else questions
        parent = next(
            (
                entry
                for entry in reversed(pool)
                if entry["scope"] == scope and label.startswith(entry["label"] + ".")
            ),
            None,
        )
        identifier = f"{scope}:{label}"
        occurrence = sum(
            entry["id"] == identifier or entry["id"].startswith(identifier + "#")
            for entry in pool
        )
        if occurrence:
            issues.append(
                {"code": "repeated_question_label", "id": identifier, **location(line)}
            )
            identifier += f"#{occurrence + 1}"
        new = {
            "id": identifier,
            "label": label,
            "scope": scope,
            "parent_id": parent["id"] if parent else None,
            "children": [],
            "marks": None,
            "options": [],
            "locations": [],
            "raw_lines": [],
            "parts": [],
            "assets": [],
            "shared_instructions": list(shared),
            "flags": [],
            "start": location(line),
        }
        if parent:
            parent["children"].append(identifier)
        pool.append(new)
        if value:
            append(new, value, line, mark_allowed=True)
        else:
            append(new, "", line)
        return new

    def append(
        item: dict, value: str, line: dict, *, mark_allowed: bool = False
    ) -> None:
        value = normalize(value)
        matches = MARKS.search(value)
        # Square brackets and explicit "marks" are strong signals. A standalone
        # or trailing bare parenthesis can also be an operand, so preserve it for review.
        if line.get("isolated_marks") is not None:
            count = line["isolated_marks"]
            if item["marks"] is not None and item["marks"] != count:
                item["flags"].append("conflicting_marks")
            item["marks"] = count
        elif (
            matches
            and mark_allowed
            and (
                matches[1]
                or matches[3]
                or (matches[2] and re.search(r"[?.:]\s+\(", value))
            )
        ):
            count = int(next(group for group in matches.groups() if group is not None))
            if item["marks"] is not None and item["marks"] != count:
                item["flags"].append("conflicting_marks")
            item["marks"] = count
            value = value[: matches.start()].strip()
        elif (
            matches
            and matches[2]
            and mark_allowed
            and value.strip() != f"({matches[2]})"
        ):
            item["flags"].append("possible_marks")
        if value:
            item["parts"].append(value)
        item["locations"].append(location(line))
        item["raw_lines"].append(line["raw"])
        item["flags"].extend(line.get("flags", []))
        if line["method"] == "native_pdf" and re.fullmatch(r"\d+(?:\s+\d+){2,}", value):
            item["flags"].append("math_layout_review")
        if line["method"] == "ocr":
            item["flags"].append("ocr_text_review")

    for line in word_table_labels(ocr_reading_lines(document["lines"])):
        value = line["text"].strip()
        page = line.get("page")
        region = line.get("region_scope")
        if region is not None and region != active_region:
            active_region = region
            current, section, shared = None, "", []
            scope = region
        if not value and "locator" in line:
            if current:
                append(current, "", line)
            continue
        if not value or FOOTER.match(value):
            continue
        box = region_boxes.get(line.get("region"))
        detached_mark = re.fullmatch(r"\((\d{1,2})\)", value)
        if (
            current
            and box
            and detached_mark
            and line["bbox"][0] > box[0] + (box[2] - box[0]) * 0.7
        ):
            append(current, "", line | {"isolated_marks": int(detached_mark[1])})
            continue
        if MEMO.match(value):
            if not memo:
                scope = 0
            memo, current, section, shared = True, None, "", []
            continue
        heading = SECTION.match(value)
        if heading:
            letter, number, details = heading.groups()
            if letter:
                if active_region is None:
                    scope += 1
                current, section, shared = None, "", [value]
                sequence_number = 0
                continue
            assert number is not None
            if active_region is not None:
                shared = [*shared, value]
                current = None
                continue
            # The heading itself can contain the shared stem for numbered children.
            section = number
            current = open_item(number, details, line)
            last_page = page
            continue
        inline = list(INLINE_OPTION.finditer(value))
        if len(inline) >= 2 and current and not memo:
            for index, option in enumerate(inline):
                stop = (
                    inline[index + 1].start() if index + 1 < len(inline) else len(value)
                )
                current["options"].append(
                    {
                        "label": option[1] or option[2],
                        "text": normalize(value[option.end() : stop]),
                    }
                )
            append(current, value[: inline[0].start()], line)
            continue
        option_line = OPTION.match(value)
        if option_line and current and not memo:
            current["options"].append(
                {
                    "label": option_line[1] or option_line[2],
                    "text": normalize(option_line[3]),
                }
            )
            append(current, "", line)
            continue
        found = marker(value, section, current)
        if (
            found
            and not current
            and found[0].isalpha()
            and any(
                re.search(r"\bfor each\b", instruction, re.IGNORECASE)
                for instruction in shared
            )
        ):
            shared.append(value)
            continue
        if not found and re.fullmatch(r"(?:[+-]?\d+;){2,}[+-]?\d*;?[.…]+", value):
            sequence_number += 1
            current = open_item(f"seq{sequence_number}", value, line)
            current["flags"].append("inferred_question_boundary")
            continue
        if found:
            current = open_item(*found, line)
        elif current:
            # Retain unlabelled continuation, including page breaks, in raw evidence.
            append(current, value, line, mark_allowed=True)
            if last_page != page and page is not None:
                current["flags"].append("cross_page_continuation")
        else:
            unassigned.append({"text": value, **location(line)})
            shared.append(value)
        last_page = page

    for item in questions + answers:
        item["text"] = "\n".join(item.pop("parts"))
        item["raw"] = "\n".join(item.pop("raw_lines"))
        item["flags"] = sorted(set(item["flags"]))
        if not item["text"] and not item["children"]:
            item["flags"].append("missing_prompt_text")

    for asset in document["assets"]:
        if asset["kind"] == "page_reference":
            continue
        pool = [
            item
            for item in questions + answers
            if any(
                ("locator" in asset and loc.get("locator") == asset["locator"])
                or ("page" in asset and loc.get("page") == asset["page"])
                for loc in item["locations"]
            )
        ]
        if not pool:
            issues.append({"code": "unassigned_visual", "file": asset["file"]})
            continue
        if asset.get("region"):
            matches = [
                item
                for item in pool
                if any(
                    loc.get("region") == asset["region"] for loc in item["locations"]
                )
            ]
            if not matches:
                issues.append({"code": "unassigned_visual", "file": asset["file"]})
        elif "locator" in asset:
            matches = pool
            if len(matches) > 1:
                issues.append({"code": "ambiguous_visual", "file": asset["file"]})
        elif asset["kind"] == "scan":
            matches = pool
        else:

            def distance(item: dict, bounds=asset["bbox"], page=asset["page"]) -> float:
                left, top, right, bottom = bounds
                return min(
                    max(0, loc["bbox"][1] - bottom, top - loc["bbox"][3])
                    + max(0, loc["bbox"][0] - right, left - loc["bbox"][2]) * 0.3
                    for loc in item["locations"]
                    if loc.get("page") == page
                )

            ranked = sorted(
                (
                    (distance(item), item["id"], index, item)
                    for index, item in enumerate(pool)
                ),
                key=lambda row: row[:3],
            )
            matches = [
                item for offset, _, _, item in ranked if offset <= ranked[0][0] + 3
            ]
            if len(matches) > 1:
                issues.append({"code": "ambiguous_visual", "file": asset["file"]})
        for item in matches:
            item["assets"].append(asset["file"])
            item["flags"].append(
                "image_math_review"
                if asset["kind"] == "image_math_candidate"
                else "visual_association_review"
            )
    if not (questions or answers):
        issues.append({"code": "no_numbered_items"})
    return {
        "questions": questions,
        "answers": answers,
        "unassigned": unassigned,
        "issues": issues,
    }
