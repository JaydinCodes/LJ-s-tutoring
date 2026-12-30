import type { FormulaPathwaySection } from './FormulaPathway';

export type AlgExprVisualKind =
  | 'termAnatomy'
  | 'likeTerms'
  | 'substitutionBox'
  | 'distributive'
  | 'monomialQuotient'
  | 'binomialBox'
  | 'binomialSquareTrap'
  | 'commonFactor'
  | 'dotsVisual'
  | 'trinomialPairs'
  | 'fractionGuard';

export type AlgExprSection = FormulaPathwaySection<AlgExprVisualKind>;
export const ALG_EXPR_TOPIC = 'ALGEBRAIC-EXPRESSIONS' as const;

export const ALG_EXPR_SECTIONS: readonly AlgExprSection[] = [
  {
    id: 'T2-AE-01',
    subtopicId: 't1-expression-parts',
    group: 'Language, simplification & substitution',
    skillCode: 'G9.ALG.LANGUAGE',
    title: 'Algebraic language & terms',
    goal: 'Identify terms, coefficients, variables, exponents, and constants accurately.',
    hook: 'In \\(-5x^2 + 3x - 7\\), what belongs to the coefficient of \\(x^2\\)?',
    visualPrompt: 'Tap each highlighted part of the polynomial to inspect its exact role.',
    visual: 'termAnatomy',
    teaching: {
      prerequisite: "A label such as 3 bags tells you a count and what is counted. A term can similarly have a number part and a variable part.",
      reasoning: "If a bag costs x rand, three bags cost \\(3x\\) rand. Adding a R5 fee creates the second term in \\(3x+5\\). The expression records the calculation for any bag price.",
      notation: "A variable is a letter for a quantity. A coefficient multiplies a variable part. A constant term has no variable. A term keeps its leading sign.",
      conditions: "A monomial has one term, a binomial two and a trinomial three when written in simplified form. Products inside one term do not increase the term count.",
      misconception: "The coefficient in \\(-x^2\\) is −1. The exponent 2 belongs to x.",
      check: {
        prompt: "Name the terms and both coefficients in \\(4y^2-y+9\\). How many terms does it have?",
        solution: "The terms are \\(4y^2\\), \\(-y\\) and 9. The coefficients are 4 and −1. It is a trinomial."
      }
    },
    formulaCard: {
      title: 'Anatomy of a term',
      primaryFormula: '\\text{term} = (\\text{signed coefficient}) \\times (\\text{variable})^{\\text{exponent}}',
      chips: [
        { label: 'Monomial', tex: '1\\text{ term: } -5x^2' },
        { label: 'Binomial', tex: '2\\text{ terms: } 3x - 7' },
        { label: 'Trinomial', tex: '3\\text{ terms: } x^2 + 4x - 5' },
      ],
      alignedDerivation: '\\begin{aligned} -5x^2 + x - 7 &: \\quad \\text{coeff of } x^2 = -5 \\\\ &\\quad \\text{coeff of } x = +1 \\\\ &\\quad \\text{constant} = -7 \\end{aligned}',
      trap: 'Every term owns the sign directly in front of it—never drop a leading minus.',
    },
    examples: [
      {
        levelTag: 'Level 1',
        prompt: 'For \\(4x^3 - x + 9\\), state the number of terms, the coefficient of \\(x\\), and the constant.',
        steps: [
          { title: 'Split at + and −', note: 'Terms are \\(4x^3\\), \\(-x\\), and \\(+9\\).', math: '3\\text{ terms (trinomial)}' },
          { title: 'Read coefficient of x', note: 'An invisible \\(1\\) sits before \\(x\\) with its minus.', math: '\\text{coeff of } x = -1' },
          { title: 'Read constant', note: 'The term with no variable is \\(9\\).', math: '\\text{constant} = 9' },
        ],
        answer: '3 terms; coefficient of \\(x\\) is \\(-1\\); constant is \\(9\\).',
      },
      {
        levelTag: 'Level 2',
        prompt: 'Write \\(7 - 2x^4 + 5x^2\\) in descending powers of \\(x\\) and state its degree.',
        steps: [
          { title: 'Check exponents', note: 'Exponents of \\(x\\) are \\(4\\), \\(2\\), and \\(0\\).', math: '4 > 2 > 0' },
          { title: 'Reorder with signs intact', note: 'Keep each term’s sign attached when moving it.', math: '-2x^4 + 5x^2 + 7' },
          { title: 'Read highest exponent', note: 'The highest power of \\(x\\) is the degree.', math: '\\text{degree} = 4' },
        ],
        answer: '\\(-2x^4 + 5x^2 + 7\\); degree \\(4\\).',
      },
      {
        levelTag: 'Level 3',
        prompt: 'Translate “subtract twice the square of \\(p\\) from five times \\(p\\)” into algebra.',
        steps: [
          { title: 'Build both parts', note: '“Twice the square of \\(p\\)” is \\(2p^2\\); “five times \\(p\\)” is \\(5p\\).', math: '2p^2 \\quad \\text{and} \\quad 5p' },
          { title: 'Watch “subtract A from B”', note: 'Start with B (\\(5p\\)), then subtract A (\\(2p^2\\)).', math: '5p - 2p^2' },
          { title: 'Check order', note: 'Subtraction is not commutative.', math: '5p - 2p^2 \\neq 2p^2 - 5p' },
        ],
        answer: '\\(5p - 2p^2\\)',
      },
    ],
    guided: {
      prompt: 'State the coefficient of \\(y\\) and the constant term in \\(6y^2 - y - 11\\).',
      hint: 'Keep the sign in front of each term, and remember \\(-y = -1y\\).',
      solution: 'Coefficient of \\(y\\) is \\(-1\\); constant term is \\(-11\\).',
    },
    independent: [
      { prompt: 'Classify \\(3a^2b - 4ab\\) by number of terms.', solution: 'Binomial (2 terms).' },
      { prompt: 'State the degree of \\(8 - 3m^2 + 6m^5\\).', solution: 'Degree \\(5\\).' },
      { prompt: 'Write “three less than four times \\(n\\)” as an expression.', solution: '\\(4n - 3\\).' },
    ],
    application: {
      prompt: 'A taxi charges R25 base fare plus R12 per km, minus a R10 voucher if distance \\(d > 5\\). Write the expression and identify its constant term.',
      solution: '\\(12d + 25 - 10 = 12d + 15\\); the constant term is \\(15\\).',
    },
  },
  {
    id: 'T2-AE-02',
    subtopicId: 't2-substitution',
    group: 'Language, simplification & substitution',
    skillCode: 'G9.ALG.LIKE_TERMS',
    title: 'Collecting like terms',
    goal: 'Combine like terms by matching identical variable-exponent signatures.',
    hook: 'Why can \\(3x^2 + 5x^2\\) combine to \\(8x^2\\), while \\(3x^2 + 5x\\) cannot?',
    visualPrompt: 'Filter by term family to see which terms can legally merge.',
    visual: 'likeTerms',
    teaching: {
      prerequisite: "Three red tiles and four red tiles make seven red tiles. Tiles of a different kind need a separate count.",
      reasoning: "Treat the identical variable part as a common object. \\(3x^2+4x^2\\) counts seven copies of \\(x^2\\), so only the coefficient changes.",
      notation: "In \\(ax^n+bx^n=(a+b)x^n\\), a and b are signed coefficients. The full variable part \\(x^n\\) is shared.",
      conditions: "All variables and their exponents must match. Rearranged products such as xy and yx represent the same variable part.",
      misconception: "Adding like terms does not add exponents. \\(x+x=2x\\). The expression \\(x+x^2\\) has unlike terms.",
      check: {
        prompt: "Simplify \\(6xy-2yx+3x\\). Explain what can be collected.",
        solution: "\\(4xy+3x\\). xy and yx have the same factors. The term 3x has no y factor."
      }
    },
    formulaCard: {
      title: 'Like-term rule',
      primaryFormula: 'ax^n + bx^n = (a + b)x^n',
      chips: [
        { label: 'Like terms', tex: '3xy \\text{ and } -7yx' },
        { label: 'Unlike terms', tex: '4x^2 \\text{ and } 4x' },
        { label: 'Exponent stays', tex: '2x + 3x = 5x \\;(\\neq 5x^2)' },
      ],
      alignedDerivation: '\\begin{aligned} 4x^2 - 3x + 5 - x^2 + 7x - 2 &= (4 - 1)x^2 + (-3 + 7)x + (5 - 2) \\\\ &= 3x^2 + 4x + 3 \\end{aligned}',
      trap: 'Adding like terms changes ONLY the coefficient—never change the exponent.',
    },
    examples: [
      {
        levelTag: 'Level 1',
        prompt: 'Simplify \\(5a - 2b + 3a + 6b\\).',
        steps: [
          { title: 'Group \\(a\\)-terms', note: 'Keep signs attached: \\(5a + 3a\\).', math: '5a + 3a = 8a' },
          { title: 'Group \\(b\\)-terms', note: 'Combine \\(-2b + 6b\\).', math: '-2b + 6b = +4b' },
          { title: 'Write simplified sum', note: '\\(a\\) and \\(b\\) stay separate.', math: '8a + 4b' },
        ],
        answer: '\\(8a + 4b\\)',
      },
      {
        levelTag: 'Level 2',
        prompt: 'Simplify \\(3x^2 - 4x + 2x^2 + x - 7\\).',
        steps: [
          { title: 'Combine \\(x^2\\)-terms', note: '\\(3 + 2 = 5\\), exponent stays 2.', math: '3x^2 + 2x^2 = 5x^2' },
          { title: 'Combine \\(x\\)-terms', note: '\\(-4 + 1 = -3\\).', math: '-4x + x = -3x' },
          { title: 'Keep constant', note: 'Write in descending powers.', math: '5x^2 - 3x - 7' },
        ],
        answer: '\\(5x^2 - 3x - 7\\)',
      },
      {
        levelTag: 'Level 3',
        prompt: 'Subtract \\(2x^2 - 5x + 1\\) from \\(6x^2 - 2x - 4\\).',
        steps: [
          { title: 'Write with brackets', note: 'Subtract the entire second trinomial.', math: '(6x^2 - 2x - 4) - (2x^2 - 5x + 1)' },
          { title: 'Distribute the minus', note: 'Flip every sign inside the second bracket.', math: '6x^2 - 2x - 4 - 2x^2 + 5x - 1' },
          { title: 'Collect like terms', note: 'Merge matching powers.', math: '4x^2 + 3x - 5' },
        ],
        answer: '\\(4x^2 + 3x - 5\\)',
      },
    ],
    guided: {
      prompt: 'Simplify \\(7m^2 - 3m - 2m^2 + 5m\\).',
      hint: 'Pair \\(7m^2 - 2m^2\\) and \\(-3m + 5m\\) separately.',
      solution: '\\(5m^2 + 2m\\).',
    },
    independent: [
      { prompt: 'Simplify \\(4xy + 3x - 2yx + 5x\\).', solution: '\\(2xy + 8x\\).' },
      { prompt: 'Simplify \\((3p - 4) - (5p - 9)\\).', solution: '\\(3p - 4 - 5p + 9 = -2p + 5\\).' },
      { prompt: 'Find the perimeter of a triangle with sides \\(2x + 1\\), \\(3x - 2\\), and \\(x + 5\\).', solution: '\\(6x + 4\\).' },
    ],
    application: {
      prompt: 'A learner simplified \\(3x^2 + 4x\\) to \\(7x^3\\). Test \\(x = 2\\) to prove why this fails.',
      solution: 'At \\(x = 2\\): \\(3(4) + 4(2) = 20\\), whereas \\(7(8) = 56\\). Unlike terms cannot combine.',
    },
  },
  {
    id: 'T2-AE-03',
    subtopicId: 't2-substitution',
    group: 'Language, simplification & substitution',
    skillCode: 'G9.ALG.SUBSTITUTION',
    title: 'Substitution with signed values',
    goal: 'Substitute negative integers and fractions safely using protective brackets.',
    hook: 'Why do brackets make or break \\(2x^2 - 3x\\) when \\(x = -2\\)?',
    visualPrompt: 'Slide x across negative and positive values to watch bracketed substitution live.',
    visual: 'substitutionBox',
    teaching: {
      prerequisite: "Squares depend on what is inside the brackets. Evaluate \\((-3)^2\\) and \\(-3^2\\) before substituting.",
      reasoning: "A variable is a placeholder. Brackets protect the entire replacement value so the original operations apply to that value, even when it is negative or fractional.",
      notation: "The arrow in \\(x\\mapsto\\text{value}\\) means replace every occurrence of x. It does not ask you to solve for x.",
      conditions: "A substituted value must be allowed in the original expression. For fractions, check the denominator before working.",
      misconception: "Replacing x by −2 in \\(x^2\\) gives \\((-2)^2=4\\). Dropping the brackets changes the operation.",
      check: {
        prompt: "Evaluate \\(2x^2-x\\) at \\(x=-\\frac12\\). Explain which minus signs change.",
        solution: "The square is \\(\\frac14\\). Subtracting \\(-\\frac12\\) adds \\(\\frac12\\), so the result is 1."
      }
    },
    formulaCard: {
      title: 'Bracket-first substitution',
      primaryFormula: 'x \\mapsto (\\text{value}) \\quad \\text{before evaluating powers}',
      chips: [
        { label: 'Replace cleanly', tex: '2x^2 \\to 2(-3)^2' },
        { label: 'Powers first', tex: '2(9) = 18' },
        { label: 'Double minus', tex: '-3(-3) = +9' },
      ],
      alignedDerivation: '\\begin{aligned} 2x^2 - 3x + 1 &= 2(-2)^2 - 3(-2) + 1 \\\\ &= 2(4) + 6 + 1 \\\\ &= 15 \\end{aligned}',
      trap: 'Always wrap substituted negative values in brackets so squaring and signs stay accurate.',
    },
    examples: [
      {
        levelTag: 'Level 1',
        prompt: 'Evaluate \\(3x - 5\\) when \\(x = -4\\).',
        steps: [
          { title: 'Substitute with brackets', note: 'Replace \\(x\\) by \\((-4)\\).', math: '3(-4) - 5' },
          { title: 'Multiply first', note: '\\(3 \\times (-4) = -12\\).', math: '-12 - 5' },
          { title: 'Subtract', note: 'Move 5 further left.', math: '-17' },
        ],
        answer: '\\(-17\\)',
      },
      {
        levelTag: 'Level 2',
        prompt: 'Evaluate \\(-x^2 + 4x\\) when \\(x = -3\\).',
        steps: [
          { title: 'Keep outer minus outside', note: 'Replace only \\(x\\) with \\((-3)\\).', math: '-(-3)^2 + 4(-3)' },
          { title: 'Square first', note: '\\((-3)^2 = 9\\), then outer minus gives \\(-9\\).', math: '-9 - 12' },
          { title: 'Combine', note: 'Add both negative values.', math: '-21' },
        ],
        answer: '\\(-21\\)',
      },
      {
        levelTag: 'Level 3',
        prompt: 'Evaluate \\(\\dfrac{4a - 2b}{a + b}\\) when \\(a = \\dfrac{1}{2}\\) and \\(b = -1\\).',
        steps: [
          { title: 'Compute numerator', note: '\\(4(\\frac{1}{2}) - 2(-1) = 2 + 2 = 4\\).', math: '4\\left(\\dfrac{1}{2}\\right) - 2(-1) = 4' },
          { title: 'Compute denominator', note: '\\(\\frac{1}{2} + (-1) = -\\frac{1}{2}\\).', math: '\\dfrac{1}{2} - 1 = -\\dfrac{1}{2}' },
          { title: 'Divide by fraction', note: 'Multiply by the reciprocal \\(-2\\).', math: '4 \\div \\left(-\\dfrac{1}{2}\\right) = -8' },
        ],
        answer: '\\(-8\\)',
      },
    ],
    guided: {
      prompt: 'Evaluate \\(x^2 - 2x + 3\\) when \\(x = -2\\).',
      hint: 'Write \\((-2)^2 - 2(-2) + 3\\) before simplifying.',
      solution: '\\(4 + 4 + 3 = 11\\).',
    },
    independent: [
      { prompt: 'Evaluate \\(5 - 2p\\) when \\(p = -3\\).', solution: '\\(5 - 2(-3) = 5 + 6 = 11\\).' },
      { prompt: 'Evaluate \\(3a^2 - b^3\\) when \\(a = -2, b = -1\\).', solution: '\\(3(4) - (-1) = 12 + 1 = 13\\).' },
      { prompt: 'Evaluate \\(4x^2 + 1\\) when \\(x = -\\dfrac{1}{2}\\).', solution: '\\(4\\left(\\dfrac{1}{4}\\right) + 1 = 2\\).' },
    ],
    application: {
      prompt: 'The height of a kicked ball is \\(h = -5t^2 + 20t\\) metres after \\(t\\) seconds. Compare its height at \\(t = 1\\) and \\(t = 3\\).',
      solution: 'At \\(t = 1\\): \\(-5 + 20 = 15\\text{ m}\\). At \\(t = 3\\): \\(-45 + 60 = 15\\text{ m}\\) (symmetric flight!).',
    },
  },
  {
    id: 'T2-AE-04',
    subtopicId: 't2-expansion',
    group: 'Expanding products',
    skillCode: 'G9.ALG.DISTRIBUTIVE',
    title: 'Distributive law with signs',
    goal: 'Expand monomial-by-polynomial brackets cleanly, especially with negative multipliers.',
    hook: 'What happens to every sign inside \\((2x - 5)\\) when you multiply by \\(-3\\)?',
    visualPrompt: 'Toggle the multiplier sign to watch every term inside the bracket react.',
    visual: 'distributive',
    teaching: {
      prerequisite: "Model \\(3(10+2)\\) as three groups with ten and two in each. All 36 objects must be counted.",
      reasoning: "A multiplier acts on every part of a sum or difference. A negative factor changes the sign of each product. An area model shows the split for positive lengths, and signed algebra preserves it for any real input.",
      notation: "In \\(a(b+c)=ab+ac\\), a multiplies both b and c. In \\(-a(b-c)\\), \\((-a)(-c)=ac\\).",
      conditions: "The distributive identity works for real numbers. Use signed products for negative terms when a geometric length would be meaningless.",
      misconception: "\\(3(x-2)\\) equals \\(3x-6\\). The second term must be multiplied as well.",
      check: {
        prompt: "Expand \\(-3(2x-5)\\). Test your result at x=1.",
        solution: "The result is \\(-6x+15\\). Both forms give 9 at x=1."
      }
    },
    formulaCard: {
      title: 'Distributive law',
      primaryFormula: 'a(b + c) = ab + ac \\qquad -a(b - c) = -ab + ac',
      chips: [
        { label: 'Every term', tex: 'k(x + y - z) = kx + ky - kz' },
        { label: 'Minus flips all', tex: '-(x - 4) = -x + 4' },
        { label: 'Then collect', tex: '2(x+3) - (x-1) = x + 7' },
      ],
      alignedDerivation: '\\begin{aligned} 3(2x - 1) - 2(x - 4) &= 6x - 3 - 2x + 8 \\\\ &= 4x + 5 \\end{aligned}',
      trap: 'Never forget to multiply the second term inside the bracket—especially with a minus sign!',
    },
    examples: [
      {
        levelTag: 'Level 1',
        prompt: 'Expand \\(-4(3x - 5)\\).',
        steps: [
          { title: 'Multiply first term', note: '\\(-4 \\times 3x = -12x\\).', math: '-4(3x) = -12x' },
          { title: 'Multiply second term', note: 'Negative × negative is positive.', math: '-4(-5) = +20' },
          { title: 'Combine', note: 'Write final binomial.', math: '-12x + 20' },
        ],
        answer: '\\(-12x + 20\\)',
      },
      {
        levelTag: 'Level 2',
        prompt: 'Expand and simplify \\(5(x - 2) - 3(2x - 4)\\).',
        steps: [
          { title: 'Expand first bracket', note: 'Multiply by \\(5\\).', math: '5x - 10' },
          { title: 'Expand second bracket', note: 'Multiply by \\(-3\\): \\(-3(-4) = +12\\).', math: '-6x + 12' },
          { title: 'Collect like terms', note: '\\(5x - 6x = -x\\) and \\(-10 + 12 = +2\\).', math: '-x + 2' },
        ],
        answer: '\\(-x + 2\\)',
      },
      {
        levelTag: 'Level 3',
        prompt: 'Simplify \\(2x(x - 3) - x(2x - 5)\\).',
        steps: [
          { title: 'Expand first product', note: 'Multiply coefficients and add exponents.', math: '2x^2 - 6x' },
          { title: 'Expand second product', note: '\\(-x(-5) = +5x\\).', math: '-2x^2 + 5x' },
          { title: 'Simplify', note: '\\(2x^2 - 2x^2 = 0\\).', math: '-x' },
        ],
        answer: '\\(-x\\)',
      },
    ],
    guided: {
      prompt: 'Expand and simplify \\(4(2a - 1) - (3a - 5)\\).',
      hint: 'Treat \\(-(3a - 5)\\) as \\(-1(3a - 5) = -3a + 5\\).',
      solution: '\\(8a - 4 - 3a + 5 = 5a + 1\\).',
    },
    independent: [
      { prompt: 'Expand \\(-2(5y + 3)\\).', solution: '\\(-10y - 6\\).' },
      { prompt: 'Expand and simplify \\(3(x + 4) - 2(x + 1)\\).', solution: '\\(3x + 12 - 2x - 2 = x + 10\\).' },
      { prompt: 'Expand and simplify \\(3p(p - 2) + 2p(4 - p)\\).', solution: '\\(3p^2 - 6p + 8p - 2p^2 = p^2 + 2p\\).' },
    ],
    application: {
      prompt: 'A rectangular garden has width \\(x\\) and length \\(2x + 3\\). A path cuts \\(x(x - 1)\\) from its area. Express the remaining area.',
      solution: '\\(x(2x + 3) - x(x - 1) = 2x^2 + 3x - x^2 + x = x^2 + 4x\\).',
    },
  },
  {
    id: 'T2-AE-05',
    subtopicId: 't2-products',
    group: 'Expanding products',
    skillCode: 'G9.ALG.EXPAND.MONOMIAL',
    title: 'Monomial products & quotients',
    goal: 'Multiply or divide polynomials by a monomial using exponent laws term-by-term.',
    hook: 'When dividing \\((6x^3 - 9x^2)\\) by \\(3x\\), why must BOTH terms get divided?',
    visualPrompt: 'Step through splitting a polynomial fraction into separate monomial divisions.',
    visual: 'monomialQuotient',
    teaching: {
      prerequisite: "Check \\((12+6)\\div3\\) by grouping each of 12 and 6 into threes.",
      reasoning: "Division by a fixed number is multiplication by its reciprocal. Distributing the reciprocal splits the whole numerator across the common denominator. For a polynomial times a monomial, distribute the multiplier in the same way.",
      notation: "A and B are terms of the numerator. C is the common divisor. Every written term is divided by C.",
      conditions: "C must be non-zero. Simplify coefficients and matching variable factors separately. A sum in a denominator cannot be split by this rule.",
      misconception: "In \\((6x+12)/3\\), both terms divide by 3. In \\(6/(x+3)\\), dividing by x and by 3 separately changes the value.",
      check: {
        prompt: "Simplify \\((12x^3-6x)/(3x)\\) and state the restriction.",
        solution: "\\(4x^2-2\\), with \\(x\\ne0\\). Both numerator terms divide by \\(3x\\)."
      }
    },
    formulaCard: {
      title: 'Term-by-term division',
      primaryFormula: '\\dfrac{A + B}{C} = \\dfrac{A}{C} + \\dfrac{B}{C} \\quad (C \\neq 0)',
      chips: [
        { label: 'Multiply', tex: 'ax^m(bx^n) = (ab)x^{m+n}' },
        { label: 'Divide', tex: '\\dfrac{ax^m}{bx^n} = \\dfrac{a}{b}x^{m-n}' },
        { label: 'Watch 1', tex: '\\dfrac{3x}{3x} = 1\\;(\\neq 0)' },
      ],
      alignedDerivation: '\\begin{aligned} \\dfrac{6x^3 - 9x^2 + 3x}{3x} &= \\dfrac{6x^3}{3x} - \\dfrac{9x^2}{3x} + \\dfrac{3x}{3x} \\\\ &= 2x^2 - 3x + 1 \\end{aligned}',
      trap: 'Dividing a term by itself equals \\(1\\), never \\(0\\)!',
    },
    examples: [
      {
        levelTag: 'Level 1',
        prompt: 'Expand \\(-3x^2(2x^3 - 4x + 1)\\).',
        steps: [
          { title: 'Multiply 1st term', note: '\\(-3 \\times 2 = -6\\) and \\(x^2 \\cdot x^3 = x^5\\).', math: '-6x^5' },
          { title: 'Multiply 2nd term', note: '\\(-3(-4) = +12\\) and \\(x^2 \\cdot x = x^3\\).', math: '+12x^3' },
          { title: 'Multiply 3rd term', note: '\\(-3x^2 \\times 1 = -3x^2\\).', math: '-6x^5 + 12x^3 - 3x^2' },
        ],
        answer: '\\(-6x^5 + 12x^3 - 3x^2\\)',
      },
      {
        levelTag: 'Level 2',
        prompt: 'Simplify \\(\\dfrac{12a^4 - 8a^3 + 4a^2}{4a^2}\\) (\\(a \\neq 0\\)).',
        steps: [
          { title: 'Split every numerator term', note: 'Place \\(4a^2\\) under each term.', math: '\\dfrac{12a^4}{4a^2} - \\dfrac{8a^3}{4a^2} + \\dfrac{4a^2}{4a^2}' },
          { title: 'Divide coefficients & subtract powers', note: '\\(12\\div4=3\\), \\(8\\div4=2\\), \\(4a^2\\div4a^2=1\\).', math: '3a^2 - 2a + 1' },
          { title: 'Check by multiplying back', note: '\\(4a^2(3a^2 - 2a + 1)\\) matches numerator.', math: '3a^2 - 2a + 1' },
        ],
        answer: '\\(3a^2 - 2a + 1\\)',
      },
      {
        levelTag: 'Level 3',
        prompt: 'Simplify \\(\\dfrac{15x^3y^2 - 10x^2y^3}{-5x^2y}\\) (\\(x, y \\neq 0\\)).',
        steps: [
          { title: 'Split over −5x²y', note: 'Keep the negative denominator on both fractions.', math: '\\dfrac{15x^3y^2}{-5x^2y} - \\dfrac{10x^2y^3}{-5x^2y}' },
          { title: 'Simplify first term', note: '\\(15 \\div (-5) = -3\\), \\(x^{3-2} = x\\), \\(y^{2-1} = y\\).', math: '-3xy' },
          { title: 'Simplify second term', note: '\\(-10 \\div (-5) = +2\\), \\(x^2\\) cancels, \\(y^{3-1} = y^2\\).', math: '-3xy + 2y^2' },
        ],
        answer: '\\(-3xy + 2y^2\\)',
      },
    ],
    guided: {
      prompt: 'Simplify \\(\\dfrac{10x^3 - 5x^2}{5x}\\) (\\(x \\neq 0\\)).',
      hint: 'Divide BOTH \\(10x^3\\) and \\(-5x^2\\) by \\(5x\\).',
      solution: '\\(2x^2 - x\\).',
    },
    independent: [
      { prompt: 'Expand \\(2ab(3a^2 - 5b)\\).', solution: '\\(6a^3b - 10ab^2\\).' },
      { prompt: 'Simplify \\(\\dfrac{9m^3 - 3m^2 + 3m}{3m}\\) (\\(m \\neq 0\\)).', solution: '\\(3m^2 - m + 1\\).' },
      { prompt: 'Simplify \\(\\dfrac{8x^2 - 4x}{-2x} + 3x\\) (\\(x \\neq 0\\)).', solution: '\\(-4x + 2 + 3x = -x + 2\\).' },
    ],
    application: {
      prompt: 'A rectangular board has area \\(12x^3 - 18x^2\\) and width \\(6x^2\\) (\\(x > 2\\)). Find its length and perimeter.',
      solution: 'Length \\(= \\dfrac{12x^3 - 18x^2}{6x^2} = 2x - 3\\). Perimeter \\(= 2(6x^2 + 2x - 3) = 12x^2 + 4x - 6\\).',
    },
  },
  {
    id: 'T2-AE-06',
    subtopicId: 't2-expansion',
    group: 'Expanding products',
    skillCode: 'G9.ALG.EXPAND.BINOMIAL',
    title: 'Multiplying two binomials',
    goal: 'Multiply every term in the first bracket by every term in the second using an area box.',
    hook: 'How do four small rectangle areas turn \\((x + 3)(x - 2)\\) into a trinomial?',
    visualPrompt: 'Adjust a and b to see all four area-box products and how the middle term forms.',
    visual: 'binomialBox',
    teaching: {
      prerequisite: "A rectangle with one side split into two parts has two areas. If both sides are split, there are four.",
      reasoning: "Multiply each term of the first binomial by each term of the second. The area grid shows four products. Signed algebra uses the same grid even when the terms do not describe lengths. With three terms in the second bracket, extend the grid to two rows and three columns so all six products are counted.",
      notation: "In \\((x+a)(x+b)\\), a and b are the signed constants. The two middle products are ax and bx, so they combine to \\((a+b)x\\).",
      conditions: "Valid for all real x, a and b. An area interpretation requires meaningful non-negative lengths.",
      misconception: "The middle terms are essential. \\(ab\\) only accounts for the corner product.",
      check: {
        prompt: "Expand \\((x-2)(x+5)\\). Which products create the x term?",
        solution: "\\(x^2+3x-10\\). The products \\(5x\\) and \\(-2x\\) combine."
      }
    },
    extensionExamples: [
      {
        levelTag: "Level 3",
        prompt: "Expand \\((2x-1)(x^2+3x-4)\\).",
        completionPrompt: "Finish the row for −1. Predict which terms will combine before revealing the next line.",
        steps: [
          {
            title: "Make one row per term in the first bracket",
            note: "The second bracket has three terms, so each row needs three products.",
            math: "(2x-1)(x^2+3x-4)=2x(x^2+3x-4)-1(x^2+3x-4)"
          },
          {
            title: "Count all six products",
            note: "A negative times a negative gives a positive final product.",
            math: "2x^3+6x^2-8x-x^2-3x+4"
          },
          {
            title: "Collect like powers",
            note: "Only matching powers can combine. Check at x=1, when both forms give zero.",
            math: "2x^3+5x^2-11x+4"
          }
        ],
        answer: "\\(2x^3+5x^2-11x+4\\)"
      }
    ],
    formulaCard: {
      title: 'Binomial product (FOIL / Area box)',
      primaryFormula: '(x + a)(x + b) = x^2 + (a + b)x + ab',
      chips: [
        { label: 'Middle coeff', tex: '\\text{sum: } a + b' },
        { label: 'Last term', tex: '\\text{product: } a \\times b' },
        { label: 'General', tex: '(ax + b)(cx + d) = acx^2 + (ad + bc)x + bd' },
      ],
      alignedDerivation: '\\begin{aligned} (2x - 3)(x + 4) &= 2x^2 + 8x - 3x - 12 \\\\ &= 2x^2 + 5x - 12 \\end{aligned}',
      trap: 'Every binomial × binomial starts with 4 products before collecting the middle two.',
    },
    examples: [
      {
        levelTag: 'Level 1',
        prompt: 'Expand and simplify \\((x + 4)(x + 3)\\).',
        steps: [
          { title: 'Multiply all 4 pairs', note: 'First, Outer, Inner, Last.', math: 'x^2 + 3x + 4x + 12' },
          { title: 'Combine middle terms', note: '\\(3x + 4x = 7x\\).', math: 'x^2 + 7x + 12' },
          { title: 'Quick check', note: 'Sum \\(4+3=7\\); product \\(4\\times3=12\\).', math: 'x^2 + 7x + 12' },
        ],
        answer: '\\(x^2 + 7x + 12\\)',
      },
      {
        levelTag: 'Level 2',
        prompt: 'Expand and simplify \\((2x - 5)(3x + 1)\\).',
        steps: [
          { title: 'First & Outer', note: '\\(2x(3x) = 6x^2\\) and \\(2x(1) = +2x\\).', math: '6x^2 + 2x' },
          { title: 'Inner & Last', note: '\\(-5(3x) = -15x\\) and \\(-5(1) = -5\\).', math: '-15x - 5' },
          { title: 'Collect middle terms', note: '\\(2x - 15x = -13x\\).', math: '6x^2 - 13x - 5' },
        ],
        answer: '\\(6x^2 - 13x - 5\\)',
      },
      {
        levelTag: 'Level 3',
        prompt: 'Simplify \\((x - 4)(x + 4) - (x - 2)(x + 5)\\).',
        steps: [
          { title: 'Expand first product', note: 'Middle terms cancel: \\(x^2 - 16\\).', math: '(x^2 - 16)' },
          { title: 'Expand second inside brackets', note: 'Keep brackets because of the minus sign!', math: '-(x^2 + 3x - 10)' },
          { title: 'Distribute minus & collect', note: '\\(x^2 - 16 - x^2 - 3x + 10\\).', math: '-3x - 6' },
        ],
        answer: '\\(-3x - 6\\)',
      },
    ],
    guided: {
      prompt: 'Expand and simplify \\((x - 6)(x + 2)\\).',
      hint: 'Sum of \\(-6\\) and \\(+2\\) is \\(-4\\); product is \\(-12\\).',
      solution: '\\(x^2 + 2x - 6x - 12 = x^2 - 4x - 12\\).',
    },
    independent: [
      { prompt: 'Expand \\((x - 5)(x - 3)\\).', solution: '\\(x^2 - 8x + 15\\).' },
      { prompt: 'Expand \\((3a + 2)(2a - 1)\\).', solution: '\\(6a^2 + a - 2\\).' },
      { prompt: 'Expand \\((x + 7)(x - 7)\\).', solution: '\\(x^2 - 49\\).' },
    ],
    application: {
      prompt: 'A photo of size \\(x\\) by \\(x\\) gets a border adding \\(4\\text{ cm}\\) to its width and \\(6\\text{ cm}\\) to its height. Express the border area alone.',
      solution: '\\((x + 4)(x + 6) - x^2 = (x^2 + 10x + 24) - x^2 = 10x + 24\\text{ cm}^2\\).',
    },
  },
  {
    id: 'T2-AE-07',
    subtopicId: 't2-expansion',
    group: 'Expanding products',
    skillCode: 'G9.ALG.EXPAND.BINOMIAL_SQUARE',
    aliasSkillCodes: ['G9.ALG.SQUARE.BINOMIAL'],
    title: 'Squaring a binomial',
    goal: 'Expand \\((a \\pm b)^2\\) accurately without ever dropping the middle \\(2ab\\) term.',
    hook: 'Why is \\((x + 3)^2\\) ALWAYS larger than \\(x^2 + 9\\) for positive \\(x\\)?',
    visualPrompt: 'Slide a to see the two missing middle rectangles that make up 2ax.',
    visual: 'binomialSquareTrap',
    teaching: {
      prerequisite: "A square with side \\(a+b\\) has two side lengths that can each be split at the same point.",
      reasoning: "The four regions have areas \\(a^2\\), ab, ab and \\(b^2\\) for positive lengths. Algebra gives the same four products for signed terms, so the middle contribution counts twice.",
      notation: "a and b are the two terms. \\(2ab\\) is the total cross-product. In \\((a-b)^2\\) both cross-products are negative.",
      conditions: "The identity squares a binomial. Check for two equal brackets before using it.",
      misconception: "In \\((a-b)^2\\) the final term is \\(+b^2\\), because the two negative factors multiply to a positive.",
      check: {
        prompt: "Expand \\((x-6)^2\\). Show where the middle term comes from.",
        solution: "\\(x^2-12x+36\\). Multiplying \\(x(-6)\\) and \\((-6)x\\) gives two terms of \\(-6x\\)."
      }
    },
    formulaCard: {
      title: 'Perfect-square trinomial',
      primaryFormula: '(a + b)^2 = a^2 + 2ab + b^2 \\qquad (a - b)^2 = a^2 - 2ab + b^2',
      chips: [
        { label: 'Step 1', tex: '\\text{Square first: } a^2' },
        { label: 'Step 2', tex: '\\text{Double product: } \\pm 2ab' },
        { label: 'Step 3', tex: '\\text{Square last: } +b^2' },
      ],
      alignedDerivation: '\\begin{aligned} (2x - 3)^2 &= (2x - 3)(2x - 3) \\\\ &= 4x^2 - 6x - 6x + 9 \\\\ &= 4x^2 - 12x + 9 \\end{aligned}',
      trap: 'Never write \\((x + 3)^2 = x^2 + 9\\)! Squaring a binomial ALWAYS creates 3 terms.',
    },
    examples: [
      {
        levelTag: 'Level 1',
        prompt: 'Expand \\((x + 5)^2\\).',
        steps: [
          { title: 'Write as two brackets', note: 'Squaring means multiplying by itself.', math: '(x + 5)(x + 5)' },
          { title: 'Use the pattern', note: 'First² \\(= x^2\\), double product \\(= 2(5x) = 10x\\), last² \\(= 25\\).', math: 'x^2 + 2(x)(5) + 5^2' },
          { title: 'Simplify', note: 'All three terms present.', math: 'x^2 + 10x + 25' },
        ],
        answer: '\\(x^2 + 10x + 25\\)',
      },
      {
        levelTag: 'Level 2',
        prompt: 'Expand \\((3x - 2)^2\\).',
        steps: [
          { title: 'Square the first term', note: '\\((3x)^2 = 9x^2\\), not \\(3x^2\\).', math: '(3x)^2 = 9x^2' },
          { title: 'Double the product', note: '\\(2(3x)(-2) = -12x\\).', math: '-12x' },
          { title: 'Square the last term', note: '\\((-2)^2 = +4\\) (always positive!).', math: '9x^2 - 12x + 4' },
        ],
        answer: '\\(9x^2 - 12x + 4\\)',
      },
      {
        levelTag: 'Level 3',
        prompt: 'Simplify \\(2(x - 3)^2 - (x + 1)^2\\).',
        steps: [
          { title: 'Expand both squares first', note: 'Powers come before multiplying by 2 or −1.', math: '2(x^2 - 6x + 9) - (x^2 + 2x + 1)' },
          { title: 'Distribute 2 and −1', note: 'Watch every sign in the second bracket.', math: '2x^2 - 12x + 18 - x^2 - 2x - 1' },
          { title: 'Collect like terms', note: 'Combine matching powers.', math: 'x^2 - 14x + 17' },
        ],
        answer: '\\(x^2 - 14x + 17\\)',
      },
    ],
    guided: {
      prompt: 'Expand \\((x - 4)^2\\).',
      hint: 'Double product is \\(2(x)(-4) = -8x\\), and \\((-4)^2 = +16\\).',
      solution: '\\(x^2 - 8x + 16\\).',
    },
    independent: [
      { prompt: 'Expand \\((a + 7)^2\\).', solution: '\\(a^2 + 14a + 49\\).' },
      { prompt: 'Expand \\((2m - 5)^2\\).', solution: '\\(4m^2 - 20m + 25\\).' },
      { prompt: 'Simplify \\((x + 2)^2 - (x - 2)^2\\).', solution: '\\((x^2 + 4x + 4) - (x^2 - 4x + 4) = 8x\\).' },
    ],
    application: {
      prompt: 'Compute \\(49^2\\) mentally using \\((50 - 1)^2\\) and show the three terms.',
      solution: '\\((50 - 1)^2 = 2500 - 100 + 1 = 2401\\).',
    },
  },
  {
    id: 'T2-AE-08',
    subtopicId: 't2-common-factors',
    group: 'Factorisation',
    skillCode: 'G9.ALG.FACTOR.COMMON',
    title: 'Common factor (HCF) factorisation',
    goal: 'Pull out the highest common numeric and variable factor, then check by expanding.',
    hook: 'Factorising is expansion in reverse—what is the FIRST check for every expression?',
    visualPrompt: 'Inspect how the HCF divides cleanly out of every term.',
    visual: 'commonFactor',
    teaching: {
      prerequisite: "A rectangle made of strips with the same width can be rebuilt as one rectangle.",
      reasoning: "Factorising reverses distribution. Take out the factor shared by every term. When four terms have no shared factor, look for groups that produce matching brackets. For example, \\(xz+2x+3z+6=x(z+2)+3(z+2)=(x+3)(z+2)\\). The repeated bracket becomes the common factor.",
      notation: "In \\(ab+ac=a(b+c)\\), a is shared, and b and c are what remain after factoring. They can contain numbers and variables.",
      conditions: "Use a factor of every term. For complete factorisation, continue while a common factor or another valid pattern remains.",
      misconception: "Taking out a factor does not remove a term. A term equal to the factor contributes 1 inside the bracket.",
      check: {
        prompt: "Factorise \\(8x^3-12x^2\\) completely using the greatest common monomial factor. Check by expanding.",
        solution: "\\(4x^2(2x-3)\\). Distributing \\(4x^2\\) gives the original terms."
      }
    },
    extensionExamples: [
      {
        levelTag: "Level 3",
        prompt: "Factorise \\(3x^2+12x-2x-8\\) by grouping.",
        completionPrompt: "Factor the second group so its bracket matches the first. Which sign must go outside?",
        steps: [
          {
            title: "Group terms with a common factor",
            note: "The first pair shares 3x. Keep the negative signs together in the second group.",
            math: "3x(x+4)+(-2x-8)"
          },
          {
            title: "Make the brackets match",
            note: "Taking out −2 leaves two positive terms inside, giving the same bracket as before.",
            math: "3x(x+4)-2(x+4)"
          },
          {
            title: "Take the shared bracket out",
            note: "Distribution in reverse works on a bracket just as it does on a single letter.",
            math: "(3x-2)(x+4)"
          }
        ],
        answer: "I can expand \\((3x-2)(x+4)\\) to recover all four original terms."
      }
    ],
    formulaCard: {
      title: 'Step 1 of all factorising: HCF',
      primaryFormula: 'ab + ac = a(b + c)',
      chips: [
        { label: 'Numbers', tex: '\\text{HCF of coefficients}' },
        { label: 'Variables', tex: '\\text{lowest common power}' },
        { label: 'Sign switch', tex: '(b - a) = -(a - b)' },
      ],
      alignedDerivation: '\\begin{aligned} 6x^3 - 9x^2 + 3x &= 3x(2x^2 - 3x + 1) \\\\ \\text{Check: } 3x(2x^2 - 3x + 1) &= 6x^3 - 9x^2 + 3x \\;\\checkmark \\end{aligned}',
      trap: 'If an entire term IS the HCF, leave a \\(1\\) inside the bracket—never vanish the term.',
    },
    examples: [
      {
        levelTag: 'Level 1',
        prompt: 'Factorise \\(8x + 12\\).',
        steps: [
          { title: 'Find HCF of 8 and 12', note: 'Largest shared factor is \\(4\\).', math: '\\text{HCF} = 4' },
          { title: 'Divide each term by 4', note: '\\(8x\\div4 = 2x\\) and \\(12\\div4 = 3\\).', math: '4(2x + 3)' },
          { title: 'Check by expanding', note: '\\(4(2x) + 4(3) = 8x + 12\\).', math: '4(2x + 3)' },
        ],
        answer: '\\(4(2x + 3)\\)',
      },
      {
        levelTag: 'Level 2',
        prompt: 'Factorise \\(6a^3b - 9a^2b^2 + 3a^2b\\).',
        steps: [
          { title: 'Find full HCF', note: 'HCF of 6, 9, 3 is \\(3\\); lowest powers are \\(a^2\\) and \\(b\\).', math: '\\text{HCF} = 3a^2b' },
          { title: 'Divide each term', note: 'Last term \\(3a^2b \\div 3a^2b = 1\\).', math: '3a^2b(2a - 3b + 1)' },
          { title: 'Check term count', note: '3 original terms → 3 terms inside bracket.', math: '3a^2b(2a - 3b + 1)' },
        ],
        answer: '\\(3a^2b(2a - 3b + 1)\\)',
      },
      {
        levelTag: 'Level 3',
        prompt: 'Factorise \\(x(a - 3) + 2(3 - a)\\).',
        steps: [
          { title: 'Spot reversed bracket', note: '\\((3 - a) = -(a - 3)\\).', math: 'x(a - 3) - 2(a - 3)' },
          { title: 'Pull out common bracket', note: 'The entire bracket \\((a - 3)\\) is the HCF.', math: '(a - 3)(x - 2)' },
          { title: 'Verify signs', note: '\\(-2(a - 3) = -2a + 6 = 2(3 - a)\\).', math: '(a - 3)(x - 2)' },
        ],
        answer: '\\((a - 3)(x - 2)\\)',
      },
    ],
    guided: {
      prompt: 'Factorise \\(10x^2 - 5x\\).',
      hint: 'HCF is \\(5x\\). Remember \\(-5x \\div 5x = -1\\).',
      solution: '\\(5x(2x - 1)\\).',
    },
    independent: [
      { prompt: 'Factorise \\(14p - 21q\\).', solution: '\\(7(2p - 3q)\\).' },
      { prompt: 'Factorise \\(4x^3 + 8x^2 - 4x\\).', solution: '\\(4x(x^2 + 2x - 1)\\).' },
      { prompt: 'Factorise \\(m(x - 1) - 3(1 - x)\\).', solution: '\\(m(x - 1) + 3(x - 1) = (x - 1)(m + 3)\\).' },
    ],
    application: {
      prompt: 'Show why \\(6n + 15\\) is ALWAYS divisible by \\(3\\) for every integer \\(n\\).',
      solution: 'Factorise: \\(6n + 15 = 3(2n + 5)\\). Since \\(2n + 5\\) is an integer, the expression is always a multiple of \\(3\\).',
    },
  },
  {
    id: 'T2-AE-09',
    subtopicId: 't2-trinomials',
    group: 'Factorisation',
    skillCode: 'G9.ALG.FACTOR.DOTS',
    title: 'Difference of two squares (DOTS)',
    goal: 'Recognise and factorise \\(a^2 - b^2\\), always removing any HCF first.',
    hook: 'Why does \\(x^2 - 16\\) factorise cleanly, while \\(x^2 + 16\\) does NOT?',
    visualPrompt: 'Choose an expression to test whether it is a valid Difference of Two Squares.',
    visual: 'dotsVisual',
    instruction: {
      discover: [
        {
          kind: 'concept', title: 'Find the area left over',
          body: 'Cut a square of side 3 cm from the corner of a square of side 8 cm. The leftover L-shape has the same area as a rectangle that is 5 cm by 11 cm. Cut the L along the edge of the missing square to get an 8-by-5 piece and a 3-by-5 piece. Put them end to end along the shared 5 cm side. This is how a subtraction of square areas can become one multiplication.',
        },
        {
          kind: 'prerequisite',
          prompt: 'Find the areas of the two squares. What do you get when you subtract the smaller area from the larger one?',
          explanation: 'The squares have areas 64 cm² and 9 cm² because area is side times side. The leftover area is 55 cm², the same as \\(5\\times11\\).',
        },
        {
          kind: 'notation', title: 'Name the structure',
          entries: [
            { term: 'Difference', meaning: 'The result of a subtraction.' },
            { term: 'Square', meaning: 'A quantity multiplied by itself. For example, \\(9x^2=(3x)^2\\).' },
            { term: 'Factorise', meaning: 'Rewrite an expression as a product with the same value.' },
          ],
        },
        {
          kind: 'illustration',
          prompt: 'For each expression, predict whether it has two squared terms with a minus between them. Select it to check your prediction.',
        },
        {
          kind: 'formula',
          symbols: [
            { term: '\\(a, b\\)', meaning: 'The quantities being squared, such as \\(x\\) and 4 in \\(x^2-16\\).' },
            { term: '\\(a^2-b^2\\)', meaning: 'Subtract the second square from the first.' },
            { term: '\\((a-b)(a+b)\\)', meaning: 'Multiply the difference of the two quantities by their sum. The opposite signs make the two middle products cancel.' },
          ],
          conditions: 'The identity holds for real numbers. Look for two squared terms separated by subtraction, and take out any common factor first when asked to factorise completely.',
          units: 'If the quantities are lengths in centimetres, the product and both squared terms are areas in square centimetres.',
        },
        {
          kind: 'misconception', title: 'Two ways the pattern can look similar',
          example: '\\(x^2-16\\) fits because it is \\(x^2-4^2\\). A plus between the squares, as in \\(x^2+16\\), does not fit this identity.',
          counterexample: '\\((x-4)^2\\) is a square of a difference. Its two middle products add to \\(-8x\\), so it does not give \\(x^2-16\\).',
        },
      ],
      practiceFocus: 'Check the sign and identify what is being squared before writing the brackets. Multiply your factors back to check them.',
      apply: {
        title: 'Compare two picture frames',
        scenario: 'A school exhibition uses square frames. One has an outside side length of 28 cm and a square opening of side length 22 cm. A second has an outside side length of 30 cm and an opening of side length 24 cm.',
        tasks: [
          'Find the area of material in each frame without squaring the side lengths separately. Explain which lengths you added and subtracted.',
          'Which frame uses more material? By how many square centimetres?',
          'Explain to a classmate why the same difference between side lengths can give different frame areas.',
        ],
        reasoning: [
          'The first frame uses \\((28-22)(28+22)=6\\times50=300\\) cm². The second uses \\((30-24)(30+24)=6\\times54=324\\) cm².',
          'The second is larger by \\(324-300=24\\) cm².',
          'The difference of the sides stays 6 cm, but the sum increases by 4 cm. The area increases by \\(6\\times4\\) cm².',
        ],
      },
      summary: [
        'Check for two squares and a minus between them.',
        'Take out a common factor first when factorising completely.',
        'Multiply the factors to check that the middle terms cancel and the original terms remain.',
      ],
    },
    formulaCard: {
      title: 'Difference of two squares',
      primaryFormula: 'a^2 - b^2 = (a - b)(a + b)',
      chips: [
        { label: 'Two terms', tex: '\\text{both perfect squares}' },
        { label: 'Minus between', tex: 'a^2 + b^2 \\text{ is a sum}' },
        { label: 'HCF first!', tex: '2x^2 - 18 = 2(x - 3)(x + 3)' },
      ],
      alignedDerivation: '\\begin{aligned} 3x^2 - 27 &= 3(x^2 - 9) \\\\ &= 3(x - 3)(x + 3) \\end{aligned}',
      trap: 'Always check for a common factor first—e.g. \\(2x^2 - 8\\) hides \\(2(x^2 - 4)\\)!',
    },
    examples: [
      {
        levelTag: 'Level 1',
        prompt: 'Factorise \\(x^2 - 49\\).',
        steps: [
          { title: 'Identify squares', note: '\\(x^2 = (x)^2\\) and \\(49 = 7^2\\).', math: 'x^2 - 7^2' },
          { title: 'Write conjugate pair', note: 'One minus bracket, one plus bracket.', math: '(x - 7)(x + 7)' },
          { title: 'Check middle term', note: '\\(+7x - 7x = 0\\).', math: '(x - 7)(x + 7)' },
        ],
        answer: '\\((x - 7)(x + 7)\\)',
      },
      {
        completionPrompt: 'The squares have been identified for you. Write the two brackets and explain what will happen to the middle products when you multiply them.',
        levelTag: 'Level 2',
        prompt: 'Factorise \\(9a^2 - 16b^2\\).',
        steps: [
          { title: 'Rewrite each term as a square', note: 'Writing the terms as squares lets us see the two quantities for the brackets.', math: '(3a)^2 - (4b)^2' },
          { title: 'Write the sum and difference', note: 'The signs are opposite so the two products containing both letters will cancel.', math: '(3a - 4b)(3a + 4b)' },
          { title: 'Verify', note: 'Multiplying back checks the signs and shows explicitly why there is no middle term.', math: '9a^2 + 12ab - 12ab - 16b^2 = 9a^2 - 16b^2' },
        ],
        answer: '\\((3a - 4b)(3a + 4b)\\)',
      },
      {
        levelTag: 'Level 3',
        prompt: 'Factorise completely: \\(2x^4 - 32\\).',
        steps: [
          { title: 'Pull out HCF 2', note: 'Reveals \\(x^4 - 16\\).', math: '2(x^4 - 16)' },
          { title: 'Apply DOTS once', note: '\\((x^2)^2 - 4^2\\).', math: '2(x^2 - 4)(x^2 + 4)' },
          { title: 'Factorise \\(x^2 - 4\\) again!', note: '\\(x^2 + 4\\) stops, but \\(x^2 - 4\\) splits further.', math: '2(x - 2)(x + 2)(x^2 + 4)' },
        ],
        answer: '\\(2(x - 2)(x + 2)(x^2 + 4)\\)',
      },
    ],
    guided: {
      prompt: 'Factorise \\(5x^2 - 20\\) completely.',
      hint: 'Take out the HCF \\(5\\) first to reveal \\(x^2 - 4\\).',
      solution: '\\(5(x^2 - 4) = 5(x - 2)(x + 2)\\).',
    },
    independent: [
      { prompt: 'Factorise \\(25 - y^2\\).', solution: '\\((5 - y)(5 + y)\\).' },
      { prompt: 'Factorise \\(4m^2 - 1\\).', solution: '\\((2m - 1)(2m + 1)\\).' },
      { prompt: 'Factorise \\(3p^2 - 75q^2\\).', solution: '\\(3(p - 5q)(p + 5q)\\).' },
    ],
    application: {
      prompt: 'Compute \\(103^2 - 97^2\\) without a calculator using DOTS.',
      solution: '\\((103 - 97)(103 + 97) = 6 \\times 200 = 1200\\).',
    },
  },
  {
    id: 'T2-AE-10',
    subtopicId: 't2-trinomials',
    group: 'Factorisation',
    skillCode: 'G9.ALG.FACTOR.TRINOMIAL',
    title: 'Factorising quadratic trinomials',
    goal: 'Factorise \\(x^2 + bx + c\\) by finding two integers with sum \\(b\\) and product \\(c\\).',
    hook: 'Which two numbers multiply to \\(-12\\) and add to \\(-1\\)?',
    visualPrompt: 'Pick a trinomial and test factor pairs to match both product c and sum b.',
    visual: 'trinomialPairs',
    teaching: {
      prerequisite: "Expanding \\((x+p)(x+q)\\) gives four products. Collect the two that have one x.",
      reasoning: "The product of the constants becomes the constant term. Their sum becomes the coefficient of x. Factoring recovers the pair that satisfies both conditions.",
      notation: "p and q are the signed constants in the brackets. \\(p+q\\) is the middle coefficient and pq is the final term.",
      conditions: "This shortcut is for a monic quadratic, with coefficient 1 on \\(x^2\\). Some quadratics have no integer pair.",
      misconception: "A pair with the right product can have the wrong sum. For product −12, 2 and −6 give sum −4, while −2 and 6 give 4.",
      check: {
        prompt: "Factorise \\(x^2+x-20\\). Explain the signs.",
        solution: "\\((x+5)(x-4)\\). The product is −20 so the signs differ, and the positive one is larger to make the sum 1."
      }
    },
    extensionExamples: [
      {
        levelTag: "Level 3",
        prompt: "Factorise \\(6x^2+x-12\\) as an extension.",
        completionPrompt: "Use 9 and −8 to split the middle term. Try grouping before you reveal the next step.",
        steps: [
          {
            title: "Plan a split that will group",
            note: "Multiply the leading coefficient by the constant to find the required product. The two pieces must still add to the original middle coefficient.",
            math: "6(-12)=-72,\\quad 9+(-8)=1"
          },
          {
            title: "Split the middle term, then factor groups",
            note: "The first group has a common factor of 3x. Use −4 in the second group so the brackets match.",
            math: "6x^2+9x-8x-12=3x(2x+3)-4(2x+3)"
          },
          {
            title: "Factor the shared bracket",
            note: "Expand to check the leading term, both middle products and the negative constant.",
            math: "(3x-4)(2x+3)"
          }
        ],
        answer: "\\((3x-4)(2x+3)\\)"
      }
    ],
    formulaCard: {
      title: 'Sum-product factorisation',
      primaryFormula: 'x^2 + (p + q)x + pq = (x + p)(x + q)',
      chips: [
        { label: 'If c > 0', tex: 'p, q \\text{ have same sign as } b' },
        { label: 'If c < 0', tex: 'p, q \\text{ have opposite signs}' },
        { label: 'HCF first!', tex: '2x^2 - 2x - 12 = 2(x - 3)(x + 2)' },
      ],
      alignedDerivation: '\\begin{aligned} x^2 - x - 12 &: \\quad p \\times q = -12,\\; p + q = -1 \\\\ &\\quad p = -4,\\; q = +3 \\\\ &= (x - 4)(x + 3) \\end{aligned}',
      trap: 'Check the sign of \\(c\\) first: positive \\(c\\) means SAME signs; negative \\(c\\) means OPPOSITE signs.',
    },
    examples: [
      {
        levelTag: 'Level 1',
        prompt: 'Factorise \\(x^2 + 7x + 10\\).',
        steps: [
          { title: 'Set target', note: 'Need product \\(+10\\) and sum \\(+7\\).', math: 'pq = 10,\\quad p + q = 7' },
          { title: 'Test factor pairs of 10', note: '\\(2 \\times 5 = 10\\) and \\(2 + 5 = 7\\).', math: 'p = 2,\\; q = 5' },
          { title: 'Write factors', note: 'Check by FOIL.', math: '(x + 2)(x + 5)' },
        ],
        answer: '\\((x + 2)(x + 5)\\)',
      },
      {
        levelTag: 'Level 2',
        prompt: 'Factorise \\(x^2 - 5x - 14\\).',
        steps: [
          { title: 'Check signs', note: '\\(c = -14 < 0\\): opposite signs, larger magnitude negative.', math: 'pq = -14,\\quad p + q = -5' },
          { title: 'Find pair', note: '\\(-7 \\times 2 = -14\\) and \\(-7 + 2 = -5\\).', math: 'p = -7,\\; q = +2' },
          { title: 'Write factors', note: 'Verify middle term \\(2x - 7x = -5x\\).', math: '(x - 7)(x + 2)' },
        ],
        answer: '\\((x - 7)(x + 2)\\)',
      },
      {
        levelTag: 'Level 3',
        prompt: 'Factorise completely: \\(3x^2 - 18x + 24\\).',
        steps: [
          { title: 'Pull out HCF 3', note: 'Makes leading coefficient 1.', math: '3(x^2 - 6x + 8)' },
          { title: 'Find pair for −6 and +8', note: 'Same negative sign: \\(-2\\) and \\(-4\\).', math: '(-2)(-4) = 8,\\; -2 - 4 = -6' },
          { title: 'Write full factorisation', note: 'Keep the factor 3 in front!', math: '3(x - 2)(x - 4)' },
        ],
        answer: '\\(3(x - 2)(x - 4)\\)',
      },
    ],
    guided: {
      prompt: 'Factorise \\(x^2 + 2x - 15\\).',
      hint: 'Find two factors of \\(-15\\) that add to \\(+2\\).',
      solution: '\\((x + 5)(x - 3)\\).',
    },
    independent: [
      { prompt: 'Factorise \\(x^2 - 9x + 20\\).', solution: '\\((x - 4)(x - 5)\\).' },
      { prompt: 'Factorise \\(x^2 - 3x - 18\\).', solution: '\\((x - 6)(x + 3)\\).' },
      { prompt: 'Factorise \\(2a^2 + 10a + 12\\).', solution: '\\(2(a^2 + 5a + 6) = 2(a + 2)(a + 3)\\).' },
    ],
    application: {
      prompt: 'A rectangular mural has area \\(x^2 + 5x - 24\\text{ m}^2\\). Find expressions for its length and width.',
      solution: '\\(x^2 + 5x - 24 = (x + 8)(x - 3)\\), so dimensions are \\((x + 8)\\text{ m}\\) by \\((x - 3)\\text{ m}\\) (for \\(x > 3\\)).',
    },
  },
  {
    id: 'T2-AE-11',
    subtopicId: 't2-fractions',
    group: 'Algebraic fractions',
    skillCode: 'G9.ALG.FRACTIONS.SIMPLIFY',
    title: 'Simplifying algebraic fractions',
    goal: 'Factorise numerator and denominator completely before cancelling shared factors, and state domain restrictions.',
    hook: 'Why can you cancel factors in \\(\\dfrac{(x-3)(x+3)}{x-3}\\), yet never cancel \\(x\\) in \\(\\dfrac{x+3}{x}\\)?',
    visualPrompt: 'Toggle valid vs illegal cancellation to see why numbers expose bad cancelling instantly.',
    visual: 'fractionGuard',
    teaching: {
      prerequisite: "In \\(15/20\\), dividing top and bottom by the same non-zero factor leaves the value unchanged.",
      reasoning: "A common factor divided by itself is 1. Factoring the complete numerator and denominator exposes those factors. This explains why a cancelled factor still carries a restriction from the original denominator.",
      notation: "A and B are the remaining factors. C is a shared factor. The original denominator is BC.",
      conditions: "Exclude all values making B or C zero before cancelling. A simplified expression can look defined where the original was not.",
      misconception: "Cancel factors, such as x in \\(x(x+1)/(3x)\\). You cannot cancel a term from \\(x/(x+1)\\).",
      check: {
        prompt: "Simplify \\((x^2-9)/(x-3)\\) and explain what happens at x=3.",
        solution: "\\(x+3\\), with \\(x\\ne3\\). The original denominator is zero at 3 even though the shorter expression has a value there."
      }
    },
    formulaCard: {
      title: 'Factor before you cancel',
      primaryFormula: '\\dfrac{A \\cdot C}{B \\cdot C} = \\dfrac{A}{B} \\qquad (B \\neq 0,\\; C \\neq 0)',
      chips: [
        { label: 'Legal', tex: '\\text{Cancel multiplied factors}' },
        { label: 'Illegal', tex: '\\dfrac{x + 3}{x} \\neq 3' },
        { label: 'Restriction', tex: '\\text{Denominator} \\neq 0' },
      ],
      alignedDerivation: '\\begin{aligned} \\dfrac{x^2 - 9}{x^2 + x - 6} &= \\dfrac{(x - 3)(x + 3)}{(x + 3)(x - 2)} \\\\ &= \\dfrac{x - 3}{x - 2} \\quad (x \\neq -3,\\; x \\neq 2) \\end{aligned}',
      trap: 'Never cancel across a \\(+\\) or \\(-\\) sign! Factorise both top and bottom first.',
    },
    examples: [
      {
        levelTag: 'Level 1',
        prompt: 'Simplify \\(\\dfrac{3x + 6}{3}\\) and state any restriction.',
        steps: [
          { title: 'Factorise numerator', note: 'Pull out HCF \\(3\\).', math: '\\dfrac{3(x + 2)}{3}' },
          { title: 'Cancel shared factor 3', note: 'Both top and bottom are multiplied by 3.', math: 'x + 2' },
          { title: 'Check denominator', note: 'Denominator is constant 3 (never zero).', math: 'x + 2' },
        ],
        answer: '\\(x + 2\\)',
      },
      {
        levelTag: 'Level 2',
        prompt: 'Simplify \\(\\dfrac{x^2 - 16}{2x - 8}\\) (\\(x \\neq 4\\)).',
        steps: [
          { title: 'Factorise numerator (DOTS)', note: '\\(x^2 - 16 = (x - 4)(x + 4)\\).', math: '\\dfrac{(x - 4)(x + 4)}{2x - 8}' },
          { title: 'Factorise denominator (HCF)', note: '\\(2x - 8 = 2(x - 4)\\).', math: '\\dfrac{(x - 4)(x + 4)}{2(x - 4)}' },
          { title: 'Cancel (x − 4)', note: 'Valid for \\(x \\neq 4\\).', math: '\\dfrac{x + 4}{2}' },
        ],
        answer: '\\(\\dfrac{x + 4}{2}\\) (\\(x \\neq 4\\))',
      },
      {
        levelTag: 'Level 3',
        prompt: 'Simplify \\(\\dfrac{x^2 - 5x + 6}{9 - x^2}\\) and state excluded values.',
        steps: [
          { title: 'Factorise both', note: 'Numerator trinomial; denominator DOTS.', math: '\\dfrac{(x - 3)(x - 2)}{(3 - x)(3 + x)}' },
          { title: 'Use sign switch', note: '\\((3 - x) = -(x - 3)\\).', math: '\\dfrac{(x - 3)(x - 2)}{-(x - 3)(3 + x)}' },
          { title: 'Cancel & state restrictions', note: 'Denominator zero at \\(x = \\pm 3\\).', math: '-\\dfrac{x - 2}{x + 3} \\; (x \\neq \\pm 3)' },
        ],
        answer: '\\(-\\dfrac{x - 2}{x + 3}\\) (\\(x \\neq 3, x \\neq -3\\))',
      },
    ],
    guided: {
      prompt: 'Simplify \\(\\dfrac{x^2 - 4}{x + 2}\\) (\\(x \\neq -2\\)).',
      hint: 'Factorise \\(x^2 - 4\\) using DOTS first.',
      solution: '\\(\\dfrac{(x - 2)(x + 2)}{x + 2} = x - 2\\) (\\(x \\neq -2\\)).',
    },
    independent: [
      { prompt: 'Simplify \\(\\dfrac{4x - 12}{6x - 18}\\) (\\(x \\neq 3\\)).', solution: '\\(\\dfrac{4(x - 3)}{6(x - 3)} = \\dfrac{2}{3}\\).' },
      { prompt: 'Simplify \\(\\dfrac{x^2 + 5x + 6}{x^2 - 9}\\) (\\(x \\neq \\pm 3\\)).', solution: '\\(\\dfrac{(x + 2)(x + 3)}{(x - 3)(x + 3)} = \\dfrac{x + 2}{x - 3}\\).' },
      { prompt: 'State the excluded value(s) of \\(x\\) in \\(\\dfrac{x + 1}{x^2 - 25}\\).', solution: '\\(x \\neq 5\\) and \\(x \\neq -5\\).' },
    ],
    application: {
      prompt: 'A student writes \\(\\dfrac{x^2 + 5}{x + 5} = x\\). Substitute \\(x = 1\\) to disprove this and explain the rule broken.',
      solution: 'At \\(x = 1\\): \\(\\dfrac{1 + 5}{1 + 5} = 1\\) happens to match! Try \\(x = 2\\): \\(\\dfrac{9}{7} \\neq 2\\). Terms added with \\(+\\) cannot be cancelled—only multiplied factors.',
    },
  },
];
