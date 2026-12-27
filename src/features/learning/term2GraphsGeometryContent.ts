import type { FormulaPathwaySection } from './FormulaPathway';

export type FunctionsVisualKind = 'flowMachine' | 'tableRule' | 'equivalentForms';
export type GraphsVisualKind = 'cartesianPlotter' | 'gradientSlope' | 'dualIntercept' | 'twoPointEquation';
export type StraightLinesVisualKind = 'intersectingLines' | 'parallelTransversal' | 'geometricProof';

export const FUNCTIONS_TOPIC = 'FUNCTIONS-RELATIONSHIPS' as const;
export const LINEAR_GRAPHS_TOPIC = 'LINEAR-GRAPHS' as const;
export const STRAIGHT_LINES_TOPIC = 'GEOMETRY-OF-STRAIGHT-LINES' as const;

export const FUNCTIONS_SECTIONS: readonly FormulaPathwaySection<FunctionsVisualKind>[] = [
  {
    id: 'T2-FN-01',
    subtopicId: 't1-inputs',
    group: 'Functions and relationships',
    skillCode: 'G9.FUNC.INPUT_OUTPUT',
    title: 'Inputs, outputs & flow diagrams',
    goal: 'Follow a flow diagram forward to find outputs and reverse every operation to recover inputs.',
    hook: 'If a machine doubles \\(x\\) and adds \\(3\\), how do you run it backwards from output \\(17\\)?',
    visualPrompt: 'Slide x and switch between Forward (find y) and Reverse (recover x).',
    visual: 'flowMachine',
    teaching: {
      prerequisite: "To undo doubling and then adding 5, undo the addition before the doubling.",
      reasoning: "A courier charging R6 per kilometre plus R20 turns distance into cost. To recover distance, first remove the fixed charge and then divide by the rate.",
      notation: "In \\(y=mx+c\\), x is input, y is output, m is output change per input unit and c is the zero-input output.",
      conditions: "The reverse formula requires \\(m\\ne0\\). Check that the recovered input is possible in the situation.",
      misconception: "Undoing multiplication first would divide the fixed charge as well.",
      check: {
        prompt: "A machine multiplies by 4 then subtracts 7. Its output is 13. Find the input.",
        solution: "Add 7 to get 20 and divide by 4 to get 5. Check \\(4(5)-7=13\\)."
      }
    },
    formulaCard: {
      title: 'Forward vs reverse flow',
      primaryFormula: 'y = mx + c \\iff x = \\dfrac{y - c}{m} \\quad (m \\neq 0)',
      chips: [
        { label: 'Forward', tex: 'x \\xrightarrow{\\times 2} 2x \\xrightarrow{+3} 2x + 3' },
        { label: 'Reverse', tex: 'y \\xrightarrow{-3} y - 3 \\xrightarrow{\\div 2} \\dfrac{y - 3}{2}' },
        { label: 'Order flips', tex: '\\text{Undo last step first!}' },
      ],
      alignedDerivation: '\\begin{aligned} 2x + 3 &= 17 \\\\ 2x &= 17 - 3 = 14 \\\\ x &= 14 \\div 2 = 7 \\end{aligned}',
      trap: 'When reversing a flow diagram, undo the LAST operation first.',
    },
    examples: [
      {
        levelTag: 'Level 1',
        prompt: 'For \\(y = 3x - 4\\), find the output when \\(x = -2\\).',
        steps: [
          { title: 'Substitute with brackets', note: 'Replace \\(x\\) with \\((-2)\\).', math: 'y = 3(-2) - 4' },
          { title: 'Multiply first', note: '\\(3 \\times (-2) = -6\\).', math: 'y = -6 - 4' },
          { title: 'Finish', note: 'Output is \\(-10\\).', math: 'y = -10' },
        ],
        answer: '\\(y = -10\\)',
      },
      {
        levelTag: 'Level 2',
        prompt: 'For \\(y = 3x - 4\\), find the input \\(x\\) that produces output \\(y = 11\\).',
        steps: [
          { title: 'Set formula equal to 11', note: 'Substitute \\(y = 11\\).', math: '3x - 4 = 11' },
          { title: 'Undo −4 first', note: 'Add 4 to both sides.', math: '3x = 15' },
          { title: 'Undo ×3', note: 'Divide by 3.', math: 'x = 5' },
        ],
        answer: '\\(x = 5\\)',
      },
      {
        levelTag: 'Level 3',
        prompt: 'For \\(y = \\dfrac{x + 5}{2}\\), find the input that gives output \\(y = -3\\).',
        steps: [
          { title: 'Undo ÷2 first', note: 'The fraction bar groups \\(x + 5\\), so ÷2 is last.', math: 'x + 5 = -3 \\times 2 = -6' },
          { title: 'Undo +5', note: 'Subtract 5 from both sides.', math: 'x = -6 - 5 = -11' },
          { title: 'Check forward', note: '\\((-11 + 5) \\div 2 = -6 \\div 2 = -3\\).', math: 'x = -11 \\;\\checkmark' },
        ],
        answer: '\\(x = -11\\)',
      },
    ],
    guided: {
      prompt: 'For \\(y = -2x + 5\\), find the input when \\(y = 13\\).',
      hint: 'Subtract \\(5\\) first, then divide by \\(-2\\).',
      solution: '\\(-2x = 8 \\Rightarrow x = -4\\).',
    },
    independent: [
      { prompt: 'For \\(y = 4x + 1\\), find \\(y\\) when \\(x = -3\\).', solution: '\\(y = 4(-3) + 1 = -11\\).' },
      { prompt: 'For \\(y = 5x - 7\\), find \\(x\\) when \\(y = 28\\).', solution: '\\(5x = 35 \\Rightarrow x = 7\\).' },
      { prompt: 'For \\(y = x^2 - 1\\), find \\(y\\) when \\(x = -4\\).', solution: '\\((-4)^2 - 1 = 15\\).' },
    ],
    application: {
      prompt: 'A shuttle charges \\(C = 15d + 30\\) rand for \\(d\\) km. If a learner pays R165, how many km was the trip?',
      solution: '\\(15d + 30 = 165 \\Rightarrow 15d = 135 \\Rightarrow d = 9\\text{ km}\\).',
    },
  },
  {
    id: 'T2-FN-02',
    subtopicId: 't1-table-rules',
    group: 'Functions and relationships',
    skillCode: 'G9.FUNC.RULE_FROM_TABLE',
    title: 'Rules from tables',
    goal: 'Determine a linear rule \\(y = mx + c\\) from any input-output table and verify it on a fresh pair.',
    hook: 'When \\(x\\) steps by \\(2\\) instead of \\(1\\), how do you still find the exact multiplier \\(m\\)?',
    visualPrompt: 'Switch between tables to see Δy ÷ Δx reveal m and x = 0 reveal c.',
    visual: 'tableRule',
    teaching: {
      prerequisite: "A table may skip inputs. Compare the output change with the matching input change.",
      reasoning: "A jump of three kilometres gives three times the single-kilometre price increase. Subtract the rate contribution from any known cost to find the fixed charge.",
      notation: "m is the rate, \\(\\Delta x\\) and \\(\\Delta y\\) are changes, and c is the zero-input output. x and y form a corresponding pair.",
      conditions: "Use distinct inputs and check for a constant rate. The rate has output units per input unit.",
      misconception: "Dividing y by x only gives the rate of a straight line through the origin.",
      check: {
        prompt: "A table contains (2,11), (5,23), (7,31). Find and check the rule.",
        solution: "\\(m=(23-11)/(5-2)=4\\), \\(c=11-4(2)=3\\). \\(4(7)+3=31\\)."
      }
    },
    formulaCard: {
      title: 'Table → Formula',
      primaryFormula: 'm = \\dfrac{\\Delta y}{\\Delta x} \\qquad c = y - mx',
      chips: [
        { label: 'Rate m', tex: '\\text{change in } y \\div \\text{change in } x' },
        { label: 'Constant c', tex: 'y\\text{-value when } x = 0' },
        { label: 'Always test', tex: '\\text{Verify on a 2nd column!}' },
      ],
      alignedDerivation: '\\begin{aligned} (1; 5),\\; (3; 11) &: \\quad m = \\dfrac{11 - 5}{3 - 1} = \\dfrac{6}{2} = 3 \\\\ 5 &= 3(1) + c \\Rightarrow c = 2 \\\\ y &= 3x + 2 \\end{aligned}',
      trap: 'Never assume \\(m = \\Delta y\\) without checking \\(\\Delta x\\)—always divide by \\(\\Delta x\\)!',
    },
    examples: [
      {
        levelTag: 'Level 1',
        prompt: 'Find the rule for \\((0; 4),\\; (1; 7),\\; (2; 10),\\; (3; 13)\\).',
        steps: [
          { title: 'Find m', note: '\\(x\\) rises by 1, \\(y\\) rises by 3.', math: 'm = \\dfrac{7 - 4}{1 - 0} = 3' },
          { title: 'Read c at x = 0', note: 'When \\(x = 0\\), \\(y = 4\\).', math: 'c = 4' },
          { title: 'Write & verify', note: 'Check \\(x = 3\\): \\(3(3) + 4 = 13\\).', math: 'y = 3x + 4' },
        ],
        answer: '\\(y = 3x + 4\\)',
      },
      {
        levelTag: 'Level 2',
        prompt: 'Find the rule for \\((-2; 9),\\; (0; 5),\\; (2; 1),\\; (4; -3)\\).',
        steps: [
          { title: 'Divide Δy by Δx', note: '\\(y\\) drops by 4 while \\(x\\) rises by 2.', math: 'm = \\dfrac{5 - 9}{0 - (-2)} = \\dfrac{-4}{2} = -2' },
          { title: 'Read c at x = 0', note: '\\(y = 5\\) when \\(x = 0\\).', math: 'c = 5' },
          { title: 'Verify at x = 4', note: '\\(-2(4) + 5 = -3\\).', math: 'y = -2x + 5' },
        ],
        answer: '\\(y = -2x + 5\\)',
      },
      {
        levelTag: 'Level 3',
        prompt: 'A linear table has \\((2; -1)\\) and \\((5; 8)\\). Find its rule and predict \\(y\\) at \\(x = 10\\).',
        steps: [
          { title: 'Find m', note: '\\(\\Delta y = 8 - (-1) = 9\\), \\(\\Delta x = 5 - 2 = 3\\).', math: 'm = \\dfrac{9}{3} = 3' },
          { title: 'Solve for c', note: 'Plug in \\((2; -1)\\): \\(-1 = 3(2) + c\\).', math: 'c = -1 - 6 = -7' },
          { title: 'Predict at x = 10', note: 'Substitute into \\(y = 3x - 7\\).', math: 'y = 3(10) - 7 = 23' },
        ],
        answer: '\\(y = 3x - 7\\); at \\(x = 10\\), \\(y = 23\\).',
      },
    ],
    guided: {
      prompt: 'Find the rule for \\((1; 2),\\; (2; 6),\\; (3; 10),\\; (4; 14)\\).',
      hint: '\\(m = 4\\). Test \\(4(1) = 4\\): what adjustment reaches \\(2\\)?',
      solution: '\\(y = 4x - 2\\).',
    },
    independent: [
      { prompt: 'Find the rule for \\((0; -3),\\; (1; -1),\\; (2; 1)\\).', solution: '\\(y = 2x - 3\\).' },
      { prompt: 'Find the rule for \\((0; 10),\\; (2; 4),\\; (4; -2)\\).', solution: '\\(m = -3, c = 10 \\Rightarrow y = -3x + 10\\).' },
      { prompt: 'In \\(y = 3x - 5\\), find the missing \\(x\\) when \\(y = 16\\).', solution: '\\(3x = 21 \\Rightarrow x = 7\\).' },
    ],
    application: {
      prompt: 'A prepaid water meter shows 180 L at 08:00 and 120 L at 11:00 (steady use). Write the volume \\(V\\) after \\(t\\) hours since 08:00.',
      solution: '\\(m = \\dfrac{120 - 180}{3} = -20\\text{ L/h}\\), \\(c = 180\\), so \\(V = -20t + 180\\).',
    },
  },
  {
    id: 'T2-FN-03',
    subtopicId: 't1-equivalent-forms',
    group: 'Functions and relationships',
    skillCode: 'G9.FUNC.EQUIVALENT_FORMS',
    aliasSkillCodes: ['G9-FUNC-EQUIVALENT-FORMS'],
    title: 'Equivalent representations',
    goal: 'Translate cleanly between words, flow diagrams, tables, equations, and graphs.',
    hook: 'How do you spot when a graph, a table, and a formula describe the exact same rule?',
    visualPrompt: 'Switch representations to verify that words, table, formula, and graph all agree.',
    visual: 'equivalentForms',
    teaching: {
      prerequisite: "A table row gives an input and an output. The same pair marks one point.",
      reasoning: "Representations describe the same relationship when the same allowed input produces the same output. The graph makes trends visible and the rule extends beyond listed points.",
      notation: "x is input, y is output, m is rate and c is the zero-input output. The point \\((x;y)\\) uses the same quantities as the table row.",
      conditions: "A straight non-vertical line can be written \\(y=mx+c\\). Compare the permitted inputs and the units as well as the plotted points.",
      misconception: "Sharing an intercept does not establish the same rule. Compare the rates as well.",
      check: {
        prompt: "Does the table (0,5), (2,9), (3,12) match \\(y=2x+5\\)?",
        solution: "No. The last output would have to be 11. One counterexample is enough."
      }
    },
    formulaCard: {
      title: 'Four faces of one relationship',
      primaryFormula: '\\text{Words} \\iff \\text{Table} \\iff y = mx + c \\iff \\text{Straight line}',
      chips: [
        { label: 'Algebraic test', tex: '2(x - 1) + 3 = 2x + 1' },
        { label: 'Table test', tex: '\\text{Check 2+ points}' },
        { label: 'Graph test', tex: '\\text{Match slope } m \\text{ and } c' },
      ],
      alignedDerivation: '\\begin{aligned} y &= 2(x - 1) + 3 \\\\ &= 2x - 2 + 3 \\\\ &= 2x + 1 \\end{aligned}',
      trap: 'One matching point is not enough—two different straight lines can cross at one point!',
    },
    examples: [
      {
        levelTag: 'Level 1',
        prompt: 'Check whether \\(y = 3(x + 2)\\) and \\(y = 3x + 6\\) are equivalent.',
        steps: [
          { title: 'Expand first form', note: 'Apply distributive law.', math: '3(x + 2) = 3x + 6' },
          { title: 'Compare forms', note: 'Identical coefficient and constant.', math: '3x + 6 \\equiv 3x + 6' },
          { title: 'Conclude', note: 'True for every value of \\(x\\).', math: '\\text{Equivalent } \\checkmark' },
        ],
        answer: 'Yes, they are equivalent.',
      },
      {
        levelTag: 'Level 2',
        prompt: 'A learner says \\(y = 2x + 1\\) matches \\((1; 3)\\) and \\((2; 6)\\). Check the claim.',
        steps: [
          { title: 'Test first point', note: '\\(2(1) + 1 = 3\\) matches.', math: '(1; 3) \\;\\checkmark' },
          { title: 'Test second point', note: '\\(2(2) + 1 = 5 \\neq 6\\).', math: '(2; 6) \\;\\times' },
          { title: 'Conclude', note: 'Failing even one point disproves equivalence.', math: '\\text{Not equivalent}' },
        ],
        answer: 'Not equivalent — at \\(x = 2\\), the rule gives \\(5\\), not \\(6\\).',
      },
      {
        levelTag: 'Level 3',
        prompt: 'Rewrite “subtract 2 from \\(x\\), multiply by 4, then add 3” in simplest \\(y = mx + c\\) form.',
        steps: [
          { title: 'Follow the order', note: 'Brackets keep \\(x - 2\\) together.', math: 'y = 4(x - 2) + 3' },
          { title: 'Expand', note: 'Multiply 4 across both terms.', math: 'y = 4x - 8 + 3' },
          { title: 'Simplify', note: 'Collect constants.', math: 'y = 4x - 5' },
        ],
        answer: '\\(y = 4x - 5\\)',
      },
    ],
    guided: {
      prompt: 'Are \\(y = 2(x + 3) - 1\\) and \\(y = 2x + 5\\) equivalent?',
      hint: 'Expand \\(2(x + 3) - 1\\) and collect constants.',
      solution: 'Yes: \\(2x + 6 - 1 = 2x + 5\\).',
    },
    independent: [
      { prompt: 'Write “triple \\(x\\) and subtract 7” as an equation.', solution: '\\(y = 3x - 7\\).' },
      { prompt: 'Check whether \\(y = x^2\\) and \\(y = 2x\\) are equivalent by testing \\(x = 3\\).', solution: 'No: \\(3^2 = 9\\) while \\(2(3) = 6\\).' },
      { prompt: 'Simplify \\(y = -3(x - 2) + x\\) into \\(y = mx + c\\) form.', solution: '\\(y = -3x + 6 + x = -2x + 6\\).' },
    ],
    application: {
      prompt: 'Explain why testing ONLY \\(x = 2\\) cannot prove \\(y = x^2\\) and \\(y = 2x\\) are equivalent.',
      solution: 'At \\(x = 2\\), both give \\(4\\) by coincidence. Testing \\(x = 3\\) gives \\(9 \\neq 6\\), proving they are different functions.',
    },
  },
];

export const LINEAR_GRAPHS_SECTIONS: readonly FormulaPathwaySection<GraphsVisualKind>[] = [
  {
    id: 'T2-GR-01',
    subtopicId: 't2-plotting',
    group: 'Cartesian plane & plotting',
    skillCode: 'G9.GRAPH.CARTESIAN',
    aliasSkillCodes: ['G9.GRAPH.CARTESIAN_PLANE', 'G9.GRAPH.ORDERED_PAIRS', 'G9.GRAPH.TABLE_EQUATION', 'G9.GRAPH.TABLE_FROM_RULE', 'G9.GRAPH.PLOT_POINTS'],
    title: 'Cartesian plane & ordered pairs',
    goal: 'Plot and read ordered pairs \\((x; y)\\) accurately across all four quadrants.',
    hook: 'Why are \\((3; -2)\\) and \\((-2; 3)\\) in completely different quadrants?',
    visualPrompt: 'Slide x and y to move the point across the four quadrants and axes.',
    visual: 'cartesianPlotter',
    teaching: {
      prerequisite: "On a number line, signs tell you which side of zero to move to. A coordinate plane uses two number lines.",
      reasoning: "Plotting combines two measurements of one observation. Read a graph by naming its axes and units before interpreting steep, flat or turning sections. A walking distance from home can increase, stay flat or decrease as time moves forward.",
      notation: "In \\((x;y)\\), x is horizontal and y vertical. The origin is \\((0;0)\\). A maximum is the largest observed y in the shown domain.",
      conditions: "Connect points only when intermediate inputs and a connecting trend make sense. Counts such as learner numbers can be discrete. A curved graph may have changing rates.",
      misconception: "A high point indicates a large value, whereas a steep part indicates fast change. These can occur at different places.",
      check: {
        prompt: "Distance from home is 0 m at 0 min, 240 m at 4 min and 240 m at 6 min. Interpret the last interval.",
        solution: "The recorded distance stayed at 240 m from minute 4 to 6 if the plotted segment is flat. That is a maximum value, not a steep part of the graph."
      }
    },
    practicalActivity: {
      title: "Tell the story of a journey",
      scenario: "A rider is 0 m from home at minute 0, 180 m away at minute 3, 180 m away at minute 6, and at home at minute 12. Sketch a distance–time graph on paper or describe the labelled points and segments aloud.",
      tasks: [
        "Choose scales, label both axes and plot the four points. Use straight segments to model the changes between records.",
        "Find the maximum distance and describe how long the graph is flat.",
        "Compare the size of the slopes on the outward and return segments. State one claim the graph cannot support."
      ],
      reasoning: [
        "Label minutes on the horizontal axis and metres from home on the vertical axis. The graph rises, stays at its maximum of 180 m for three minutes, and returns to zero.",
        "The outward slope is 60 m/min and the return slope is −30 m/min. Distance from home changes twice as fast on the outward segment in this model.",
        "A flat segment shows constant distance from home. It does not establish that the rider stood still or that they took a particular route."
      ]
    },
    formulaCard: {
      title: 'Ordered-pair coordinates',
      primaryFormula: 'P(x;\\; y) \\quad \\text{always reads horizontal } x \\text{ FIRST, vertical } y \\text{ SECOND}',
      chips: [
        { label: 'Q I', tex: '(+; +)' },
        { label: 'Q II', tex: '(-; +)' },
        { label: 'Q III / IV', tex: '(-; -) \\;/\\; (+; -)' },
      ],
      alignedDerivation: '\\begin{aligned} (3; -2) &: \\quad 3 \\text{ right, } 2 \\text{ down} \\rightarrow \\text{Quadrant IV} \\\\ (-2; 3) &: \\quad 2 \\text{ left, } 3 \\text{ up} \\rightarrow \\text{Quadrant II} \\end{aligned}',
      trap: 'Every point on the \\(x\\)-axis has \\(y = 0\\); every point on the \\(y\\)-axis has \\(x = 0\\).',
    },
    examples: [
      {
        levelTag: 'Level 1',
        prompt: 'Identify the quadrant or axis for \\(A(-4; 2)\\) and \\(B(0; -5)\\).',
        steps: [
          { title: 'Check signs of A', note: '\\(x < 0\\) (left) and \\(y > 0\\) (up).', math: 'A(-4; 2) \\in \\text{Quadrant II}' },
          { title: 'Check B', note: '\\(x = 0\\) means no horizontal shift.', math: 'B(0; -5) \\text{ lies on the } y\\text{-axis}' },
          { title: 'Summary', note: 'Axes separate quadrants.', math: 'A:\\text{ Q II},\\quad B:\\; y\\text{-axis}' },
        ],
        answer: '\\(A\\) is in Quadrant II; \\(B\\) lies on the \\(y\\)-axis.',
      },
      {
        levelTag: 'Level 2',
        prompt: 'Generate 3 ordered pairs for \\(y = 2x - 1\\) using \\(x \\in \\{-1, 0, 2\\}\\).',
        steps: [
          { title: 'At x = −1', note: '\\(2(-1) - 1 = -3\\).', math: '(-1; -3)' },
          { title: 'At x = 0', note: '\\(2(0) - 1 = -1\\).', math: '(0; -1)' },
          { title: 'At x = 2', note: '\\(2(2) - 1 = 3\\).', math: '(2; 3)' },
        ],
        answer: '\\((-1; -3),\\; (0; -1),\\; (2; 3)\\)',
      },
      {
        levelTag: 'Level 3',
        prompt: 'Does the point \\((-3; 10)\\) lie on the line \\(y = -2x + 4\\)?',
        steps: [
          { title: 'Substitute x = −3', note: 'Evaluate the RHS.', math: '-2(-3) + 4 = 6 + 4 = 10' },
          { title: 'Compare with y', note: 'Calculated \\(y = 10\\) matches point \\(y = 10\\).', math: '\\text{LHS} = \\text{RHS} = 10' },
          { title: 'Conclude', note: 'The point satisfies the equation.', math: '(-3; 10) \\text{ lies on the line } \\checkmark' },
        ],
        answer: 'Yes, \\((-3; 10)\\) lies on \\(y = -2x + 4\\).',
      },
    ],
    guided: {
      prompt: 'State which quadrant contains \\((-5; -2)\\) and check whether it lies on \\(y = x + 3\\).',
      hint: 'Both coordinates are negative; substitute \\(x = -5\\) into \\(y = x + 3\\).',
      solution: 'Quadrant III; \\(-5 + 3 = -2\\), so yes, it lies on the line.',
    },
    independent: [
      { prompt: 'Name the quadrant of \\((4; -7)\\).', solution: 'Quadrant IV.' },
      { prompt: 'Find \\(k\\) if \\((2; k)\\) lies on \\(y = 3x - 5\\).', solution: '\\(k = 3(2) - 5 = 1\\).' },
      { prompt: 'Find \\(p\\) if \\((p; 0)\\) lies on \\(y = 2x + 8\\).', solution: '\\(2p + 8 = 0 \\Rightarrow p = -4\\).' },
    ],
    application: {
      prompt: 'Three vertices of a rectangle are \\((-2; 1)\\), \\((4; 1)\\), and \\((4; -3)\\). Find the 4th vertex and area.',
      solution: '4th vertex is \\((-2; -3)\\). Width \\(= 6\\), height \\(= 4\\), so area \\(= 24\\text{ square units}\\).',
    },
  },
  {
    id: 'T2-GR-02',
    subtopicId: 't2-gradient',
    group: 'Gradient & intercepts',
    skillCode: 'G9.GRAPH.GRADIENT',
    title: 'Gradient: rise over run',
    goal: 'Calculate and interpret gradient \\(m\\) as vertical change per unit of horizontal change.',
    hook: 'How does changing \\(m\\) from \\(+2\\) to \\(-2\\) to \\(0\\) tilt a straight line?',
    visualPrompt: 'Slide gradient m and intercept c to see the rise/run triangle reshape live.',
    visual: 'gradientSlope',
    teaching: {
      prerequisite: "On a ramp, compare the vertical gain with the horizontal distance travelled.",
      reasoning: "On a straight line, slope triangles with different sizes are similar. Rise and run scale by the same factor, so their quotient is constant.",
      notation: "m is gradient. \\((x_1;y_1)\\) and \\((x_2;y_2)\\) are distinct points. Rise is \\(y_2-y_1\\), and run is \\(x_2-x_1\\).",
      conditions: "Subtract endpoint coordinates in the same order. A vertical line has zero run and undefined gradient. Units are y units per x unit.",
      misconception: "Changing the point order changes both signs and leaves the quotient the same. Changing just one reverses it.",
      check: {
        prompt: "A line passes through (2, 7) and (6, 1). Find its gradient and describe the direction.",
        solution: "\\(m=(1-7)/(6-2)=-3/2\\). The line falls 1.5 vertical units per horizontal unit to the right."
      }
    },
    formulaCard: {
      title: 'Gradient formula',
      primaryFormula: 'm = \\dfrac{\\text{rise}}{\\text{run}} = \\dfrac{y_2 - y_1}{x_2 - x_1} \\qquad (x_2 \\neq x_1)',
      chips: [
        { label: 'm > 0', tex: '\\text{rises left to right}' },
        { label: 'm < 0', tex: '\\text{falls left to right}' },
        { label: 'm = 0', tex: '\\text{horizontal line } y = c' },
      ],
      alignedDerivation: '\\begin{aligned} A(1; 3),\\; B(4; 9) &: \\quad m = \\dfrac{9 - 3}{4 - 1} = \\dfrac{6}{3} = 2 \\end{aligned}',
      trap: 'Keep point order consistent: if \\(y_2 - y_1\\) is on top, \\(x_2 - x_1\\) MUST be underneath!',
    },
    examples: [
      {
        levelTag: 'Level 1',
        prompt: 'Find the gradient through \\((1; 2)\\) and \\((4; 11)\\).',
        steps: [
          { title: 'Compute rise', note: '\\(y_2 - y_1 = 11 - 2 = 9\\).', math: '\\Delta y = 9' },
          { title: 'Compute run', note: '\\(x_2 - x_1 = 4 - 1 = 3\\).', math: '\\Delta x = 3' },
          { title: 'Divide', note: 'Positive gradient rises steeply.', math: 'm = \\dfrac{9}{3} = 3' },
        ],
        answer: '\\(m = 3\\)',
      },
      {
        levelTag: 'Level 2',
        prompt: 'Find the gradient through \\((-2; 7)\\) and \\((3; -3)\\).',
        steps: [
          { title: 'Compute rise', note: '\\(-3 - 7 = -10\\).', math: '\\Delta y = -10' },
          { title: 'Compute run', note: '\\(3 - (-2) = 5\\).', math: '\\Delta x = 5' },
          { title: 'Divide', note: 'Negative gradient slopes downward.', math: 'm = \\dfrac{-10}{5} = -2' },
        ],
        answer: '\\(m = -2\\)',
      },
      {
        levelTag: 'Level 3',
        prompt: 'Compare lines \\(y = 2x + 1\\) and \\(y = 2x - 5\\), and state what \\(m = 0\\) vs undefined \\(m\\) look like.',
        steps: [
          { title: 'Equal gradients', note: 'Both have \\(m = 2\\), so the lines are parallel.', math: 'm_1 = m_2 = 2 \\Rightarrow \\text{parallel}' },
          { title: 'Zero gradient', note: '\\(\\Delta y = 0\\) gives a horizontal line.', math: 'y = c \\quad (m = 0)' },
          { title: 'Undefined gradient', note: '\\(\\Delta x = 0\\) gives a vertical line.', math: 'x = k \\quad (m\\text{ undefined})' },
        ],
        answer: 'Lines with equal \\(m\\) are parallel; \\(m = 0\\) is horizontal; undefined \\(m\\) is vertical.',
      },
    ],
    guided: {
      prompt: 'Calculate the gradient of the line joining \\((-1; 4)\\) and \\((3; -4)\\).',
      hint: 'Use \\(m = \\dfrac{-4 - 4}{3 - (-1)}\\).',
      solution: '\\(m = \\dfrac{-8}{4} = -2\\).',
    },
    independent: [
      { prompt: 'Find \\(m\\) through \\((0; 1)\\) and \\((5; 11)\\).', solution: '\\(m = \\dfrac{10}{5} = 2\\).' },
      { prompt: 'Find \\(m\\) through \\((2; 5)\\) and \\((6; 5)\\).', solution: '\\(m = \\dfrac{0}{4} = 0\\) (horizontal).' },
      { prompt: 'Find \\(k\\) if the gradient through \\((1; 2)\\) and \\((4; k)\\) is \\(3\\).', solution: '\\(\\dfrac{k - 2}{3} = 3 \\Rightarrow k = 11\\).' },
    ],
    application: {
      prompt: 'A wheelchair ramp rises \\(0.6\\text{ m}\\) over a horizontal run of \\(7.2\\text{ m}\\). Find its gradient as a simplified fraction.',
      solution: '\\(m = \\dfrac{0.6}{7.2} = \\dfrac{6}{72} = \\dfrac{1}{12}\\).',
    },
  },
  {
    id: 'T2-GR-03',
    subtopicId: 't2-gradient',
    group: 'Gradient & intercepts',
    skillCode: 'G9.GRAPH.X_INTERCEPT',
    aliasSkillCodes: ['G9.GRAPH.Y_INTERCEPT', 'G9.GRAPH.DRAW_LINEAR', 'G9.GRAPH.LINEAR_DRAW'],
    title: 'Intercepts & dual-intercept sketching',
    goal: 'Find \\(x\\)- and \\(y\\)-intercepts algebraically and sketch any straight line cleanly.',
    hook: 'Why are just TWO points—where the line crosses the axes—enough to sketch any straight line?',
    visualPrompt: 'Choose a linear equation to highlight its x-intercept (y = 0) and y-intercept (x = 0).',
    visual: 'dualIntercept',
    teaching: {
      prerequisite: "At any point on a horizontal axis, the vertical coordinate is zero. On the vertical axis, the horizontal coordinate is zero.",
      reasoning: "An intercept is where the graph meets one of those zero conditions. In a cost-distance graph, the y-intercept can represent the starting fee.",
      notation: "The x-intercept is \\((x;0)\\). The y-intercept is \\((0;y)\\). Name each axis and interpret the zero in context.",
      conditions: "Two different points determine a line. If the intercepts coincide at the origin, find another point. A parallel line may miss an axis.",
      misconception: "Setting x to zero gives a point on the y-axis, not an x-intercept.",
      check: {
        prompt: "Find both intercepts of \\(y=3x-6\\). Which coordinate must be zero in each?",
        solution: "\\((2;0)\\) when y=0, and \\((0;-6)\\) when x=0."
      }
    },
    formulaCard: {
      title: 'Dual-intercept method',
      primaryFormula: 'x\\text{-int: set } y = 0 \\qquad y\\text{-int: set } x = 0',
      chips: [
        { label: 'y-intercept', tex: '(0;\\; c)' },
        { label: 'x-intercept', tex: '\\left(-\\dfrac{c}{m};\\; 0\\right)' },
        { label: 'Origin line', tex: 'y = mx \\text{ needs a 2nd point!}' },
      ],
      alignedDerivation: '\\begin{aligned} 2x - 3y &= 6 \\\\ y = 0 &: \\quad 2x = 6 \\Rightarrow (3; 0) \\\\ x = 0 &: \\quad -3y = 6 \\Rightarrow (0; -2) \\end{aligned}',
      trap: 'Write intercepts as FULL ordered pairs—\\((3; 0)\\) and \\((0; -2)\\), not bare numbers!',
    },
    examples: [
      {
        levelTag: 'Level 1',
        prompt: 'Find both intercepts of \\(y = 2x - 6\\).',
        steps: [
          { title: 'y-intercept (set x = 0)', note: '\\(y = 2(0) - 6 = -6\\).', math: '(0; -6)' },
          { title: 'x-intercept (set y = 0)', note: 'Solve \\(2x - 6 = 0\\).', math: '2x = 6 \\Rightarrow (3; 0)' },
          { title: 'Sketch', note: 'Plot \\((0; -6)\\) and \\((3; 0)\\) and join with a straight line.', math: '(0; -6) \\text{ and } (3; 0)' },
        ],
        answer: '\\(x\\)-int \\((3; 0)\\); \\(y\\)-int \\((0; -6)\\).',
      },
      {
        levelTag: 'Level 2',
        prompt: 'Find both intercepts of \\(3x + 4y = 12\\).',
        steps: [
          { title: 'Set y = 0', note: '\\(3x = 12 \\Rightarrow x = 4\\).', math: '(4; 0)' },
          { title: 'Set x = 0', note: '\\(4y = 12 \\Rightarrow y = 3\\).', math: '(0; 3)' },
          { title: 'Check gradient', note: 'Line slopes downward from \\((0; 3)\\) to \\((4; 0)\\).', math: 'm = -\\dfrac{3}{4}' },
        ],
        answer: '\\(x\\)-int \\((4; 0)\\); \\(y\\)-int \\((0; 3)\\).',
      },
      {
        levelTag: 'Level 3',
        prompt: 'How do you sketch \\(y = -3x\\) when both intercepts are \\((0; 0)\\)?',
        steps: [
          { title: 'Plot origin', note: 'Since \\(c = 0\\), the line passes through \\((0; 0)\\).', math: '(0; 0)' },
          { title: 'Pick any second x', note: 'Choose \\(x = 1\\) → \\(y = -3(1) = -3\\).', math: '(1; -3)' },
          { title: 'Join both points', note: 'Two distinct points fix the line.', math: '(0; 0) \\text{ and } (1; -3)' },
        ],
        answer: 'Plot \\((0; 0)\\) and a second point such as \\((1; -3)\\).',
      },
    ],
    guided: {
      prompt: 'Find the \\(x\\)- and \\(y\\)-intercepts of \\(y = -2x + 8\\).',
      hint: 'Set \\(x = 0\\) for \\(y\\)-int; solve \\(0 = -2x + 8\\) for \\(x\\)-int.',
      solution: '\\(y\\)-int \\((0; 8)\\); \\(x\\)-int \\((4; 0)\\).',
    },
    independent: [
      { prompt: 'Find both intercepts of \\(y = 3x + 9\\).', solution: '\\(x\\)-int \\((-3; 0)\\); \\(y\\)-int \\((0; 9)\\).' },
      { prompt: 'Find both intercepts of \\(2x - 5y = 10\\).', solution: '\\(x\\)-int \\((5; 0)\\); \\(y\\)-int \\((0; -2)\\).' },
      { prompt: 'State the \\(y\\)-intercept and gradient of \\(2y + 4x = 6\\).', solution: '\\(y = -2x + 3\\): \\(m = -2\\), \\(y\\)-int \\((0; 3)\\).' },
    ],
    application: {
      prompt: 'A phone battery drains as \\(B = -10t + 80\\) (% after \\(t\\) hours). Interpret both intercepts in context.',
      solution: '\\(y\\)-int \\((0; 80)\\): starts at 80% charge. \\(x\\)-int \\((8; 0)\\): battery reaches 0% after 8 hours.',
    },
  },
  {
    id: 'T2-GR-04',
    subtopicId: 't2-line-equation',
    group: 'From graph to equation',
    skillCode: 'G9.GRAPH.EQUATION_FROM_GRAPH',
    aliasSkillCodes: ['G9.GRAPH.COMPARE_LINEAR', 'G9.GRAPH.RULE_FROM_TABLE', 'G9.GRAPH.COMPARE_RELATIONSHIPS', 'G9.GRAPH.REPRESENTATION_TRANSLATE'],
    title: 'Equation of a straight line',
    goal: 'Determine \\(y = mx + c\\) from a graph, two points, or a parallel-line condition.',
    hook: 'Given any two points on a line, how do you lock down both \\(m\\) and \\(c\\)?',
    visualPrompt: 'Choose a pair of points to see m, c, and the line equation derived live.',
    visual: 'twoPointEquation',
    teaching: {
      prerequisite: "You can find the constant rate of a straight line from the vertical and horizontal changes between two points.",
      reasoning: "Starting at the y-intercept, each unit of x contributes m more y units. The total output is the original value plus accumulated change.",
      notation: "In \\(y=mx+c\\), m is gradient, c is the y-intercept value, and x and y are paired coordinates.",
      conditions: "The form applies to non-vertical straight lines. Test the resulting rule against another point. In a real situation, use the allowed input range.",
      misconception: "The y-value of a point is c only if its x-coordinate is zero.",
      check: {
        prompt: "Find the equation through (1,5) and (4,11), then predict y at x=6.",
        solution: "The gradient is 2 and \\(5=2(1)+c\\) gives \\(c=3\\). Thus \\(y=2x+3\\) and the prediction is 15."
      }
    },
    formulaCard: {
      title: 'Standard line equation',
      primaryFormula: 'y = mx + c',
      chips: [
        { label: 'Step 1', tex: 'm = \\dfrac{y_2 - y_1}{x_2 - x_1}' },
        { label: 'Step 2', tex: '\\text{Sub one point to find } c' },
        { label: 'Parallel', tex: 'm_1 = m_2' },
      ],
      alignedDerivation: '\\begin{aligned} (1; 5),\\; (3; 1) &: \\quad m = \\dfrac{1 - 5}{3 - 1} = -2 \\\\ 5 &= -2(1) + c \\Rightarrow c = 7 \\\\ y &= -2x + 7 \\end{aligned}',
      trap: 'Always write the final answer as an equation \\(y = mx + c\\)—not just \\(m\\) and \\(c\\) separately.',
    },
    examples: [
      {
        levelTag: 'Level 1',
        prompt: 'Find the equation of the line with \\(y\\)-intercept \\((0; -3)\\) passing through \\((2; 5)\\).',
        steps: [
          { title: 'Read c directly', note: '\\(y\\)-intercept gives \\(c = -3\\).', math: 'c = -3' },
          { title: 'Find m', note: 'Use \\((0; -3)\\) and \\((2; 5)\\).', math: 'm = \\dfrac{5 - (-3)}{2 - 0} = 4' },
          { title: 'Write equation', note: 'Combine \\(m\\) and \\(c\\).', math: 'y = 4x - 3' },
        ],
        answer: '\\(y = 4x - 3\\)',
      },
      {
        levelTag: 'Level 2',
        prompt: 'Find the equation of the line through \\((-1; 4)\\) and \\((3; -4)\\).',
        steps: [
          { title: 'Calculate gradient', note: '\\(m = \\dfrac{-4 - 4}{3 - (-1)} = -2\\).', math: 'm = -2' },
          { title: 'Substitute (−1; 4)', note: '\\(4 = -2(-1) + c\\).', math: '4 = 2 + c \\Rightarrow c = 2' },
          { title: 'Verify with (3; −4)', note: '\\(-2(3) + 2 = -4\\).', math: 'y = -2x + 2' },
        ],
        answer: '\\(y = -2x + 2\\)',
      },
      {
        levelTag: 'Level 3',
        prompt: 'Find the equation of the line parallel to \\(y = 3x - 2\\) that passes through \\((2; 1)\\).',
        steps: [
          { title: 'Use parallel gradient', note: 'Parallel lines share the same \\(m\\).', math: 'm = 3' },
          { title: 'Substitute (2; 1)', note: '\\(1 = 3(2) + c\\).', math: '1 = 6 + c \\Rightarrow c = -5' },
          { title: 'Write equation', note: 'Check: \\(3(2) - 5 = 1\\).', math: 'y = 3x - 5' },
        ],
        answer: '\\(y = 3x - 5\\)',
      },
    ],
    guided: {
      prompt: 'Find the equation of the line through \\((0; 4)\\) and \\((2; 0)\\).',
      hint: '\\(c = 4\\) and \\(m = \\dfrac{0 - 4}{2 - 0}\\).',
      solution: '\\(m = -2\\), \\(c = 4\\), so \\(y = -2x + 4\\).',
    },
    independent: [
      { prompt: 'Find the line with \\(m = 3\\) passing through \\((0; -2)\\).', solution: '\\(y = 3x - 2\\).' },
      { prompt: 'Find the line through \\((1; 2)\\) and \\((4; 11)\\).', solution: '\\(m = 3, c = -1 \\Rightarrow y = 3x - 1\\).' },
      { prompt: 'Find the horizontal line passing through \\((5; -4)\\).', solution: '\\(y = -4\\).' },
    ],
    application: {
      prompt: 'Two lines \\(y = 2x + 1\\) and \\(y = -x + 7\\) intersect. Find their intersection point.',
      solution: '\\(2x + 1 = -x + 7 \\Rightarrow 3x = 6 \\Rightarrow x = 2\\), and \\(y = 5\\), so they meet at \\((2; 5)\\).',
    },
  },
];

export const STRAIGHT_LINES_SECTIONS: readonly FormulaPathwaySection<StraightLinesVisualKind>[] = [
  {
    id: 'T2-GL-01',
    subtopicId: 't2-intersecting-lines',
    group: 'Geometry of straight lines',
    skillCode: 'G9-GEOM-LINES-REASONS',
    title: 'Intersecting & perpendicular lines',
    goal: 'Use adjacent supplementary angles, vertically opposite angles, and angles around a point with CAPS reasons.',
    hook: 'When two straight lines cross, knowing ONE angle immediately unlocks ALL four—why?',
    visualPrompt: 'Drag the angle slider to watch adjacent and vertically opposite angles update live.',
    visual: 'intersectingLines',
    teaching: {
      prerequisite: "A half-turn is 180°. Two adjacent angles that fill a straight line form a half-turn.",
      reasoning: "At a crossing, an angle and the opposite angle share the same neighbour, forming a straight line with it on either side. Both are 180° minus that neighbour.",
      notation: "The hats label angle measures. Adjacent means sharing a side and vertex. Vertically opposite angles face each other across a crossing.",
      conditions: "The 180° sum requires opposite outer rays on a straight line. Perpendicular lines form four 90° angles.",
      misconception: "Vertically opposite does not mean side-by-side. A neighbouring angle can be different.",
      check: {
        prompt: "One crossing angle is 68°. Find an adjacent angle and its opposite angle, naming the reasons.",
        solution: "Adjacent \\(180°-68°=112°\\) by straight-line angles. The angle opposite 68° is 68° by vertically opposite angles."
      }
    },
    practicalActivity: {
      title: "Construct a perpendicular bisector",
      scenario: "Use paper, a ruler and a compass. If you cannot draw, sketch the setup or explain how you would place the arcs.",
      tasks: [
        "Draw AB, 6 cm long. Set the compass opening to 4 cm and keep it fixed.",
        "Draw arcs centred at A above and below AB. Repeat from B and mark the two crossings P and Q.",
        "Join P and Q. Predict where it crosses AB and the angle between the two lines before checking with a ruler or protractor."
      ],
      reasoning: [
        "Each crossing is equally far from A and B because you used the same compass opening.",
        "PQ is the line of points equally far from A and B. It meets AB at its midpoint, 3 cm from either end, at 90°.",
        "An opening of 3 cm would give only one crossing. Use an opening greater than half of AB to get two."
      ]
    },
    formulaCard: {
      title: 'Intersecting-line reasons (CAPS)',
      primaryFormula: '\\hat{a} + \\hat{b} = 180^\\circ \\;(\\angle\\text{s on str line}) \\qquad \\hat{a} = \\hat{c} \\;(\\text{vert opp } \\angle\\text{s})',
      chips: [
        { label: 'Right angle', tex: '\\hat{a} + \\hat{b} = 90^\\circ \\;(\\text{comp } \\angle\\text{s})' },
        { label: 'Revolution', tex: '\\sum \\angle\\text{s} = 360^\\circ \\;(\\angle\\text{s round a pt})' },
        { label: 'Every step', tex: '\\text{Statement} \\mid \\text{Reason}' },
      ],
      alignedDerivation: '\\begin{aligned} x + 65^\\circ &= 180^\\circ && (\\angle\\text{s on str line}) \\\\ x &= 115^\\circ \\end{aligned}',
      trap: 'In CAPS geometry, a correct number WITHOUT a valid geometric reason loses half the marks!',
    },
    examples: [
      {
        levelTag: 'Level 1',
        prompt: 'Angles \\(x\\) and \\(128^\\circ\\) lie adjacent on a straight line. Find \\(x\\) with a reason.',
        steps: [
          { title: 'Write equation + reason', note: 'Adjacent angles on a straight line sum to \\(180^\\circ\\).', math: 'x + 128^\\circ = 180^\\circ \\quad (\\angle\\text{s on str line})' },
          { title: 'Subtract 128°', note: 'Isolate \\(x\\).', math: 'x = 180^\\circ - 128^\\circ' },
          { title: 'State answer', note: 'Check \\(52^\\circ + 128^\\circ = 180^\\circ\\).', math: 'x = 52^\\circ' },
        ],
        answer: '\\(x = 52^\\circ\\) (\\(\\angle\\)s on str line)',
      },
      {
        levelTag: 'Level 2',
        prompt: 'Two straight lines intersect forming vertically opposite angles \\(3x - 10^\\circ\\) and \\(2x + 25^\\circ\\). Find \\(x\\).',
        steps: [
          { title: 'Equate opposite angles', note: 'Vertically opposite angles are equal.', math: '3x - 10^\\circ = 2x + 25^\\circ \\quad (\\text{vert opp } \\angle\\text{s})' },
          { title: 'Solve linear equation', note: 'Subtract \\(2x\\) and add \\(10^\\circ\\).', math: 'x = 35^\\circ' },
          { title: 'Check angle size', note: 'Both angles equal \\(95^\\circ\\).', math: '3(35^\\circ) - 10^\\circ = 95^\\circ \\;\\checkmark' },
        ],
        answer: '\\(x = 35^\\circ\\)',
      },
      {
        levelTag: 'Level 3',
        prompt: 'Three angles around a point are \\(2x\\), \\(3x + 20^\\circ\\), and \\(x + 40^\\circ\\). Find \\(x\\).',
        steps: [
          { title: 'Sum to 360°', note: 'Full revolution around a point.', math: '2x + (3x + 20^\\circ) + (x + 40^\\circ) = 360^\\circ \\;(\\angle\\text{s round a pt})' },
          { title: 'Collect like terms', note: '\\(6x + 60^\\circ = 360^\\circ\\).', math: '6x = 300^\\circ' },
          { title: 'Divide by 6', note: 'Angles are \\(100^\\circ, 170^\\circ, 90^\\circ\\).', math: 'x = 50^\\circ' },
        ],
        answer: '\\(x = 50^\\circ\\)',
      },
    ],
    guided: {
      prompt: 'Adjacent angles on a straight line are \\(2x\\) and \\(x + 30^\\circ\\). Find \\(x\\) with reason.',
      hint: 'Set their sum equal to \\(180^\\circ\\) with reason `∠s on str line`.',
      solution: '\\(3x + 30^\\circ = 180^\\circ\\) (\\(\\angle\\)s on str line) \\(\\Rightarrow x = 50^\\circ\\).',
    },
    independent: [
      { prompt: 'Find the complement of \\(37^\\circ\\).', solution: '\\(90^\\circ - 37^\\circ = 53^\\circ\\) (comp \\(\\angle\\)s).' },
      { prompt: 'Two lines cross with one angle \\(74^\\circ\\). State the other three angles.', solution: '\\(106^\\circ, 74^\\circ, 106^\\circ\\) (\\(\\angle\\)s on str line; vert opp \\(\\angle\\)s).' },
      { prompt: 'Solve \\(4x - 15^\\circ = x + 45^\\circ\\) for vertically opposite angles.', solution: '\\(3x = 60^\\circ \\Rightarrow x = 20^\\circ\\).' },
    ],
    application: {
      prompt: 'Two adjacent angles measure \\(3x + 20^\\circ\\) and \\(2x - 15^\\circ\\). When \\(x = 35^\\circ\\), do their outer arms form a straight line?',
      solution: 'Sum \\(= (105^\\circ + 20^\\circ) + (70^\\circ - 15^\\circ) = 125^\\circ + 55^\\circ = 180^\\circ\\) → Yes, adjacent angles are supplementary!',
    },
  },
  {
    id: 'T2-GL-02',
    subtopicId: 't2-parallel-lines',
    group: 'Geometry of straight lines',
    skillCode: 'G9-GEOM-LINES-REASONS',
    title: 'Parallel lines & transversal (F · Z · U)',
    goal: 'Apply corresponding (F), alternate (Z), and co-interior (U) angle rules—always naming the parallel lines.',
    hook: 'Which two FUN angles are EQUAL, and which one ADDS to \\(180^\\circ\\)?',
    visualPrompt: 'Toggle F (Corresponding), Z (Alternate), and U (Co-interior) and slide the transversal angle.',
    visual: 'parallelTransversal',
    teaching: {
      prerequisite: "At a line crossing, opposite angles match and a straight pair sums to 180°.",
      reasoning: "Parallel lines point in the same direction, so the crossing pattern repeats when a transversal moves from one line to the other. Translate a corresponding angle, then use opposite or adjacent pairs to motivate the other rules.",
      notation: "Corresponding angles occupy matching positions. Alternate angles lie on opposite sides of the transversal. Co-interior angles are inside and on the same side.",
      conditions: "The equalities and supplementary sum require the two crossed lines to be parallel. F, Z and U can help recognise the positions.",
      misconception: "An F shape is only a clue. Without marked or proven parallel lines the matching angles need not be equal.",
      check: {
        prompt: "A transversal makes a 115° angle inside two parallel rails. Find its co-interior partner and justify the result.",
        solution: "65°. The co-interior pair of angles between the parallel rails adds to 180°."
      }
    },
    formulaCard: {
      title: 'Parallel-line angle pairs (AB ∥ CD)',
      primaryFormula: '\\text{F (corr): } \\hat{a} = \\hat{b} \\qquad \\text{Z (alt): } \\hat{a} = \\hat{b} \\qquad \\text{U (co-int): } \\hat{a} + \\hat{b} = 180^\\circ',
      chips: [
        { label: 'F-shape', tex: '\\text{corr } \\angle\\text{s};\\; AB \\parallel CD' },
        { label: 'Z-shape', tex: '\\text{alt } \\angle\\text{s};\\; AB \\parallel CD' },
        { label: 'U-shape', tex: '\\text{co-int } \\angle\\text{s};\\; AB \\parallel CD' },
      ],
      alignedDerivation: '\\begin{aligned} \\hat{y} &= 62^\\circ && (\\text{alt } \\angle\\text{s};\\; AB \\parallel CD) \\\\ \\hat{z} + 62^\\circ &= 180^\\circ && (\\text{co-int } \\angle\\text{s};\\; AB \\parallel CD) \\\\ \\hat{z} &= 118^\\circ \\end{aligned}',
      trap: 'Co-interior (U) angles are SUPPLEMENTARY (sum to \\(180^\\circ\\)), NOT equal—and ALWAYS state which lines are parallel!',
    },
    examples: [
      {
        levelTag: 'Level 1',
        prompt: 'If \\(AB \\parallel CD\\) and a transversal makes an angle of \\(58^\\circ\\), find its alternate and co-interior angles.',
        steps: [
          { title: 'Alternate (Z-shape)', note: 'Alternate angles are equal.', math: '\\hat{a} = 58^\\circ \\quad (\\text{alt } \\angle\\text{s};\\; AB \\parallel CD)' },
          { title: 'Co-interior (U-shape)', note: 'Co-interior angles sum to \\(180^\\circ\\).', math: '\\hat{b} = 180^\\circ - 58^\\circ = 122^\\circ' },
          { title: 'Write full reason', note: 'Include \\(AB \\parallel CD\\).', math: '\\text{co-int } \\angle\\text{s};\\; AB \\parallel CD' },
        ],
        answer: 'Alternate \\(= 58^\\circ\\); co-interior \\(= 122^\\circ\\).',
      },
      {
        levelTag: 'Level 2',
        prompt: 'Given \\(PQ \\parallel RS\\), co-interior angles are \\(2x + 15^\\circ\\) and \\(3x - 10^\\circ\\). Solve for \\(x\\).',
        steps: [
          { title: 'Sum to 180°', note: 'Co-interior angles are supplementary.', math: '(2x + 15^\\circ) + (3x - 10^\\circ) = 180^\\circ \\;(\\text{co-int } \\angle\\text{s};\\; PQ \\parallel RS)' },
          { title: 'Collect terms', note: '\\(5x + 5^\\circ = 180^\\circ\\).', math: '5x = 175^\\circ' },
          { title: 'Divide by 5', note: 'Check: \\(85^\\circ + 95^\\circ = 180^\\circ\\).', math: 'x = 35^\\circ' },
        ],
        answer: '\\(x = 35^\\circ\\)',
      },
      {
        levelTag: 'Level 3',
        prompt: 'How do you PROVE two lines \\(EF\\) and \\(GH\\) are parallel if co-interior angles measure \\(73^\\circ\\) and \\(107^\\circ\\)?',
        steps: [
          { title: 'Add the co-interior pair', note: 'Check whether the sum equals \\(180^\\circ\\).', math: '73^\\circ + 107^\\circ = 180^\\circ' },
          { title: 'Use the converse', note: 'Supplementary co-interior angles prove parallelism.', math: 'EF \\parallel GH' },
          { title: 'State CAPS converse reason', note: 'Do NOT write \\(EF \\parallel GH\\) as a given!', math: '\\text{co-int } \\angle\\text{s supp}' },
        ],
        answer: '\\(EF \\parallel GH\\) (co-int \\(\\angle\\)s supp).',
      },
    ],
    guided: {
      prompt: 'Given \\(AB \\parallel CD\\), corresponding angles are \\(4x - 20^\\circ\\) and \\(2x + 30^\\circ\\). Find \\(x\\).',
      hint: 'Corresponding (F) angles are EQUAL.',
      solution: '\\(4x - 20^\\circ = 2x + 30^\\circ\\) (corr \\(\\angle\\)s; \\(AB \\parallel CD\\)) \\(\\Rightarrow 2x = 50^\\circ \\Rightarrow x = 25^\\circ\\).',
    },
    independent: [
      { prompt: 'If \\(AB \\parallel CD\\) and \\(\\hat{1} = 112^\\circ\\), find its co-interior partner.', solution: '\\(180^\\circ - 112^\\circ = 68^\\circ\\) (co-int \\(\\angle\\)s; \\(AB \\parallel CD\\)).' },
      { prompt: 'Alternate angles between parallel lines are \\(5x\\) and \\(3x + 28^\\circ\\). Find \\(x\\).', solution: '\\(2x = 28^\\circ \\Rightarrow x = 14^\\circ\\).' },
      { prompt: 'Co-interior angles measure \\(64^\\circ\\) and \\(114^\\circ\\). Are the lines parallel?', solution: 'No: \\(64^\\circ + 114^\\circ = 178^\\circ \\neq 180^\\circ\\).' },
    ],
    application: {
      prompt: 'A transversal cuts two parallel rails so that one acute angle is one-third of its co-interior obtuse partner. Find both angles.',
      solution: '\\(x + 3x = 180^\\circ\\) (co-int \\(\\angle\\)s; rails \\(\\parallel\\)) \\(\\Rightarrow 4x = 180^\\circ \\Rightarrow x = 45^\\circ\\) and \\(135^\\circ\\).',
    },
  },
  {
    id: 'T2-GL-03',
    subtopicId: 't2-angle-reasons',
    group: 'Geometry of straight lines',
    skillCode: 'G9-GEOM-LINES-REASONS',
    title: 'Multi-step geometric reasoning',
    goal: 'Chain straight-line and parallel-line theorems in formal Statement | Reason proofs.',
    hook: 'How do you reach an unknown angle across two parallel lines when no single step connects them?',
    visualPrompt: 'Walk through a formal Statement | Reason multi-step angle calculation.',
    visual: 'geometricProof',
    teaching: {
      prerequisite: "Name the reason for a single step before using that result in another step.",
      reasoning: "Build a chain from given facts. Each rule needs its own evidence, such as a marked parallel pair or a straight line. A bridge angle is useful when it can connect two different relationships.",
      notation: "A bridge angle is an intermediate measure. The arrows in a proof outline show what a reason allows you to conclude.",
      conditions: "Use geometric givens and deductions. A diagram may be drawn out of scale.",
      misconception: "Equal-looking angles are not a reason. State the relationship and the marking or fact that makes it valid.",
      check: {
        prompt: "An angle on a transversal is 72°. Its corresponding angle on the second parallel line is next to the target on a straight line. Find the target with two reasons.",
        solution: "The corresponding angle is 72° because the lines are parallel. The target is 108° because the pair lies on a straight line."
      }
    },
    formulaCard: {
      title: 'Statement | Reason proof structure',
      primaryFormula: '\\text{Known angle} \\xrightarrow{\\text{Reason 1}} \\text{Bridge angle} \\xrightarrow{\\text{Reason 2}} \\text{Target angle}',
      chips: [
        { label: 'Step 1', tex: '\\text{Mark } \\parallel \\text{ arrows and equal angles}' },
        { label: 'Step 2', tex: '\\text{Use one theorem per line}' },
        { label: 'Step 3', tex: '\\text{State reason next to every line}' },
      ],
      alignedDerivation: '\\begin{aligned} \\hat{b} &= 54^\\circ && (\\text{alt } \\angle\\text{s};\\; AB \\parallel CD) \\\\ \\hat{c} + 54^\\circ + 71^\\circ &= 180^\\circ && (\\angle\\text{s on str line}) \\\\ \\hat{c} &= 55^\\circ \\end{aligned}',
      trap: 'Never assume lines are parallel just because they look parallel—only use marked \\(\\parallel\\) arrows!',
    },
    examples: [
      {
        levelTag: 'Level 1',
        prompt: 'In \\(AB \\parallel CD\\), a transversal gives \\(\\hat{1} = 130^\\circ\\). Find \\(\\hat{2}\\) (adjacent on straight line) then \\(\\hat{3}\\) (corresponding to \\(\\hat{2}\\)).',
        steps: [
          { title: 'Find bridge angle 2', note: 'Adjacent on straight line.', math: '\\hat{2} = 180^\\circ - 130^\\circ = 50^\\circ \\;(\\angle\\text{s on str line})' },
          { title: 'Transfer via parallel lines', note: 'Corresponding to \\(\\hat{2}\\).', math: '\\hat{3} = \\hat{2} = 50^\\circ \\;(\\text{corr } \\angle\\text{s};\\; AB \\parallel CD)' },
          { title: 'Verify', note: '\\(\\hat{1} + \\hat{3} = 180^\\circ\\) matches co-interior.', math: '\\hat{3} = 50^\\circ' },
        ],
        answer: '\\(\\hat{2} = 50^\\circ\\), \\(\\hat{3} = 50^\\circ\\).',
      },
      {
        levelTag: 'Level 2',
        prompt: 'Between \\(AB \\parallel CD\\), a zig-zag bends at \\(E\\) with \\(\\angle ABE = 38^\\circ\\) and \\(\\angle CDE = 47^\\circ\\). Find reflex-free \\(\\angle BED\\).',
        steps: [
          { title: 'Draw helper line EF ∥ AB ∥ CD', note: 'Split \\(\\angle BED\\) into two alternate parts.', math: 'EF \\parallel AB \\parallel CD' },
          { title: 'Apply Z-angles twice', note: 'Top part \\(= 38^\\circ\\); bottom part \\(= 47^\\circ\\).', math: '\\hat{e}_1 = 38^\\circ,\\quad \\hat{e}_2 = 47^\\circ \\;(\\text{alt } \\angle\\text{s})' },
          { title: 'Add both parts', note: '\\(38^\\circ + 47^\\circ = 85^\\circ\\).', math: '\\angle BED = 85^\\circ' },
        ],
        answer: '\\(\\angle BED = 85^\\circ\\)',
      },
      {
        levelTag: 'Level 3',
        prompt: 'Given \\(PQ \\parallel RS\\), find \\(x\\) then \\(y\\) if \\(2x + 10^\\circ\\) and \\(x + 50^\\circ\\) are alternate, and \\(y\\) is co-interior to \\(x + 50^\\circ\\).',
        steps: [
          { title: 'Solve for x first', note: 'Alternate angles are equal.', math: '2x + 10^\\circ = x + 50^\\circ \\;(\\text{alt } \\angle\\text{s};\\; PQ \\parallel RS) \\Rightarrow x = 40^\\circ' },
          { title: 'Compute the angle', note: '\\(40^\\circ + 50^\\circ = 90^\\circ\\).', math: 'x + 50^\\circ = 90^\\circ' },
          { title: 'Find co-interior y', note: '\\(y = 180^\\circ - 90^\\circ\\).', math: 'y = 90^\\circ \\;(\\text{co-int } \\angle\\text{s};\\; PQ \\parallel RS)' },
        ],
        answer: '\\(x = 40^\\circ\\), \\(y = 90^\\circ\\).',
      },
    ],
    guided: {
      prompt: 'A zig-zag between \\(AB \\parallel CD\\) makes \\(42^\\circ\\) with \\(AB\\) and \\(53^\\circ\\) with \\(CD\\). Find the middle bend angle.',
      hint: 'Imagine a third parallel line through the bend splitting it into two alternate angles.',
      solution: '\\(42^\\circ + 53^\\circ = 95^\\circ\\) (alt \\(\\angle\\)s on parallel helper line).',
    },
    independent: [
      { prompt: 'If \\(AB \\parallel CD\\), \\(\\hat{x} = 68^\\circ\\) (vert opp), and \\(\\hat{y}\\) is co-interior to \\(\\hat{x}\\), find \\(\\hat{y}\\).', solution: '\\(180^\\circ - 68^\\circ = 112^\\circ\\).' },
      { prompt: 'In a zig-zag between parallel lines, the bend is \\(110^\\circ\\) and the top angle is \\(46^\\circ\\). Find the bottom angle.', solution: '\\(110^\\circ - 46^\\circ = 64^\\circ\\).' },
      { prompt: 'On a straight line, three angles are \\(x\\), \\(2x\\), and \\(60^\\circ\\). Find \\(x\\) with reason.', solution: '\\(3x + 60^\\circ = 180^\\circ\\) (\\(\\angle\\)s on str line) \\(\\Rightarrow x = 40^\\circ\\).' },
    ],
    application: {
      prompt: 'Explain why a helper line parallel to \\(AB\\) through vertex \\(E\\) is ALWAYS valid in a zig-zag proof.',
      solution: 'Through any point outside a line there is a unique parallel line; if \\(EF \\parallel AB\\) and \\(AB \\parallel CD\\), then \\(EF \\parallel CD\\) too, letting alternate angles apply above and below.',
    },
  },
];
