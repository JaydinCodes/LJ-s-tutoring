"""Local classification, curriculum suggestions and memorandum pairing."""

from __future__ import annotations

import re
from collections import Counter
from pathlib import PurePosixPath

ROLE_MEMO = re.compile(
    r"\b(?:memo(?:randum)?s?|memoranda|solutions?|answers?(?: key)?|marking guidelines)\b",
    re.IGNORECASE,
)
ROLE_WORK = re.compile(
    r"\b(?:worksheets?|questions?|exercises?|revision|past papers?|practice|assessment|test|exam)\b",
    re.IGNORECASE,
)
NOTES = re.compile(
    r"\b(?:notes|summary|lesson slides|theory|year plan|teaching plan)\b", re.IGNORECASE
)
GRADE = re.compile(r"\b(?:grade|gr)\s*[- ]?\s*(1[0-2]|[1-9])\b", re.IGNORECASE)
# Exact codes from the seeded Grade 9 taxonomy and the Term 1/2 learning foundations.
RULES: list[tuple[str, list[tuple[str, str | None]]]] = [
    (
        "WHOLE-NUMBERS",
        [
            (
                r"\b(hcf|lcm|highest common factor|lowest common multiple|prime factor[si]\w*)\b",
                "G9-NUM-WHOLE-HCF-LCM",
            ),
            (
                r"\b(irrational|rational numbers?|number sets|nature of numbers)\b",
                "G9-NUM-REAL-IRRATIONAL",
            ),
            (
                r"\b(interest|vat|discount|financial math|profit|exchange rate)\b",
                "G9-NUM-FINANCIAL-APPLICATIONS",
            ),
            (
                r"\b(direct proportion|inverse proportion|direct and inverse)\b",
                "G9-NUM-DIRECT-INVERSE-PROPORTION",
            ),
            (r"\b(ratio|unit rate|average speed)\b", "G9-NUM-RATIO-RATE"),
        ],
    ),
    (
        "INTEGERS",
        [
            (
                r"\b(integer powers|integer roots|cube roots)\b",
                "G9-NUM-INTEGERS-POWERS-ROOTS",
            ),
            (r"\b(integers|signed numbers)\b", "G9-NUM-INTEGERS-OPERATIONS"),
        ],
    ),
    (
        "EXPONENTS",
        [
            (
                r"\b(negative exponents?|zero exponents?|scientific notation)\b",
                "G9-EXP-NEGATIVE-SCI",
            ),
            (
                r"\b(exponents?|index laws|exponentiation|surds)\b",
                "G9-EXP-LAWS-EXTENDED",
            ),
        ],
    ),
    (
        "NUMERIC-GEOMETRIC-PATTERNS",
        [
            (r"\b(nth term|general rule|term rule)\b", "G9-PAT-GENERAL-RULE"),
            (r"\b(geometric patterns?|growing patterns?)\b", "G9-PAT-GEOMETRIC-VISUAL"),
            (
                r"\b(patterns?|first differences?|sequences?)\b",
                "G9-PAT-NUMERIC-STRUCTURE",
            ),
        ],
    ),
    (
        "ALGEBRAIC-EXPRESSIONS",
        [
            (r"\b(dots|difference of (?:two )?squares)\b", "G9.ALG.FACTOR.DOTS"),
            (
                r"\b(trinomial factor\w*|factor\w* trinomial|quadratic a equal|quadratic a not equal)\b",
                "G9.ALG.FACTOR.TRINOMIAL",
            ),
            (r"\b(common factors?|factorisation hcf)\b", "G9.ALG.FACTOR.COMMON"),
            (r"\b(factoris[ez]|factor[izs]+ation|factorise)\b", None),
            (
                r"\b(binomial squared|square of a binomial)\b",
                "G9.ALG.EXPAND.BINOMIAL_SQUARE",
            ),
            (
                r"\b(binomial x binomial|expand two brackets)\b",
                "G9.ALG.EXPAND.BINOMIAL",
            ),
            (
                r"\b(monomial x (?:binomial|trinomial)|multiplying terms)\b",
                "G9.ALG.EXPAND.MONOMIAL",
            ),
            (r"\b(like terms)\b", "G9.ALG.LIKE_TERMS"),
            (r"\b(expand|distributiv\w*)\b", "G9.ALG.DISTRIBUTIVE"),
            (r"\b(algebraic fractions)\b", "G9.ALG.FRACTIONS.SIMPLIFY"),
        ],
    ),
    (
        "ALGEBRAIC-EQUATIONS",
        [
            (r"\b(zero.product)\b", "G9.EQN.ZERO_PRODUCT"),
            (
                r"\b(fractional equations|equations with fractions|numerical denominators)\b",
                "G9.EQN.FRACTIONS",
            ),
            (
                r"\b(solve for x|linear equations?|equations? linear)\b",
                "G9.EQN.MULTI_STEP",
            ),
            (r"\b(equations?|solve)\b", None),
        ],
    ),
    (
        "FUNCTIONS-RELATIONSHIPS",
        [
            (r"\b(flow diagrams?|input.{1,6}output)\b", "G9.FUNC.INPUT_OUTPUT"),
            (r"\b(functions?|functional rules?)\b", None),
        ],
    ),
    (
        "LINEAR-GRAPHS",
        [
            (r"\b(gradients?|slope)\b", "G9.GRAPH.GRADIENT"),
            (r"\b(plot(?:ting)? (?:the )?points)\b", "G9.GRAPH.PLOT_POINTS"),
            (r"\b(y.intercepts?)\b", "G9.GRAPH.Y_INTERCEPT"),
            (r"\b(x.intercepts?)\b", "G9.GRAPH.X_INTERCEPT"),
            (
                r"\b(linear graphs?|line graphs?|lines graphs|cartesian plane|straight line graphs?)\b",
                None,
            ),
        ],
    ),
    (
        "GEOMETRY-OF-STRAIGHT-LINES",
        [
            (
                r"\b(parallel lines?|parralel lines?|alternate angles?|vertically opposite|straight line geometry)\b",
                "G9-GEOM-LINES-REASONS",
            )
        ],
    ),
    (
        "GEOMETRY-OF-2D-SHAPES",
        [
            (r"\b(exterior|interior angles?)\b", "G9-GEOM-TRIANGLE-EXTERIOR"),
            (r"\b(triangles?|congruen\w*|similarity)\b", None),
        ],
    ),
    ("PYTHAGORAS", [(r"\b(pythag\w*|hypotenuse)\b", None)]),
    ("SURFACE-AREA-VOLUME", [(r"\b(surface area|volume)\b", None)]),
    (
        "AREA-PERIMETER",
        [
            (
                r"\b(perimeter|parameter|parimeter|area of)\b",
                "G9-MEAS-POLYGON-CIRCLE-SCALE",
            )
        ],
    ),
    (
        "DATA-HANDLING",
        [
            (
                r"\b(outliers?|interquartile|spread|dispersion)\b",
                "G9-DATA-DISPERSION-OUTLIERS",
            ),
            (r"\b(data handling|statistics|stats|median|mean|mode|box.plot)\b", None),
        ],
    ),
    (
        "PROBABILITY",
        [
            (r"\b(two.way table)\b", "G9-PROB-TWO-WAY-TABLE"),
            (
                r"\b(probability tree|tree diagram|relative frequency)\b",
                "G9-PROB-TREE-RELATIVE-FREQ",
            ),
            (r"\b(probability|prob)\b", None),
        ],
    ),
    (
        "TRANSFORMATIONS",
        [(r"\b(transformations?|reflection|rotation|translation|enlargement)\b", None)],
    ),
]
EXPLICIT_OTHER = {
    "English": r"\b(?:English language|English home language|English first additional language)\b",
    "Natural Sciences": r"\b(?:natural sciences|physical sciences|life sciences)\b",
    "Social Sciences": r"\b(?:social sciences|geography|history)\b",
    "Accounting": r"\b(?:accounting|economic and management sciences)\b",
}
GRADE8_RULES: list[tuple[str, list[tuple[str, str | None]]]] = [
    (
        "Algebraic equations",
        [(r"\bone[- ]step (?:linear )?equations?\b", "G8-EQ-LINEAR-INVERSES")],
    ),
    (
        "Algebraic expressions",
        [
            (r"\b(?:like terms|collect terms)\b", "G8-ALG-SIMPLIFY-LIKE-TERMS"),
            (
                r"\b(?:coefficient|constant term|algebraic language)s?\b",
                "G8-ALG-LANGUAGE-TERMS",
            ),
        ],
    ),
    (
        "Common fractions",
        [
            (
                r"\b(?:common|equivalent|improper) fractions?\b|\bmixed numbers?\b",
                "G8-NUM-FRACTIONS-OPERATIONS",
            )
        ],
    ),
    (
        "Data handling",
        [
            (
                r"\b(?:median|mode|mean|measures of central tendency)\b",
                "G8-DATA-CENTRAL-TENDENCY",
            ),
            (
                r"\b(?:select a sample|random sampling|data collection)\b",
                "G8-DATA-COLLECT-SAMPLE",
            ),
        ],
    ),
    (
        "Decimal fractions",
        [
            (
                r"\b(?:decimal fractions?|place value of decimal)\b",
                "G8-NUM-DECIMALS-OPERATIONS",
            )
        ],
    ),
    (
        "Exponents",
        [
            (
                r"\b(?:exponent laws|laws of exponents|scientific notation)\b",
                "G8-EXP-LAWS-SCI",
            )
        ],
    ),
    (
        "Functions and relationships",
        [
            (
                r"\b(?:input and output|input values?|output values?|flow diagrams?)\b",
                "G8-FUNC-INPUT-OUTPUT",
            )
        ],
    ),
    (
        "Geometry of 2D shapes",
        [
            (
                r"\b(?:classify (?:the )?triangles?|(?:interior )?angles of a triangle)\b",
                "G8-GEOM-TRIANGLE-PROPERTIES",
            )
        ],
    ),
    (
        "Geometry of straight lines",
        [
            (
                r"\b(?:angles on a straight line|vertically opposite angles|alternate angles|corresponding angles)\b",
                "G8-GEOM-LINE-ANGLES",
            )
        ],
    ),
    (
        "Graphs",
        [
            (
                r"\b(?:plot (?:the )?(?:ordered pairs|points)|ordered pairs|cartesian plane)\b",
                "G8-GRAPH-PLOT-ORDERED-PAIRS",
            ),
            (
                r"\b(?:interpret the graph|read (?:from )?the graph|increasing and decreasing)\b",
                "G8-GRAPH-GLOBAL-FEATURES",
            ),
        ],
    ),
    (
        "Integers",
        [
            (
                r"\b(?:integers|negative numbers|square roots?|cube roots?)\b",
                "G8-NUM-INTEGERS-OPERATIONS",
            )
        ],
    ),
    (
        "Measurement",
        [
            (
                r"\b(?:surface area|volume of|scale drawing|scale factor)\b",
                "G8-MEAS-AREA-VOLUME-SCALE",
            )
        ],
    ),
    (
        "Numeric and geometric patterns",
        [
            (
                r"\b(?:pattern rule|term of the pattern|rule for the pattern|nth term)\b",
                "G8-PAT-REPRESENT-RULE",
            )
        ],
    ),
    (
        "Probability",
        [
            (
                r"\b(?:equally likely outcomes|simple probability|sample space)\b",
                "G8-PROB-SIMPLE-OUTCOMES",
            )
        ],
    ),
    (
        "Whole numbers",
        [
            (
                r"\b(?:hcf|lcm|prime factors?|highest common factor|lowest common multiple)\b",
                "G8-NUM-WHOLE-PROPERTIES",
            )
        ],
    ),
]


def classify_skill(
    fields: list[tuple[str, int]],
    rules: list[tuple[str, list[tuple[str, str | None]]]] = RULES,
) -> list[dict]:
    scores: dict[tuple[str, str | None], int] = Counter()
    for topic, patterns in rules:
        for pattern, skill in patterns:
            score = sum(
                weight
                for value, weight in fields
                if re.search(pattern, value, re.IGNORECASE)
            )
            if score:
                scores[(topic, skill)] = max(score, scores[(topic, skill)])
    return [
        {"topic": topic, "skill_code": skill, "score": score}
        for (topic, skill), score in sorted(scores.items(), key=lambda item: -item[1])
    ]


def classify(
    path: str, source_root: str, kind: str, extracted: dict | None = None
) -> dict:
    file = PurePosixPath(path)
    filename = file.stem.replace("_", " ")
    parents = file.parent.as_posix().replace("_", " ")
    root = PurePosixPath(source_root.replace("\\", "/")).name
    heading = "\n".join(
        line["text"] for line in (extracted or {}).get("lines", [])[:12]
    )[:900]
    metadata = " ".join(
        str((extracted or {}).get("metadata", {}).get(key, ""))
        for key in ("title", "Title", "subject", "Subject")
    )
    grades = [
        int(match[1])
        for value in (filename, heading, metadata)
        for match in GRADE.finditer(value)
    ]
    grade_context = GRADE.findall(parents + " " + root)
    grade = (
        grades[0]
        if grades and len(set(grades)) == 1
        else (
            int(grade_context[0])
            if not grades and len(set(grade_context)) == 1
            else None
        )
    )
    topics = classify_skill(
        [(filename, 4), (heading, 3), (metadata, 2), (parents, 1)],
        GRADE8_RULES if grade == 8 else RULES,
    )
    subject_name = None
    for subject, pattern in EXPLICIT_OTHER.items():
        if re.search(pattern, filename + " " + heading + " " + metadata, re.IGNORECASE):
            subject_name = subject
            break
    if subject_name is None and (
        topics
        or re.search(r"\bmath(?:ematics|s)?\b", filename + " " + heading, re.IGNORECASE)
    ):
        subject_name = "Mathematics"
    header = "\n".join(heading.splitlines()[:3])
    leading_memo = any(
        re.fullmatch(
            r"(?:marking )?(?:memo(?:randum)?|solutions|answer key|answers)"
            r"[\s:.\-]*",
            line,
            re.IGNORECASE,
        )
        for line in header.splitlines()
    )
    if ROLE_MEMO.search(filename) or leading_memo and not ROLE_WORK.search(filename):
        role = "memorandum"
    elif NOTES.search(filename) or (
        NOTES.search(parents) and not ROLE_WORK.search(filename)
    ):
        role = "reference"
    elif (
        ROLE_WORK.search(filename)
        or ROLE_WORK.search(heading)
        or ROLE_WORK.search(parents)
    ):
        role = "worksheet"
    elif kind in {"generator", "video", "presentation", "archive", "spreadsheet"}:
        role = kind
    elif (
        extracted
        and topics
        and re.search(r"(?m)^\s*(?:\d+[.)]|question \d+)", heading, re.IGNORECASE)
    ):
        role = "worksheet"
    else:
        role = "uncertain"
    topic = (
        topics[0]["topic"]
        if topics
        and (
            len(topics) == 1
            or topics[0]["topic"] == topics[1]["topic"]
            or topics[0]["score"] > topics[1]["score"]
        )
        else None
    )
    return {
        "role": role,
        "subject": subject_name,
        "grade": grade,
        "topic": topic,
        "grade_evidence": "document"
        if grades and grade
        else "directory"
        if grade
        else None,
        "topic_candidates": topics[:8],
        "review": [
            reason
            for reason, value in (
                ("unknown_grade", grade),
                ("unknown_subject", subject_name),
                ("uncertain_topic", topic),
                ("uncertain_document_role", role if role != "uncertain" else None),
            )
            if not value
        ],
    }


def classify_question(question: dict, document: dict, inherited: str) -> dict:
    prompt = question["text"]
    context = "\n".join([inherited, *question["shared_instructions"]])
    source = document["classification"]
    if source["grade"] not in (8, 9) or source["subject"] != "Mathematics":
        return {
            "skill_code": None,
            "topic": source["topic"],
            "cognitive_level": None,
            "question_type": "multiple_choice"
            if question["options"]
            else "unclassified",
            "skill_candidates": [],
            "representation": None,
        }
    evidence = [(prompt, 6), (context, 4)]
    if source["grade"] == 9:
        evidence.append((PurePosixPath(document["path"]).stem, 2))
    candidates = classify_skill(
        evidence, GRADE8_RULES if source["grade"] == 8 else RULES
    )
    best = candidates[0] if candidates else {}
    skill = best.get("skill_code")
    if len(candidates) > 1 and candidates[1]["score"] == best["score"]:
        skill = None
    command = context + "\n" + prompt
    complexity = None
    if re.search(
        r"\b(prove|justify|explain|compare|investigate)\b", prompt, re.IGNORECASE
    ):
        complexity = "complex"
    elif re.search(
        r"\b(find|calculate|determine|simplify|factorise|factorize|expand|distributivity|work out|solve)\b",
        command,
        re.IGNORECASE,
    ):
        complexity = "routine"
    elif re.search(r"\b(state|name|identify|list|define)\b", command, re.IGNORECASE):
        complexity = "knowledge"
    kind = "constructed_response"
    if question["options"]:
        kind = "multiple_choice"
    elif re.search(r"\b(prove|justify|explain)\b", prompt, re.IGNORECASE):
        kind = "reasoning"
    elif re.search(r"\b(plot|draw|sketch)\b", prompt, re.IGNORECASE):
        kind = "graph_or_diagram"
    elif re.search(r"\b(solve)\b", command, re.IGNORECASE):
        kind = "equation_solution"
    elif re.search(r"\b(factorise|factorize)\b", command, re.IGNORECASE):
        kind = "factorised_expression"
    elif re.search(r"\b(expand|simplify|distributivity)\b", command, re.IGNORECASE):
        kind = "algebraic_expression"
    elif re.search(r"\b(find|calculate|work out)\b", command, re.IGNORECASE):
        kind = "numeric_or_short_response"
    return {
        "topic": best.get("topic", source["topic"]),
        "skill_code": skill,
        "skill_candidates": candidates[:5],
        "cognitive_level": complexity,
        "question_type": kind,
        "representation": "diagrammatic"
        if question["assets"]
        else "tabular"
        if any("/tbl[" in loc.get("locator", "") for loc in question["locations"])
        else "symbolic"
        if re.search(r"[=+^÷×]", prompt)
        else "verbal",
    }


def tokens(value: str) -> set[str]:
    return set(re.findall(r"\b[a-z][a-z0-9]{1,}\b", value.lower()))


def name_key(path: str) -> str:
    name = PurePosixPath(path).stem.lower().replace("_", " ")
    return " ".join(
        re.findall(r"[a-z0-9]+", ROLE_WORK.sub("", ROLE_MEMO.sub("", name)))
    )


def label_key(item: dict) -> tuple[int, str]:
    return item["scope"], item["label"]


def match_memo(worksheet: dict, candidates: list[dict]) -> dict:
    items = worksheet["segments"]["questions"]
    keys = {label_key(item) for item in items if not item["children"]}
    if not keys:
        return {"status": "no_numbered_questions", "candidates": []}
    if worksheet["segments"]["answers"]:
        return {"status": "embedded", "document": worksheet["sha256"], "candidates": []}
    name = name_key(worksheet["path"])
    directory = PurePosixPath(worksheet["path"]).parent
    heading = tokens(worksheet["heading"])
    ranked = []
    for memo in candidates:
        if worksheet["root"] != memo["root"] or worksheet["sha256"] == memo["sha256"]:
            continue
        grade = worksheet["classification"]["grade"]
        memo_grade = memo["classification"]["grade"]
        subjects = {
            worksheet["classification"]["subject"],
            memo["classification"]["subject"],
        } - {None}
        if (grade and memo_grade and grade != memo_grade) or len(subjects) > 1:
            continue
        memo_keys = {
            label_key(item) for item in memo["segments"]["answers"] if item["text"]
        }
        overlap = len(keys & memo_keys) / len(keys)
        memo_name = name_key(memo["path"])
        exact = bool(name and name == memo_name)
        intersection = tokens(name) & tokens(memo_name)
        name_similarity = len(intersection) / max(
            1, len(tokens(name) | tokens(memo_name))
        )
        same_dir = directory == PurePosixPath(memo["path"]).parent
        memo_heading = tokens(memo["heading"])
        content_similarity = len(heading & memo_heading) / max(
            1, len(heading | memo_heading)
        )
        if not (
            exact
            or overlap
            and (same_dir or name_similarity >= 0.4 or content_similarity >= 0.35)
        ):
            continue
        score = round(
            0.45 * (1 if exact else name_similarity)
            + 0.30 * overlap
            + 0.15 * same_dir
            + 0.10 * content_similarity,
            3,
        )
        ranked.append(
            {
                "document": memo["sha256"],
                "path": memo["path"],
                "score": score,
                "number_coverage": round(overlap, 3),
                "exact_stem": exact,
                "same_directory": same_dir,
                "heading_similarity": round(content_similarity, 3),
            }
        )
    ranked.sort(key=lambda entry: (-entry["score"], entry["path"]))
    if not ranked:
        return {"status": "missing", "candidates": []}
    best = ranked[0]
    margin = best["score"] - ranked[1]["score"] if len(ranked) > 1 else 1
    if (
        best["score"] < 0.72
        or margin < 0.08
        or not best["exact_stem"]
        or best["number_coverage"] < 0.60
    ):
        return {"status": "ambiguous", "candidates": ranked[:5]}
    return {"status": "matched", "document": best["document"], "candidates": ranked[:5]}
