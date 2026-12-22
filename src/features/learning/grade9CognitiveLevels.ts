/**
 * South African DBE CAPS Senior Phase (Grade 9) Mathematics cognitive levels,
 * behaviour-based thinking processes, topic walkthroughs and honest paper-mark
 * projection helpers.
 *
 * Self-check readiness projections are formative study guidance only and never
 * replace authoritative recorded assessment marks or mastery states.
 */

export type CognitiveLevel = 1 | 2 | 3 | 4;

export type DiagramId =
  | 'patterns-tiles'
  | 'functions-machine'
  | 'linear-graph'
  | 'parallel-transversal'
  | 'triangle-angles'
  | 'composite-area'
  | 'prism-net'
  | 'transform-grid';

export type CognitiveLevelSpec = Readonly<{
  level: CognitiveLevel;
  name: string;
  shortName: string;
  paperWeight: number;
  capsSummary: string;
  lessonStageLink: string;
  behaviourGoal: string;
  thinkingProcess: readonly string[];
}>;

export const CAPS_COGNITIVE_LEVELS: readonly CognitiveLevelSpec[] = [
  {
    level: 1,
    name: 'Knowledge',
    shortName: 'Knowledge',
    paperWeight: 25,
    capsSummary: 'Recall facts, definitions, formulas, symbols and read values directly from a table or diagram.',
    lessonStageLink: 'Built in Discover and Guided',
    behaviourGoal: 'Recognise what a maths term, symbol or rule means without guessing.',
    thinkingProcess: [
      'Read the key mathematical word or symbol in the question.',
      'Recall the exact definition, fact or formula linked to it.',
      'Give the direct answer and check units or signs.',
    ],
  },
  {
    level: 2,
    name: 'Routine Procedures',
    shortName: 'Routine',
    paperWeight: 45,
    capsSummary: 'Carry out familiar multi-step methods, calculations and standard constructions accurately.',
    lessonStageLink: 'Practised in Guided and Independent Practise',
    behaviourGoal: 'Follow a reliable step-by-step method from start to finish and verify the result.',
    thinkingProcess: [
      'Identify which standard method or formula fits the given values.',
      'Write each calculation step in order rather than skipping in your head.',
      'Check the sign, unit or inverse operation to catch slips.',
    ],
  },
  {
    level: 3,
    name: 'Complex Procedures',
    shortName: 'Complex',
    paperWeight: 20,
    capsSummary: 'Connect two or more concepts, choose a strategy without being prompted, or translate across representations.',
    lessonStageLink: 'Targeted in Independent Practise and Apply',
    behaviourGoal: 'Decide which maths tool to use and link multiple steps across a diagram, table or equation.',
    thinkingProcess: [
      'List what is given and what is still missing — spot the hidden link.',
      'Choose the right sequence of tools (for example, diagram to equation, or rule to constraint).',
      'Carry out the linked steps cleanly and verify the answer fits every given condition.',
    ],
  },
  {
    level: 4,
    name: 'Problem-Solving',
    shortName: 'Problem-Solving',
    paperWeight: 10,
    capsSummary: 'Tackle unfamiliar contexts, test or disprove a claim, justify conclusions and check real-world assumptions.',
    lessonStageLink: 'Core focus of Apply',
    behaviourGoal: 'Break open an unfamiliar problem, test constraints and justify why your conclusion must hold.',
    thinkingProcess: [
      'Unpack the claim or unfamiliar context in plain words before calculating.',
      'Test cases, sketch a quick model or write an equation to expose the structure.',
      'Check boundary cases or hidden assumptions that could break a quick answer.',
      'State your conclusion clearly and back it up with a mathematical reason.',
    ],
  },
] as const;

export const CAPS_TOTAL_PAPER_WEIGHT = CAPS_COGNITIVE_LEVELS.reduce(
  (sum, item) => sum + item.paperWeight,
  0,
);

export type LevelWalkthrough = Readonly<{
  level: CognitiveLevel;
  prompt: string;
  thinkingSteps: readonly string[];
  answer: string;
  whyThisLevel: string;
}>;

export type TopicCognitiveGuide = Readonly<{
  topicCode: string;
  title: string;
  diagramId?: DiagramId;
  diagramNote?: string;
  levels: Readonly<Record<CognitiveLevel, LevelWalkthrough>>;
}>;

function topicGuide(
  topicCode: string,
  title: string,
  levels: readonly [LevelWalkthrough, LevelWalkthrough, LevelWalkthrough, LevelWalkthrough],
  diagram?: { id: DiagramId; note: string },
): TopicCognitiveGuide {
  return {
    topicCode,
    title,
    diagramId: diagram?.id,
    diagramNote: diagram?.note,
    levels: {
      1: levels[0],
      2: levels[1],
      3: levels[2],
      4: levels[3],
    },
  };
}

export const GRADE9_TOPIC_COGNITIVE_GUIDES: readonly TopicCognitiveGuide[] = [
  topicGuide('WHOLE-NUMBERS', 'Whole numbers', [
    {
      level: 1,
      prompt: 'State whether 24 is a multiple or a factor of 6, and list all prime factors of 12.',
      thinkingSteps: [
        'Recall that a factor divides evenly into a number, while a multiple is obtained by multiplying it.',
        'Check \\(24 = 6 \\times 4\\), so 24 is a multiple of 6.',
        'Split 12 into primes: \\(12 = 2 \\times 2 \\times 3\\), so its prime factors are 2 and 3.',
      ],
      answer: '24 is a multiple of 6; the prime factors of 12 are 2 and 3.',
      whyThisLevel: 'Direct recall of definitions and small prime facts.',
    },
    {
      level: 2,
      prompt: 'Use prime factorisation to find the HCF of 24 and 36.',
      thinkingSteps: [
        'Write each number as a product of primes: \\(24 = 2^3 \\times 3\\) and \\(36 = 2^2 \\times 3^2\\).',
        'Select the lowest shared power of every common prime: \\(2^2\\) and \\(3^1\\).',
        'Multiply the shared primes: \\(2^2 \\times 3 = 12\\).',
      ],
      answer: '\\(\\text{HCF}(24; 36) = 12\\).',
      whyThisLevel: 'Follows the standard prime-factor procedure without an unfamiliar twist.',
    },
    {
      level: 3,
      prompt: 'A school packs 84 oranges and 60 bananas into the greatest possible number of identical snack packs with nothing left over. How many of each fruit go into one pack?',
      thinkingSteps: [
        'Recognise that equal packs with no leftovers requires the greatest common divisor (HCF), not LCM.',
        'Factorise both totals: \\(84 = 2^2 \\times 3 \\times 7\\) and \\(60 = 2^2 \\times 3 \\times 5\\), giving \\(\\text{HCF} = 12\\) packs.',
        'Divide each total by 12 to answer the actual question about pack contents: \\(84 \\div 12 = 7\\) oranges and \\(60 \\div 12 = 5\\) bananas.',
      ],
      answer: '12 identical packs, each with 7 oranges and 5 bananas.',
      whyThisLevel: 'Requires choosing HCF from context and completing a second step to interpret each pack.',
    },
    {
      level: 4,
      prompt: 'A friend claims 6 identical packs can use all 24 naartjies and 40 juice boxes. Test the claim, find the greatest valid number of packs, and explain why no larger number works.',
      thinkingSteps: [
        'Test the claim against both totals: \\(24 \\div 6 = 4\\) works, but \\(40 \\div 6 = 6\\) remainder 4 fails.',
        'Factorise both numbers: \\(24 = 2^3 \\times 3\\) and \\(40 = 2^3 \\times 5\\), so the shared primes give \\(\\text{HCF} = 8\\).',
        'Check pack contents: \\(24 \\div 8 = 3\\) naartjies and \\(40 \\div 8 = 5\\) juice boxes.',
        'Justify maximality: 3 and 5 share no common factor greater than 1, so no larger pack count divides both.',
      ],
      answer: 'The claim is false because 6 does not divide 40. The greatest count is 8 packs (3 naartjies and 5 juice boxes each).',
      whyThisLevel: 'Evaluates a claim, handles leftovers, and requires a mathematical justification.',
    },
  ]),
  topicGuide('INTEGERS', 'Integers', [
    {
      level: 1,
      prompt: 'Write the additive inverse of \\(-9\\) and state the sign of \\((-4) \\times (-7)\\).',
      thinkingSteps: [
        'Recall that an additive inverse sums with the number to give 0, so the inverse of \\(-9\\) is \\(9\\).',
        'Recall that the product of two negative integers is positive.',
      ],
      answer: 'Additive inverse is 9; the product is positive.',
      whyThisLevel: 'Direct recall of integer properties and sign rules.',
    },
    {
      level: 2,
      prompt: 'Calculate \\(-5 \\times (3 - 7) + (-2)^3\\).',
      thinkingSteps: [
        'Evaluate brackets and powers first: \\(3 - 7 = -4\\) and \\((-2)^3 = -8\\).',
        'Multiply before adding: \\(-5 \\times (-4) = 20\\).',
        'Add the results: \\(20 + (-8) = 12\\).',
      ],
      answer: '12',
      whyThisLevel: 'Applies standard order of operations with signed numbers and cubes.',
    },
    {
      level: 3,
      prompt: 'Compare \\(-5^2\\) and \\((-5)^2\\), then evaluate \\(\\frac{\\sqrt[3]{-64} - (-5)^2}{-5^2 + 28}\\).',
      thinkingSteps: [
        'Distinguish the base of each power: \\(-5^2 = -25\\) while \\((-5)^2 = 25\\).',
        'Find the cube root: \\(\\sqrt[3]{-64} = -4\\).',
        'Compute numerator \\(-4 - 25 = -29\\) and denominator \\(-25 + 28 = 3\\).',
      ],
      answer: '\\(-\\frac{29}{3}\\)',
      whyThisLevel: 'Combines negative-base conventions, roots and signed fractions in one linked expression.',
    },
    {
      level: 4,
      prompt: 'A learner says \\(a - b = b - a\\) is never true for integers. Disprove the claim and describe every pair \\((a; b)\\) that makes it true.',
      thinkingSteps: [
        'Test a simple equal pair such as \\(a = 4, b = 4\\): both sides equal 0, so the claim is false.',
        'Rearrange \\(a - b = b - a\\) to get \\(2a = 2b\\), which simplifies to \\(a = b\\).',
        'Conclude that equality holds if and only if both integers are equal.',
      ],
      answer: 'False. Counterexample: \\(4 - 4 = 4 - 4 = 0\\). It holds whenever \\(a = b\\).',
      whyThisLevel: 'Requires constructing a counterexample and generalising all valid cases.',
    },
  ]),
  topicGuide('EXPONENTS', 'Exponents', [
    {
      level: 1,
      prompt: 'Identify the base and exponent in \\(5^4\\), and state the value of \\(7^0\\).',
      thinkingSteps: [
        'Read the repeated factor as the base (5) and the count as the exponent (4).',
        'Recall that any non-zero base to the power of 0 equals 1.',
      ],
      answer: 'Base 5, exponent 4; \\(7^0 = 1\\).',
      whyThisLevel: 'Direct recall of exponential notation and the zero-exponent law.',
    },
    {
      level: 2,
      prompt: 'Simplify \\(\\frac{a^5 \\times a^2}{a^3}\\) for \\(a \\neq 0\\) and write \\(0.00042\\) in scientific notation.',
      thinkingSteps: [
        'Add exponents in the numerator: \\(a^{5+2} = a^7\\), then subtract for division: \\(a^{7-3} = a^4\\).',
        'Move the decimal point 4 places right to put the coefficient between 1 and 10: \\(4.2 \\times 10^{-4}\\).',
      ],
      answer: '\\(a^4\\) and \\(4.2 \\times 10^{-4}\\).',
      whyThisLevel: 'Standard application of exponent laws and scientific notation.',
    },
    {
      level: 3,
      prompt: 'Simplify \\(\\frac{(2x^2y^{-1})^3}{4x^4y}\\) with positive exponents (\\(x, y \\neq 0\\)).',
      thinkingSteps: [
        'Apply the outer cube to every factor in the numerator: \\(2^3 x^6 y^{-3} = 8x^6y^{-3}\\).',
        'Divide coefficients \\(8 \\div 4 = 2\\) and subtract matching exponents: \\(x^{6-4} = x^2\\) and \\(y^{-3-1} = y^{-4}\\).',
        'Rewrite the negative exponent as a positive exponent in the denominator: \\(\\frac{2x^2}{y^4}\\).',
      ],
      answer: '\\(\\frac{2x^2}{y^4}\\)',
      whyThisLevel: 'Coordinates multiple exponent laws simultaneously and enforces positive-exponent form.',
    },
    {
      level: 4,
      prompt: 'Without a calculator, explain why \\(2^{-3}\\) is positive, not \\(-8\\), and determine which is larger: \\(3.8 \\times 10^{-4}\\) or \\(9.1 \\times 10^{-5}\\).',
      thinkingSteps: [
        'Extend the division pattern \\(2^2=4, 2^1=2, 2^0=1\\) by dividing by 2 three more times to get \\(2^{-3} = \\frac{1}{8} > 0\\).',
        'Rewrite \\(3.8 \\times 10^{-4} = 38 \\times 10^{-5}\\) so both share the same power of ten.',
        'Compare coefficients: \\(38 > 9.1\\), so \\(3.8 \\times 10^{-4}\\) is more than four times larger.',
      ],
      answer: '\\(2^{-3} = \\frac{1}{8} > 0\\) because negative exponents denote reciprocals; \\(3.8 \\times 10^{-4}\\) is larger.',
      whyThisLevel: 'Corrects a deep misconception with reasoning and compares scales without routine decimals.',
    },
  ]),
  topicGuide('NUMERIC-GEOMETRIC-PATTERNS', 'Numeric and geometric patterns', [
    {
      level: 1,
      prompt: 'In the tile diagram (4, 7, 10, …), state the constant difference and write the 4th term.',
      thinkingSteps: [
        'Count tiles in Steps 1, 2 and 3 from the diagram: 4, 7, 10.',
        'Subtract consecutive terms: \\(7 - 4 = 3\\) and \\(10 - 7 = 3\\).',
        'Add 3 to the 3rd term: \\(10 + 3 = 13\\).',
      ],
      answer: 'Constant difference is 3; the 4th term is 13.',
      whyThisLevel: 'Reads counts directly from the diagram and extends by one step.',
    },
    {
      level: 2,
      prompt: 'Find the general rule \\(T_n\\) for the tile pattern 4, 7, 10, … and calculate the 20th term.',
      thinkingSteps: [
        'Use the constant difference 3 as the multiplier of position \\(n\\): start with \\(3n\\).',
        'Test at \\(n = 1\\): \\(3(1) = 3\\), which needs \\(+1\\) to match 4, so \\(T_n = 3n + 1\\).',
        'Verify at \\(n = 3\\): \\(3(3) + 1 = 10\\), then substitute \\(n = 20\\): \\(T_{20} = 61\\).',
      ],
      answer: '\\(T_n = 3n + 1\\); \\(T_{20} = 61\\).',
      whyThisLevel: 'Standard linear-rule derivation and substitution.',
    },
    {
      level: 3,
      prompt: 'Which step in the tile pattern \\(T_n = 3n + 1\\) uses exactly 46 tiles? Explain how the diagram shows why the "+1" never grows.',
      thinkingSteps: [
        'Set the rule equal to the target tile count: \\(3n + 1 = 46\\).',
        'Solve backwards: \\(3n = 45\\), so \\(n = 15\\).',
        'Connect algebra to the diagram: 1 anchor tile stays fixed on the left while each new step adds one column of 3 tiles.',
      ],
      answer: 'Step 15; the "+1" is the single starting anchor tile that remains unchanged in every step.',
      whyThisLevel: 'Reverses the formula using an equation and links symbolic structure to the visual figure.',
    },
    {
      level: 4,
      prompt: 'Can any step in this pattern have exactly 50 tiles? Justify your answer mathematically.',
      thinkingSteps: [
        'Set \\(3n + 1 = 50\\) and solve: \\(3n = 49\\), so \\(n = \\frac{49}{3} = 16\\frac{1}{3}\\).',
        'Check the domain constraint: a step position \\(n\\) must be a positive natural number.',
        'Conclude that 50 is impossible because 49 is not divisible by 3 (Step 16 has 49 tiles and Step 17 has 52).',
      ],
      answer: 'No. Solving \\(3n + 1 = 50\\) gives \\(n = 16\\frac{1}{3}\\), which is not a whole step number.',
      whyThisLevel: 'Tests feasibility under a hidden natural-number constraint and justifies the impossibility.',
    },
  ], {
    id: 'patterns-tiles',
    note: 'Visual growing tile diagram showing the fixed anchor tile plus 3 added tiles per step.',
  }),
  topicGuide('FUNCTIONS-RELATIONSHIPS', 'Functions and relationships', [
    {
      level: 1,
      prompt: 'Using the flow diagram \\(y = 2x + 3\\), find the output \\(y\\) when the input is \\(x = 4\\).',
      thinkingSteps: [
        'Feed \\(x = 4\\) into the first operation: \\(4 \\times 2 = 8\\).',
        'Feed 8 into the second operation: \\(8 + 3 = 11\\).',
      ],
      answer: '\\(y = 11\\).',
      whyThisLevel: 'Direct forward substitution through a given flow rule.',
    },
    {
      level: 2,
      prompt: 'For the rule \\(y = 2x + 3\\), work backwards through the flow diagram to find the input \\(x\\) when the output is \\(y = 19\\).',
      thinkingSteps: [
        'Reverse the last operation first: subtract 3 from 19 to get 16.',
        'Reverse the first operation: divide 16 by 2 to get 8.',
        'Check forward: \\(2(8) + 3 = 19\\).',
      ],
      answer: '\\(x = 8\\).',
      whyThisLevel: 'Routine inverse-operation procedure on a two-step function.',
    },
    {
      level: 3,
      prompt: 'A table shows \\((0; 3), (1; 5), (2; 7)\\). Match it to its formula and explain why \\(y = 3x + 2\\) does not represent the same relationship.',
      thinkingSteps: [
        'Check the output change per unit increase in \\(x\\): \\(y\\) increases by 2 each time, and at \\(x = 0\\), \\(y = 3\\), giving \\(y = 2x + 3\\).',
        'Test the competing rule \\(y = 3x + 2\\) at \\(x = 0\\): it gives 2, not 3 (though both agree at \\(x = 1\\), giving 5).',
        'Conclude that matching one ordered pair is not enough; equivalent representations must match every pair.',
      ],
      answer: 'The table matches \\(y = 2x + 3\\). Although \\(y = 3x + 2\\) also passes through \\((1; 5)\\), it fails at \\(x = 0\\) and \\(x = 2\\).',
      whyThisLevel: 'Translates across table and formula and diagnoses a partial-match trap.',
    },
    {
      level: 4,
      prompt: 'Two function machines use the same operations (\\(\\times 2\\) and \\(+3\\)) in opposite orders. Does any input \\(x\\) produce the same output from both machines? Prove your answer.',
      thinkingSteps: [
        'Write both rules: Machine A is \\(y = 2x + 3\\); Machine B is \\(y = 2(x + 3) = 2x + 6\\).',
        'Set them equal: \\(2x + 3 = 2x + 6\\).',
        'Subtract \\(2x\\) from both sides to get \\(3 = 6\\), a contradiction.',
        'Explain in context: Machine B always outputs 3 more than Machine A, so their outputs never match.',
      ],
      answer: 'No input produces equal outputs because \\(2x + 6\\) is always 3 more than \\(2x + 3\\).',
      whyThisLevel: 'Requires algebraic modelling of an unfamiliar comparison and interpreting a contradiction.',
    },
  ], {
    id: 'functions-machine',
    note: 'Interactive function flow machine showing forward and inverse operations.',
  }),
  topicGuide('ALGEBRAIC-EXPRESSIONS', 'Algebraic expressions', [
    {
      level: 1,
      prompt: 'In \\(5x^2 - 4x - 9\\), state the number of terms, the coefficient of \\(x\\) and the constant term.',
      thinkingSteps: [
        'Separate terms at the signs: \\(5x^2\\), \\(-4x\\) and \\(-9\\) (3 terms: a trinomial).',
        'Keep the sign attached to the term: the coefficient of \\(x\\) is \\(-4\\), and the constant is \\(-9\\).',
      ],
      answer: '3 terms; coefficient of \\(x\\) is \\(-4\\); constant is \\(-9\\).',
      whyThisLevel: 'Direct identification of algebraic language and signs.',
    },
    {
      level: 2,
      prompt: 'Expand and simplify \\((x + 3)^2\\) and factorise \\(x^2 + 5x + 6\\).',
      thinkingSteps: [
        'Rewrite \\((x + 3)^2 = (x + 3)(x + 3) = x^2 + 3x + 3x + 9 = x^2 + 6x + 9\\).',
        'For \\(x^2 + 5x + 6\\), find two integers multiplying to 6 and adding to 5: 2 and 3, giving \\((x + 2)(x + 3)\\).',
      ],
      answer: '\\(x^2 + 6x + 9\\) and \\((x + 2)(x + 3)\\).',
      whyThisLevel: 'Standard binomial expansion and quadratic trinomial factorisation.',
    },
    {
      level: 3,
      prompt: 'Simplify \\(\\frac{2x^2 - 8}{x^2 - x - 6}\\) and state all excluded values of \\(x\\).',
      thinkingSteps: [
        'Factorise numerator completely: take out 2 first, then difference of squares: \\(2(x^2 - 4) = 2(x - 2)(x + 2)\\).',
        'Factorise denominator: \\((x - 3)(x + 2)\\), so \\(x \\neq 3\\) and \\(x \\neq -2\\).',
        'Cancel the common factor \\((x + 2)\\) to get \\(\\frac{2(x - 2)}{x - 3}\\), keeping both restrictions.',
      ],
      answer: '\\(\\frac{2(x - 2)}{x - 3}\\) for \\(x \\neq 3\\) and \\(x \\neq -2\\).',
      whyThisLevel: 'Combines two factorisation methods, fraction cancellation and domain restrictions.',
    },
    {
      level: 4,
      prompt: 'A learner cancels \\(x\\) in \\(\\frac{x + 4}{x}\\) to write \\(4\\). Use a numerical test and factor reasoning to show why this is invalid.',
      thinkingSteps: [
        'Substitute \\(x = 2\\): the original expression gives \\(\\frac{2 + 4}{2} = 3\\), which is not 4.',
        'Explain the rule: only common factors of the whole numerator and denominator can cancel; \\(x\\) is added to 4, not multiplied by it.',
        'Show the valid split instead: \\(\\frac{x + 4}{x} = 1 + \\frac{4}{x}\\).',
      ],
      answer: 'Invalid. At \\(x = 2\\) the expression equals 3, not 4. Only common factors cancel, not added terms.',
      whyThisLevel: 'Critiques an algebraic misconception with both a counterexample and structural justification.',
    },
  ]),
  topicGuide('ALGEBRAIC-EQUATIONS', 'Algebraic equations', [
    {
      level: 1,
      prompt: 'Check by substitution whether \\(x = 5\\) is a solution to \\(3x - 4 = 11\\).',
      thinkingSteps: [
        'Substitute \\(x = 5\\) into the left-hand side: \\(3(5) - 4 = 15 - 4 = 11\\).',
        'Compare with the right-hand side (11): both sides match.',
      ],
      answer: 'Yes, \\(x = 5\\) satisfies the equation.',
      whyThisLevel: 'Direct substitution check without rearranging.',
    },
    {
      level: 2,
      prompt: 'Solve \\(2(x - 3) = x + 5\\).',
      thinkingSteps: [
        'Expand the bracket: \\(2x - 6 = x + 5\\).',
        'Collect variable terms on one side and constants on the other: \\(2x - x = 5 + 6\\).',
        'Read the solution \\(x = 11\\) and check: \\(2(8) = 16\\) and \\(11 + 5 = 16\\).',
      ],
      answer: '\\(x = 11\\).',
      whyThisLevel: 'Standard multi-step linear equation with brackets.',
    },
    {
      level: 3,
      prompt: 'Solve \\(x^2 + 2x = 15\\) by factorising.',
      thinkingSteps: [
        'Rearrange to make one side zero before using the zero-product rule: \\(x^2 + 2x - 15 = 0\\).',
        'Factorise the trinomial: \\((x + 5)(x - 3) = 0\\).',
        'Set each factor to zero: \\(x = -5\\) or \\(x = 3\\), and verify both roots in the original equation.',
      ],
      answer: '\\(x = -5\\) or \\(x = 3\\).',
      whyThisLevel: 'Requires rearranging to zero, choosing factorisation and checking both solutions.',
    },
    {
      level: 4,
      prompt: 'A rectangular garden is 3 m longer than it is wide and has an area of \\(28\\text{ m}^2\\). Find its dimensions and explain why one algebraic root must be rejected.',
      thinkingSteps: [
        'Let width be \\(w\\) metres, so length is \\(w + 3\\) and area gives \\(w(w + 3) = 28\\).',
        'Expand and rearrange to zero: \\(w^2 + 3w - 28 = 0\\), which factorises as \\((w + 7)(w - 4) = 0\\).',
        'Obtain \\(w = -7\\) or \\(w = 4\\). Reject \\(w = -7\\) because a physical length must be positive.',
        'Calculate length \\(4 + 3 = 7\\text{ m}\\) and check area \\(4 \\times 7 = 28\\text{ m}^2\\).',
      ],
      answer: 'Width 4 m and length 7 m (\\(w = -7\\) is rejected because lengths cannot be negative).',
      whyThisLevel: 'Translates a word problem into a quadratic equation and filters solutions by physical reality.',
    },
  ]),
  topicGuide('LINEAR-GRAPHS', 'Graphs', [
    {
      level: 1,
      prompt: 'From the plotted line \\(y = 2x - 2\\), read the \\(y\\)-intercept and the \\(x\\)-intercept.',
      thinkingSteps: [
        'Locate where the line crosses the vertical \\(y\\)-axis: at \\((0; -2)\\).',
        'Locate where the line crosses the horizontal \\(x\\)-axis: at \\((1; 0)\\).',
      ],
      answer: '\\(y\\)-intercept is \\((0; -2)\\); \\(x\\)-intercept is \\((1; 0)\\).',
      whyThisLevel: 'Direct reading of labelled intercepts from a plotted graph.',
    },
    {
      level: 2,
      prompt: 'Calculate the gradient of the line passing through \\((1; 0)\\) and \\((3; 4)\\).',
      thinkingSteps: [
        'Write the gradient formula: \\(m = \\frac{y_2 - y_1}{x_2 - x_1}\\).',
        'Substitute in consistent order: \\(m = \\frac{4 - 0}{3 - 1} = \\frac{4}{2} = 2\\).',
        'Check against the diagram: rise is 4 units up for a run of 2 units right.',
      ],
      answer: '\\(m = 2\\).',
      whyThisLevel: 'Standard two-point gradient calculation.',
    },
    {
      level: 3,
      prompt: 'Find the equation of a straight line parallel to \\(y = 2x - 2\\) that passes through \\((0; 5)\\), and find its \\(x\\)-intercept.',
      thinkingSteps: [
        'Link parallel lines to equal gradients: the new line also has \\(m = 2\\).',
        'Use the given \\(y\\)-intercept \\(c = 5\\) to write \\(y = 2x + 5\\).',
        'Set \\(y = 0\\) to find the \\(x\\)-intercept: \\(2x + 5 = 0 \\Rightarrow x = -2.5\\).',
      ],
      answer: '\\(y = 2x + 5\\), with \\(x\\)-intercept \\((-2.5; 0)\\).',
      whyThisLevel: 'Connects geometric parallelism to algebraic gradient and solves for an intercept.',
    },
    {
      level: 4,
      prompt: 'Data Plan A charges R20 fixed plus R2 per MB (\\(y = 2x + 20\\)). Plan B charges R4 per MB with no fixed fee (\\(y = 4x\\)). For which usage is Plan A cheaper? Justify using both graphs and algebra.',
      thinkingSteps: [
        'Find the break-even point where both lines intersect: \\(2x + 20 = 4x \\Rightarrow 2x = 20 \\Rightarrow x = 10\\text{ MB}\\).',
        'Test a value below 10 MB (e.g. \\(x = 5\\)): Plan A costs R30, Plan B costs R20 (Plan B is cheaper).',
        'Test above 10 MB (e.g. \\(x = 15\\)): Plan A costs R50, Plan B costs R60 (Plan A has the gentler gradient, so it stays lower after 10 MB).',
      ],
      answer: 'Plan A is cheaper whenever usage exceeds 10 MB; at 10 MB both cost R40.',
      whyThisLevel: 'Models a real comparison, locates the intersection and interprets gradient beyond the crossover.',
    },
  ], {
    id: 'linear-graph',
    note: 'Cartesian plane showing intercepts and the rise/run gradient triangle for y = 2x − 2.',
  }),
  topicGuide('GEOMETRY-OF-STRAIGHT-LINES', 'Geometry of straight lines', [
    {
      level: 1,
      prompt: 'In the parallel-lines diagram with \\(AB \\parallel CD\\), name an angle equal to the marked \\(65^\\circ\\) angle and state its geometric relationship.',
      thinkingSteps: [
        'Check the parallel arrow marks confirming \\(AB \\parallel CD\\).',
        'Spot the matching position at the second intersection: the corresponding angle is also \\(65^\\circ\\) (or alternate interior angle is \\(65^\\circ\\)).',
      ],
      answer: 'The corresponding angle (or alternate interior angle) is \\(65^\\circ\\) because \\(AB \\parallel CD\\).',
      whyThisLevel: 'Direct recognition of angle-pair names on parallel lines.',
    },
    {
      level: 2,
      prompt: 'Given \\(AB \\parallel CD\\) and an interior angle of \\(65^\\circ\\), calculate its co-interior partner \\(x\\) with a reason.',
      thinkingSteps: [
        'Recall that co-interior angles between parallel lines are supplementary (sum to \\(180^\\circ\\)).',
        'Set up \\(x + 65^\\circ = 180^\\circ\\) (co-int \\(\\angle\\)s, \\(AB \\parallel CD\\)).',
        'Solve: \\(x = 180^\\circ - 65^\\circ = 115^\\circ\\).',
      ],
      answer: '\\(x = 115^\\circ\\) (co-interior angles, \\(AB \\parallel CD\\)).',
      whyThisLevel: 'Single-step calculation using one standard parallel-line reason.',
    },
    {
      level: 3,
      prompt: 'If a pair of co-interior angles between parallel lines are \\((2x + 15)^\\circ\\) and \\((3x - 10)^\\circ\\), find \\(x\\) and both angle sizes.',
      thinkingSteps: [
        'Combine geometry with algebra: co-interior angles sum to \\(180^\\circ\\), so \\((2x + 15) + (3x - 10) = 180\\).',
        'Simplify and solve: \\(5x + 5 = 180 \\Rightarrow 5x = 175 \\Rightarrow x = 35\\).',
        'Substitute back: \\(2(35) + 15 = 85^\\circ\\) and \\(3(35) - 10 = 95^\\circ\\); check \\(85^\\circ + 95^\\circ = 180^\\circ\\).',
      ],
      answer: '\\(x = 35\\); the angles measure \\(85^\\circ\\) and \\(95^\\circ\\).',
      whyThisLevel: 'Links geometric angle properties to solving a linear equation and verifying both angles.',
    },
    {
      level: 4,
      prompt: 'Two lines look parallel on a sketch, and a transversal makes two co-interior angles measuring \\(72^\\circ\\) and \\(106^\\circ\\). Prove whether the lines are actually parallel.',
      thinkingSteps: [
        'Remember never to trust how a sketch looks — test the converse theorem instead.',
        'Sum the co-interior angles: \\(72^\\circ + 106^\\circ = 178^\\circ\\).',
        'Compare with \\(180^\\circ\\): because \\(178^\\circ \\neq 180^\\circ\\), the lines cannot be parallel and will eventually meet on that side.',
      ],
      answer: 'Not parallel. Their co-interior angles sum to \\(178^\\circ \\neq 180^\\circ\\).',
      whyThisLevel: 'Applies a converse geometric test to disprove an assumption from a diagram.',
    },
  ], {
    id: 'parallel-transversal',
    note: 'Parallel lines AB ∥ CD cut by transversal EF with interactive angle-pair highlights.',
  }),
  topicGuide('GEOMETRY-OF-2D-SHAPES', 'Geometry of 2D shapes', [
    {
      level: 1,
      prompt: 'In \\(\\triangle ABC\\) with \\(\\angle A = 55^\\circ\\) and \\(\\angle B = 65^\\circ\\), state the sum of the interior angles of any triangle.',
      thinkingSteps: [
        'Recall the fundamental triangle property: the three interior angles always sum to \\(180^\\circ\\).',
      ],
      answer: '\\(180^\\circ\\).',
      whyThisLevel: 'Direct recall of a core 2D geometric theorem.',
    },
    {
      level: 2,
      prompt: 'In the diagram, base \\(BC\\) is extended to \\(D\\). Find exterior angle \\(\\angle ACD\\) using \\(\\angle A = 55^\\circ\\) and \\(\\angle B = 65^\\circ\\).',
      thinkingSteps: [
        'Use the exterior-angle theorem: an exterior angle equals the sum of the two opposite interior angles.',
        'Calculate \\(\\angle ACD = 55^\\circ + 65^\\circ = 120^\\circ\\).',
        'Check using straight line \\(BCD\\): interior \\(\\angle ACB = 180^\\circ - 120^\\circ = 60^\\circ\\), and \\(55^\\circ + 65^\\circ + 60^\\circ = 180^\\circ\\).',
      ],
      answer: '\\(\\angle ACD = 120^\\circ\\) (ext \\(\\angle\\) of \\(\\triangle\\)).',
      whyThisLevel: 'Direct application of the exterior-angle rule with a check.',
    },
    {
      level: 3,
      prompt: 'Two triangles have angles \\(55^\\circ, 65^\\circ, 60^\\circ\\). The sides of the smaller triangle are 6 cm, 7 cm and 8 cm, and the shortest side of the larger triangle is 9 cm. Find the longest side of the larger triangle.',
      thinkingSteps: [
        'Recognise AAA similarity: all three corresponding angles match, so corresponding sides are in constant ratio.',
        'Find the scale factor from shortest to shortest side: \\(k = \\frac{9}{6} = 1.5\\).',
        'Multiply the longest side of the smaller triangle by 1.5: \\(8 \\times 1.5 = 12\\text{ cm}\\).',
      ],
      answer: '12 cm (by similar triangles, AAA).',
      whyThisLevel: 'Links angle similarity to proportional side scaling in two steps.',
    },
    {
      level: 4,
      prompt: 'A student says two triangles with three pairs of equal angles must be congruent. Explain why that is false and state one extra measurement that would guarantee congruence.',
      thinkingSteps: [
        'Test with a counterexample: equilateral triangles with side 3 cm and side 6 cm both have angles \\(60^\\circ, 60^\\circ, 60^\\circ\\), yet are different sizes.',
        'Conclude AAA proves similarity (same shape), not congruence (same shape and same size).',
        'Name a valid congruence condition: matching at least one corresponding side (AAS or ASA) fixes the scale and guarantees congruence.',
      ],
      answer: 'False — AAA proves similarity only. Equal corresponding sides of at least one pair (AAS/ASA) are needed for congruence.',
      whyThisLevel: 'Disproves a geometric generalisation with a counterexample and repairs the condition.',
    },
  ], {
    id: 'triangle-angles',
    note: 'Triangle ABC with extended base BCD illustrating interior and exterior angle relationships.',
  }),
  topicGuide('AREA-AND-PERIMETER', 'Area and perimeter', [
    {
      level: 1,
      prompt: 'Write the formulas for the perimeter and area of a rectangle with length \\(l\\) and breadth \\(b\\).',
      thinkingSteps: [
        'Perimeter adds all four outer edges: \\(P = 2(l + b)\\).',
        'Area counts unit squares inside: \\(A = l \\times b\\).',
      ],
      answer: '\\(P = 2(l + b)\\) and \\(A = lb\\).',
      whyThisLevel: 'Direct recall of standard perimeter and area formulas.',
    },
    {
      level: 2,
      prompt: 'Calculate the area of the L-shaped composite figure (10 cm by 6 cm outer rectangle with a 4 cm by 2 cm corner removed).',
      thinkingSteps: [
        'Read the full outer rectangle: \\(10 \\times 6 = 60\\text{ cm}^2\\).',
        'Calculate the removed corner rectangle: \\(4 \\times 2 = 8\\text{ cm}^2\\).',
        'Subtract to get the remaining area: \\(60 - 8 = 52\\text{ cm}^2\\).',
      ],
      answer: '\\(52\\text{ cm}^2\\).',
      whyThisLevel: 'Standard subtraction method on a labelled composite polygon.',
    },
    {
      level: 3,
      prompt: 'Compare the perimeter of the L-shaped figure in the diagram with the perimeter of the uncut 10 cm by 6 cm rectangle. Explain why they match.',
      thinkingSteps: [
        'Trace all six outer edges of the L-shape: \\(10 + 4 + 4 + 2 + 6 + 6 = 32\\text{ cm}\\).',
        'Calculate the uncut rectangle perimeter: \\(2(10 + 6) = 32\\text{ cm}\\).',
        'Observe from the diagram that pushing the two inner cut-out edges outward restores the full outer corner without changing total boundary length.',
      ],
      answer: 'Both perimeters equal 32 cm because the two recessed edges match the lengths removed from the corner.',
      whyThisLevel: 'Connects visual boundary decomposition with geometric invariance.',
    },
    {
      level: 4,
      prompt: 'If every side length of the L-shaped floor plan is doubled, predict how its perimeter and its tiling area change — and check whether doubling the area requires doubling every side.',
      thinkingSteps: [
        'Doubling all lengths scales 1D perimeter by \\(2\\) (32 cm to 64 cm) and 2D area by \\(2^2 = 4\\) (\\(52\\text{ cm}^2\\) to \\(208\\text{ cm}^2\\)).',
        'Test the second question: to only double the area, scale just one dimension by 2 (or both by \\(\\sqrt{2}\\)), not both by 2.',
      ],
      answer: 'Perimeter doubles (\\(\\times 2\\)), while area quadruples (\\(\\times 4\\)). Doubling both sides gives 4 times the area, not double.',
      whyThisLevel: 'Reasons about 1D vs 2D scaling laws and addresses a common scaling fallacy.',
    },
  ], {
    id: 'composite-area',
    note: 'Labelled L-shaped polygon showing split lines and recessed boundary edges.',
  }),
  topicGuide('DATA-HANDLING', 'Data handling', [
    {
      level: 1,
      prompt: 'For the ordered data set 2, 3, 3, 4, 28, state the mode and the median.',
      thinkingSteps: [
        'Mode is the most frequent value: 3 appears twice.',
        'Median is the middle value of 5 ordered numbers (the 3rd value): 3.',
      ],
      answer: 'Mode is 3; median is 3.',
      whyThisLevel: 'Direct reading of mode and median from an already-ordered set.',
    },
    {
      level: 2,
      prompt: 'Calculate the mean and range of 2, 3, 3, 4, 28.',
      thinkingSteps: [
        'Sum all five values: \\(2 + 3 + 3 + 4 + 28 = 40\\).',
        'Divide by 5 to find the mean: \\(40 \\div 5 = 8\\).',
        'Subtract minimum from maximum for range: \\(28 - 2 = 26\\).',
      ],
      answer: 'Mean is 8; range is 26.',
      whyThisLevel: 'Routine computation of summary statistics.',
    },
    {
      level: 3,
      prompt: 'Decide whether the mean (8) or median (3) better represents the typical value in 2, 3, 3, 4, 28, and calculate the new mean if the outlier 28 is removed.',
      thinkingSteps: [
        'Notice four of the five values are 4 or less, so 28 is an extreme outlier pulling the mean up to 8.',
        'Choose the median (3) as more representative of a typical observation.',
        'Recalculate the mean without 28: \\((2 + 3 + 3 + 4) \\div 4 = 12 \\div 4 = 3\\).',
      ],
      answer: 'The median (3) is more representative; removing the outlier lowers the mean to 3.',
      whyThisLevel: 'Interprets outlier impact and links choice of statistic to context.',
    },
    {
      level: 4,
      prompt: 'A Tuck Shop surveys only 15 learners buying cooldrinks at break and reports "90% of the school wants sugary drinks kept on the menu." Identify two sources of bias and suggest a fairer sampling plan.',
      thinkingSteps: [
        'Spot selection bias: learners already buying cooldrinks do not represent the whole school.',
        'Spot small-sample bias: 15 learners is too small and excludes other grades or lunch areas.',
        'Propose a fairer design: draw a larger random or stratified sample across every grade during register period.',
      ],
      answer: 'Biased convenience sample at the cooldrink queue and small sample size; use a larger stratified random sample across all grades.',
      whyThisLevel: 'Critiques real-world statistical claims and designs an unbiased alternative.',
    },
  ]),
  topicGuide('PROBABILITY', 'Probability', [
    {
      level: 1,
      prompt: 'A fair six-sided die is rolled once. State the probability of rolling a 4.',
      thinkingSteps: [
        'Count total equally likely outcomes (6) and favourable outcomes (1).',
        'Write as a fraction: \\(P(4) = \\frac{1}{6}\\).',
      ],
      answer: '\\(\\frac{1}{6}\\).',
      whyThisLevel: 'Direct probability ratio for one simple event.',
    },
    {
      level: 2,
      prompt: 'Flip a fair coin twice. List the sample space and find the probability of getting exactly one head.',
      thinkingSteps: [
        'List all four equally likely pairs: HH, HT, TH, TT.',
        'Count outcomes with exactly one head: HT and TH (2 outcomes).',
        'Simplify \\(\\frac{2}{4} = \\frac{1}{2}\\).',
      ],
      answer: 'Sample space \\(\\{\\text{HH}, \\text{HT}, \\text{TH}, \\text{TT}\\}\\); \\(P(\\text{one head}) = \\frac{1}{2}\\).',
      whyThisLevel: 'Standard listing and counting of a two-stage compound event.',
    },
    {
      level: 3,
      prompt: 'In 40 rolls of a die, a 6 appeared 10 times. Compare the relative frequency with the theoretical probability and predict how many sixes you expect in 120 rolls of a fair die.',
      thinkingSteps: [
        'Compute relative frequency: \\(\\frac{10}{40} = 0.25\\), compared to theoretical \\(\\frac{1}{6} \\approx 0.167\\).',
        'Expected count for a fair die in 120 rolls: \\(120 \\times \\frac{1}{6} = 20\\).',
        'Note that small trials naturally fluctuate around theoretical probability.',
      ],
      answer: 'Relative frequency is 0.25 vs theoretical 0.167; expect about 20 sixes in 120 fair rolls.',
      whyThisLevel: 'Contrasts experimental and theoretical probability and scales an expectation.',
    },
    {
      level: 4,
      prompt: 'A coin lands heads 4 times in a row. A learner says "Tails is overdue, so the next flip has more than a 50% chance of being tails." Evaluate this reasoning.',
      thinkingSteps: [
        'Check independence: a fair coin has no memory of previous flips.',
        'The probability of tails on the 5th flip remains exactly \\(\\frac{1}{2}\\) (50%), regardless of the first four outcomes.',
        'Clarify that five heads in a row is rare before flipping (\\(\\frac{1}{32}\\)), not after four heads have already happened.',
      ],
      answer: 'Incorrect. Independent fair flips always have a 50% chance of tails; past results do not change the next flip.',
      whyThisLevel: 'Challenges the gambler’s fallacy using independence reasoning.',
    },
  ]),
  topicGuide('GEOMETRY-OF-3D-OBJECTS', 'Geometry of 3D objects', [
    {
      level: 1,
      prompt: 'State the number of faces, edges and vertices of a cube (or the rectangular prism in the diagram).',
      thinkingSteps: [
        'Count faces: 2 bases + 4 side faces = 6 faces.',
        'Count edges: 4 on top + 4 on bottom + 4 vertical = 12 edges.',
        'Count vertices: 4 corners on top + 4 on bottom = 8 vertices.',
      ],
      answer: '6 faces, 12 edges, 8 vertices.',
      whyThisLevel: 'Direct identification of 3D solid features.',
    },
    {
      level: 2,
      prompt: 'Verify Euler’s relation \\(F + V - E = 2\\) for a rectangular prism and a triangular prism.',
      thinkingSteps: [
        'Rectangular prism: \\(6 + 8 - 12 = 2\\).',
        'Triangular prism: 5 faces, 6 vertices, 9 edges, so \\(5 + 6 - 9 = 2\\).',
      ],
      answer: 'Both satisfy \\(F + V - E = 2\\).',
      whyThisLevel: 'Standard substitution into Euler’s polyhedron formula.',
    },
    {
      level: 3,
      prompt: 'Switch the diagram to the unfolded net. Explain how you can tell which edges of the net glue together when folded into the closed prism.',
      thinkingSteps: [
        'Check opposite parallel faces: the top and bottom \\(5 \\times 3\\) faces sit opposite each other.',
        'Match edge lengths around every fold: every 2 cm vertical tab must meet another 2 cm edge when folded.',
        'Verify no two faces fold on top of the same position.',
      ],
      answer: 'Matching-length free edges around adjacent faces glue together, and the two \\(5 \\times 3\\) faces become parallel top and bottom.',
      whyThisLevel: 'Visualises 2D-to-3D spatial folding and edge correspondence.',
    },
    {
      level: 4,
      prompt: 'Why can only five regular Platonic solids exist in 3D space? Explain using angles meeting at a vertex.',
      thinkingSteps: [
        'At any 3D polyhedron vertex, at least 3 identical regular polygon faces must meet, and their angles must sum to strictly less than \\(360^\\circ\\) so they fold into a corner.',
        'Equilateral triangles (\\(60^\\circ\\)) allow 3, 4 or 5 faces (\\(180^\\circ, 240^\\circ, 300^\\circ < 360^\\circ\\)); 6 gives \\(360^\\circ\\) (flat).',
        'Squares (\\(90^\\circ\\)) allow 3 faces (\\(270^\\circ\\)); regular pentagons (\\(108^\\circ\\)) allow 3 faces (\\(324^\\circ\\)); hexagons (\\(120^\\circ\\)) already hit \\(360^\\circ\\) with 3 faces.',
      ],
      answer: 'Three triangle cases, one square case and one pentagon case are the only regular-face combinations whose vertex angle sum stays below \\(360^\\circ\\).',
      whyThisLevel: 'Constructs a complete geometric proof from angle constraints.',
    },
  ], {
    id: 'prism-net',
    note: 'Interactive 3D rectangular prism and unfolded 6-face net view.',
  }),
  topicGuide('SURFACE-AREA-AND-VOLUME', 'Surface area and volume of 3D objects', [
    {
      level: 1,
      prompt: 'From the prism diagram (\\(l = 5\\text{ cm}, b = 3\\text{ cm}, h = 2\\text{ cm}\\)), state the area of the bottom base and recall the conversion from \\(\\text{cm}^3\\) to millilitres.',
      thinkingSteps: [
        'Multiply base length by breadth: \\(5 \\times 3 = 15\\text{ cm}^2\\).',
        'Recall capacity conversion: \\(1\\text{ cm}^3 = 1\\text{ mL}\\).',
      ],
      answer: 'Base area is \\(15\\text{ cm}^2\\); \\(1\\text{ cm}^3 = 1\\text{ mL}\\).',
      whyThisLevel: 'Direct base calculation and SI capacity recall.',
    },
    {
      level: 2,
      prompt: 'Use the prism and unfolded net (\\(5\\text{ cm} \\times 3\\text{ cm} \\times 2\\text{ cm}\\)) to calculate its total surface area and volume.',
      thinkingSteps: [
        'Sum the 3 pairs of opposite faces from the net: \\(SA = 2(5\\times3 + 5\\times2 + 3\\times2) = 2(15 + 10 + 6) = 62\\text{ cm}^2\\).',
        'Multiply base area by perpendicular height: \\(V = 5 \\times 3 \\times 2 = 30\\text{ cm}^3\\) (30 mL).',
      ],
      answer: 'Surface area \\(= 62\\text{ cm}^2\\); Volume \\(= 30\\text{ cm}^3\\) (30 mL).',
      whyThisLevel: 'Standard net-based surface area and right-prism volume formulas.',
    },
    {
      level: 3,
      prompt: 'An open-top storage box has the same inner measurements (5 cm by 3 cm by 2 cm). Calculate the cardboard area needed and check how many identical boxes fill a 1.2 L container.',
      thinkingSteps: [
        'Remove one top face (\\(15\\text{ cm}^2\\)) from total surface area: \\(62 - 15 = 47\\text{ cm}^2\\).',
        'Convert 1.2 L to \\(\\text{cm}^3\\): \\(1.2 \\times 1000 = 1200\\text{ cm}^3\\).',
        'Divide by one box volume: \\(1200 \\div 30 = 40\\) boxes.',
      ],
      answer: 'Open-top surface area is \\(47\\text{ cm}^2\\); 40 boxes equal 1.2 L.',
      whyThisLevel: 'Adapts the surface-area formula for a missing face and links volume to litre capacity.',
    },
    {
      level: 4,
      prompt: 'If every edge of the \\(5 \\times 3 \\times 2\\text{ cm}\\) prism is doubled, explain why the volume becomes 8 times larger while the surface area becomes 4 times larger.',
      thinkingSteps: [
        'New dimensions are \\(10 \\times 6 \\times 4\\text{ cm}\\).',
        'Each face is 2D, so doubling both its edges scales surface area by \\(2^2 = 4\\) (\\(62 \\times 4 = 248\\text{ cm}^2\\)).',
        'Volume multiplies 3 perpendicular lengths, so doubling all three scales volume by \\(2^3 = 8\\) (\\(30 \\times 8 = 240\\text{ cm}^3\\)).',
        'Notice that larger boxes hold much more volume per square centimetre of packaging.',
      ],
      answer: 'Surface area scales by \\(2^2 = 4\\) (\\(248\\text{ cm}^2\\)) and volume scales by \\(2^3 = 8\\) (\\(240\\text{ cm}^3\\)).',
      whyThisLevel: 'Generalises 2D vs 3D scale-factor laws and explains the dimensional cause.',
    },
  ], {
    id: 'prism-net',
    note: 'Interactive 3D prism and unfolded 6-face net with exact face areas.',
  }),
  topicGuide('TRANSFORMATION-GEOMETRY', 'Transformation geometry', [
    {
      level: 1,
      prompt: 'Read the coordinates of vertices \\(A, B, C\\) of the original triangle on the coordinate grid.',
      thinkingSteps: [
        'Read horizontal \\(x\\) first, then vertical \\(y\\) for each vertex.',
        'Locate \\(A(1; 1)\\), \\(B(4; 1)\\) and \\(C(1; 3)\\) in Quadrant 1.',
      ],
      answer: '\\(A(1; 1)\\), \\(B(4; 1)\\), \\(C(1; 3)\\).',
      whyThisLevel: 'Direct coordinate reading on the Cartesian plane.',
    },
    {
      level: 2,
      prompt: 'Reflect \\(\\triangle ABC\\) across the \\(y\\)-axis and write the image coordinates \\(A\', B\', C\'\\).',
      thinkingSteps: [
        'Apply the \\(y\\)-axis reflection rule \\((x; y) \\to (-x; y)\\): change the sign of \\(x\\), keep \\(y\\) unchanged.',
        'Compute each vertex: \\(A\'(-1; 1)\\), \\(B\'(-4; 1)\\), \\(C\'(-1; 3)\\).',
        'Verify on the diagram that each image vertex sits the same distance left of the \\(y\\)-axis.',
      ],
      answer: '\\(A\'(-1; 1)\\), \\(B\'(-4; 1)\\), \\(C\'(-1; 3)\\).',
      whyThisLevel: 'Routine application of a single coordinate transformation rule.',
    },
    {
      level: 3,
      prompt: 'Enlarge \\(\\triangle ABC\\) from the origin by scale factor \\(k = 2\\), then compare the area of \\(\\triangle A\'B\'C\'\\) with the original area.',
      thinkingSteps: [
        'Multiply every coordinate by 2: \\(A\'(2; 2), B\'(8; 2), C\'(2; 6)\\).',
        'Original right triangle has base 3 and height 2, so area \\(= \\frac{1}{2}(3)(2) = 3\\text{ units}^2\\).',
        'Enlarged triangle has base 6 and height 4, so area \\(= \\frac{1}{2}(6)(4) = 12\\text{ units}^2 = 2^2 \\times 3\\).',
      ],
      answer: '\\(A\'(2; 2), B\'(8; 2), C\'(2; 6)\\); area grows by \\(k^2 = 4\\) (from 3 to 12 square units).',
      whyThisLevel: 'Combines coordinate enlargement with area calculation and scale-factor squared reasoning.',
    },
    {
      level: 4,
      prompt: 'Vertex \\(P(2; 5)\\) moves to \\(P\'(-5; 2)\\). A learner claims this could only be a translation. Identify a single rotation that also maps \\(P\\) to \\(P\'\\) and explain why one point alone cannot determine a unique transformation.',
      thinkingSteps: [
        'Check a translation: shifting left 7 and down 3 maps \\((2; 5) \\to (-5; 2)\\).',
        'Check a \\(90^\\circ\\) anticlockwise rotation about the origin \\((x; y) \\to (-y; x)\\): \\((2; 5) \\to (-5; 2)\\) works too.',
        'Conclude that both transformations match \\(P\\), so you must check at least two or three non-collinear vertices of the shape to identify the transformation uniquely.',
      ],
      answer: 'A \\(90^\\circ\\) anticlockwise rotation about the origin also maps \\((2; 5)\\) to \\((-5; 2)\\). One point cannot distinguish rigid motions uniquely.',
      whyThisLevel: 'Challenges an incomplete inference and compares multiple geometric rules.',
    },
  ], {
    id: 'transform-grid',
    note: '4-quadrant coordinate grid with interactive reflection, translation and enlargement views.',
  }),
];

const guidesByTopic = new Map(GRADE9_TOPIC_COGNITIVE_GUIDES.map(guide => [guide.topicCode, guide]));

export function getTopicCognitiveGuide(topicCode: string): TopicCognitiveGuide | undefined {
  return guidesByTopic.get(topicCode);
}

export type SelfCheckReadiness = 'ready' | 'practising' | 'not_yet';

export type LevelEvidence =
  | { kind: 'self_check'; readiness: SelfCheckReadiness }
  | { kind: 'recorded'; earnedMarks: number; availableMarks: number };

export type LevelProjectionBreakdown = Readonly<{
  level: CognitiveLevel;
  name: string;
  paperWeight: number;
  evidenced: boolean;
  sourceKind: 'self_check' | 'recorded' | 'none';
  projectedLowContribution: number;
  projectedHighContribution: number;
}>;

export type CapsProjection = Readonly<{
  state: 'no_evidence' | 'projected';
  sourceKind: 'none' | 'self_check' | 'recorded' | 'mixed';
  evidencedLevels: readonly CognitiveLevel[];
  coveredPaperWeight: number;
  projectedLow: number | null;
  projectedHigh: number | null;
  nextUnlockLevel: CognitiveLevel | null;
  nextUnlockWeight: number;
  breakdown: readonly LevelProjectionBreakdown[];
  summary: string;
  disclaimer: string;
}>;

const FORMAL_DISCLAIMER =
  'Formative estimate based on CAPS cognitive-level paper weights (25% Knowledge, 45% Routine, 20% Complex, 10% Problem-Solving). Self-checks do not replace formal recorded marks.';

const RECORDED_DISCLAIMER =
  'Projected band weighted by CAPS cognitive-level paper shares (25% / 45% / 20% / 10%) from evidenced level scores. Official results remain authoritative.';

function contributionForEvidence(weight: number, evidence: LevelEvidence | undefined): {
  evidenced: boolean;
  sourceKind: 'self_check' | 'recorded' | 'none';
  low: number;
  high: number;
} {
  if (!evidence) return { evidenced: false, sourceKind: 'none', low: 0, high: 0 };
  if (evidence.kind === 'self_check') {
    if (evidence.readiness === 'not_yet') {
      return { evidenced: false, sourceKind: 'none', low: 0, high: 0 };
    }
    if (evidence.readiness === 'ready') {
      return { evidenced: true, sourceKind: 'self_check', low: weight * 0.8, high: weight };
    }
    // 'practising': partial reliability in a timed paper
    return { evidenced: true, sourceKind: 'self_check', low: weight * 0.35, high: weight * 0.65 };
  }

  const { earnedMarks, availableMarks } = evidence;
  if (!Number.isFinite(earnedMarks) || !Number.isFinite(availableMarks) || availableMarks <= 0) {
    return { evidenced: false, sourceKind: 'none', low: 0, high: 0 };
  }
  const ratio = Math.min(1, Math.max(0, earnedMarks / availableMarks));
  const exact = weight * ratio;
  // Give a narrow +/- 5% paper-variance band clipped to [0, weight]
  const low = Math.max(0, exact - weight * 0.08);
  const high = Math.min(weight, exact + weight * 0.08);
  return { evidenced: true, sourceKind: 'recorded', low, high };
}

export function projectCapsPaperMark(
  evidenceByLevel: Partial<Record<CognitiveLevel, LevelEvidence>>,
): CapsProjection {
  const breakdown: LevelProjectionBreakdown[] = CAPS_COGNITIVE_LEVELS.map(spec => {
    const result = contributionForEvidence(spec.paperWeight, evidenceByLevel[spec.level]);
    return {
      level: spec.level,
      name: spec.name,
      paperWeight: spec.paperWeight,
      evidenced: result.evidenced,
      sourceKind: result.sourceKind,
      projectedLowContribution: Math.round(result.low),
      projectedHighContribution: Math.round(result.high),
    };
  });

  const evidencedItems = breakdown.filter(item => item.evidenced);
  const evidencedLevels = evidencedItems.map(item => item.level);
  const coveredPaperWeight = evidencedItems.reduce((sum, item) => sum + item.paperWeight, 0);

  const hasSelfCheck = evidencedItems.some(item => item.sourceKind === 'self_check');
  const hasRecorded = evidencedItems.some(item => item.sourceKind === 'recorded');
  const sourceKind: CapsProjection['sourceKind'] =
    hasSelfCheck && hasRecorded ? 'mixed' : hasRecorded ? 'recorded' : hasSelfCheck ? 'self_check' : 'none';

  const nextUnlock = CAPS_COGNITIVE_LEVELS.find(spec => {
    const entry = evidenceByLevel[spec.level];
    if (!entry) return true;
    if (entry.kind === 'self_check') return entry.readiness !== 'ready';
    return entry.availableMarks <= 0 || entry.earnedMarks / entry.availableMarks < 0.8;
  }) ?? null;

  if (!evidencedItems.length) {
    return {
      state: 'no_evidence',
      sourceKind: 'none',
      evidencedLevels: [],
      coveredPaperWeight: 0,
      projectedLow: null,
      projectedHigh: null,
      nextUnlockLevel: 1,
      nextUnlockWeight: 25,
      breakdown,
      summary: 'No level evidence recorded yet. Check your readiness from Level 1 upwards to see how each level contributes to a CAPS exam paper.',
      disclaimer: FORMAL_DISCLAIMER,
    };
  }

  const rawLow = CAPS_COGNITIVE_LEVELS.reduce(
    (sum, spec) => sum + contributionForEvidence(spec.paperWeight, evidenceByLevel[spec.level]).low,
    0,
  );
  const rawHigh = CAPS_COGNITIVE_LEVELS.reduce(
    (sum, spec) => sum + contributionForEvidence(spec.paperWeight, evidenceByLevel[spec.level]).high,
    0,
  );
  const projectedLow = Math.max(0, Math.min(100, Math.round(rawLow)));
  const projectedHigh = Math.max(projectedLow, Math.min(100, Math.round(rawHigh)));

  const levelList = evidencedLevels.map(l => `Level ${l}`).join(', ');
  const nextGuidance = nextUnlock
    ? ` Building Level ${nextUnlock.level} (${nextUnlock.shortName}) unlocks up to +${nextUnlock.paperWeight}% of a CAPS paper.`
    : ' All four CAPS cognitive levels are covered.';

  return {
    state: 'projected',
    sourceKind,
    evidencedLevels,
    coveredPaperWeight,
    projectedLow,
    projectedHigh,
    nextUnlockLevel: nextUnlock?.level ?? null,
    nextUnlockWeight: nextUnlock?.paperWeight ?? 0,
    breakdown,
    summary: `Evidenced on ${levelList} (${coveredPaperWeight}% of a standard CAPS paper): projected band ${projectedLow}%–${projectedHigh}%.${nextGuidance}`,
    disclaimer: sourceKind === 'recorded' ? RECORDED_DISCLAIMER : FORMAL_DISCLAIMER,
  };
}
