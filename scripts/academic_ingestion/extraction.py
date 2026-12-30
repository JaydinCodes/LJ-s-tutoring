"""Extract layout and source evidence. All coordinates are source-relative."""

from __future__ import annotations

import io
import itertools
import posixpath
import re
from collections import Counter
from pathlib import Path
from typing import Any
from xml.etree.ElementTree import Element
from zipfile import ZipFile

import pdfplumber
from defusedxml.ElementTree import fromstring
from PIL import Image, ImageSequence

from .inventory import write_bytes

Box = tuple[float, float, float, float]
W = "{http://schemas.openxmlformats.org/wordprocessingml/2006/main}"
M = "{http://schemas.openxmlformats.org/officeDocument/2006/math}"
R = "{http://schemas.openxmlformats.org/officeDocument/2006/relationships}"
ODT_TEXT = "{urn:oasis:names:tc:opendocument:xmlns:text:1.0}"
ODT_DRAW = "{urn:oasis:names:tc:opendocument:xmlns:drawing:1.0}"
XLINK = "{http://www.w3.org/1999/xlink}"


class LocalOCR:
    def __init__(self, enabled: bool):
        self.enabled = enabled
        self.engine: Any = None

    def read(self, image: Image.Image, page: int, box: Box) -> list[dict]:
        if not self.enabled:
            return []
        if self.engine is None:
            import cv2
            from rapidocr_onnxruntime import RapidOCR

            cv2.setNumThreads(1)
            self.engine = RapidOCR(
                intra_op_num_threads=2,
                inter_op_num_threads=1,
                max_side_len=1400,
                use_cls=False,
                det_limit_side_len=1200,
                det_limit_type="max",
            )
        buffer = io.BytesIO()
        image.convert("RGB").save(buffer, format="PNG")
        detections, _ = self.engine(buffer.getvalue())
        x, y, right, bottom = box
        scale_x, scale_y = (right - x) / image.width, (bottom - y) / image.height
        lines = []
        for polygon, value, confidence in detections or []:
            xs, ys = zip(*polygon)
            bounds = (
                x + min(xs) * scale_x,
                y + min(ys) * scale_y,
                x + max(xs) * scale_x,
                y + max(ys) * scale_y,
            )
            lines.append(
                {
                    "raw": value,
                    "text": value,
                    "page": page,
                    "bbox": rounded(bounds),
                    "method": "ocr",
                    "confidence": round(float(confidence), 3),
                }
            )
        return sorted(lines, key=lambda line: (line["bbox"][1], line["bbox"][0]))


def rounded(box: Box) -> list[float]:
    return [round(float(value), 2) for value in box]


def image_asset(image: Image.Image, output: Path, name: str, **evidence: Any) -> dict:
    buffer = io.BytesIO()
    image.convert("RGB").save(buffer, format="PNG")
    name += ".png"
    write_bytes(output / name, buffer.getvalue())
    return {"file": name, **evidence}


def native_line(line: dict, page: int) -> dict:
    chars = line["chars"]
    flags: list[str] = []
    if any("\ufffd" in char["text"] or "(cid:" in char["text"] for char in chars):
        flags.append("unmapped_pdf_glyph")
    if re.search(r"\(\s*\)", line["text"]):
        flags.append("math_layout_review")
    # Preserve visual super/subscripts when the same text line carries smaller raised/lowered glyphs.
    samples = [char for char in chars if char["text"].isalnum()]
    typical = Counter(round(char["size"], 1) for char in samples).most_common(1)
    text = line["text"]
    if typical and typical[0][1] >= 2:
        size = typical[0][0]
        baselines = [
            char["bottom"] for char in samples if abs(char["size"] - size) <= 0.2
        ]
        baseline = sorted(baselines)[len(baselines) // 2]
        modified: list[str] = []
        active = ""
        previous = None
        for char in chars:
            offset = baseline - char["bottom"]
            position = ""
            if char["size"] < size * 0.86 and char["text"].isalnum():
                if offset > size * 0.20:
                    position = "^"
                elif offset < -size * 0.10:
                    position = "_"
            if previous is not None and char["x0"] - previous["x1"] > size * 0.17:
                if active:
                    modified.append("}")
                    active = ""
                if not (previous["text"].isspace() or char["text"].isspace()):
                    modified.append(" ")
            if position != active:
                if active:
                    modified.append("}")
                if position:
                    modified.append(position + "{")
                active = position
            modified.append(char["text"])
            previous = char
        if active:
            modified.append("}")
        if any(part in ("^{", "_{") for part in modified):
            text = "".join(modified)
            flags.append("inferred_script_position")
    return {
        "raw": line["text"],
        "text": text,
        "page": page,
        "bbox": rounded(tuple(line[key] for key in ("x0", "top", "x1", "bottom"))),
        "method": "native_pdf",
        "flags": flags,
        "glyphs": [
            [
                char["text"],
                *rounded(tuple(char[key] for key in ("x0", "top", "x1", "bottom"))),
                round(char["size"], 2),
                char["fontname"],
            ]
            for char in chars
        ],
    }


def graphic_regions(page: Any) -> list[Box]:
    # Coalesce nearby paths so a graph is reviewed as one visual. A short horizontal
    # stroke can be a fraction bar or part of an equation, so keep it in page evidence.
    regions: list[Box] = []
    for shape in [*page.images, *page.curves, *page.rects, *page.lines]:
        left, top, right, bottom = (
            float(shape[key]) for key in ("x0", "top", "x1", "bottom")
        )
        if right - left < 1 and bottom - top < 1:
            continue
        if right - left > page.width * 0.92 and bottom - top < 2:
            continue
        regions.append((left, top, right, bottom))
    groups: list[Box] = []
    for left, top, right, bottom in sorted(regions)[:4000]:
        rest = []
        for x0, y0, x1, y1 in groups:
            if (
                left <= x1 + 9
                and right >= x0 - 9
                and top <= y1 + 9
                and bottom >= y0 - 9
            ):
                left, top, right, bottom = (
                    min(left, x0),
                    min(top, y0),
                    max(right, x1),
                    max(bottom, y1),
                )
            else:
                rest.append((x0, y0, x1, y1))
        groups = rest + [(left, top, right, bottom)]
    return [box for box in groups if box[2] - box[0] >= 6 and box[3] - box[1] >= 5]


def split_numbered_columns(line: dict) -> list[dict]:
    chars = line["chars"]
    splits = [0]
    for index, char in enumerate(chars[1:], start=1):
        if char["x0"] - chars[index - 1]["x1"] <= 25:
            continue
        prefix = "".join(item["text"] for item in chars[index : index + 5])
        if re.match(r"^\d{1,3}\.", prefix) and (
            not re.match(r"^\d{1,3}\.\d", prefix)
            or any(
                item["x0"] - previous["x1"] > 8 and previous["text"] == "."
                for previous, item in zip(
                    chars[index : index + 4], chars[index + 1 : index + 5]
                )
            )
        ):
            splits.append(index)
    if len(splits) == 1:
        return [line]
    splits.append(len(chars))
    groups = [chars[start:stop] for start, stop in itertools.pairwise(splits)]
    texts = [
        line["text"] if len(groups) == 1 else group_text(group) for group in groups
    ]
    return [
        {
            "text": value,
            "chars": group,
            "x0": min(c["x0"] for c in group),
            "x1": max(c["x1"] for c in group),
            "top": min(c["top"] for c in group),
            "bottom": max(c["bottom"] for c in group),
        }
        for value, group in zip(texts, groups)
    ]


def group_text(chars: list[dict]) -> str:
    text = chars[0]["text"]
    for previous, current in itertools.pairwise(chars):
        if (
            current["x0"] - previous["x1"] > 3
            and not text.endswith(" ")
            and current["text"] != " "
        ):
            text += " "
        text += current["text"]
    return text.strip()


def raster_pages(
    page: Any, number: int, output: Path, ocr: LocalOCR, images: list, native: list
) -> tuple:
    lines: list[dict] = []
    assets: list[dict] = []
    rendered = page.to_image(resolution=150).original
    bounds: list[Box] = [
        (
            max(0.0, float(block["x0"])),
            max(0.0, float(block["top"])),
            min(float(page.width), float(block["x1"])),
            min(float(page.height), float(block["bottom"])),
        )
        for block in sorted(images, key=lambda block: (block["top"], block["x0"]))
    ]
    # Some PDF producers clip oversized screenshots inside table cells. Their
    # image placements still report pre-clip bounds, so OCR would repeat rows.
    if any(block["x0"] < -5 or block["x1"] > page.width + 5 for block in images):
        tables = [
            table
            for table in page.find_tables()
            if len(table.rows) >= 3
            and table.bbox[2] - table.bbox[0] >= page.width * 0.65
        ]
        if len(tables) == 1:
            bounds = [
                tuple(row.cells[-1])
                for row in tables[0].rows
                if row.cells[-1] is not None
                and sum(cell is not None for cell in row.cells) >= 2
            ]
        if len(tables) != 1 or not bounds:
            bounds = [(0.0, 0.0, float(page.width), float(page.height))]
    for index, box in enumerate(bounds, start=1):
        if box[2] <= box[0] or box[3] <= box[1]:
            continue
        picture = crop_pixels(rendered, box, float(page.width), float(page.height))
        region = f"p{number}-block{index}"
        assets.append(
            image_asset(
                picture,
                output,
                region,
                page=number,
                bbox=rounded(box),
                kind="image_question_region",
                region=region,
            )
        )
        for line in ocr.read(picture, number, box):
            lines.append(
                line | {"region": region, "region_scope": number * 1000 + index}
            )
    # Preserve the native overlay in page metadata. Its printed numbers may
    # refer to a compilation rather than the original numbers inside images.
    issue = {"page": number, "code": "ocr_review" if lines else "ocr_required"}
    return lines or native, assets, issue


def crop_pixels(
    image: Image.Image, box: Box, width: float, height: float
) -> Image.Image:
    x0, y0, x1, y1 = box
    return image.crop(
        (
            round(x0 * image.width / width),
            round(y0 * image.height / height),
            round(x1 * image.width / width),
            round(y1 * image.height / height),
        )
    )


def question_grid(page: Any, native: list[dict], number: int) -> list[dict] | None:
    # Require narrow number cells and adjacent prompt cells in one complete run.
    # Leave non-question tables in their original layout.
    if len(page.edges) < 12:
        return None
    for table in page.find_tables():
        pairs: list[tuple[int, Box]] = []
        for row, values in zip(table.rows, table.extract()):
            for index in range(0, len(values) - 1, 2):
                label, prompt = values[index : index + 2]
                left, right = row.cells[index : index + 2]
                if (
                    left
                    and right
                    and label
                    and prompt
                    and re.fullmatch(r"\d{1,3}", label.strip())
                    and left[2] - left[0] <= (right[2] - right[0]) * 0.42
                ):
                    pairs.append((int(label), (left[0], left[1], right[2], right[3])))
        labels = sorted(label for label, _ in pairs)
        if len(labels) < 6 or labels != list(range(labels[0], labels[-1] + 1)):
            continue
        discovered: list[dict] = []
        for label, box in pairs:
            region = page.crop(box, strict=False)
            parts = [
                native_line(line, number)
                for line in region.extract_text_lines(y_tolerance=5)
            ]
            if not parts:
                continue
            first = parts[0]
            parsed = re.match(rf"^{label}\s+(.+)", first["text"])
            if parsed:
                first["text"] = f"{label}. {parsed[1]}"
            elif first["text"].strip() == str(label):
                first["text"] = f"{label}."
            else:
                first["flags"].append("math_layout_review")
                first["text"] = f"{label}. {first['text']}"
            if len(parts) > 1:
                first["flags"].append("math_layout_review")
            discovered.extend(parts)
        if not discovered:
            continue
        retained = [
            line
            for line in native
            if not any(
                line["bbox"][0] >= box[0] - 1
                and line["bbox"][1] >= box[1] - 1
                and line["bbox"][0] <= box[2]
                and line["bbox"][1] <= box[3] + 1
                for _, box in pairs
            )
        ]
        return [*retained, *discovered]
    return None


def pdf_document(path: Path, output: Path, ocr: LocalOCR, limit: int | None) -> dict:
    lines: list[dict] = []
    assets: list[dict] = []
    pages: list[dict] = []
    issues: list[dict] = []
    with pdfplumber.open(path, unicode_norm="NFC") as doc:
        selected = doc.pages[:limit]
        if len(selected) < len(doc.pages):
            issues.append(
                {
                    "code": "pilot_page_sample",
                    "pages": len(selected),
                    "total": len(doc.pages),
                }
            )
        for number, page in enumerate(selected, start=1):
            try:
                page_bounds = (0.0, 0.0, float(page.width), float(page.height))
                native = [
                    native_line(part, number)
                    for line in page.dedupe_chars(tolerance=0.7).extract_text_lines(
                        y_tolerance=3
                    )
                    for part in split_numbered_columns(line)
                ]
                page_evidence = [*native]
                page_assets = []
                regions = graphic_regions(page)
                words = sum(len(line["text"].split()) for line in native)
                images = page.images
                image_blocks = [
                    image
                    for image in images
                    if image["width"] >= page.width * 0.42 and image["height"] >= 25
                ]
                scanned = (
                    words < 35
                    and sum(image["width"] * image["height"] for image in image_blocks)
                    >= page.width * page.height * 0.26
                )
                if scanned:
                    page_evidence, page_assets, issue = raster_pages(
                        page, number, output, ocr, image_blocks, native
                    )
                    issues.append(issue)
                elif words == 0 and regions:
                    shot = page.to_image(resolution=170).original
                    page_assets.append(
                        image_asset(
                            shot,
                            output,
                            f"p{number}-scan",
                            page=number,
                            bbox=rounded(page_bounds),
                            kind="scan",
                        )
                    )
                    detected = ocr.read(shot, number, page_bounds)
                    if detected:
                        page_evidence = [*detected]
                    issues.append(
                        {
                            "page": number,
                            "code": "ocr_review" if detected else "ocr_required",
                        }
                    )
                else:
                    grid = question_grid(page, native, number)
                    if grid is not None:
                        page_evidence = grid
                    rendered = (
                        page.to_image(resolution=150).original if regions else None
                    )
                    for index, region in enumerate(regions, start=1):
                        x0, y0, x1, y1 = region
                        overlaps_image = any(
                            x0 <= image["x1"]
                            and x1 >= image["x0"]
                            and y0 <= image["bottom"]
                            and y1 >= image["top"]
                            for image in images
                        )
                        equation_candidate = (
                            overlaps_image and y1 - y0 <= 60 and x1 - x0 <= 340
                        )
                        box = (
                            max(0.0, x0 - 5),
                            max(0.0, y0 - 5),
                            min(float(page.width), x1 + 5),
                            min(float(page.height), y1 + 5),
                        )
                        if box[2] <= box[0] or box[3] <= box[1]:
                            continue
                        assert rendered is not None
                        shot = crop_pixels(
                            rendered, box, float(page.width), float(page.height)
                        )
                        asset = image_asset(
                            shot,
                            output,
                            f"p{number}-visual{index}",
                            page=number,
                            bbox=rounded(box),
                            kind="image_math_candidate"
                            if equation_candidate
                            else "visual",
                        )
                        if equation_candidate:
                            asset["ocr_candidates"] = ocr.read(shot, number, box)
                        page_assets.append(asset)
                    # Keep the whole page whenever source layout contains graphical evidence.
                    if rendered is not None:
                        page_assets.append(
                            image_asset(
                                rendered,
                                output,
                                f"p{number}-reference",
                                page=number,
                                bbox=rounded(page_bounds),
                                kind="page_reference",
                            )
                        )
                lines.extend(
                    sorted(
                        page_evidence,
                        key=lambda line: (
                            line.get("region_scope", 0),
                            line["bbox"][1],
                            line["bbox"][0],
                        ),
                    )
                )
                assets.extend(page_assets)
                pages.append(
                    {
                        "page": number,
                        "bbox": rounded(page_bounds),
                        "unit": "pdf_points",
                        "rotation": page.rotation,
                        "native_text_lines": native if page_evidence != native else [],
                    }
                )
            except (ValueError, RuntimeError, OSError) as error:
                issues.append(
                    {
                        "page": number,
                        "code": "page_extraction_error",
                        "detail": str(error),
                    }
                )
            finally:
                page.close()
        metadata = {str(key): str(value) for key, value in doc.metadata.items()}
    return {
        "lines": lines,
        "assets": assets,
        "pages": pages,
        "issues": issues,
        "metadata": metadata,
    }


def scan_document(path: Path, output: Path, ocr: LocalOCR) -> dict:
    lines, assets, pages, issues = [], [], [], []
    with Image.open(path) as source:
        for page, image in enumerate(ImageSequence.Iterator(source), start=1):
            box = (0.0, 0.0, float(image.width), float(image.height))
            detected = ocr.read(image, page, box)
            lines.extend(detected)
            assets.append(
                image_asset(
                    image,
                    output,
                    f"p{page}-scan",
                    page=page,
                    bbox=rounded(box),
                    kind="scan",
                )
            )
            pages.append({"page": page, "bbox": rounded(box), "unit": "pixels"})
            issues.append(
                {"page": page, "code": "ocr_review" if detected else "ocr_required"}
            )
    return {
        "lines": lines,
        "assets": assets,
        "pages": pages,
        "issues": issues,
        "metadata": {},
    }


def math_text(node: Element, issues: list[str]) -> str:
    tag = node.tag.removeprefix(M)
    if tag == "t":
        return node.text or ""
    if tag.endswith("Pr") or tag in {"ctrlPr", "rPr"}:
        return ""
    if tag in {"oMath", "oMathPara", "r", "e", "num", "den", "sup", "sub", "deg"}:
        return "".join(
            math_text(child, issues) for child in node if child.tag.startswith(M)
        )
    parts = {
        child.tag.removeprefix(M): child for child in node if child.tag.startswith(M)
    }

    def part(name: str) -> str:
        return math_text(parts[name], issues) if name in parts else ""

    if tag == "f":
        return r"\frac{" + part("num") + "}{" + part("den") + "}"
    if tag in {"sSup", "sSub", "sSubSup"}:
        return (
            part("e")
            + ("_{" + part("sub") + "}" if "sub" in parts else "")
            + ("^{" + part("sup") + "}" if "sup" in parts else "")
        )
    if tag == "rad":
        return (
            r"\sqrt"
            + ("[" + part("deg") + "]" if part("deg") else "")
            + "{"
            + part("e")
            + "}"
        )
    if tag == "d":

        def delimiter(name: str, default: str) -> str:
            element = node.find(f"{M}dPr/{M}{name}")
            return element.get(M + "val", default) if element is not None else default

        elements = [math_text(child, issues) for child in node.findall(M + "e")]
        return (
            delimiter("begChr", "(")
            + delimiter("sepChr", "|").join(elements)
            + delimiter("endChr", ")")
        )
    issues.append("unsupported_office_math:" + tag)
    return "".join(
        math_text(child, issues) for child in node if child.tag.startswith(M)
    )


class WordNumbering:
    def __init__(self, archive: ZipFile):
        tree = (
            fromstring(archive.read("word/numbering.xml"))
            if "word/numbering.xml" in archive.namelist()
            else Element("numbering")
        )
        self.styles = {}
        if "word/styles.xml" in archive.namelist():
            for style in fromstring(archive.read("word/styles.xml")).findall(
                W + "style"
            ):
                self.styles[style.get(W + "styleId")] = style
        self.abstract = {
            node.get(W + "abstractNumId"): node
            for node in tree.findall(W + "abstractNum")
        }
        self.instances = {
            node.get(W + "numId"): node for node in tree.findall(W + "num")
        }
        self.counts: dict[str, dict[int, int]] = {}

    def label(self, paragraph: Element) -> tuple[str, str | None]:
        number = paragraph.find(f"{W}pPr/{W}numPr")
        style = paragraph.find(f"{W}pPr/{W}pStyle")
        if number is None and style is not None:
            style_data = self.styles.get(style.get(W + "val"))
            if style_data is not None:
                number = style_data.find(f"{W}pPr/{W}numPr")
        if number is None:
            return "", None
        id_node = number.find(W + "numId")
        level_node = number.find(W + "ilvl")
        identifier = id_node.get(W + "val", "") if id_node is not None else ""
        level = int(level_node.get(W + "val", "0")) if level_node is not None else 0
        instance = self.instances.get(identifier)
        if instance is None:
            return "", None if identifier == "0" else "word_numbering_unresolved"
        reference = instance.find(W + "abstractNumId")
        abstract = (
            self.abstract.get(reference.get(W + "val"))
            if reference is not None
            else None
        )

        def spec_for(index: int) -> tuple[Element | None, int]:
            override = instance.find(f"{W}lvlOverride[@{W}ilvl='{index}']")
            spec = override.find(W + "lvl") if override is not None else None
            if spec is None and abstract is not None:
                spec = abstract.find(f"{W}lvl[@{W}ilvl='{index}']")
            start = override.find(W + "startOverride") if override is not None else None
            if start is None and spec is not None:
                start = spec.find(W + "start")
            return spec, int(start.get(W + "val", "1")) if start is not None else 1

        spec, start = spec_for(level)
        if spec is None:
            return "", "word_numbering_unresolved"
        label = spec.find(W + "lvlText")
        if label is None:
            return "", "word_numbering_unresolved"
        values = self.counts.setdefault(identifier, {})
        for sublevel in [index for index in values if index > level]:
            del values[sublevel]
        values[level] = values.get(level, start - 1) + 1

        def substitute(match: re.Match) -> str:
            index = int(match[1]) - 1
            field, default = spec_for(index)
            fmt = field.find(W + "numFmt") if field is not None else None
            name = fmt.get(W + "val") if fmt is not None else "decimal"
            value = values.get(index, default)
            if name in {"lowerLetter", "upperLetter"} and 1 <= value <= 26:
                return chr((96 if name == "lowerLetter" else 64) + value)
            if name in {"lowerRoman", "upperRoman"} and 1 <= value <= 20:
                romans = (
                    "",
                    "i",
                    "ii",
                    "iii",
                    "iv",
                    "v",
                    "vi",
                    "vii",
                    "viii",
                    "ix",
                    "x",
                )
                roman = "x" + romans[value - 10] if value > 10 else romans[value]
                return roman.upper() if name == "upperRoman" else roman
            return str(value)

        return re.sub(r"%([1-9])", substitute, label.get(W + "val", "")), None


def office_document(path: Path, output: Path, ocr: LocalOCR, kind: str) -> dict:
    lines: list[dict] = []
    assets: list[dict] = []
    issues: list[dict] = []
    metadata: dict = {}
    with ZipFile(path) as archive:
        parts = {info.filename: info.file_size for info in archive.infolist()}
        word = kind == "docx"
        part = "word/document.xml" if word else "content.xml"

        def read_member(name: str) -> bytes:
            if parts[name] > 48 * 1024 * 1024:
                raise ValueError(f"Oversized Office member: {name}")
            return archive.read(name)

        tree = fromstring(read_member(part))
        references: dict[str, str] = {}
        if word and "word/_rels/document.xml.rels" in parts:
            relationship_tree = fromstring(read_member("word/_rels/document.xml.rels"))
            for element in relationship_tree:
                target = element.get("Target", "")
                if element.get("TargetMode") != "External" and element.get("Id"):
                    references[element.get("Id", "")] = (
                        target.lstrip("/")
                        if target.startswith("/")
                        else posixpath.normpath("word/" + target)
                    )
        if word:
            # Numbering/style parts are read by WordNumbering only after bounding their sizes.
            if any(
                parts.get(name, 0) > 16 * 1024 * 1024
                for name in ("word/styles.xml", "word/numbering.xml")
            ):
                raise ValueError("Oversized Office numbering or styles")
            numbering = WordNumbering(archive)
        meta_part = "docProps/core.xml" if word else "meta.xml"
        if meta_part in parts:
            metadata = {
                node.tag.split("}")[-1]: node.text
                for node in fromstring(read_member(meta_part)).iter()
                if node.text and node.text.strip()
            }

        paragraph_tags = {W + "p"} if word else {ODT_TEXT + "p", ODT_TEXT + "h"}

        def paragraphs(node: Element, locator: str):
            if node.tag in paragraph_tags:
                yield node, locator
            else:
                for index, child in enumerate(node, start=1):
                    yield from paragraphs(
                        child, f"{locator}/{child.tag.split('}')[-1]}[{index}]"
                    )

        def extract_paragraph(paragraph: Element, locator: str) -> None:
            evidence: list[dict] = []
            flags: list[str] = []
            render: list[str] = []

            def inline(node: Element) -> None:
                if node.tag in {M + "oMath", M + "oMathPara"}:
                    equation = math_text(node, flags)
                    from xml.etree.ElementTree import tostring

                    evidence.append(
                        {"latex": equation, "omml": tostring(node, encoding="unicode")}
                    )
                    render.append(equation)
                    return
                if node.tag == W + "t":
                    render.append(node.text or "")
                    return
                if node.tag in {W + "tab", ODT_TEXT + "tab", ODT_TEXT + "s"}:
                    render.append(" ")
                    return
                if node.tag in {W + "br", ODT_TEXT + "line-break"}:
                    render.append("\n")
                    return
                if node.tag in {W + "del", W + "pPr", W + "rPr"}:
                    return
                local_name = node.tag.split("}")[-1]
                if (
                    local_name in {"blip", "imagedata"}
                    or node.tag == ODT_DRAW + "image"
                ):
                    target = (
                        references.get(
                            node.get(R + "embed") or node.get(R + "id") or "", ""
                        )
                        if word
                        else node.get(XLINK + "href", "").removeprefix("./")
                    )
                    if target not in parts:
                        flags.append("office_image_unavailable")
                        return
                    payload = read_member(target)
                    suffix = Path(target).suffix.lower()
                    name = f"image-{len(assets) + 1}"
                    asset: dict = {
                        "file": name + suffix,
                        "locator": locator,
                        "kind": "office_image",
                        "member": target,
                    }
                    if suffix in {
                        ".png",
                        ".jpg",
                        ".jpeg",
                        ".bmp",
                        ".tif",
                        ".tiff",
                        ".webp",
                        ".gif",
                    }:
                        with Image.open(io.BytesIO(payload)) as image:
                            if (
                                image.height <= 200
                                and image.width <= 1400
                                and image.width >= 2 * image.height
                            ):
                                asset["kind"] = "image_math_candidate"
                                asset["ocr_candidates"] = ocr.read(
                                    image,
                                    1,
                                    (0.0, 0.0, float(image.width), float(image.height)),
                                )
                    write_bytes(output / asset["file"], payload)
                    assets.append(asset)
                    return
                if node.tag == ODT_DRAW + "object":
                    flags.append("embedded_odt_object_review")
                if not word and node.text:
                    render.append(node.text)
                for child in node:
                    inline(child)
                    if not word and child.tail:
                        render.append(child.tail)

            inline(paragraph)
            label, numbering_issue = numbering.label(paragraph) if word else ("", None)
            if numbering_issue:
                flags.append(numbering_issue)
            for index, value in enumerate("".join(render).split("\n")):
                if (
                    value.strip()
                    or label
                    or any(asset["locator"] == locator for asset in assets[-1:])
                ):
                    lines.append(
                        {
                            "locator": locator,
                            "line": index + 1,
                            "raw": value,
                            "text": (label + " " if label and index == 0 else "")
                            + value,
                            "numbering_label": label if index == 0 else "",
                            "method": kind,
                            "equations": evidence if index == 0 else [],
                            "flags": flags,
                        }
                    )

        for paragraph, locator in paragraphs(tree, part):
            extract_paragraph(paragraph, locator)
    return {
        "lines": lines,
        "assets": assets,
        "pages": [],
        "issues": issues,
        "metadata": metadata,
    }


def extract(
    path: Path, kind: str, output: Path, ocr: LocalOCR, limit: int | None = None
) -> dict:
    if kind == "pdf":
        return pdf_document(path, output, ocr, limit)
    if kind == "scan":
        return scan_document(path, output, ocr)
    if kind in {"docx", "odt"}:
        return office_document(path, output, ocr, kind)
    text = path.read_text(encoding="utf-8-sig", errors="replace")
    return {
        "lines": [
            {
                "raw": line,
                "text": line,
                "locator": f"line:{index}",
                "method": "plain_text",
            }
            for index, line in enumerate(text.splitlines(), start=1)
        ],
        "assets": [],
        "pages": [],
        "issues": [],
        "metadata": {},
    }
