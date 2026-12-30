"""Bounded symbolic checks. Source expressions are parsed without eval or sympify."""

from __future__ import annotations

import ast
import re

import sympy as sp

MATH_TRANSLATION = str.maketrans(
    {
        "−": "-",
        "–": "-",
        "×": "*",
        "∙": "*",
        "⋅": "*",
        "÷": "/",
        "^": "^",
        "𝑥": "x",
        "𝑦": "y",
    }
)


def expression(value: str) -> sp.Expr:
    if len(value) > 160:
        raise ValueError("expression too long")
    value = value.strip().translate(MATH_TRANSLATION)
    value = re.sub(r"\\frac\{([^{}]+)\}\{([^{}]+)\}", r"((\1)/(\2))", value)
    value = re.sub(r"\^\{([+-]?\d+)\}", r"^(\1)", value).replace("^", "**")
    value = re.sub(r"(?<=\d),(?=\d)", ".", value)
    if (
        not re.fullmatch(r"[0-9a-zA-Z.+*/() \t-]+", value)
        or "//" in value
        or re.search(r"[A-Z]", value)
    ):
        raise ValueError("unsupported expression")
    if re.search(r"[a-z]{3,}", value) or re.search(r"\d{9,}", value):
        raise ValueError("unsupported token")
    value = re.sub(r"(?<=[0-9a-z)])\s*(?=[a-z(])|(?<=\))\s*(?=[0-9])", "*", value)
    tree = ast.parse(value, mode="eval")
    if sum(1 for _ in ast.walk(tree)) > 56:
        raise ValueError("expression too complex")

    def convert(node: ast.AST) -> sp.Expr:
        if isinstance(node, ast.Constant) and type(node.value) in (int, float):
            literal = ast.get_source_segment(value, node)
            assert literal is not None
            return sp.Rational(literal)
        if isinstance(node, ast.Name) and re.fullmatch(r"[a-z]", node.id):
            return sp.Symbol(node.id, real=True)
        if isinstance(node, ast.UnaryOp) and isinstance(node.op, (ast.UAdd, ast.USub)):
            operand = convert(node.operand)
            return -operand if isinstance(node.op, ast.USub) else operand
        if isinstance(node, ast.BinOp):
            left, right = convert(node.left), convert(node.right)
            if isinstance(node.op, ast.Add):
                return left + right
            if isinstance(node.op, ast.Sub):
                return left - right
            if isinstance(node.op, ast.Mult):
                return left * right
            if isinstance(node.op, ast.Div) and right.is_Rational and right != 0:
                return left / right
            if (
                isinstance(node.op, ast.Pow)
                and right.is_Integer
                and 0 <= right <= 12
                and (left.is_Rational or left.is_Symbol or right <= 4)
            ):
                result = left**right
                if (
                    not result.is_Rational
                    or max(abs(int(result.p)).bit_length(), int(result.q).bit_length())
                    <= 256
                ):
                    return result
        raise ValueError("unsupported operation or domain")

    result = convert(tree.body)
    if len(result.free_symbols) > 3:
        raise ValueError("too many variables")
    polynomial = (
        sp.Poly(result, *sorted(result.free_symbols, key=str))
        if result.free_symbols
        else None
    )
    if polynomial is not None and polynomial.total_degree() > 12:
        raise ValueError("polynomial degree exceeds verification bounds")
    return result


def independent(prompt: str, kind: str, inherited: str) -> tuple[sp.Expr, str] | None:
    prompt = prompt.strip().rstrip("?.")
    directive = inherited + " " + prompt
    operation = re.match(
        r"^(?:find |calculate |determine |work out )?(?:the )?(HCF|LCM|highest common factor|lowest common multiple)"
        r"(?:\s+of)?[\s:]+(\d{1,8})(?:\s+and\s+|\s*,\s*)(\d{1,8})$",
        prompt,
        re.IGNORECASE,
    )
    if operation:
        a, b = int(operation[2]), int(operation[3])
        return (
            sp.gcd(a, b)
            if operation[1].lower() in {"hcf", "highest common factor"}
            else sp.ilcm(a, b)
        ), "integer_gcd_or_lcm"
    formula = re.sub(
        r"^(?:evaluate|calculate|simplify|expand|factorise|factorize|solve(?: for [a-z])?)\s*:?\s+",
        "",
        prompt,
        flags=re.IGNORECASE,
    )
    if kind == "equation_solution" and formula.count("=") == 1:
        left, right = (expression(part) for part in formula.split("="))
        equation = left - right
        if len(equation.free_symbols) == 1:
            symbol = next(iter(equation.free_symbols))
            linear = sp.Poly(equation, symbol)
            if linear.degree() == 1:
                return -linear.nth(0) / linear.nth(1), "linear_equation"
    elif kind in {
        "algebraic_expression",
        "factorised_expression",
        "numeric_or_short_response",
    } or re.search(
        r"\b(evaluate|calculate|simplify|expand|factorise|factorize)\b",
        directive,
        re.IGNORECASE,
    ):
        value = expression(formula)
        if kind == "factorised_expression":
            return sp.factor(value), "polynomial_factorisation"
        if kind == "algebraic_expression":
            return sp.expand(value), "polynomial_expansion"
        if value.is_Rational:
            return value, "exact_rational_arithmetic"
    return None


def validate_answer(question: dict, source: dict | None, inherited: str) -> dict:
    kind = question["classification"]["question_type"]
    result: dict = {
        "source_answer": source,
        "calculated_answer": None,
        "ai_suggestions": [],
        "status": "missing_source_answer" if not source else "source_answer_unverified",
    }
    if (
        not question["text"]
        or question["assets"]
        or any(
            flag in question["flags"]
            for flag in ("ocr_text_review", "unmapped_pdf_glyph", "math_layout_review")
        )
    ):
        return result
    try:
        computed = independent(question["text"], kind, inherited)
        if computed is None:
            return result
        value, method = computed
        result["calculated_answer"] = {"value": sp.sstr(value), "method": method}
        if not source:
            return result
        answer = source["text"].strip()
        if kind == "equation_solution":
            answer = re.sub(r"^[a-z]\s*=\s*", "", answer)
        expected = expression(answer)
        if sp.expand(expected - value) != 0:
            result["status"] = "source_answer_conflict"
        elif kind == "factorised_expression" and sp.factor(expected) != expected:
            result["status"] = "source_required_form_review"
        else:
            result["status"] = "verified_equivalent"
        result["expected"] = sp.sstr(expected)
    except (ValueError, ArithmeticError, SyntaxError, TypeError, sp.PolynomialError):
        pass
    return result


def import_draft(
    question: dict, item_code: str, source_notes: str, source_tier: str | None
) -> dict | None:
    mapping = question["classification"]
    answer = question["answers"]
    flags = set(question["flags"])
    if (
        question["children"]
        or question["parent_id"]
        or question["assets"]
        or question["shared_instructions"]
        or flags
        or question["duplicate"]["exact"]
        or not mapping["skill_code"]
        or not mapping["cognitive_level"]
        or not question["marks"]
        or not source_tier
    ):
        return None
    if answer["status"] != "verified_equivalent":
        return None
    value = answer["expected"]
    config_type = {
        "linear_equation": "linear_equation_solution",
        "polynomial_expansion": "algebraic_expression",
        "polynomial_factorisation": "factorised_expression",
    }.get(answer["calculated_answer"]["method"])
    if config_type is None:
        config_type = "fraction" if "/" in value else "numeric"
    config = {"type": config_type, "accepted": [value]}
    if config_type == "factorised_expression":
        config["required_form"] = "factorised"
    # The authoring contract requires provenance. Source ownership/reuse tier is a reviewer decision.
    return {
        "itemCode": item_code,
        "skillCode": mapping["skill_code"],
        "prompt": question["text"],
        "answerConfig": config,
        "marks": question["marks"],
        "activityType": "independent_practice",
        "cognitiveLevel": mapping["cognitive_level"],
        "representation": mapping["representation"],
        "calculatorPolicy": "not_applicable",
        "solution": answer["source_answer"]["text"],
        "sourceNotes": source_notes,
        "sourceTier": source_tier,
    }
