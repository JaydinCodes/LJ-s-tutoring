import type { FormulaPathwaySection } from './FormulaPathway';

export type PatternVisualKind = 'sequenceInspector' | 'growingTiles' | 'generalRuleTester';
export type PatternSection = FormulaPathwaySection<PatternVisualKind>;

export const PATTERNS_TOPIC = 'NUMERIC-GEOMETRIC-PATTERNS' as const;

export const PATTERNS_SECTIONS: readonly PatternSection[] = [
  {
    id: 'T1-PAT-01',
    subtopicId: 't1-numeric-patterns',
    group: 'Numeric sequences',
    skillCode: 'G9-PAT-NUMERIC-STRUCTURE',
    title: 'Recognising numeric patterns',
    goal: 'Classify sequences by constant difference, constant ratio, or neither, then extend them.',
    hook: 'How can you tell in two seconds whether a sequence adds, multiplies, or squares?',
    visualPrompt: 'Switch between sequence types and step through the gaps between terms.',
    visual: 'sequenceInspector',
    teaching: {
      prerequisite: "Subtract adjacent terms to compare changes. Divide adjacent terms to compare multipliers.",
      reasoning: "Constant differences describe repeated additions. Constant ratios describe repeated multiplication. Growing gaps can come from another structure, such as consecutive squares.",
      notation: "\\(T_n\\) is term n and \\(T_{n+1}\\) is the next term. d is the difference in the original units and r is a unitless ratio.",
      conditions: "Ratios need non-zero earlier terms. A few values suggest a pattern. A description of how it is made can justify it.",
      misconception: "Doubling produces growing gaps. In 3, 6, 12, 24 the gaps change but the ratio stays 2.",
      check: {
        prompt: "Do 4, 7, 13, 25 have constant differences or a constant ratio?",
        solution: "Neither. The gaps are 3, 6, 12 and the first two ratios are \\(7/4\\) and \\(13/7\\)."
      }
    },
    formulaCard: {
      title: 'Testing consecutive terms',
      primaryFormula: 'd = T_{n+1} - T_n \\qquad r = \\dfrac{T_{n+1}}{T_n}',
      chips: [
        { label: 'Constant difference', tex: 'T_{n+1} = T_n + d' },
        { label: 'Constant ratio', tex: 'T_{n+1} = T_n \\times r' },
        { label: 'Squares', tex: 'T_n = n^2' },
      ],
      alignedDerivation: '\\begin{aligned} 4,\\; 7,\\; 10,\\; 13 &: \\quad d = 7 - 4 = 3 \\\\ 3,\\; 6,\\; 12,\\; 24 &: \\quad r = \\dfrac{6}{3} = 2 \\end{aligned}',
      trap: 'Always test at least two consecutive gaps—one pair never confirms a pattern.',
    },
    examples: [
      {
        levelTag: 'Level 1',
        prompt: 'Extend \\(5;\\; 9;\\; 13;\\; 17;\\; \\ldots\\) by two terms.',
        steps: [
          { title: 'Check differences', note: '\\(9 - 5 = 4\\) and \\(13 - 9 = 4\\).', math: 'd = 4' },
          { title: 'Add 4 once', note: 'Find the 5th term.', math: 'T_5 = 17 + 4 = 21' },
          { title: 'Add 4 again', note: 'Find the 6th term.', math: 'T_6 = 21 + 4 = 25' },
        ],
        answer: '\\(21\\) and \\(25\\)',
      },
      {
        levelTag: 'Level 2',
        prompt: 'Classify \\(2;\\; -6;\\; 18;\\; -54;\\; \\ldots\\) and find the next term.',
        steps: [
          { title: 'Test ratios', note: 'Divide consecutive terms.', math: '\\dfrac{-6}{2} = -3,\\quad \\dfrac{18}{-6} = -3' },
          { title: 'Identify type', note: 'Constant ratio \\(r = -3\\) (alternating signs).', math: 'r = -3' },
          { title: 'Find \\(T_5\\)', note: 'Multiply \\(-54\\) by \\(-3\\).', math: 'T_5 = (-54)(-3) = 162' },
        ],
        answer: 'Constant ratio \\(r = -3\\); next term is \\(162\\).',
      },
      {
        levelTag: 'Level 3',
        prompt: 'Find the next two terms of \\(2;\\; 5;\\; 10;\\; 17;\\; \\ldots\\)',
        steps: [
          { title: 'Check first differences', note: 'Gaps are \\(3, 5, 7\\) — increasing by 2 each time.', math: '5-2=3,\\; 10-5=5,\\; 17-10=7' },
          { title: 'Predict next gaps', note: 'Next differences are \\(9\\) and \\(11\\).', math: 'T_5 = 17 + 9 = 26' },
          { title: 'Spot the square link', note: 'Notice \\(T_n = n^2 + 1\\), so \\(T_6 = 6^2 + 1\\).', math: 'T_6 = 26 + 11 = 37' },
        ],
        answer: '\\(26\\) and \\(37\\)',
      },
    ],
    guided: {
      prompt: 'State whether \\(80;\\; 40;\\; 20;\\; 10;\\; \\ldots\\) has a constant difference or constant ratio, then write \\(T_5\\).',
      hint: 'Check \\(40 \\div 80\\) and \\(20 \\div 40\\).',
      solution: 'Constant ratio \\(r = \\dfrac{1}{2}\\); \\(T_5 = 10 \\times \\dfrac{1}{2} = 5\\).',
    },
    independent: [
      { prompt: 'Extend \\(12;\\; 7;\\; 2;\\; -3;\\; \\ldots\\) by two terms.', solution: 'Constant difference \\(d = -5\\): \\(-8\\) and \\(-13\\).' },
      { prompt: 'Find the next term of \\(1;\\; 3;\\; 9;\\; 27;\\; \\ldots\\)', solution: 'Constant ratio \\(r = 3\\): \\(T_5 = 81\\).' },
      { prompt: 'Find \\(T_5\\) of \\(1;\\; 3;\\; 6;\\; 10;\\; \\ldots\\)', solution: 'Differences grow by 1 (\\(+2, +3, +4, +5\\)): \\(T_5 = 10 + 5 = 15\\).' },
    ],
    application: {
      prompt: 'A sequence starts \\(4;\\; 8;\\; \\ldots\\) Give two completely different valid 3rd terms and name the rule for each.',
      solution: 'With constant difference \\(d = 4\\): \\(4; 8; 12\\). With constant ratio \\(r = 2\\): \\(4; 8; 16\\).',
    },
  },
  {
    id: 'T1-PAT-02',
    subtopicId: 't1-visual-patterns',
    group: 'Visual growing patterns',
    skillCode: 'G9-PAT-GEOMETRIC-VISUAL',
    title: 'Visual growing patterns',
    goal: 'Connect fixed and growing parts of a geometric diagram to a table and formula.',
    hook: 'In a growing tile border, which tiles stay fixed and which tiles grow each step?',
    visualPrompt: 'Slide Step n from 1 to 6 and watch the fixed gold anchor plus 3 new tiles per step.',
    visual: 'growingTiles',
    teaching: {
      prerequisite: "In a picture sequence, identify the pieces that stay and the ones added at each stage.",
      reasoning: "Break the picture into repeated pieces and an unchanging part. Three slats per fence bay plus one end slat give \\(3n+1\\) slats.",
      notation: "In \\(T_n\\), n is the stage and \\(T_n\\) the count. The multiplier counts added pieces per step.",
      conditions: "Use a linear rule when the added count is constant. Use positive whole stages unless stage zero makes sense in the design.",
      misconception: "The fixed part need not be the first picture. \\(3n+1\\) gives four pieces at the first stage.",
      check: {
        prompt: "A border uses two tiles per panel plus three special tiles in total. How many tiles for nine panels, and why?",
        solution: "21. The nine panels each need two tiles, and the three special tiles are counted once."
      }
    },
    formulaCard: {
      title: 'Diagram → Table → Formula',
      primaryFormula: 'T_n = (\\text{added per step}) \\cdot n + (\\text{fixed anchor})',
      chips: [
        { label: 'Step 1', tex: '3(1) + 1 = 4' },
        { label: 'Step 2', tex: '3(2) + 1 = 7' },
        { label: 'Step n', tex: 'T_n = 3n + 1' },
      ],
      alignedDerivation: '\\begin{aligned} T_n &= 3n + 1 \\\\ T_{10} &= 3(10) + 1 \\\\ &= 31\\text{ tiles} \\end{aligned}',
      trap: 'Do not just count totals—separate the constant anchor from the repeating group.',
    },
    examples: [
      {
        levelTag: 'Level 1',
        prompt: 'In the tile diagram \\(T_n = 3n + 1\\), find the tile count for Step 4.',
        steps: [
          { title: 'Read the diagram structure', note: '1 fixed anchor plus 4 columns of 3 tiles.', math: 'n = 4' },
          { title: 'Substitute into rule', note: 'Multiply \\(3 \\times 4\\) first.', math: 'T_4 = 3(4) + 1' },
          { title: 'Add the anchor', note: 'Finish the total.', math: 'T_4 = 12 + 1 = 13' },
        ],
        answer: '\\(13\\) tiles',
      },
      {
        levelTag: 'Level 2',
        prompt: 'Matchstick triangles use \\(3\\) sticks for 1 triangle, \\(5\\) for 2, and \\(7\\) for 3. Write the rule.',
        steps: [
          { title: 'Find growth per triangle', note: 'Each new triangle adds 2 sticks.', math: 'd = 5 - 3 = 2' },
          { title: 'Find fixed starting stick', note: 'Test \\(2(1) = 2\\); add \\(+1\\) to get 3.', math: 'T_n = 2n + 1' },
          { title: 'Verify at Step 3', note: 'Check \\(2(3) + 1 = 7\\).', math: 'T_3 = 7 \\;\\checkmark' },
        ],
        answer: '\\(T_n = 2n + 1\\)',
      },
      {
        levelTag: 'Level 3',
        prompt: 'Square tables seat 4 people; joining \\(n\\) tables in a row seats \\(2n + 2\\). Explain what \\(2n\\) and \\(+2\\) mean.',
        steps: [
          { title: 'Inspect the sides', note: 'Each table has 1 seat on top and 1 on the bottom.', math: '2 \\text{ seats per table} \\Rightarrow 2n' },
          { title: 'Inspect the ends', note: 'Only the left end and right end of the whole row stay open.', math: '+2 \\text{ end seats}' },
          { title: 'Test at \\(n = 5\\)', note: '5 joined tables seat 12 learners.', math: 'T_5 = 2(5) + 2 = 12' },
        ],
        answer: '\\(2n\\) counts top & bottom seats; \\(+2\\) counts the two fixed end seats.',
      },
    ],
    guided: {
      prompt: 'A row of \\(n\\) linked squares uses \\(4\\) sticks for 1 square, \\(7\\) for 2, and \\(10\\) for 3. How many sticks are needed for 8 squares?',
      hint: 'Each added square needs 3 more sticks, starting from 1 fixed left stick: \\(T_n = 3n + 1\\).',
      solution: '\\(T_8 = 3(8) + 1 = 25\\) sticks.',
    },
    independent: [
      { prompt: 'For \\(T_n = 4n + 2\\), complete the table for \\(n = 1, 2, 3, 4\\).', solution: '\\(6;\\; 10;\\; 14;\\; 18\\).' },
      { prompt: 'A hexagon chain uses \\(6, 11, 16, \\ldots\\) sticks. Write \\(T_n\\).', solution: '\\(d = 5\\) and \\(5(1)+1 = 6\\), so \\(T_n = 5n + 1\\).' },
      { prompt: 'How many tiles are in Step 15 of \\(T_n = 3n + 1\\)?', solution: '\\(T_{15} = 3(15) + 1 = 46\\) tiles.' },
    ],
    application: {
      prompt: 'In \\(T_n = 3n + 1\\), two learners write \\(3n + 1\\) and \\(4 + 3(n - 1)\\). Are both formulas equivalent? Show algebraically.',
      solution: 'Yes: \\(4 + 3(n - 1) = 4 + 3n - 3 = 3n + 1\\). Both describe the exact same tile diagram.',
    },
  },
  {
    id: 'T1-PAT-03',
    subtopicId: 't1-pattern-rules',
    group: 'General rules & justification',
    skillCode: 'G9-PAT-GENERAL-RULE',
    title: 'General rules and justification',
    goal: 'Derive \\(T_n = dn + c\\), predict distant terms, and test whether a target value is possible.',
    hook: 'Can the tile pattern \\(T_n = 3n + 1\\) ever have exactly 50 tiles?',
    visualPrompt: 'Adjust d, c, and target value to test distant terms and natural-number feasibility.',
    visual: 'generalRuleTester',
    teaching: {
      prerequisite: "From term 1 to term 4 there are three jumps.",
      reasoning: "With a change of d per jump, term n is the first term plus \\(n-1\\) jumps. Collecting the constants gives a shortcut for a distant term.",
      notation: "In \\(T_n=dn+c\\), n is the position, d the common difference, c the fixed adjustment and \\(T_n\\) the result.",
      conditions: "This rule assumes constant first differences. Test the rule at more than one position.",
      misconception: "c is not term 1 unless d is zero. \\(T_1=d+c\\).",
      check: {
        prompt: "Term 1 is 8 and each jump is −3. Find a rule and check term 3.",
        solution: "\\(T_n=8-3(n-1)=11-3n\\). Term 3 is 2, matching 8, 5, 2."
      }
    },
    formulaCard: {
      title: 'Linear general term',
      primaryFormula: 'T_n = dn + c \\qquad (n \\in \\mathbb{N} = \\{1, 2, 3, \\ldots\\})',
      chips: [
        { label: 'Constant diff', tex: 'd = T_2 - T_1' },
        { label: 'Find c', tex: 'c = T_1 - d' },
        { label: 'Reverse solve', tex: 'n = \\dfrac{T_n - c}{d}' },
      ],
      alignedDerivation: '\\begin{aligned} 3n + 1 &= 46 \\\\ 3n &= 45 \\\\ n &= 15 \\in \\mathbb{N} \\;\\checkmark \\end{aligned}',
      trap: 'Position \\(n\\) must be a positive whole number—fractions mean that term never occurs.',
    },
    examples: [
      {
        levelTag: 'Level 1',
        prompt: 'Find \\(T_n\\) for \\(7;\\; 12;\\; 17;\\; 22;\\; \\ldots\\) and calculate \\(T_{20}\\).',
        steps: [
          { title: 'Find constant difference', note: '\\(12 - 7 = 5\\), so start with \\(5n\\).', math: 'd = 5' },
          { title: 'Adjust at \\(n = 1\\)', note: '\\(5(1) = 5\\); add \\(+2\\) to reach \\(7\\).', math: 'T_n = 5n + 2' },
          { title: 'Substitute \\(n = 20\\)', note: 'Calculate the 20th term.', math: 'T_{20} = 5(20) + 2 = 102' },
        ],
        answer: '\\(T_n = 5n + 2\\); \\(T_{20} = 102\\)',
      },
      {
        levelTag: 'Level 2',
        prompt: 'Which term of \\(T_n = 4n - 3\\) equals \\(57\\)?',
        steps: [
          { title: 'Set rule equal to 57', note: 'Form a linear equation in \\(n\\).', math: '4n - 3 = 57' },
          { title: 'Isolate \\(4n\\)', note: 'Add 3 to both sides.', math: '4n = 60' },
          { title: 'Divide by 4', note: '\\(15\\) is a positive whole number.', math: 'n = 15' },
        ],
        answer: 'The 15th term (\\(n = 15\\)).',
      },
      {
        levelTag: 'Level 3',
        prompt: 'Can any step in \\(T_n = 3n + 1\\) have exactly \\(50\\) tiles? Justify.',
        steps: [
          { title: 'Solve for \\(n\\)', note: 'Subtract 1 from both sides.', math: '3n + 1 = 50 \\Rightarrow 3n = 49' },
          { title: 'Divide by 3', note: 'Check whether 49 divides cleanly by 3.', math: 'n = \\dfrac{49}{3} = 16\\dfrac{1}{3}' },
          { title: 'Check domain', note: 'Step numbers must be natural numbers.', math: '16\\dfrac{1}{3} \\notin \\mathbb{N} \\Rightarrow \\text{Impossible}' },
        ],
        answer: 'No — \\(n = 16\\frac{1}{3}\\) is not a whole step number (Step 16 has 49 tiles, Step 17 has 52).',
      },
    ],
    guided: {
      prompt: 'Find the general rule \\(T_n\\) for \\(10;\\; 7;\\; 4;\\; 1;\\; \\ldots\\)',
      hint: 'Here \\(d = -3\\). Test \\(-3(1) = -3\\): what must you add to get \\(10\\)?',
      solution: '\\(T_n = -3n + 13\\) (check: \\(T_2 = -6 + 13 = 7\\)).',
    },
    independent: [
      { prompt: 'Find \\(T_n\\) and \\(T_{30}\\) for \\(2;\\; 8;\\; 14;\\; 20;\\; \\ldots\\)', solution: '\\(T_n = 6n - 4\\); \\(T_{30} = 176\\).' },
      { prompt: 'Which term of \\(T_n = 5n + 3\\) equals \\(98\\)?', solution: '\\(5n = 95 \\Rightarrow n = 19\\).' },
      { prompt: 'Is \\(64\\) a term of \\(T_n = 6n - 2\\)? Justify.', solution: '\\(6n = 66 \\Rightarrow n = 11 \\in \\mathbb{N}\\), so yes (the 11th term).' },
    ],
    application: {
      prompt: 'A savings jar starts with R15 and adds R12 every week (\\(T_n = 12n + 15\\)). In which week will it first pass R200?',
      solution: '\\(12n + 15 > 200 \\Rightarrow 12n > 185 \\Rightarrow n > 15.42\\), so in Week 16 (\\(T_{16} = \\text{R}207\\)).',
    },
  },
];
