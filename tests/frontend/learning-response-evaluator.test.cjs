const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const ts = require('typescript');

const source = fs.readFileSync(path.join(__dirname, '..', '..', 'src', 'features', 'learning', 'learningResponseEvaluator.ts'), 'utf8');
const output = ts.transpileModule(source, { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 } }).outputText;
const moduleUnderTest = { exports: {} };
new Function('exports', 'require', 'module', '__filename', '__dirname', output)(moduleUnderTest.exports, require, moduleUnderTest, '', '');
const { evaluateLearningResponse } = moduleUnderTest.exports;
const evaluate = (questionType, answerConfig, learnerResponse) => evaluateLearningResponse({ questionVersionId: 'q', questionType, answerConfig, learnerResponse, marksAvailable: 2 });

test('numeric and fraction normalisation is exact, with optional tolerance', () => {
  assert.equal(evaluate('numeric', { expected: 3 }, '3.00').status, 'correct');
  assert.equal(evaluate('numeric', { expected: 3 }, '4').status, 'incorrect');
  assert.equal(evaluate('numeric', { expected: 0.333, tolerance: 0.001 }, '0.3339').status, 'correct');
  assert.equal(evaluate('fraction', { expected: '1/2' }, '2/4').status, 'correct');
  assert.equal(evaluate('fraction', { expected: '1/2' }, '0.5').status, 'correct');
  assert.equal(evaluate('fraction', { expected: '1/2' }, '1/0').status, 'needs_review');
  assert.equal(evaluate('fraction', { expected: '1/2' }, 'half').status, 'needs_review');
});

test('multiple choice, coordinates and linear solutions validate their form', () => {
  assert.equal(evaluate('multiple_choice', { correct_option: 'B' }, 'b').status, 'correct');
  assert.equal(evaluate('multiple_choice', { correct_option: 'B' }, 'A').status, 'incorrect');
  assert.equal(evaluate('multiple_choice', { correct_option: 'B' }, 'B!').status, 'needs_review');
  for (const answer of ['(2, 3)', '(2;3)', '2,3']) assert.equal(evaluate('coordinate', { accepted: ['(2,3)'] }, answer).status, 'correct');
  assert.equal(evaluate('linear_equation_solution', { expected: 3, variables: ['x'] }, 'x = 3').status, 'correct');
  assert.equal(evaluate('linear_equation_solution', { expected: 3, variables: ['x'] }, '3').status, 'correct');
  assert.equal(evaluate('linear_equation_solution', { expected: 3, variables: ['x'] }, 'y = 3').explanationCode, 'WRONG_SOLUTION_VARIABLE');
  assert.equal(evaluate('linear_equation_solution', { expected: 3 }, 'x = 4').status, 'incorrect');
});

test('safe polynomial equivalence honours required answer form', () => {
  assert.equal(evaluate('algebraic_expression', { accepted: ['2(x+3)'] }, '2x+6').status, 'correct');
  assert.equal(evaluate('factorised_expression', { accepted: ['(x-5)(x+5)'], required_form: 'factorised' }, '(x+5)(x-5)').status, 'correct');
  const unchanged = evaluate('factorised_expression', { accepted: ['(x-5)(x+5)'], required_form: 'factorised' }, 'x^2-25');
  assert.equal(unchanged.status, 'incorrect');
  assert.equal(unchanged.explanationCode, 'REQUIRED_FORM_NOT_MET');
  const commonFactor = { accepted: ['7x(2x+3)'], required_form: 'factorised' };
  assert.equal(evaluate('factorised_expression', commonFactor, '7x(2x+3)').status, 'correct');
  assert.equal(evaluate('factorised_expression', commonFactor, '(2x+3)7x').status, 'correct');
  assert.equal(evaluate('factorised_expression', commonFactor, '1(14x^2+21x)').status, 'incorrect');
  assert.equal(evaluate('algebraic_expression', { accepted: ['-2x+1'] }, '−2x+1').status, 'correct');
  assert.equal(evaluate('numeric', { accepted: ['-2'] }, '−2').status, 'correct');
});

test('known Grade 9 misconception patterns are evidence, not diagnoses', () => {
  const dots = evaluate('factorised_expression', { accepted: ['(x-7)(x+7)'], required_form: 'factorised' }, '(x-7)^2');
  assert.equal(dots.misconceptionMatches[0].code, 'DOTS_AS_SQUARE_OF_DIFFERENCE');
  const distribution = evaluate('algebraic_expression', { accepted: ['3x+12'] }, '3x+4');
  assert.equal(distribution.misconceptionMatches[0].code, 'DISTRIBUTIVE_PARTIAL_MULTIPLICATION');
  const gradient = evaluate('numeric', { expected: 2, skill_code: 'G9.GRAPH.GRADIENT' }, '0.5');
  assert.equal(gradient.misconceptionMatches[0].code, 'GRADIENT_RISE_OVER_RUN_REVERSED');
});

test('golden Difference of Two Squares response detects the configured misconception deterministically', () => {
  const answerConfig = {
    type: 'factorised_expression',
    accepted_answers: ['(x - 5)(x + 5)'],
    required_form: 'factorised',
    skill_code: 'G9.ALG.FACTOR.DOTS',
    misconception_rules: [{
      code: 'DOTS_AS_SQUARE_OF_DIFFERENCE',
      response: '(x - 5)^2',
      confidence: 'likely',
    }],
  };

  const incorrect = evaluate('factorised_expression', answerConfig, '(x - 5)^2');
  assert.equal(incorrect.status, 'incorrect');
  assert.equal(incorrect.misconceptionMatches[0].code, 'DOTS_AS_SQUARE_OF_DIFFERENCE');

  const retry = evaluate('factorised_expression', answerConfig, '(x - 5)(x + 5)');
  assert.equal(retry.status, 'correct');
  assert.equal(retry.misconceptionMatches.length, 0);
});

test('unsupported and hostile-looking input cannot execute code', () => {
  assert.equal(evaluate('open_response', { expected: 3 }, 'process.exit()').status, 'needs_review');
  assert.equal(evaluate('algebraic_expression', { accepted: ['x+1'] }, 'globalThis.pwned=1').status, 'needs_review');
  assert.equal(globalThis.pwned, undefined);
});

test('written working is sent to review while algebraic products are still evaluated', () => {
  const answerConfig = { accepted: ['(2x - 3)(2x + 3)'], required_form: 'factorised' };
  const written = evaluate('factorised_expression', answerConfig, 'my written explanation');
  assert.equal(written.status, 'needs_review');
  assert.equal(written.marksAwarded, null);
  assert.equal(evaluate('factorised_expression', answerConfig, '(2x + 3)(2x - 3)').status, 'correct');
  assert.notEqual(evaluate('algebraic_expression', { accepted: ['x^2*y'] }, 'xxy').status, 'needs_review');
  assert.equal(evaluate('algebraic_expression', { accepted: ['x+1'] }, 'y+1').status, 'incorrect');
});

test('every starter question renders its notation and can be marked by the production evaluator', () => {
  const temml = require('temml');
  const migration = fs.readFileSync(path.join(__dirname, '..', '..', 'supabase', 'migrations',
    '20261227121000_grade9_independent_practice_library.sql'), 'utf8').replace(/\r\n/g, '\n');
  const seed = migration.split('  values\n')[1].split('), curriculum as (')[0];
  const rows = seed.trim().split(/\r?\n/);
  assert.equal(rows.length, 102);
  for (const row of rows) {
    const fields = [...row.matchAll(/'((?:''|[^'])*)'/g)].map((match) => match[1].replaceAll("''", "'"));
    assert.equal(fields.length, 6, row);
    const [skill, type, prompt, expected, hint, solution] = fields;
    const config = { accepted: [expected], required_form: type === 'factorised_expression' ? 'factorised' : '' };
    assert.equal(evaluate(type, config, expected).status, 'correct', `${skill} ${prompt}`);
    const incorrect = type === 'coordinate' ? '(999,999)' : type === 'factorised_expression' ? '(x+999)(x-999)' : '99999';
    assert.equal(evaluate(type, config, incorrect).status, 'incorrect', `${skill} ${prompt}`);
    for (const content of [prompt, hint, solution]) {
      const equations = [...content.matchAll(/\\\((.*?)\\\)/g)];
      assert.equal(equations.length, (content.match(/\\[()]/g) ?? []).length / 2, `${skill} unpaired math`);
      for (const equation of equations) {
        assert.match(temml.renderToString(equation[1], { throwOnError: true }), /<math/);
      }
    }
  }
});


test('follow-through bank drafts render and accept only the intended answer form', () => {
  const temml = require('temml');
  const migration = fs.readFileSync(path.join(__dirname, '..', '..', 'supabase', 'migrations',
    '20261228100000_grade9_instruction_followthrough_practice.sql'), 'utf8');
  const rows = migration.split(/\s+values\r?\n/)[1].split('), curriculum as (')[0].trim().split(/\r?\n/);
  assert.equal(rows.length, 31);
  const ids = new Set();
  for (const row of rows) {
    const fields = [...row.matchAll(/'((?:''|[^'])*)'/g)].map((match) => match[1].replaceAll("''", "'"));
    assert.equal(fields.length, 10, row);
    const [id, , , , type, prompt, expected, firstHint, nextHint, solution] = fields;
    assert.ok(!ids.has(id), id + ' repeated');
    ids.add(id);
    const config = { accepted: [expected], required_form: type === 'factorised_expression' ? 'factorised' : '' };
    assert.equal(evaluate(type, config, expected).status, 'correct', id);
    const incorrect = type === 'coordinate' ? '(999,999)' : type === 'factorised_expression' ? '(x+999)(x-999)' : '99999';
    assert.equal(evaluate(type, config, incorrect).status, 'incorrect', id);
    for (const content of [prompt, firstHint, nextHint, solution]) {
      const pattern = /\\\((.*?)\\\)/g;
      assert.doesNotMatch(content.replace(pattern, ''), /\\[()]/, id);
      for (const [, equation] of content.matchAll(pattern)) {
        assert.match(temml.renderToString(equation, { throwOnError: true, trust: false, strict: true }), /<math/);
      }
    }
  }
  assert.equal(evaluate('factorised_expression', { accepted: ['(3x+1)(x-4)'], required_form: 'factorised' },
    '(x-4)(3x+1)').status, 'correct');
  assert.equal(evaluate('factorised_expression', { accepted: ['(3x+1)(x-4)'], required_form: 'factorised' },
    '3x^2-11x-4').explanationCode, 'REQUIRED_FORM_NOT_MET');
});

test('spaced revision bank covers distinct skills and every memo and expected answer render and mark', () => {
  const temml = require('temml');
  const migration = fs.readFileSync(path.join(__dirname, '..', '..', 'supabase', 'migrations',
    '20261228130000_grade9_spaced_revision_content.sql'), 'utf8');
  const rows = migration.split(' as (values')[1].split('), resolved as (')[0].trim().split(/\r?\n/);
  assert.equal(rows.length, 51);
  const skills = new Set();
  for (const row of rows) {
    const fields = [...row.matchAll(/'((?:''|[^'])*)'/g)].map((match) => match[1].replaceAll("''", "'"));
    assert.equal(fields.length, 7, row);
    const [skill, type, expected, , , prompt, solution] = fields;
    assert.ok(!skills.has(skill), skill);
    skills.add(skill);
    const config = { accepted: [expected], required_form: type === 'factorised_expression' ? 'factorised' : '' };
    const incorrect = type === 'coordinate' ? '(999,999)' : type === 'factorised_expression' ? '(x+999)(x-999)' : '99999';
    assert.equal(evaluate(type, config, expected).status, 'correct', skill);
    assert.equal(evaluate(type, config, incorrect).status, 'incorrect', skill);
    for (const content of [prompt, solution]) {
      const pattern = /\\\((.*?)\\\)/g;
      assert.doesNotMatch(content.replace(pattern, ''), /\\[()]/, skill);
      for (const [, equation] of content.matchAll(pattern)) {
        assert.match(temml.renderToString(equation, { throwOnError: true, trust: false, strict: true }), /<math/);
      }
    }
  }
});
