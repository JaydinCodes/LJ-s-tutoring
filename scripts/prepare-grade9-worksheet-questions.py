"""Export question-only material from an authorised local extraction snapshot."""

import argparse
from collections import Counter
from hashlib import sha256
import json
from pathlib import Path
import re
import unicodedata
from xml.etree import ElementTree
from zipfile import ZipFile


RECHECK_FLAGS = {
    'uncertain_document_role', 'cross_page_continuation', 'inferred_question_boundary',
    'math_layout_review', 'ocr_text_review', 'inferred_script_position', 'missing_prompt_text',
}
BAD_TEXT = re.compile(r'[\ufffd\ufffc\ufeff]|\?\?|[\ue000-\uf8ff]|(?:^|\n)\s*(?:memo(?:randum)?|answers?|solutions?|answer key)\s*(?::|$)', re.I)
DEPENDENCY = re.compile(
    r'\b(?:figure|diagram|sketch|grid|graph|table|picture|above|below|alongside|shown|provided|previous|the following data)\b', re.I
)
EXPRESSION = re.compile(r"[0-9a-zA-Z\s+*/=(){}^.×÷−²³,:;\\\-<>≤≥√%·∙]+$")
MATH_COMMANDS = {'frac', 'dfrac', 'sqrt', 'cdot', 'times', 'div', 'left', 'right', 'le', 'ge', 'leq', 'geq', 'ldots'}
NORMAL_MATH = str.maketrans({'−': '-', '×': '*', '÷': '/', '·': '*', '∙': '*', '²': '^2', '³': '^3', '⁴': '^4'})
INSTRUCTIONS = {
    'expand': 'Expand and simplify', 'factorise': 'Factorise', 'solve': 'Solve the equation',
    'simplify': 'Simplify', 'evaluate': 'Evaluate',
}
TOPIC_ALIASES = {'HCF-LCM': 'WHOLE-NUMBERS'}


def load_list(path):
    value = json.loads(path.read_text(encoding='utf-8-sig'))
    if not isinstance(value, list):
        raise ValueError(f'Expected a list in {path.name}')
    return value


def balanced(value):
    brackets = []
    for character in value:
        if character in '({[':
            brackets.append(character)
        elif character in ')}]':
            if not brackets or brackets.pop() != '({['[')}]'.index(character)]:
                return False
    return not brackets


def expression(text):
    value = text.strip().strip('.')
    if value.startswith(r'\(') and value.endswith(r'\)'):
        value = value[2:-2]
    if not EXPRESSION.fullmatch(value) or not any(c.isdigit() for c in value) or not balanced(value):
        return None
    if BAD_TEXT.search(value) or re.search(r'\d[ \t]+\d|[_?]|[+*=^/]\s*$', value):
        return None
    commands = re.findall(r'\\([A-Za-z]+)', value)
    if set(commands) - MATH_COMMANDS or re.search(r'\\(?![A-Za-z])', value):
        return None
    without_commands = re.sub(r'\\[A-Za-z]+', '', value)
    for token in re.findall(r'[A-Za-z]+', without_commands):
        if len(token) > 1 and (len(token) > 3 or set(token.lower()) - set('abcmnpqrtxyz')):
            return None
    return (value.replace('−', '-').replace('×', r'\times ').replace('÷', r'\div ')
            .replace('·', r'\cdot ').replace('∙', r'\cdot '))


def exercise_type(context, topic, math):
    if math.count('=') == 1 and topic == 'ALGEBRAIC-EQUATIONS':
        return 'solve'
    if '=' in math:
        return None
    if re.search(r'factoris|factori[sz]ation|factorization', context, re.I):
        return 'factorise'
    if re.search(r'expand|distributiv|multiply(?:ing)?\s+terms', context, re.I):
        return 'expand'
    if re.search(r'simplif|like terms', context, re.I):
        return 'simplify'
    if topic == 'EXPONENTS' and re.search(r'exponent|powers', context, re.I):
        return 'simplify'
    if re.search(r'\bevaluate\b|\bcalculate\b', context, re.I):
        return 'evaluate'
    return None


def canonical(prompt):
    text = unicodedata.normalize('NFKC', prompt.translate(NORMAL_MATH)).casefold()
    text = (text.replace(r'\left', '').replace(r'\right', '').replace(r'\times', '*')
            .replace(r'\cdot', '*').replace(r'\div', '/').replace(r'\(', '').replace(r'\)', ''))
    text = re.sub(r'\^\{(-?\d+)\}', r'^\1', text)
    text = re.sub(r'(?<![\d.])1(?=[a-z](?:[^a-z]|$))', '', text)
    text = re.sub(r'\s+', '', text).strip('._:;')
    text = text.replace('(+', '(')
    return re.sub(r'(?<=[:=])\+', '', text)


def document_table_cells(source):
    root = Path(source['root']).resolve()
    path = (root / source['path']).resolve()
    if path.suffix.lower() != '.docx' or not path.is_relative_to(root):
        raise ValueError('The checked equation table must be a DOCX inside the authorised source directory')
    if sha256(path.read_bytes()).hexdigest() != source['sha256']:
        raise ValueError('The checked equation table no longer matches the inventoried file')
    namespace = '{http://schemas.openxmlformats.org/wordprocessingml/2006/main}'
    with ZipFile(path) as document:
        tree = ElementTree.fromstring(document.read('word/document.xml'))
    math_namespace = '{http://schemas.openxmlformats.org/officeDocument/2006/math}'

    def cell_text(node):
        if node.tag.endswith('}t'):
            return node.text or ''
        if node.tag == math_namespace + 'f':
            return r'\frac{' + cell_text(node.find(math_namespace + 'num')) + '}{' + cell_text(node.find(math_namespace + 'den')) + '}'
        if node.tag == math_namespace + 'sSup':
            return cell_text(node.find(math_namespace + 'e')) + '^{' + cell_text(node.find(math_namespace + 'sup')) + '}'
        return ''.join(cell_text(child) for child in node)

    return {canonical(cell_text(cell)) for cell in tree.iter(namespace + 'tc')}


def prepare_prompt(record, source, corrected):
    text = corrected.get('transcription', record['text']).strip()
    remaining_flags = set(record['flags']) - set(corrected.get('resolvedFlags', ()))
    if remaining_flags & RECHECK_FLAGS or BAD_TEXT.search(text) or not balanced(text):
        return None, 'notation_or_boundary'
    if not text:
        return None, 'missing_prompt'
    if record['parent_id']:
        return None, 'multipart_context'
    if DEPENDENCY.search(text):
        return None, 'diagram_or_external_context'
    topic = record['classification']['topic']
    context = ' '.join([Path(source['path']).stem, *record.get('shared_instructions', ())])
    if re.search(r'\b(?:memo(?:randum)?|worked solutions?|answer key)\b', context, re.I):
        return None, 'possible_answer_material'
    lines = text.splitlines()
    if len(lines) == 2 and re.search(r'\bHCF\s*[-–/]\s*LCM\b', context, re.I) and all(
        re.fullmatch(r'[1-9]\d*', line.strip()) for line in lines
    ):
        first, second = sorted(int(line) for line in lines)
        return f'Find the highest common factor and lowest common multiple of {first} and {second}.', None
    math = expression(text) if len(lines) == 1 else None
    if math:
        action = exercise_type(context, topic, math)
        if not action:
            return None, 'instruction_unverified'
        if action == 'solve' and any(not part.strip() for part in math.split('=')):
            return None, 'notation_or_boundary'
        if record.get('options'):
            return None, 'options_unverified'
        return INSTRUCTIONS[action] + ': ' + r'\(' + math + r'\).', None

    # Standalone written problems must carry their own task, numbers and options.
    if record.get('assets') and not corrected.get('noDiagramRequired'):
        return None, 'diagram_or_external_context'
    if len(lines) > 1 or not re.search(r'[?\.]$', text) or not re.search(r'\d', text):
        return None, 'instruction_unverified'
    if not re.search(r'\b(find|calculate|determine|work out|how many|how much|what is|which|solve|write|evaluate|simplify)\b', text, re.I):
        return None, 'instruction_unverified'
    if re.search(r'\b(?:memo|worked solution|correct answer|because|therefore)\b', text, re.I):
        return None, 'possible_answer_material'
    if record.get('options'):
        return None, 'options_unverified'
    return text, None


def prepare(run, corrections_path, attestation, existing_prompts, checked_tables=()):
    questions = load_list(run / 'questions.json')
    provenance = {row['id']: row for row in load_list(run / 'provenance.json')}
    sources = {row['sha256']: row for row in load_list(run / 'documents.json')}
    actual_snapshot = sha256((run / 'source-attribution.json').read_bytes()).hexdigest()
    if actual_snapshot != attestation:
        raise ValueError('The owner permission reference does not match this source snapshot')
    rights = {row['sha256'] for row in load_list(run / 'source-attribution.json')}
    corrections = {}
    if corrections_path:
        corrected = json.loads(corrections_path.read_text(encoding='utf-8-sig'))
        corrections = {(row['recordId'], row['sha256']): row for row in corrected['corrections']}
    tables = {digest: document_table_cells(sources[digest]) for digest in checked_tables if digest in rights}
    if len(tables) != len(checked_tables):
        raise ValueError('Checked equation tables must be distinct authorised source hashes')
    seen = {canonical(prompt) for prompt in existing_prompts}
    reasons = Counter()
    result = []
    held = []
    candidates = [row for row in questions if not row['children']]
    for record in candidates:
        record_id = record['record_id']
        origin = provenance[record_id]
        digest = origin['sha256']
        source = sources[digest]
        dispute = None
        if digest not in rights:
            dispute = 'permission_unverified'
        elif str(record['grade']) != '9' or record['subject'] != 'Mathematics' or source['classification']['role'] != 'worksheet':
            dispute = 'outside_worksheet_scope'
        corrected = corrections.get((record_id, digest), {})
        topic = record['classification']['topic']
        prompts = []
        # In a checked native Word equation table, only split when each line
        # matches a distinct complete source cell rather than a fragment.
        if not dispute and digest in tables and topic == 'ALGEBRAIC-EQUATIONS' and not record['parent_id']:
            lines = record['text'].splitlines()
            equations = [expression(line) for line in lines]
            if len(lines) > 1 and all(value and value.count('=') == 1 and canonical(value) in tables[digest] for value in equations):
                prompts = [(f'{record_id}.line.{index}', INSTRUCTIONS['solve'] + ': ' + r'\(' + value + r'\).')
                           for index, value in enumerate(equations, 1)]
        if not dispute and not prompts:
            prompt, dispute = prepare_prompt(record, source, corrected)
            if prompt:
                prompts = [(record_id, prompt)]
        for prompt_id, prompt in prompts:
            signature = canonical(prompt)
            if signature in seen:
                reasons['duplicate_prompt'] += 1
                held.append({'recordId': prompt_id, 'sourceHash': digest, 'reason': 'duplicate_prompt'})
                continue
            seen.add(signature)
            result.append({
                'prompt': prompt,
                'digest': sha256(signature.encode('utf-8')).hexdigest(),
                'sourceHash': digest,
                'recordId': prompt_id,
                'topicCode': TOPIC_ALIASES.get(topic, topic),
            })
        if dispute:
            reasons[dispute] += 1
            held.append({'recordId': record_id, 'sourceHash': digest, 'reason': dispute})
    return result, {
        'sourceSnapshot': actual_snapshot, 'documentCount': len(rights), 'leafRecords': len(candidates),
        'included': len(result), 'withheld': dict(sorted(reasons.items())), 'recordsHeld': held,
    }


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--run', type=Path, required=True)
    parser.add_argument('--corrections', type=Path)
    parser.add_argument('--authorised-snapshot', required=True, help='SHA-256 of the authorised source-attribution.json')
    parser.add_argument('--existing-prompts', type=Path, help='JSON string array of currently published prompts')
    parser.add_argument('--checked-equation-table', action='append', default=[], help='Hash of a source DOCX verified to contain one equation per cell')
    parser.add_argument('--output', type=Path, required=True)
    args = parser.parse_args()
    if args.output.resolve().is_relative_to(args.run.resolve()):
        parser.error('Use an output directory outside the original extraction run')
    existing = load_list(args.existing_prompts) if args.existing_prompts else []
    if any(not isinstance(prompt, str) for prompt in existing):
        parser.error('Existing prompts must be strings')
    questions, report = prepare(args.run, args.corrections, args.authorised_snapshot, existing, args.checked_equation_table)
    args.output.mkdir(parents=True, exist_ok=True)
    for name, contents in [('questions-only.json', questions), ('worksheet-release-audit.json', report)]:
        (args.output / name).write_text(json.dumps(contents, ensure_ascii=False, indent=2) + '\n', encoding='utf-8')
    print(json.dumps({key: val for key, val in report.items() if key != 'recordsHeld'}, indent=2))


if __name__ == '__main__':
    main()
