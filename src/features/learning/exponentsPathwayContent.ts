import type { FormulaPathwaySection } from './FormulaPathway';

export type ExponentVisualKind = 'exponentGrowth' | 'exponentLaws' | 'negativeLadder' | 'scientificNotation';
export type ExponentSection = FormulaPathwaySection<ExponentVisualKind>;

export const EXPONENTS_TOPIC = 'EXPONENTS' as const;

export const EXPONENTS_SECTIONS: readonly ExponentSection[] = [
  {
    id: 'T1-EXP-01',
    subtopicId: 't1-exponential-form',
    group: 'Exponential form & laws',
    skillCode: 'G9-EXP-LAWS-EXTENDED',
    title: 'Exponential form',
    goal: 'Identify the base and exponent, expand powers, and compare exponential growth to multiplication.',
    hook: 'Why does \\(2^5\\) grow so much faster than \\(2 \\times 5\\)?',
    visualPrompt: 'Move the base and exponent sliders to compare repeated multiplication against simple scaling.',
    visual: 'exponentGrowth',
    teaching: {
      prerequisite: "In \\(3\\times3\\times3\\), count the factors and identify the number that repeats.",
      reasoning: "A power abbreviates repeated multiplication. Three trays with three rows of three cups hold \\(3^3=27\\) cups. Another layer in the multiplication would multiply the count by three.",
      notation: "In \\(a^n\\), a is the base and n is the exponent. For a positive whole-number exponent, n counts repeated factors.",
      conditions: "Repeated factors explain positive whole-number exponents. Zero and negative exponents need the extended rules in the next lessons.",
      misconception: "\\(4^3\\) equals 64. \\(4\\times3=12\\) is three copies under addition.",
      check: {
        prompt: "Compare \\(5^2\\) and \\(2^5\\) using expanded products.",
        solution: "They give 25 and 32 respectively. Swapping the base and exponent changes the product."
      }
    },
    formulaCard: {
      title: 'Base & exponent',
      primaryFormula: 'a^n = \\underbrace{a \\times a \\times \\cdots \\times a}_{n\\text{ factors}}',
      chips: [
        { label: 'Base', tex: 'a \\text{ (repeated factor)}' },
        { label: 'Exponent', tex: 'n \\text{ (count)}' },
        { label: 'First power', tex: 'a^1 = a' },
      ],
      alignedDerivation: '\\begin{aligned} 3^4 &= 3 \\times 3 \\times 3 \\times 3 \\\\ &= 9 \\times 9 \\\\ &= 81 \\end{aligned}',
      trap: 'Never multiply base by exponent: \\(3^4 = 81\\), not \\(3 \\times 4 = 12\\).',
    },
    examples: [
      {
        levelTag: 'Level 1',
        prompt: 'Write \\(5 \\times 5 \\times 5 \\times 5\\) in exponential form and evaluate.',
        steps: [
          { title: 'Identify the base', note: 'The repeated factor is \\(5\\).', math: '\\text{base} = 5' },
          { title: 'Count the factors', note: 'Four factors give exponent \\(4\\).', math: '5^4' },
          { title: 'Multiply out', note: '\\(25 \\times 25 = 625\\).', math: '5^4 = 625' },
        ],
        answer: '\\(5^4 = 625\\)',
      },
      {
        levelTag: 'Level 2',
        prompt: 'Compare \\(2^6\\) and \\(6^2\\) without guessing.',
        steps: [
          { title: 'Expand \\(2^6\\)', note: 'Multiply six twos together.', math: '2^6 = 2 \\times 2 \\times 2 \\times 2 \\times 2 \\times 2 = 64' },
          { title: 'Expand \\(6^2\\)', note: 'Multiply two sixes together.', math: '6^2 = 6 \\times 6 = 36' },
          { title: 'Compare', note: 'Exponents are not commutative.', math: '2^6 > 6^2' },
        ],
        answer: '\\(2^6 = 64\\) is larger than \\(6^2 = 36\\).',
      },
      {
        levelTag: 'Level 3',
        prompt: 'Write \\(72\\) as a product of prime powers.',
        steps: [
          { title: 'Split into factors', note: 'Start with \\(8 \\times 9\\).', math: '72 = 8 \\times 9' },
          { title: 'Write each as primes', note: '\\(8 = 2^3\\) and \\(9 = 3^2\\).', math: '72 = (2 \\times 2 \\times 2) \\times (3 \\times 3)' },
          { title: 'Write in power form', note: 'Group identical prime bases.', math: '72 = 2^3 \\times 3^2' },
        ],
        answer: '\\(2^3 \\times 3^2\\)',
      },
    ],
    guided: {
      prompt: 'Evaluate \\(4^3\\) and state its base and exponent.',
      hint: 'Multiply \\(4 \\times 4 \\times 4\\), not \\(4 \\times 3\\).',
      solution: 'Base \\(4\\), exponent \\(3\\); \\(4^3 = 4 \\times 4 \\times 4 = 64\\).',
    },
    independent: [
      { prompt: 'Write \\(a \\times a \\times a \\times b \\times b\\) in exponential form.', solution: '\\(a^3b^2\\).' },
      { prompt: 'Evaluate \\(2^4 + 3^3\\).', solution: '\\(16 + 27 = 43\\).' },
      { prompt: 'Write \\(108\\) as a product of prime powers.', solution: '\\(108 = 4 \\times 27 = 2^2 \\times 3^3\\).' },
    ],
    application: {
      prompt: 'A study message is forwarded to 3 learners in Round 1; each forwards it to 3 new learners every round. How many receive it in Round 5?',
      solution: 'Each round multiplies by 3: \\(3^5 = 243\\) learners in Round 5.',
    },
  },
  {
    id: 'T1-EXP-02',
    subtopicId: 't1-exponent-laws',
    group: 'Exponential form & laws',
    skillCode: 'G9-EXP-LAWS-EXTENDED',
    title: 'Exponent laws',
    goal: 'Simplify products, quotients, and powers of powers using common bases.',
    hook: 'When you multiply \\(a^3 \\times a^4\\), why do you add the exponents instead of multiplying them?',
    visualPrompt: 'Switch laws and move the sliders to see how expanded factors collapse.',
    visual: 'exponentLaws',
    teaching: {
      prerequisite: "Expand \\(a^3\\) and \\(a^2\\) and count the a factors.",
      reasoning: "Multiplying joins the lists of factors. Dividing cancels matching non-zero factors. A power of a power repeats a whole group.",
      notation: "In \\(a^m\\) and \\(a^n\\), a is the shared base and m and n are exponents. The resulting exponent counts factors joined or left after cancellation.",
      conditions: "Division requires \\(a\\ne0\\). The addition and subtraction rules require matching bases and a product or quotient.",
      misconception: "The product rule does not apply to a sum. \\(2^2+2^3=12\\).",
      check: {
        prompt: "Show why \\(b^5\\div b^3=b^2\\) and why \\(b=0\\) is excluded.",
        solution: "Cancel three matching factors, leaving two. At \\(b=0\\) the original denominator is zero."
      }
    },
    formulaCard: {
      title: 'The four core laws',
      primaryFormula: 'a^m \\times a^n = a^{m+n} \\qquad \\dfrac{a^m}{a^n} = a^{m-n}',
      chips: [
        { label: 'Power of power', tex: '(a^m)^n = a^{mn}' },
        { label: 'Product power', tex: '(ab)^n = a^n b^n' },
        { label: 'Quotient power', tex: '\\left(\\dfrac{a}{b}\\right)^n = \\dfrac{a^n}{b^n}' },
      ],
      alignedDerivation: '\\begin{aligned} \\dfrac{(2x^3)^2 \\times x^4}{4x^5} &= \\dfrac{4x^6 \\times x^4}{4x^5} \\\\ &= \\dfrac{4x^{10}}{4x^5} \\\\ &= x^5 \\end{aligned}',
      trap: 'Keep the base unchanged: \\(2^3 \\times 2^4 = 2^7\\), never \\(4^7\\).',
    },
    examples: [
      {
        levelTag: 'Level 1',
        prompt: 'Simplify \\(x^5 \\times x^2 \\div x^3\\) (\\(x \\neq 0\\)).',
        steps: [
          { title: 'Multiply first', note: 'Same base: add exponents \\(5 + 2\\).', math: 'x^{5+2} \\div x^3 = x^7 \\div x^3' },
          { title: 'Divide powers', note: 'Same base: subtract exponents \\(7 - 3\\).', math: 'x^{7-3}' },
          { title: 'Write final power', note: 'Single simplified base.', math: 'x^4' },
        ],
        answer: '\\(x^4\\)',
      },
      {
        levelTag: 'Level 2',
        prompt: 'Simplify \\((3a^2b)^3\\).',
        steps: [
          { title: 'Apply cube to every factor', note: 'Do not forget the coefficient \\(3\\).', math: '3^3 \\cdot (a^2)^3 \\cdot b^3' },
          { title: 'Multiply power-of-power exponents', note: '\\(3^3 = 27\\) and \\(2 \\times 3 = 6\\).', math: '27 \\cdot a^6 \\cdot b^3' },
          { title: 'Write cleanly', note: 'Combine into one term.', math: '27a^6b^3' },
        ],
        answer: '\\(27a^6b^3\\)',
      },
      {
        levelTag: 'Level 3',
        prompt: 'Simplify \\(\\dfrac{2^4 \\times 8^2}{4^3}\\) into a single power of 2.',
        steps: [
          { title: 'Convert to base 2', note: 'Use \\(8 = 2^3\\) and \\(4 = 2^2\\).', math: '\\dfrac{2^4 \\times (2^3)^2}{(2^2)^3}' },
          { title: 'Apply power-of-power', note: 'Multiply exponents inside brackets.', math: '\\dfrac{2^4 \\times 2^6}{2^6}' },
          { title: 'Simplify', note: 'Cancel \\(2^6\\) or subtract \\(10 - 6\\).', math: '2^{10-6} = 2^4 = 16' },
        ],
        answer: '\\(2^4 = 16\\)',
      },
    ],
    guided: {
      prompt: 'Simplify \\((2x^3)^2\\).',
      hint: 'Square both the coefficient \\(2\\) and the variable power \\(x^3\\).',
      solution: '\\(2^2 \\times x^{3 \\times 2} = 4x^6\\).',
    },
    independent: [
      { prompt: 'Simplify \\(m^4 \\times m^3\\).', solution: '\\(m^{4+3} = m^7\\).' },
      { prompt: 'Simplify \\(\\dfrac{12p^7}{4p^2}\\) (\\(p \\neq 0\\)).', solution: '\\(3p^{7-2} = 3p^5\\).' },
      { prompt: 'Simplify \\((xy^2)^4 \\div (x^2y^3)\\) (\\(x, y \\neq 0\\)).', solution: '\\(\\dfrac{x^4y^8}{x^2y^3} = x^2y^5\\).' },
    ],
    application: {
      prompt: 'A square solar panel has side length \\(3x^2\\text{ cm}\\). Express its area and compare it to 3 panels of area \\(3x^4\\text{ cm}^2\\).',
      solution: 'Area is \\((3x^2)^2 = 9x^4\\text{ cm}^2\\). Three panels of \\(3x^4\\) also total \\(9x^4\\text{ cm}^2\\), so they are equal.',
    },
  },
  {
    id: 'T1-EXP-03',
    subtopicId: 't1-negative-powers',
    group: 'Zero & negative exponents',
    skillCode: 'G9-EXP-NEGATIVE-SCI',
    title: 'Zero and negative exponents',
    goal: 'Use \\(a^0 = 1\\) and rewrite negative exponents as positive-exponent reciprocals.',
    hook: 'Why is \\(2^{-3}\\) positive \\(\\frac{1}{8}\\), and never \\(-8\\)?',
    visualPrompt: 'Step down the division ladder and switch bases to see the reciprocal pattern.',
    visual: 'negativeLadder',
    instruction: {
      discover: [
        {
          kind: 'concept', title: 'Read the pattern backwards',
          body: 'Doubling takes 2 to 4 to 8. To go backwards, divide by 2 each time. The same pattern tells you how to describe a quantity that is repeatedly halved.',
        },
        {
          kind: 'prerequisite',
          prompt: 'Write \\(2^3\\) as repeated multiplication. Then divide the result by 2 twice.',
          explanation: '\\(2^3=2\\times2\\times2=8\\). Dividing by 2 takes you first to 4 and then to 2.',
        },
        {
          kind: 'illustration',
          prompt: 'Start at exponent 1 and move down one step at a time. Predict what happens at 0 and then at −1. Change the base and test whether the same pattern holds.',
        },
        {
          kind: 'notation', title: 'Name what you noticed',
          entries: [
            { term: 'Base', meaning: 'The number the power is built from. In \\(2^3\\), the base is 2.' },
            { term: 'Exponent', meaning: 'The small raised number. For a positive whole number exponent, it counts the repeated factors.' },
            { term: 'Reciprocal', meaning: 'The number you multiply by to get 1. The reciprocal of 4 is \\(\\frac{1}{4}\\).' },
          ],
        },
        {
          kind: 'formula',
          symbols: [
            { term: '\\(a\\)', meaning: 'The non-zero base.' },
            { term: '\\(n\\)', meaning: 'A positive whole number. The exponent \\(-n\\) counts how many steps you go below exponent 0.' },
            { term: '\\(1/a^n\\)', meaning: 'One divided by the positive-exponent power. This is the reciprocal of \\(a^n\\).' },
          ],
          conditions: 'Each backward step divides by the base. Zero is excluded because division by zero is undefined. For a fractional base both its numerator and denominator must be non-zero.',
        },
        {
          kind: 'misconception', title: 'Look at where the minus sign sits',
          example: '\\(2^{-2}=\\frac{1}{4}\\). The minus sign in the exponent tells you to take the reciprocal.',
          counterexample: '\\(-2^2=-4\\). Here the minus sign is outside the power, so it changes the sign of the result.',
        },
      ],
      practiceFocus: 'Look at which base the exponent belongs to. Check whether your answer should be a whole number or a fraction.',
      apply: {
        title: 'Compare two water samples',
        scenario: 'At each step, a school science club mixes its dye sample with an equal volume of plain water. This halves the dye concentration each time. One group repeats the step twice. Another repeats it four times.',
        tasks: [
          'Write each concentration as a power of 2 and then as a fraction of the original concentration.',
          'How many times as concentrated is the sample from the first group? Show how you compared the fractions.',
          'Explain to another learner what the negative exponent tells you about a dilution step.',
        ],
        reasoning: [
          'Two halvings give \\(2^{-2}=\\frac{1}{4}\\). Four halvings give \\(2^{-4}=\\frac{1}{16}\\). Both fractions are relative to the original concentration.',
          'The first sample is four times as concentrated because \\(\\frac{1}{4}\\div\\frac{1}{16}=4\\). The second group halved its concentration twice more.',
          'Each decrease of one in the exponent represents one more division by 2. The concentrations stay positive.',
        ],
      },
      summary: [
        'A non-zero base to the power 0 gives 1.',
        'A negative exponent gives the reciprocal of the corresponding positive power.',
        'Use brackets to see exactly which factors the exponent applies to.',
      ],
    },
    formulaCard: {
      title: 'Zero & reciprocal laws',
      primaryFormula: 'a^0 = 1 \\qquad a^{-n} = \\dfrac{1}{a^n} \\quad (a \\neq 0)',
      chips: [
        { label: 'Flip fraction', tex: '\\dfrac{1}{a^{-n}} = a^n' },
        { label: 'Fraction base', tex: '\\left(\\dfrac{a}{b}\\right)^{-n} = \\left(\\dfrac{b}{a}\\right)^n' },
        { label: 'Sign rule', tex: '2^{-3} = \\dfrac{1}{8} > 0' },
      ],
      alignedDerivation: '\\begin{aligned} \\dfrac{(2x^2y^{-1})^3}{4x^4y} &= \\dfrac{8x^6y^{-3}}{4x^4y^1} \\\\ &= 2x^2y^{-4} \\\\ &= \\dfrac{2x^2}{y^4} \\end{aligned}',
      trap: 'A negative exponent means reciprocal—never make the base negative.',
    },
    examples: [
      {
        levelTag: 'Level 1',
        prompt: 'Evaluate \\(5^0 + 3^{-2}\\).',
        steps: [
          { title: 'Apply zero exponent', note: 'Any non-zero base to 0 equals 1.', math: '5^0 = 1' },
          { title: 'Rewrite negative power', note: 'Taking the reciprocal keeps the expression equal while letting us use a positive exponent.', math: '3^{-2} = \\dfrac{1}{3^2} = \\dfrac{1}{9}' },
          { title: 'Add', note: 'Combine \\(1 + \\frac{1}{9}\\).', math: '1 + \\dfrac{1}{9} = \\dfrac{10}{9}' },
        ],
        answer: '\\(\\dfrac{10}{9}\\)',
      },
      {
        completionPrompt: 'The first line separates the factors. Write the reciprocal for the factor with the negative exponent, then finish the fraction yourself.',
        levelTag: 'Level 2',
        prompt: 'Write \\(4x^{-3}y^2\\) with positive exponents only (\\(x \\neq 0\\)).',
        steps: [
          { title: 'Check what has −3', note: 'Only \\(x\\) has the negative exponent, not \\(4\\).', math: '4 \\cdot x^{-3} \\cdot y^2' },
          { title: 'Rewrite \\(x^{-3}\\)', note: 'Taking the reciprocal of the power preserves its value. Replace with \\(\\frac{1}{x^3}\\).', math: '4 \\cdot \\dfrac{1}{x^3} \\cdot y^2' },
          { title: 'Combine fraction', note: 'Keep \\(4y^2\\) in the numerator.', math: '\\dfrac{4y^2}{x^3}' },
        ],
        answer: '\\(\\dfrac{4y^2}{x^3}\\)',
      },
      {
        levelTag: 'Level 3',
        prompt: 'Simplify \\(\\left(\\dfrac{2a^{-1}}{b^2}\\right)^{-2}\\) with positive exponents (\\(a, b \\neq 0\\)).',
        steps: [
          { title: 'Flip inside for outer minus', note: 'Invert the fraction to make the outer exponent \\(+2\\).', math: '\\left(\\dfrac{b^2}{2a^{-1}}\\right)^2' },
          { title: 'Move \\(a^{-1}\\) up', note: '\\(\\frac{1}{a^{-1}} = a\\).', math: '\\left(\\dfrac{ab^2}{2}\\right)^2' },
          { title: 'Square every factor', note: 'Square numerator and denominator.', math: '\\dfrac{a^2b^4}{4}' },
        ],
        answer: '\\(\\dfrac{a^2b^4}{4}\\)',
      },
    ],
    guided: {
      prompt: 'Evaluate \\(2^{-4}\\) as a fraction.',
      hint: 'Move \\(2^4\\) into the denominator under 1.',
      solution: '\\(2^{-4} = \\dfrac{1}{2^4} = \\dfrac{1}{16}\\).',
    },
    independent: [
      { prompt: 'Evaluate \\((-7)^0\\) and \\(-7^0\\).', solution: '\\((-7)^0 = 1\\) and \\(-7^0 = -1\\).' },
      { prompt: 'Write \\(\\dfrac{x^2}{x^5}\\) with a positive exponent (\\(x \\neq 0\\)).', solution: '\\(x^{-3} = \\dfrac{1}{x^3}\\).' },
      { prompt: 'Evaluate \\(\\left(\\dfrac{3}{4}\\right)^{-2}\\).', solution: '\\(\\left(\\dfrac{4}{3}\\right)^2 = \\dfrac{16}{9}\\).' },
    ],
    application: {
      prompt: 'A learner writes \\(5x^{-2} = \\frac{1}{5x^2}\\). Spot the error and write the correct form.',
      solution: 'The exponent \\(-2\\) applies only to \\(x\\), not to \\(5\\). Correct form: \\(5x^{-2} = \\dfrac{5}{x^2}\\).',
    },
  },
  {
    id: 'T1-EXP-04',
    subtopicId: 't1-scientific-notation',
    group: 'Scientific notation',
    skillCode: 'G9-EXP-SCI-NOTATION-EXTENSION',
    title: 'Scientific notation',
    goal: 'Write very large and very small numbers as \\(a \\times 10^n\\) and compare scales quickly.',
    hook: 'How do astronomers and biologists write numbers with 10 zeros without losing count?',
    visualPrompt: 'Slide the power of 10 or pick a real scale to watch the decimal shift.',
    visual: 'scientificNotation',
    teaching: {
      prerequisite: "Multiplying by 10 moves each digit to a place ten times as valuable. Dividing reverses it.",
      reasoning: "Separate the leading digits from the scale. For example, 54 000 m is 5.4 multiplied by 10 000 metres, so \\(5.4\\times10^4\\) m keeps the leading digits and the scale together.",
      notation: "In \\(a\\times10^n\\), a is the leading coefficient and n is an integer scale exponent.",
      conditions: "For positive measurements, \\(1\\le a<10\\). Keep the measurement unit. Compare exponents first when comparing two positive values in standard form.",
      misconception: "\\(54\\times10^3\\) has the right value but its coefficient is too large for standard scientific notation.",
      check: {
        prompt: "Write 0.00072 m and 0.0009 m in scientific notation and compare them.",
        solution: "\\(7.2\\times10^{-4}\\) m and \\(9\\times10^{-4}\\) m. At the same scale, 9 is larger."
      }
    },
    formulaCard: {
      title: 'Standard scientific form',
      primaryFormula: 'a \\times 10^n \\qquad (1 \\le a < 10,\\; n \\in \\mathbb{Z})',
      chips: [
        { label: 'Large (≥ 10)', tex: 'n > 0' },
        { label: 'Small (< 1)', tex: 'n < 0' },
        { label: 'Product', tex: '(a \\times 10^m)(b \\times 10^n) = (ab) \\times 10^{m+n}' },
      ],
      alignedDerivation: '\\begin{aligned} (3 \\times 10^4)(4 \\times 10^{-7}) &= 12 \\times 10^{-3} \\\\ &= 1.2 \\times 10^1 \\times 10^{-3} \\\\ &= 1.2 \\times 10^{-2} \\end{aligned}',
      trap: 'Always check \\(1 \\le a < 10\\): rewrite \\(12 \\times 10^{-3}\\) as \\(1.2 \\times 10^{-2}\\).',
    },
    examples: [
      {
        levelTag: 'Level 1',
        prompt: 'Write \\(4\\,800\\,000\\) in scientific notation.',
        steps: [
          { title: 'Place the decimal', note: 'Move after the first non-zero digit: \\(4.8\\).', math: 'a = 4.8' },
          { title: 'Count shifts left', note: 'The decimal moves 6 places left.', math: 'n = 6' },
          { title: 'Write standard form', note: 'Combine \\(a\\) and \\(10^6\\).', math: '4.8 \\times 10^6' },
        ],
        answer: '\\(4.8 \\times 10^6\\)',
      },
      {
        levelTag: 'Level 2',
        prompt: 'Write \\(0.00042\\) in scientific notation.',
        steps: [
          { title: 'Place the decimal', note: 'Move right to get \\(4.2\\) between 1 and 10.', math: 'a = 4.2' },
          { title: 'Count shifts right', note: 'Four places right gives negative exponent \\(-4\\).', math: 'n = -4' },
          { title: 'Write standard form', note: 'Combine \\(a\\) and \\(10^{-4}\\).', math: '4.2 \\times 10^{-4}' },
        ],
        answer: '\\(4.2 \\times 10^{-4}\\)',
      },
      {
        levelTag: 'Level 3',
        prompt: 'Which is larger: \\(3.8 \\times 10^{-4}\\) or \\(9.1 \\times 10^{-5}\\)?',
        steps: [
          { title: 'Match powers of 10', note: 'Rewrite \\(10^{-4}\\) as \\(10^1 \\times 10^{-5}\\).', math: '3.8 \\times 10^{-4} = 38 \\times 10^{-5}' },
          { title: 'Compare coefficients', note: 'Now both share \\(10^{-5}\\).', math: '38 > 9.1' },
          { title: 'Conclude', note: 'Higher exponent wins even with a smaller leading digit.', math: '3.8 \\times 10^{-4} > 9.1 \\times 10^{-5}' },
        ],
        answer: '\\(3.8 \\times 10^{-4}\\) is larger.',
      },
    ],
    guided: {
      prompt: 'Write \\(0.0065\\) in scientific notation.',
      hint: 'How many places right does the decimal move to reach \\(6.5\\)?',
      solution: 'Three places right: \\(6.5 \\times 10^{-3}\\).',
    },
    independent: [
      { prompt: 'Write \\(7.2 \\times 10^5\\) as an ordinary number.', solution: '\\(720\\,000\\).' },
      { prompt: 'Write \\(0.000091\\) in scientific notation.', solution: '\\(9.1 \\times 10^{-5}\\).' },
      { prompt: 'Calculate \\((2.5 \\times 10^3)(4 \\times 10^2)\\) in scientific notation.', solution: '\\(10 \\times 10^5 = 1 \\times 10^6\\).' },
    ],
    application: {
      prompt: 'South Africa’s MeerKAT radio telescope detects signals of \\(2.4 \\times 10^{-18}\\text{ W}\\). A mobile phone transmits \\(1.2 \\times 10^{-1}\\text{ W}\\). How many times stronger is the phone signal?',
      solution: '\\(\\dfrac{1.2 \\times 10^{-1}}{2.4 \\times 10^{-18}} = 0.5 \\times 10^{17} = 5 \\times 10^{16}\\) times stronger.',
    },
  },
];
