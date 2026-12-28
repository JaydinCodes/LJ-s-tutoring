import type { ConceptTeaching } from './lessonInstruction';

export type IntegerFormulaCard = {
  title: string;
  primaryFormula: string;
  chips: readonly { label: string; tex: string }[];
  alignedDerivation: string;
  trap: string;
};

export type IntegerExampleStep = {
  title: string;
  note: string;
  math: string;
};

export type IntegerWorkedExample = {
  levelTag: 'Level 1' | 'Level 2' | 'Level 3';
  prompt: string;
  steps: readonly [IntegerExampleStep, IntegerExampleStep, IntegerExampleStep];
  answer: string;
};

export type IntegerPracticeItem = {
  prompt: string;
  hint?: string;
  solution: string;
};

export type IntegerSectionId = 'T1-INT-01' | 'T1-INT-02' | 'T1-INT-03' | 'T1-INT-04';
export type IntegerVisualKind = 'numberLine' | 'signMatrix' | 'bodmasStepper' | 'bracketPower';

export type IntegerPathwaySection = {
  id: IntegerSectionId;
  subtopicId: string;
  group: string;
  skillCode: 'G9-NUM-INTEGERS-OPERATIONS' | 'G9-NUM-INTEGERS-POWERS-ROOTS';
  title: string;
  goal: string;
  hook: string;
  visualPrompt: string;
  visual: IntegerVisualKind;
  teaching: ConceptTeaching;
  formulaCard: IntegerFormulaCard;
  examples: readonly [IntegerWorkedExample, IntegerWorkedExample, IntegerWorkedExample];
  guided: IntegerPracticeItem & { hint: string };
  independent: readonly [IntegerPracticeItem, IntegerPracticeItem, IntegerPracticeItem];
  application: IntegerPracticeItem;
};

export const INTEGERS_TOPIC = 'INTEGERS' as const;

export const INTEGERS_SECTIONS: readonly IntegerPathwaySection[] = [
  {
    id: 'T1-INT-01',
    subtopicId: 't1-integer-operations',
    group: 'Integer operations',
    skillCode: 'G9-NUM-INTEGERS-OPERATIONS',
    title: 'Addition and subtraction',
    goal: 'Add and subtract signed integers by tracking direction on the number line.',
    hook: 'Sutherland starts at −3 °C. What happens when a −5 °C drop is removed?',
    visualPrompt: 'Move the sliders and toggle + / − to watch the jump direction flip.',
    visual: 'numberLine',
    teaching: {
      prerequisite: "Start at zero and step four places left. Four places right takes you back to zero because the moves are opposites.",
      reasoning: "Subtracting a number undoes adding it. Adding −3 moves left three places, so undoing that move takes you right three places. On a lift, removing a descent of three floors from floor −2 gives floor 1.",
      notation: "In \\(a-(-b)=a+b\\), a is the starting value and −b is the move being undone.",
      conditions: "Use the same unit throughout. The same idea applies to changes in floors and degrees.",
      misconception: "A minus attached to a number gives its direction. The minus between two numbers tells you to subtract.",
      check: {
        prompt: "A reading is −6 °C. A −4 °C correction was applied by mistake. Undo the correction.",
        solution: "−2 °C. Undoing a decrease of four increases the reading by four."
      }
    },
    formulaCard: {
      title: 'Direction & opposites',
      primaryFormula: 'a - (-b) = a + b',
      chips: [
        { label: 'Add negative', tex: 'a + (-b) = a - b' },
        { label: 'Opposite', tex: 'a + (-a) = 0' },
        { label: 'Distance', tex: '|b - a|' },
      ],
      alignedDerivation: '\\begin{aligned} -3 - (-5) &= -3 + 5 \\\\ &= 2 \\end{aligned}',
      trap: 'Two minus signs next to each other reverse direction: \\(-(-b) = +b\\).',
    },
    examples: [
      {
        levelTag: 'Level 1',
        prompt: 'Calculate \\(-7 + 12\\).',
        steps: [
          { title: 'Locate the start', note: 'Start at \\(-7\\), seven units left of zero.', math: '-7' },
          { title: 'Move right 12', note: 'Cross zero after 7 units, with 5 left.', math: '-7 + 7 + 5' },
          { title: 'Read the result', note: 'End 5 units right of zero.', math: '-7 + 12 = 5' },
        ],
        answer: '\\(5\\)',
      },
      {
        levelTag: 'Level 2',
        prompt: 'Calculate \\(-4 - (-9) + (-6)\\).',
        steps: [
          { title: 'Rewrite double signs', note: 'Replace \\(-(-9)\\) with \\(+9\\) and \\(+(-6)\\) with \\(-6\\).', math: '-4 + 9 - 6' },
          { title: 'Combine left to right', note: 'First add \\(-4 + 9 = 5\\).', math: '5 - 6' },
          { title: 'Finish subtracting', note: 'Step 6 left from 5.', math: '5 - 6 = -1' },
        ],
        answer: '\\(-1\\)',
      },
      {
        levelTag: 'Level 3',
        prompt: 'Find the integer \\(x\\) if \\(-11 - x = 4\\).',
        steps: [
          { title: 'Think direction', note: 'Moving from \\(-11\\) up to \\(4\\) needs \\(+15\\).', math: '-11 + 15 = 4' },
          { title: 'Match the form', note: 'Write \\(+15\\) as subtracting a negative.', math: '-11 - (-15) = 4' },
          { title: 'State the value', note: 'Compare directly to \\(-11 - x = 4\\).', math: 'x = -15' },
        ],
        answer: '\\(x = -15\\)',
      },
    ],
    guided: {
      prompt: 'Evaluate \\(-8 - (-13)\\).',
      hint: 'Rewrite \\(-(-13)\\) as \\(+13\\), then start at \\(-8\\).',
      solution: '\\(-8 - (-13) = -8 + 13 = 5\\).',
    },
    independent: [
      { prompt: 'Calculate \\(6 - 15\\).', solution: '\\(6 - 15 = -9\\).' },
      { prompt: 'Calculate \\(-14 + (-6) - (-10)\\).', solution: '\\(-14 - 6 + 10 = -20 + 10 = -10\\).' },
      { prompt: 'Find the temperature rise from \\(-6\\,^\\circ\\text{C}\\) to \\(11\\,^\\circ\\text{C}\\).', solution: '\\(11 - (-6) = 11 + 6 = 17\\,^\\circ\\text{C}\\).' },
    ],
    application: {
      prompt: 'A diver at \\(-18\\text{ m}\\) rises \\(7\\text{ m}\\), then drops \\(12\\text{ m}\\). How far below sea level is the diver now?',
      solution: '\\(-18 + 7 - 12 = -11 - 12 = -23\\text{ m}\\), so \\(23\\text{ m}\\) below sea level.',
    },
  },
  {
    id: 'T1-INT-02',
    subtopicId: 't1-integer-products',
    group: 'Integer operations',
    skillCode: 'G9-NUM-INTEGERS-OPERATIONS',
    title: 'Multiplication and division',
    goal: 'Predict the sign of any product or quotient before calculating its size.',
    hook: 'Why does multiplying two negatives produce a positive answer?',
    visualPrompt: 'Tap cells in the sign matrix and switch between × and ÷.',
    visual: 'signMatrix',
    teaching: {
      prerequisite: "Continue 4 × 3, 4 × 2 and 4 × 1 by decreasing the second factor. Each step drops the product by four.",
      reasoning: "The pattern continues through zero. A negative multiplier reverses the sign of the product with a positive multiplier. Reversing a negative product gives a positive.",
      notation: "In \\((-a)(-b)=ab\\), a and b are magnitudes. The negative signs give their opposites. A quotient reverses multiplication.",
      conditions: "The sign rules apply to non-zero factors. A zero factor gives a zero product. Division by zero is undefined.",
      misconception: "Adding −4 and −5 gives −9, because both moves point left. The two-negative sign rule here is for multiplication or division.",
      check: {
        prompt: "Use multiplication to justify \\(18\\div(-3)=-6\\).",
        solution: "\\((-6)(-3)=18\\). The quotient times the divisor gives the dividend."
      }
    },
    formulaCard: {
      title: 'Sign rules for × and ÷',
      primaryFormula: '(-a) \\times (-b) = +(ab)',
      chips: [
        { label: 'Same signs', tex: '(+)(+) = + \\quad (-)(-) = +' },
        { label: 'Different signs', tex: '(+)(-) = - \\quad (-)(+) = -' },
        { label: 'Zero', tex: '0 \\div (-a) = 0 \\quad (a \\neq 0)' },
      ],
      alignedDerivation: '\\begin{aligned} (-6) \\times (-4) \\div (-3) &= (+24) \\div (-3) \\\\ &= -8 \\end{aligned}',
      trap: 'Count the negative factors: even count gives \\(+\\), odd count gives \\(-\\).',
    },
    examples: [
      {
        levelTag: 'Level 1',
        prompt: 'Calculate \\((-7) \\times 6\\).',
        steps: [
          { title: 'Check the signs', note: 'Different signs give a negative product.', math: '(-) \\times (+) = (-)' },
          { title: 'Multiply sizes', note: 'Multiply the positive magnitudes.', math: '7 \\times 6 = 42' },
          { title: 'Attach the sign', note: 'Combine sign and size.', math: '(-7) \\times 6 = -42' },
        ],
        answer: '\\(-42\\)',
      },
      {
        levelTag: 'Level 2',
        prompt: 'Calculate \\(\\dfrac{(-5) \\times (-12)}{-15}\\).',
        steps: [
          { title: 'Evaluate numerator', note: 'Two negatives multiply to a positive.', math: '(-5) \\times (-12) = 60' },
          { title: 'Check quotient sign', note: 'Positive divided by negative is negative.', math: '\\dfrac{+60}{-15}' },
          { title: 'Divide', note: '\\(60 \\div 15 = 4\\) with a minus sign.', math: '\\dfrac{60}{-15} = -4' },
        ],
        answer: '\\(-4\\)',
      },
      {
        levelTag: 'Level 3',
        prompt: 'Determine the sign and value of \\((-2) \\times (-3) \\times (-1) \\times 5\\).',
        steps: [
          { title: 'Count negatives', note: 'Three negative factors (odd) → negative result.', math: '(-)(-)(-)(+) = (-)' },
          { title: 'Multiply magnitudes', note: 'Pair \\(2 \\times 5 = 10\\) first for speed.', math: '(2 \\times 5) \\times 3 \\times 1 = 30' },
          { title: 'Combine', note: 'Apply the negative sign.', math: '-30' },
        ],
        answer: '\\(-30\\)',
      },
    ],
    guided: {
      prompt: 'Evaluate \\((-48) \\div (-6)\\).',
      hint: 'Both numbers are negative. What sign does same ÷ same produce?',
      solution: 'Same signs give positive: \\((-48) \\div (-6) = 8\\).',
    },
    independent: [
      { prompt: 'Calculate \\(9 \\times (-8)\\).', solution: '\\(9 \\times (-8) = -72\\).' },
      { prompt: 'Calculate \\((-4) \\times (-3) \\times (-5)\\).', solution: '\\(12 \\times (-5) = -60\\).' },
      { prompt: 'Calculate \\(\\dfrac{-36 + 12}{-6}\\).', solution: '\\(\\dfrac{-24}{-6} = 4\\).' },
    ],
    application: {
      prompt: 'A cold room cools by \\(-3\\,^\\circ\\text{C}\\) each hour for 5 hours, then warms by \\(+2\\,^\\circ\\text{C}\\) for 3 hours. Find the net change.',
      solution: '\\(5 \\times (-3) + 3 \\times 2 = -15 + 6 = -9\\,^\\circ\\text{C}\\).',
    },
  },
  {
    id: 'T1-INT-03',
    subtopicId: 't1-integer-properties',
    group: 'Integer operations',
    skillCode: 'G9-NUM-INTEGERS-OPERATIONS',
    title: 'Properties and order of operations',
    goal: 'Apply integer laws and BODMAS to simplify mixed expressions cleanly.',
    hook: 'One misplaced step in a mixed expression flips the entire answer.',
    visualPrompt: 'Step through the highlighted operations in strict BODMAS order.',
    visual: 'bodmasStepper',
    teaching: {
      prerequisite: "Compare 2 × 3 + 2 × 4 with 2 × (3 + 4). Both count the same objects.",
      reasoning: "Operation order keeps the meaning of an expression clear. The distributive law counts each part once for every copy of the whole group.",
      notation: "In \\(a(b+c)=ab+ac\\), a is the common multiplier and b and c are the two parts.",
      conditions: "Evaluate brackets and powers first. Read multiplication and division at the same priority from left to right, and do the same for addition and subtraction.",
      misconception: "\\(18\\div3\\times2\\) equals 12. Multiplying 3 by 2 first changes the grouping.",
      check: {
        prompt: "A learner writes \\(-2(5-7)=-10-14\\). Explain and correct the error.",
        solution: "The second product is \\((-2)(-7)=14\\). The value is \\(-10+14=4\\)."
      }
    },
    formulaCard: {
      title: 'Laws & BODMAS',
      primaryFormula: 'a(b + c) = ab + ac',
      chips: [
        { label: 'Commutative', tex: 'a + b = b + a' },
        { label: 'Associative', tex: '(ab)c = a(bc)' },
        { label: 'Order', tex: '\\text{B} \\rightarrow \\text{O} \\rightarrow \\text{DM} \\rightarrow \\text{AS}' },
      ],
      alignedDerivation: '\\begin{aligned} -4(3 - 8) + (-6) \\div 2 &= -4(-5) + (-3) \\\\ &= 20 - 3 \\\\ &= 17 \\end{aligned}',
      trap: 'Multiplication and division tie: work strictly left to right.',
    },
    examples: [
      {
        levelTag: 'Level 1',
        prompt: 'Calculate \\(10 - 3 \\times (-4)\\).',
        steps: [
          { title: 'Multiply first', note: 'Do \\(3 \\times (-4)\\) before subtracting.', math: '3 \\times (-4) = -12' },
          { title: 'Rewrite cleanly', note: 'Substitute back into the expression.', math: '10 - (-12)' },
          { title: 'Finish', note: 'Subtracting a negative adds.', math: '10 + 12 = 22' },
        ],
        answer: '\\(22\\)',
      },
      {
        levelTag: 'Level 2',
        prompt: 'Use the distributive law to calculate \\(-6 \\times 19\\) mentally.',
        steps: [
          { title: 'Split 19', note: 'Write \\(19\\) as \\(20 - 1\\).', math: '-6(20 - 1)' },
          { title: 'Distribute −6', note: 'Multiply \\(-6\\) into both terms.', math: '-6(20) - (-6)(1)' },
          { title: 'Simplify', note: 'Combine \\(-120 + 6\\).', math: '-120 + 6 = -114' },
        ],
        answer: '\\(-114\\)',
      },
      {
        levelTag: 'Level 3',
        prompt: 'Evaluate \\(-2[5 - 3(4 - 7)]\\).',
        steps: [
          { title: 'Innermost bracket', note: 'Simplify \\(4 - 7 = -3\\).', math: '-2[5 - 3(-3)]' },
          { title: 'Multiply inside', note: 'Compute \\(-3(-3) = +9\\), then add 5.', math: '-2[5 + 9] = -2[14]' },
          { title: 'Outer product', note: 'Multiply by \\(-2\\).', math: '-2 \\times 14 = -28' },
        ],
        answer: '\\(-28\\)',
      },
    ],
    guided: {
      prompt: 'Evaluate \\(-5 \\times (2 - 6) - 8\\).',
      hint: 'Simplify inside \\((2 - 6)\\) first, then multiply by \\(-5\\).',
      solution: '\\(-5 \\times (-4) - 8 = 20 - 8 = 12\\).',
    },
    independent: [
      { prompt: 'Calculate \\(-12 \\div 3 \\times (-2)\\).', solution: 'Left to right: \\((-4) \\times (-2) = 8\\).' },
      { prompt: 'Calculate \\(7 - (-3)(5 - 9)\\).', solution: '\\(7 - (-3)(-4) = 7 - 12 = -5\\).' },
      { prompt: 'Use the distributive law to simplify \\(-8(10 - 3)\\).', solution: '\\(-80 + 24 = -56\\).' },
    ],
    application: {
      prompt: 'Insert one pair of brackets into \\(12 - 4 \\times 2 - 5\\) so the result equals \\(24\\).',
      solution: '\\((12 - 4) \\times (2 - 5)\\) gives \\(-24\\); try \\(12 - 4 \\times (2 - 5) = 12 - 4(-3) = 12 + 12 = 24\\).',
    },
  },
  {
    id: 'T1-INT-04',
    subtopicId: 't1-integer-powers',
    group: 'Integer powers and roots',
    skillCode: 'G9-NUM-INTEGERS-POWERS-ROOTS',
    title: 'Powers, brackets and roots',
    goal: 'Distinguish \\((-a)^n\\) from \\(-a^n\\) and evaluate square and cube roots of integers.',
    hook: 'Why do \\((-3)^2\\) and \\(-3^2\\) give opposite answers on your calculator?',
    visualPrompt: 'Compare bracketed vs unbracketed powers, then switch to roots.',
    visual: 'bracketPower',
    teaching: {
      prerequisite: "Expand \\(3^2\\) as two factors, \\(3\\times3\\).",
      reasoning: "Brackets make the negative sign part of the base. An even number of negative factors can be paired. A cube of a negative number has one unpaired negative factor.",
      notation: "In \\((-a)^2\\) the bracket is squared. In \\(-a^2\\) the opposite of the completed square is taken. \\(\\sqrt{a}\\) denotes the non-negative square root.",
      conditions: "Negative numbers have real cube roots. A negative number has no real square root.",
      misconception: "Both 4 and −4 square to 16, but the single value \\(\\sqrt{16}\\) is 4.",
      check: {
        prompt: "Compare \\((-5)^2\\), \\(-5^2\\) and \\(\\sqrt{25}\\). Why do the first two differ?",
        solution: "25, −25 and 5. Only the first expression makes the minus part of the base."
      }
    },
    formulaCard: {
      title: 'Brackets protect the sign',
      primaryFormula: '(-a)^2 = a^2 \\quad \\text{but} \\quad -a^2 = -(a^2)',
      chips: [
        { label: 'Odd power', tex: '(-a)^3 = -(a^3)' },
        { label: 'Cube root', tex: '\\sqrt[3]{-a^3} = -a' },
        { label: 'Square root', tex: '\\sqrt{-a^2} \\notin \\mathbb{R}' },
      ],
      alignedDerivation: '\\begin{aligned} (-3)^2 - 3^2 + \\sqrt[3]{-27} &= 9 - 9 + (-3) \\\\ &= -3 \\end{aligned}',
      trap: 'Without brackets, the exponent only acts on the number—never the minus sign.',
    },
    examples: [
      {
        levelTag: 'Level 1',
        prompt: 'Evaluate \\((-5)^2\\) and \\(-5^2\\).',
        steps: [
          { title: 'With brackets', note: 'Base is \\(-5\\); square the minus too.', math: '(-5)^2 = (-5)(-5) = 25' },
          { title: 'Without brackets', note: 'Base is \\(5\\); apply the minus afterwards.', math: '-5^2 = -(5 \\times 5) = -25' },
          { title: 'Compare', note: 'They are additive inverses.', math: '25 \\neq -25' },
        ],
        answer: '\\((-5)^2 = 25\\) and \\(-5^2 = -25\\)',
      },
      {
        levelTag: 'Level 2',
        prompt: 'Calculate \\(\\sqrt[3]{-64} + (-2)^3\\).',
        steps: [
          { title: 'Find the cube root', note: 'Since \\((-4)^3 = -64\\), the root is \\(-4\\).', math: '\\sqrt[3]{-64} = -4' },
          { title: 'Cube −2', note: 'Odd power keeps the negative sign.', math: '(-2)^3 = -8' },
          { title: 'Add', note: 'Combine both negative terms.', math: '-4 + (-8) = -12' },
        ],
        answer: '\\(-12\\)',
      },
      {
        levelTag: 'Level 3',
        prompt: 'Evaluate \\(\\dfrac{\\sqrt{81} - (-4)^2}{-3^2 + 2}\\).',
        steps: [
          { title: 'Simplify powers & root', note: '\\(\\sqrt{81} = 9\\), \\((-4)^2 = 16\\), \\(-3^2 = -9\\).', math: '\\dfrac{9 - 16}{-9 + 2}' },
          { title: 'Compute top & bottom', note: 'Both numerator and denominator equal \\(-7\\).', math: '\\dfrac{-7}{-7}' },
          { title: 'Divide', note: 'Same signs divide to \\(+1\\).', math: '\\dfrac{-7}{-7} = 1' },
        ],
        answer: '\\(1\\)',
      },
    ],
    guided: {
      prompt: 'Evaluate \\(-4^2 + (-4)^2\\).',
      hint: 'Check which term has brackets around the minus sign.',
      solution: '\\(-4^2 = -16\\) and \\((-4)^2 = 16\\), so \\(-16 + 16 = 0\\).',
    },
    independent: [
      { prompt: 'Evaluate \\((-3)^3 - (-2)^2\\).', solution: '\\(-27 - 4 = -31\\).' },
      { prompt: 'Evaluate \\(\\sqrt[3]{-125} + \\sqrt{36}\\).', solution: '\\(-5 + 6 = 1\\).' },
      { prompt: 'State whether \\(\\sqrt{-9}\\) is a real number and justify briefly.', solution: 'Not real: no real number squared gives a negative value.' },
    ],
    application: {
      prompt: 'For which integer values of \\(n\\) is \\((-1)^n + (-1)^{n+1} = 0\\)? Justify your answer.',
      solution: 'Every integer \\(n\\): one of \\(n\\) and \\(n+1\\) is even (gives \\(+1\\)) and the other is odd (gives \\(-1\\)), so their sum is always \\(1 + (-1) = 0\\).',
    },
  },
];

export function selectIntegersSection(skillCode: string, sectionId: string | null): IntegerPathwaySection | undefined {
  if (sectionId) {
    const exact = INTEGERS_SECTIONS.find((section) => section.id === sectionId && section.skillCode === skillCode);
    if (exact) return exact;
  }
  return INTEGERS_SECTIONS.find((section) => section.skillCode === skillCode);
}
