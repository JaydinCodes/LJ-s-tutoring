import type { FormulaPathwaySection } from './FormulaPathway';

export type AlgEqnVisualKind =
  | 'balanceScale'
  | 'bracketEqn'
  | 'fractionLcd'
  | 'zeroProduct'
  | 'quadraticStepper'
  | 'exponentialBase';

export type AlgEqnSection = FormulaPathwaySection<AlgEqnVisualKind>;
export const ALG_EQN_TOPIC = 'ALGEBRAIC-EQUATIONS' as const;

export const ALG_EQN_SECTIONS: readonly AlgEqnSection[] = [
  {
    id: 'T2-EQ-01',
    subtopicId: 't2-balances',
    group: 'Linear equations',
    skillCode: 'G9.EQN.MULTI_STEP',
    aliasSkillCodes: ['G9.EQN.LINEAR', 'G9.EQN.ONE_STEP'],
    title: 'Multi-step equations as balances',
    goal: 'Keep both sides balanced using inverse operations, then verify by substitution.',
    hook: 'Whatever you do to the left side of an equation, why must the right side match?',
    visualPrompt: 'Step through the balance scale to see LHS and RHS stay equal at every move.',
    visual: 'balanceScale',
    teaching: {
      prerequisite: "A balance is level when both pans have the same weight.",
      reasoning: "Adding equal quantities or multiplying both pans by the same non-zero amount keeps the pans equal. Each reversible step preserves all solutions, so undo operations until the unknown is isolated.",
      notation: "A and B name the two sides. k is the amount added or the multiplier. The double arrow means the same solutions work on both sides of the step.",
      conditions: "Multiplication and division steps must use a non-zero multiplier or divisor. Multiplying by zero would make any two sides appear equal.",
      misconception: "Moving a term is shorthand. The sign changes because you subtracted or added that term on both sides.",
      check: {
        prompt: "Solve \\(3x+4=x+12\\). Name the operation that puts the x terms together.",
        solution: "Subtract x from both sides to get \\(2x+4=12\\). Then subtract 4 and divide by 2 to get \\(x=4\\)."
      }
    },
    formulaCard: {
      title: 'Balance principle',
      primaryFormula: 'A = B \\iff A + k = B + k \\iff kA = kB \\; (k \\neq 0)',
      chips: [
        { label: 'Collect x', tex: '\\text{variables on one side}' },
        { label: 'Isolate', tex: '\\text{undo } +/- \\text{ then } \\times/\\div' },
        { label: 'Verify', tex: '\\text{check LHS} = \\text{RHS}' },
      ],
      alignedDerivation: '\\begin{aligned} 3x - 5 &= x + 7 \\\\ 2x - 5 &= 7 \\\\ 2x &= 12 \\\\ x &= 6 \\end{aligned}',
      trap: 'Never leave an equation unchecked—substituting back catches every sign slip in 5 seconds.',
    },
    examples: [
      {
        levelTag: 'Level 1',
        prompt: 'Solve \\(4x - 7 = 13\\).',
        steps: [
          { title: 'Add 7 to both sides', note: 'Undo subtraction first.', math: '4x = 20' },
          { title: 'Divide both sides by 4', note: 'Isolate \\(x\\).', math: 'x = 5' },
          { title: 'Check in original', note: '\\(4(5) - 7 = 20 - 7 = 13\\).', math: '\\text{LHS} = \\text{RHS} = 13 \\;\\checkmark' },
        ],
        answer: '\\(x = 5\\)',
      },
      {
        levelTag: 'Level 2',
        prompt: 'Solve \\(5x - 3 = 2x + 12\\).',
        steps: [
          { title: 'Subtract 2x from both sides', note: 'Gather variable terms on the left.', math: '3x - 3 = 12' },
          { title: 'Add 3 to both sides', note: 'Gather constants on the right.', math: '3x = 15' },
          { title: 'Divide by 3', note: 'Check: \\(5(5)-3=22\\) and \\(2(5)+12=22\\).', math: 'x = 5' },
        ],
        answer: '\\(x = 5\\)',
      },
      {
        levelTag: 'Level 3',
        prompt: 'Solve \\(7 - 3x = 2x - 13\\).',
        steps: [
          { title: 'Add 3x to both sides', note: 'Keeps the \\(x\\)-coefficient positive.', math: '7 = 5x - 13' },
          { title: 'Add 13 to both sides', note: 'Isolate \\(5x\\).', math: '20 = 5x' },
          { title: 'Divide by 5', note: 'Check: \\(7 - 12 = -5\\) and \\(8 - 13 = -5\\).', math: 'x = 4' },
        ],
        answer: '\\(x = 4\\)',
      },
    ],
    guided: {
      prompt: 'Solve \\(6x - 4 = 2x + 16\\).',
      hint: 'Subtract \\(2x\\) from both sides first, then add \\(4\\).',
      solution: '\\(4x = 20 \\Rightarrow x = 5\\).',
    },
    independent: [
      { prompt: 'Solve \\(3m + 8 = -10\\).', solution: '\\(3m = -18 \\Rightarrow m = -6\\).' },
      { prompt: 'Solve \\(9 - 2x = 3x - 11\\).', solution: '\\(20 = 5x \\Rightarrow x = 4\\).' },
      { prompt: 'Solve \\(4p - 7 = 7p + 5\\).', solution: '\\(-12 = 3p \\Rightarrow p = -4\\).' },
    ],
    application: {
      prompt: 'Two data plans cost \\(\\text{R}40 + 3x\\) and \\(\\text{R}100 + x\\) for \\(x\\) GB. At how many GB do both plans cost the same?',
      solution: '\\(40 + 3x = 100 + x \\Rightarrow 2x = 60 \\Rightarrow x = 30\\text{ GB}\\) (both cost R130).',
    },
  },
  {
    id: 'T2-EQ-02',
    subtopicId: 't2-brackets',
    group: 'Brackets & fractions',
    skillCode: 'G9.EQN.BRACKETS',
    title: 'Equations with brackets',
    goal: 'Expand brackets cleanly on both sides before collecting terms and solving.',
    hook: 'Why is the minus sign in \\(5 - 2(x - 3) = 9\\) the #1 place learners lose marks?',
    visualPrompt: 'Toggle each step to watch the negative multiplier distribute cleanly.',
    visual: 'bracketEqn',
    teaching: {
      prerequisite: "A multiplier outside a bracket acts on every term inside.",
      reasoning: "Expanding both sides replaces each side by an equivalent expression. Once the brackets are gone, balance operations can gather the unknown terms.",
      notation: "a and c are outside multipliers, b and d are constants inside brackets, and x is the unknown. The arrow points to an equivalent expanded equation.",
      conditions: "Expand signs carefully, especially when a multiplier is negative. If the x terms cancel, check whether the remaining equation is always true or impossible.",
      misconception: "From \\(3(x-4)\\), the second term is −12. It does not stay −4.",
      check: {
        prompt: "Solve \\(2(x+4)=5(x-1)\\). Show the expansion and check the answer.",
        solution: "\\(2x+8=5x-5\\), so \\(13=3x\\). Substituting \\(x=13/3\\) gives \\(50/3\\) on both sides."
      }
    },
    formulaCard: {
      title: 'Expand → Collect → Solve',
      primaryFormula: 'a(x + b) = c(x + d) \\Rightarrow ax + ab = cx + cd',
      chips: [
        { label: 'Step 1', tex: '\\text{Expand all brackets first}' },
        { label: 'Step 2', tex: '\\text{Collect like terms per side}' },
        { label: 'Step 3', tex: '\\text{Solve and substitute back}' },
      ],
      alignedDerivation: '\\begin{aligned} 5 - 2(x - 3) &= 9 \\\\ 5 - 2x + 6 &= 9 \\\\ 11 - 2x &= 9 \\\\ x &= 1 \\end{aligned}',
      trap: 'Do NOT subtract \\(5 - 2\\) first! Multiply \\(-2\\) into the bracket before adding 5.',
    },
    examples: [
      {
        levelTag: 'Level 1',
        prompt: 'Solve \\(3(x - 4) = 15\\).',
        steps: [
          { title: 'Expand bracket', note: 'Multiply 3 into both terms.', math: '3x - 12 = 15' },
          { title: 'Add 12', note: 'Isolate \\(3x\\).', math: '3x = 27' },
          { title: 'Divide by 3', note: 'Check: \\(3(9 - 4) = 15\\).', math: 'x = 9' },
        ],
        answer: '\\(x = 9\\)',
      },
      {
        levelTag: 'Level 2',
        prompt: 'Solve \\(4(x - 2) = 2(x + 5)\\).',
        steps: [
          { title: 'Expand both sides', note: 'Multiply out cleanly.', math: '4x - 8 = 2x + 10' },
          { title: 'Collect terms', note: 'Subtract \\(2x\\) and add \\(8\\).', math: '2x = 18' },
          { title: 'Solve', note: 'Check: \\(4(7) = 28\\) and \\(2(14) = 28\\).', math: 'x = 9' },
        ],
        answer: '\\(x = 9\\)',
      },
      {
        levelTag: 'Level 3',
        prompt: 'Solve \\(2(3x - 1) - 3(x - 4) = 19\\).',
        steps: [
          { title: 'Expand both brackets', note: 'Watch \\(-3(-4) = +12\\).', math: '6x - 2 - 3x + 12 = 19' },
          { title: 'Combine left side', note: '\\(3x + 10 = 19\\).', math: '3x = 9' },
          { title: 'Divide by 3', note: 'Check: \\(2(8) - 3(-1) = 16 + 3 = 19\\).', math: 'x = 3' },
        ],
        answer: '\\(x = 3\\)',
      },
    ],
    guided: {
      prompt: 'Solve \\(5 - 2(x - 3) = 9\\).',
      hint: 'Expand \\(-2(x - 3)\\) to \\(-2x + 6\\) first.',
      solution: '\\(5 - 2x + 6 = 9 \\Rightarrow 11 - 2x = 9 \\Rightarrow x = 1\\).',
    },
    independent: [
      { prompt: 'Solve \\(2(x + 5) = 18\\).', solution: '\\(2x + 10 = 18 \\Rightarrow x = 4\\).' },
      { prompt: 'Solve \\(3(2x - 1) = 5(x + 2)\\).', solution: '\\(6x - 3 = 5x + 10 \\Rightarrow x = 13\\).' },
      { prompt: 'Solve \\(4(x + 1) - (2x - 3) = 11\\).', solution: '\\(2x + 7 = 11 \\Rightarrow x = 2\\).' },
    ],
    application: {
      prompt: 'A rectangle’s length is \\(2x + 3\\) and width is \\(x - 1\\). If its perimeter is \\(34\\text{ cm}\\), find \\(x\\).',
      solution: '\\(2[(2x + 3) + (x - 1)] = 34 \\Rightarrow 2(3x + 2) = 34 \\Rightarrow 6x + 4 = 34 \\Rightarrow x = 5\\).',
    },
  },
  {
    id: 'T2-EQ-03',
    subtopicId: 't2-brackets',
    group: 'Brackets & fractions',
    skillCode: 'G9.EQN.FRACTIONS',
    title: 'Clearing fractions with the LCD',
    goal: 'Clear denominators on both sides, then solve and check the original restrictions.',
    hook: 'How can one multiplication step eliminate every denominator in \\(\\dfrac{x}{3} + \\dfrac{x - 1}{2} = 4\\)?',
    visualPrompt: 'Step through multiplying every term by the LCD 6.',
    visual: 'fractionLcd',
    teaching: {
      prerequisite: "Multiples of 3 and 4 first meet at 12. That multiple can clear both fixed denominators.",
      reasoning: "Multiplying the whole equation by a common denominator is a balance operation. Each fractional term contains a divisor of the multiplier, so it becomes a simpler term.",
      notation: "LCD means lowest common denominator. The multiplier applies to all terms on both sides, including whole-number terms.",
      conditions: "With variable denominators, first exclude their zeros and check the final candidates. For example, \\(\\frac{x+2}{x}=3\\) requires \\(x\\ne0\\). Multiply by x to get \\(x+2=3x\\), so \\(x=1\\), which gives 3 when substituted.",
      misconception: "Multiplying \\(x/3+2=5/4\\) by 12 gives \\(4x+24=15\\). The 2 is also multiplied.",
      check: {
        prompt: "Clear denominators in \\(x/2+1=(x+3)/4\\), then solve.",
        solution: "\\(2x+4=x+3\\), so \\(x=-1\\). Both original sides equal \\(1/2\\)."
      }
    },
    extensionExamples: [
      {
        levelTag: "Level 3",
        prompt: "Solve \\(\\frac{x^2+x-12}{x-3}=0\\).",
        completionPrompt: "Factor the numerator and compare its possible roots with the excluded value.",
        steps: [
          {
            title: "Start with the original denominator",
            note: "A zero denominator cannot be used. Record the restriction before any cancellation.",
            math: "x\\ne3"
          },
          {
            title: "Find candidates from the numerator",
            note: "A fraction is zero only if its numerator is zero while the denominator is non-zero.",
            math: "x^2+x-12=(x-3)(x+4)=0"
          },
          {
            title: "Reject the excluded candidate",
            note: "The candidate x=3 gives zero divided by zero. The candidate x=−4 gives a zero numerator over −7.",
            math: "x=-4"
          }
        ],
        answer: "Only \\(x=-4\\) solves the original equation."
      }
    ],
    formulaCard: {
      title: 'LCD clearing method',
      primaryFormula: '\\text{Multiply EVERY term (including whole numbers!) by the LCD}',
      chips: [
        { label: 'Step 1', tex: '\\text{Find LCD of denominators}' },
        { label: 'Step 2', tex: '\\text{Wrap numerators in brackets}' },
        { label: 'Step 3', tex: '\\text{Clear, expand, solve}' },
      ],
      alignedDerivation: '\\begin{aligned} \\dfrac{x}{3} + \\dfrac{x - 1}{2} &= 4 \\quad (\\times 6) \\\\ 2x + 3(x - 1) &= 24 \\\\ 5x - 3 &= 24 \\\\ x &= \\dfrac{27}{5} \\end{aligned}',
      trap: 'Every term gets multiplied by the LCD—do not forget whole numbers on the RHS!',
    },
    examples: [
      {
        levelTag: 'Level 1',
        prompt: 'Solve \\(\\dfrac{x}{4} + 2 = 5\\).',
        steps: [
          { title: 'Subtract 2 first', note: 'Isolate the fraction term.', math: '\\dfrac{x}{4} = 3' },
          { title: 'Multiply both sides by 4', note: 'Undo division by 4.', math: 'x = 12' },
          { title: 'Check', note: '\\(12 \\div 4 + 2 = 3 + 2 = 5\\).', math: 'x = 12 \\;\\checkmark' },
        ],
        answer: '\\(x = 12\\)',
      },
      {
        levelTag: 'Level 2',
        prompt: 'Solve \\(\\dfrac{x + 2}{3} = \\dfrac{x - 1}{2}\\).',
        steps: [
          { title: 'Multiply both sides by LCD 6', note: 'Cancels 3 (leaves 2) and 2 (leaves 3).', math: '2(x + 2) = 3(x - 1)' },
          { title: 'Expand brackets', note: 'Keep both sides tidy.', math: '2x + 4 = 3x - 3' },
          { title: 'Solve', note: 'Subtract \\(2x\\) and add \\(3\\).', math: 'x = 7' },
        ],
        answer: '\\(x = 7\\)',
      },
      {
        levelTag: 'Level 3',
        prompt: 'Solve \\(\\dfrac{2x - 1}{4} - \\dfrac{x + 3}{6} = 1\\).',
        steps: [
          { title: 'Multiply every term by LCD 12', note: 'Include the \\(1\\) on the right!', math: '3(2x - 1) - 2(x + 3) = 12' },
          { title: 'Expand with brackets', note: 'Watch \\(-2(+3) = -6\\).', math: '6x - 3 - 2x - 6 = 12' },
          { title: 'Collect & solve', note: '\\(4x - 9 = 12 \\Rightarrow 4x = 21\\).', math: 'x = \\dfrac{21}{4}' },
        ],
        answer: '\\(x = \\dfrac{21}{4}\\)',
      },
    ],
    guided: {
      prompt: 'Solve \\(\\dfrac{x}{2} + \\dfrac{x}{3} = 10\\).',
      hint: 'Multiply every term by the LCD \\(6\\).',
      solution: '\\(3x + 2x = 60 \\Rightarrow 5x = 60 \\Rightarrow x = 12\\).',
    },
    independent: [
      { prompt: 'Solve \\(\\dfrac{2x - 1}{5} = 3\\).', solution: '\\(2x - 1 = 15 \\Rightarrow x = 8\\).' },
      { prompt: 'Solve \\(\\dfrac{x - 2}{3} = \\dfrac{x + 4}{5}\\).', solution: '\\(5(x - 2) = 3(x + 4) \\Rightarrow 2x = 22 \\Rightarrow x = 11\\).' },
      { prompt: 'Solve \\(\\dfrac{x + 1}{2} - \\dfrac{x - 2}{4} = 2\\).', solution: '\\(2(x + 1) - (x - 2) = 8 \\Rightarrow x + 4 = 8 \\Rightarrow x = 4\\).' },
    ],
    application: {
      prompt: 'Half a number plus a third of the same number is 5 more than a quarter of it. Find the number.',
      solution: '\\(\\dfrac{x}{2} + \\dfrac{x}{3} = \\dfrac{x}{4} + 5\\). Multiply by 12: \\(6x + 4x = 3x + 60 \\Rightarrow 7x = 60 \\Rightarrow x = \\dfrac{60}{7}\\).',
    },
  },
  {
    id: 'T2-EQ-04',
    subtopicId: 't2-zero-product',
    group: 'Quadratic equations',
    skillCode: 'G9.EQN.ZERO_PRODUCT',
    title: 'Zero-product reasoning',
    goal: 'Apply the zero-product rule \\(A \\cdot B = 0\\) to solve factorised quadratic equations.',
    hook: 'If two mystery numbers multiply to zero, what MUST be true about at least one of them?',
    visualPrompt: 'Toggle each factor to zero to watch why a product only vanishes when a factor is zero.',
    visual: 'zeroProduct',
    teaching: {
      prerequisite: "Try to find two non-zero numbers whose product is zero. If one factor is non-zero you can divide by it.",
      reasoning: "When the product is zero and the first factor is non-zero, dividing by it makes the second factor zero. This leaves two possible cases. Either zero factor is enough.",
      notation: "A and B are complete factors, possibly brackets. The double arrow means each zero-factor case gives a zero product.",
      conditions: "Use it only for a product equal to zero. A non-zero product imposes a different constraint.",
      misconception: "If \\(A+B=0\\), A and B can both be non-zero. If \\(AB=12\\), neither factor is zero.",
      check: {
        prompt: "Solve \\((x-4)(2x+6)=0\\) and explain why there are two cases.",
        solution: "\\(x=4\\) or \\(x=-3\\). Each makes one factor zero and the other factor need not be zero."
      }
    },
    formulaCard: {
      title: 'Zero-product property',
      primaryFormula: 'A \\cdot B = 0 \\iff A = 0 \\quad \\text{or} \\quad B = 0',
      chips: [
        { label: 'Two roots', tex: '(x - a)(x - b) = 0 \\Rightarrow x = a \\text{ or } x = b' },
        { label: 'Leading x', tex: 'x(x - 4) = 0 \\Rightarrow x = 0 \\text{ or } x = 4' },
        { label: 'Must equal 0', tex: '(x - 1)(x - 2) = 6 \\text{ does NOT split!}' },
      ],
      alignedDerivation: '\\begin{aligned} (x - 3)(2x + 5) &= 0 \\\\ x - 3 = 0 &\\quad \\text{or} \\quad 2x + 5 = 0 \\\\ x = 3 &\\quad \\text{or} \\quad x = -\\dfrac{5}{2} \\end{aligned}',
      trap: 'Zero-product ONLY works when the RHS is \\(0\\)—never split factors when RHS \\(\\neq 0\\)!',
    },
    examples: [
      {
        levelTag: 'Level 1',
        prompt: 'Solve \\((x - 4)(x + 7) = 0\\).',
        steps: [
          { title: 'Check RHS is 0', note: 'Already a product equal to zero.', math: '(x - 4)(x + 7) = 0' },
          { title: 'Set each factor to 0', note: 'Split into two linear equations.', math: 'x - 4 = 0 \\quad \\text{or} \\quad x + 7 = 0' },
          { title: 'Solve both', note: 'State both roots clearly.', math: 'x = 4 \\quad \\text{or} \\quad x = -7' },
        ],
        answer: '\\(x = 4\\) or \\(x = -7\\)',
      },
      {
        levelTag: 'Level 2',
        prompt: 'Solve \\(x(3x - 2) = 0\\).',
        steps: [
          { title: 'Identify both factors', note: 'The outside \\(x\\) is a factor too!', math: 'x = 0 \\quad \\text{or} \\quad 3x - 2 = 0' },
          { title: 'Solve the linear factor', note: '\\(3x = 2 \\Rightarrow x = \\frac{2}{3}\\).', math: 'x = \\dfrac{2}{3}' },
          { title: 'Keep both solutions', note: 'Never drop \\(x = 0\\)!', math: 'x = 0 \\quad \\text{or} \\quad x = \\dfrac{2}{3}' },
        ],
        answer: '\\(x = 0\\) or \\(x = \\dfrac{2}{3}\\)',
      },
      {
        levelTag: 'Level 3',
        prompt: 'Explain why \\((x - 2)(x + 1) = 4\\) cannot be solved by writing \\(x - 2 = 4\\) or \\(x + 1 = 4\\).',
        steps: [
          { title: 'Test the wrong answer', note: 'If \\(x = 6\\), then \\((4)(7) = 28 \\neq 4\\).', math: '(6 - 2)(6 + 1) = 28 \\neq 4' },
          { title: 'State the reason', note: 'Infinitely many pairs multiply to 4 (e.g. \\(2\\times2\\), \\(8\\times\\frac{1}{2}\\)).', math: 'AB = 4 \\not\\Rightarrow A = 4' },
          { title: 'Fix the method', note: 'Expand and make RHS \\(= 0\\) first: \\(x^2 - x - 6 = 0\\).', math: '(x - 3)(x + 2) = 0 \\Rightarrow x = 3 \\text{ or } -2' },
        ],
        answer: 'Zero-product requires RHS \\(= 0\\); rearranging gives \\(x = 3\\) or \\(x = -2\\).',
      },
    ],
    guided: {
      prompt: 'Solve \\((2x - 1)(x + 5) = 0\\).',
      hint: 'Set \\(2x - 1 = 0\\) and \\(x + 5 = 0\\) separately.',
      solution: '\\(x = \\dfrac{1}{2}\\) or \\(x = -5\\).',
    },
    independent: [
      { prompt: 'Solve \\((x + 3)(x - 8) = 0\\).', solution: '\\(x = -3\\) or \\(x = 8\\).' },
      { prompt: 'Solve \\(5x(x - 6) = 0\\).', solution: '\\(x = 0\\) or \\(x = 6\\).' },
      { prompt: 'Solve \\((4x + 3)(2x - 7) = 0\\).', solution: '\\(x = -\\dfrac{3}{4}\\) or \\(x = \\dfrac{7}{2}\\).' },
    ],
    application: {
      prompt: 'Write a factorised equation whose solutions are \\(x = -2\\) and \\(x = 5\\).',
      solution: '\\((x + 2)(x - 5) = 0\\) (which expands to \\(x^2 - 3x - 10 = 0\\)).',
    },
  },
  {
    id: 'T2-EQ-05',
    subtopicId: 't2-factorise',
    group: 'Quadratic equations',
    skillCode: 'G9.EQN.FACTORISED',
    title: 'Factorise to solve quadratics',
    goal: 'Rearrange to standard form \\(ax^2 + bx + c = 0\\), factorise, and check both solutions.',
    hook: 'If you divide both sides of \\(x^2 = 5x\\) by \\(x\\), which real solution do you accidentally erase?',
    visualPrompt: 'Step through Rearrange → Factorise → Zero-Product → Check.',
    visual: 'quadraticStepper',
    teaching: {
      prerequisite: "Expand a pair of brackets and recall how the two constants determine the sum and product.",
      reasoning: "Put all terms on one side by a balance operation. Factoring expresses that zero side as a product, so either factor may be zero.",
      notation: "In \\(x^2+bx+c=0\\), b and c are coefficients. In the factored form p and q have \\(p+q=b\\) and \\(pq=c\\).",
      conditions: "This integer-pair method is for factorisable monic quadratics. If the original equation has denominators, check restrictions before accepting a root.",
      misconception: "The factors are not the solutions. \\(x+5=0\\) gives \\(x=-5\\).",
      check: {
        prompt: "Solve \\(x^2+2x=15\\). Explain why you first subtract 15.",
        solution: "\\(x^2+2x-15=(x+5)(x-3)=0\\), so \\(x=-5\\) or 3. Subtracting 15 makes a zero-product argument possible."
      }
    },
    formulaCard: {
      title: '4-step quadratic workflow',
      primaryFormula: 'x^2 + bx + c = 0 \\Rightarrow (x + p)(x + q) = 0',
      chips: [
        { label: 'Step 1', tex: '\\text{Make RHS} = 0' },
        { label: 'Step 2', tex: '\\text{Factorise (HCF / DOTS / trinomial)}' },
        { label: 'Step 3', tex: '\\text{Split factors and check both}' },
      ],
      alignedDerivation: '\\begin{aligned} x^2 &= 5x \\\\ x^2 - 5x &= 0 \\\\ x(x - 5) &= 0 \\\\ x = 0 &\\quad \\text{or} \\quad x = 5 \\end{aligned}',
      trap: 'NEVER divide both sides by \\(x\\) in \\(x^2 = 5x\\)—you lose the valid root \\(x = 0\\)!',
    },
    examples: [
      {
        levelTag: 'Level 1',
        prompt: 'Solve \\(x^2 - 9 = 0\\).',
        steps: [
          { title: 'Factorise using DOTS', note: '\\(x^2 - 3^2 = (x - 3)(x + 3)\\).', math: '(x - 3)(x + 3) = 0' },
          { title: 'Apply zero-product', note: 'Split into two linear equations.', math: 'x = 3 \\quad \\text{or} \\quad x = -3' },
          { title: 'Check both', note: '\\(3^2 = 9\\) and \\((-3)^2 = 9\\).', math: 'x = \\pm 3' },
        ],
        answer: '\\(x = 3\\) or \\(x = -3\\)',
      },
      {
        levelTag: 'Level 2',
        prompt: 'Solve \\(x^2 - 3x = 10\\).',
        steps: [
          { title: 'Rearrange to = 0', note: 'Subtract 10 from both sides.', math: 'x^2 - 3x - 10 = 0' },
          { title: 'Factorise trinomial', note: 'Factors of \\(-10\\) summing to \\(-3\\): \\(-5\\) and \\(+2\\).', math: '(x - 5)(x + 2) = 0' },
          { title: 'Solve both', note: 'Check both in \\(x^2 - 3x = 10\\).', math: 'x = 5 \\quad \\text{or} \\quad x = -2' },
        ],
        answer: '\\(x = 5\\) or \\(x = -2\\)',
      },
      {
        levelTag: 'Level 3',
        prompt: 'Solve \\(2x^2 - 12x + 16 = 0\\).',
        steps: [
          { title: 'Divide out HCF 2', note: 'Simplifies to a monic trinomial.', math: 'x^2 - 6x + 8 = 0' },
          { title: 'Factorise', note: '\\(-2\\) and \\(-4\\) multiply to \\(+8\\) and add to \\(-6\\).', math: '(x - 2)(x - 4) = 0' },
          { title: 'State both roots', note: 'Both verify in original.', math: 'x = 2 \\quad \\text{or} \\quad x = 4' },
        ],
        answer: '\\(x = 2\\) or \\(x = 4\\)',
      },
    ],
    guided: {
      prompt: 'Solve \\(x^2 + 4x = 12\\).',
      hint: 'Move \\(12\\) left first: \\(x^2 + 4x - 12 = 0\\).',
      solution: '\\((x + 6)(x - 2) = 0 \\Rightarrow x = -6\\) or \\(x = 2\\).',
    },
    independent: [
      { prompt: 'Solve \\(x^2 - 7x = 0\\).', solution: '\\(x(x - 7) = 0 \\Rightarrow x = 0\\) or \\(x = 7\\).' },
      { prompt: 'Solve \\(4x^2 - 25 = 0\\).', solution: '\\((2x - 5)(2x + 5) = 0 \\Rightarrow x = \\dfrac{5}{2}\\) or \\(x = -\\dfrac{5}{2}\\).' },
      { prompt: 'Solve \\(x^2 - 8x + 15 = 0\\).', solution: '\\((x - 3)(x - 5) = 0 \\Rightarrow x = 3\\) or \\(x = 5\\).' },
    ],
    application: {
      prompt: 'The product of two consecutive positive integers is \\(56\\). Set up a quadratic equation and solve.',
      solution: '\\(n(n + 1) = 56 \\Rightarrow n^2 + n - 56 = 0 \\Rightarrow (n + 8)(n - 7) = 0\\). Positive integer gives \\(n = 7\\), so the integers are \\(7\\) and \\(8\\).',
    },
  },
  {
    id: 'T2-EQ-06',
    subtopicId: 't2-exponential-equations',
    group: 'Exponential equations',
    skillCode: 'G9.EQN.EXPONENTIAL',
    title: 'Simple exponential equations',
    goal: 'Isolate the power, match bases on both sides, and equate the exponents.',
    hook: 'If \\(2^x = 32\\), how do prime powers unlock the exponent without guessing?',
    visualPrompt: 'Choose a target exponential equation and step through matching the bases.',
    visual: 'exponentialBase',
    teaching: {
      prerequisite: "Write 8 and 64 using base 2. The exponent tells you how many multiplication steps separate a power from 1.",
      reasoning: "Distinct exponents at a fixed positive base above 1 give distinct values because each step increases the power. A base between 0 and 1 gives a strictly decreasing sequence. Either way, equal powers with the same base have equal exponents.",
      notation: "a is the common base, x is the unknown exponent and k is the exponent in the matching power.",
      conditions: "Require \\(a>0\\) and \\(a\\ne1\\). Isolate the power and match bases before equating exponents.",
      misconception: "Equal exponents do not follow from equal values with different bases. \\(2^6=4^3\\) has exponents 6 and 3.",
      check: {
        prompt: "Solve \\(3\\cdot2^x=96\\), explaining the step before you compare exponents.",
        solution: "Divide by 3 first to obtain \\(2^x=32=2^5\\). Then \\(x=5\\)."
      }
    },
    extensionExamples: [
      {
        levelTag: "Level 3",
        prompt: "Solve \\(4^{x+1}=8^{x-1}\\).",
        completionPrompt: "Write 8 as a power of 2. Remember that the outer exponent applies to the whole inner power.",
        steps: [
          {
            title: "Rewrite the left using base 2",
            note: "Four is 2 squared. A power raised to another power multiplies the exponents.",
            math: "4^{x+1}=2^{2(x+1)}"
          },
          {
            title: "Match the right-hand base",
            note: "Eight is 2 cubed, so the right exponent is three times the entire bracket.",
            math: "8^{x-1}=2^{3(x-1)}"
          },
          {
            title: "Equate the exponents and check",
            note: "Powers of 2 with different exponents give different values. Substituting x=5 gives 4096 on each side.",
            math: "2x+2=3x-3\\quad\\Longrightarrow\\quad x=5"
          }
        ],
        answer: "\\(x=5\\)"
      }
    ],
    formulaCard: {
      title: 'Matching-base rule',
      primaryFormula: 'a^x = a^k \\implies x = k \\qquad (a > 0,\\; a \\neq 1)',
      chips: [
        { label: 'Isolate first', tex: '3 \\cdot 2^x = 24 \\Rightarrow 2^x = 8' },
        { label: 'Match base', tex: '2^x = 2^3 \\Rightarrow x = 3' },
        { label: 'Zero/neg', tex: '5^x = 1 \\Rightarrow x = 0' },
      ],
      alignedDerivation: '\\begin{aligned} 3 \\cdot 2^{x-1} &= 24 \\\\ 2^{x-1} &= 8 \\\\ 2^{x-1} &= 2^3 \\\\ x - 1 &= 3 \\Rightarrow x = 4 \\end{aligned}',
      trap: 'Always isolate the power first—never multiply \\(3 \\cdot 2^x\\) into \\(6^x\\)!',
    },
    examples: [
      {
        levelTag: 'Level 1',
        prompt: 'Solve \\(3^x = 81\\).',
        steps: [
          { title: 'Write 81 as base 3', note: '\\(3^4 = 81\\).', math: '3^x = 3^4' },
          { title: 'Equate exponents', note: 'Same base 3 on both sides.', math: 'x = 4' },
          { title: 'Verify', note: '\\(3^4 = 81\\).', math: 'x = 4 \\;\\checkmark' },
        ],
        answer: '\\(x = 4\\)',
      },
      {
        levelTag: 'Level 2',
        prompt: 'Solve \\(2^{x+1} = \\dfrac{1}{8}\\).',
        steps: [
          { title: 'Rewrite fraction as power', note: '\\(8 = 2^3\\), so \\(\\frac{1}{8} = 2^{-3}\\).', math: '2^{x+1} = 2^{-3}' },
          { title: 'Equate exponents', note: 'Solve the linear equation.', math: 'x + 1 = -3' },
          { title: 'Isolate x', note: 'Subtract 1.', math: 'x = -4' },
        ],
        answer: '\\(x = -4\\)',
      },
      {
        levelTag: 'Level 3',
        prompt: 'Solve \\(5 \\cdot 2^{x-2} = 40\\).',
        steps: [
          { title: 'Divide both sides by 5', note: 'Isolate \\(2^{x-2}\\) first!', math: '2^{x-2} = 8' },
          { title: 'Match base 2', note: 'Write \\(8 = 2^3\\).', math: '2^{x-2} = 2^3' },
          { title: 'Solve exponents', note: '\\(x - 2 = 3\\).', math: 'x = 5' },
        ],
        answer: '\\(x = 5\\)',
      },
    ],
    guided: {
      prompt: 'Solve \\(4 \\cdot 3^x = 36\\).',
      hint: 'Divide both sides by \\(4\\) before matching base \\(3\\).',
      solution: '\\(3^x = 9 = 3^2 \\Rightarrow x = 2\\).',
    },
    independent: [
      { prompt: 'Solve \\(5^x = 125\\).', solution: '\\(5^x = 5^3 \\Rightarrow x = 3\\).' },
      { prompt: 'Solve \\(7^{x-3} = 1\\).', solution: '\\(7^{x-3} = 7^0 \\Rightarrow x = 3\\).' },
      { prompt: 'Solve \\(3^{2x} = \\dfrac{1}{9}\\).', solution: '\\(3^{2x} = 3^{-2} \\Rightarrow 2x = -2 \\Rightarrow x = -1\\).' },
    ],
    application: {
      prompt: 'A lab culture doubles every hour: \\(N = 50 \\cdot 2^t\\). After how many hours does it reach \\(1600\\)?',
      solution: '\\(50 \\cdot 2^t = 1600 \\Rightarrow 2^t = 32 = 2^5 \\Rightarrow t = 5\\text{ hours}\\).',
    },
  },
];
