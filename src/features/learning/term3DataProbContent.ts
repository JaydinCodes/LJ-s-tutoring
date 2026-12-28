import type { FormulaPathwaySection } from './FormulaPathway';

export type DataHandlingVisualKind =
  | 'histogramBins'
  | 'outlierLab'
  | 'chartGallery'
  | 'biasAxisDemo';

export type ProbabilityVisualKind =
  | 'marbleProbChart'
  | 'twoWayLab'
  | 'relativeFreqLab';

export const DATA_HANDLING_TOPIC = 'DATA-HANDLING' as const;
export const PROBABILITY_TOPIC = 'PROBABILITY' as const;

export const DATA_HANDLING_SECTIONS: readonly FormulaPathwaySection<DataHandlingVisualKind>[] = [
  {
    id: 'T3-DH-01',
    subtopicId: 't3-organise',
    group: 'Collecting & organising data',
    skillCode: 'G9-DATA-DISPERSION-OUTLIERS',
    title: 'Samples, populations & grouped histograms',
    goal: 'Choose a representative sample and organise continuous data into equal class intervals.',
    hook: 'Why can surveying ONLY the chess club bias a school-wide survey, and why do histogram bars touch?',
    visualPrompt: 'Switch between 10-mark and 20-mark intervals. Check which observations move into the same group.',
    visual: 'histogramBins',
    teaching: {
      prerequisite: "Choose a measurable question such as how many minutes Grade 9 learners travel to school. Decide who belongs in the population and what you will measure.",
      reasoning: "A sample estimates something about a population. Collect from different classes and use the same question and units. Group the responses into intervals with no overlaps so each observation contributes to exactly one frequency.",
      notation: "N is the number of observed responses, f is the count in a group and \\(f/N\\) is its share of the total.",
      conditions: "Exclude blanks consistently and explain the number of usable responses. Use heights to compare counts in a histogram with equal-width groups.",
      misconception: "A convenient sample may miss a group. Intervals 0–10 and 10–20 also need a rule for the shared boundary.",
      check: {
        prompt: "In a survey of 25 travel times, 10 are from 10 min up to but excluding 20 min. Find the relative frequency and place a response of exactly 20 min.",
        solution: "The share is \\(10/25=0.4=40\\%\\). Exactly 20 min belongs in the next interval beginning at 20."
      }
    },
    formulaCard: {
      title: 'Sampling & grouped frequency rules',
      primaryFormula: '\\text{Relative frequency} = \\dfrac{f}{N} \\qquad \\sum f = N',
      chips: [
        { label: 'Population', tex: '\\text{Entire target group}' },
        { label: 'Sample', tex: '\\text{Random unbiased subset}' },
        { label: 'Histogram', tex: '\\text{Continuous touching intervals}' },
      ],
      alignedDerivation: '\\begin{aligned} \\text{Intervals} &: \\quad [40; 50),\\; [50; 60),\\; [60; 70),\\; [70; 80) \\\\ \\text{Check} &: \\quad 3 + 7 + 11 + 4 = 25 = N \\end{aligned}',
      trap: 'Intervals must NEVER overlap ambiguously—use \\(50 \\le x < 60\\) so a score of 60 falls into ONE bin only!',
    },
    examples: [
      {
        levelTag: 'Level 1',
        prompt: 'A school has 900 learners. A tuckshop surveys 60 randomly picked learners across Grades 8–12. Name the population and sample.',
        steps: [
          { title: 'Identify population', note: 'Everyone the conclusion is about.', math: '\\text{Population} = 900 \\text{ learners}' },
          { title: 'Identify sample', note: 'The subset actually surveyed.', math: '\\text{Sample} = 60 \\text{ random learners}' },
          { title: 'Check fairness', note: 'Random across all grades reduces bias.', math: '\\text{Representative sample } \\checkmark' },
        ],
        answer: 'Population: all 900 learners; Sample: the 60 randomly chosen learners.',
      },
      {
        levelTag: 'Level 2',
        prompt: 'In 25 test scores, 11 fall in \\([60; 70)\\). Find the percentage of learners in that interval.',
        steps: [
          { title: 'Write fraction', note: 'Frequency over total \\(N\\).', math: '\\dfrac{11}{25}' },
          { title: 'Convert to %', note: 'Multiply by 100.', math: '\\dfrac{11}{25} \\times 100\\%' },
          { title: 'Simplify', note: '\\(11 \\times 4 = 44\\%\\).', math: '44\\%' },
        ],
        answer: '\\(44\\%\\)',
      },
      {
        levelTag: 'Level 3',
        prompt: 'Explain the key difference between a bar graph and a histogram.',
        steps: [
          { title: 'Data type', note: 'Bar graphs show discrete categories; histograms show continuous numerical intervals.', math: '\\text{Bar: categories} \\quad \\text{Histogram: intervals}' },
          { title: 'Bar spacing', note: 'Bar graphs have gaps; histogram bars touch.', math: '\\text{Touching bars} \\iff \\text{continuous scale}' },
          { title: 'Order', note: 'Histogram bins must stay in numerical order.', math: '[40;50) \\to [50;60) \\to [60;70)' },
        ],
        answer: 'Bar graphs display separate categories with gaps; histograms display continuous ordered numerical intervals with touching bars.',
      },
    ],
    guided: {
      prompt: 'A principal wants to know how learners travel to school and interviews 30 learners standing at the bus stop. Is this sample biased?',
      hint: 'Who is left out when you only interview at the bus stop?',
      solution: 'Yes—learners who walk, cycle, or arrive by car are excluded, creating strong selection bias.',
    },
    independent: [
      { prompt: 'In \\(40 \\le x < 50\\) and \\(50 \\le x < 60\\), which bin holds a score of \\(50\\)?', solution: 'The second bin, \\(50 \\le x < 60\\).' },
      { prompt: 'A frequency table has counts 4, 8, 12, 6. What percentage lies in the third interval?', solution: 'Total \\(= 30\\); \\(\\frac{12}{30} \\times 100\\% = 40\\%\\).' },
      { prompt: 'Is “favourite soccer team” discrete categorical data or continuous numerical data?', solution: 'Discrete categorical data (use a bar graph or pie chart, not a histogram).' },
    ],
    application: {
      prompt: 'Design a fair 40-learner sample from a 400-learner school with 80 learners in each of Grades 8–12.',
      solution: 'Use stratified random sampling: randomly pick \\(8\\) learners from each grade (\\(8 \\times 5 = 40\\)), matching the school’s exact grade proportions.',
    },
  },
  {
    id: 'T3-DH-02',
    subtopicId: 't3-centre',
    group: 'Centre, spread & outliers',
    skillCode: 'G9-DATA-DISPERSION-OUTLIERS',
    title: 'Mean, median, mode, range & outliers',
    goal: 'Compute measures of centre and spread and explain how outliers pull the mean.',
    hook: 'If one extreme score shoots up, why does the MEAN jump while the MEDIAN barely moves?',
    visualPrompt: 'Change the highest score and compare how much the mean, median and range move.',
    visual: 'outlierLab',
    teaching: {
      prerequisite: "Order values before looking for the middle. For the mean, ask what each value would be if the total were shared equally.",
      reasoning: "The mean uses every observation and moves when one changes. The median depends on position, so an extreme value can change the mean more than the median. The range describes the full observed spread.",
      notation: "x stands for a value, \\(\\sum x\\) is their sum, n is the count, \\(\\bar{x}\\) is the mean, and \\(x_{\\max}\\) and \\(x_{\\min}\\) are the extremes.",
      conditions: "Mean, median and range apply to numerical data and keep the original unit. The mode is the most frequent value or category and may have ties.",
      misconception: "A large value is not automatically an error. Verify it before correcting or discarding it.",
      check: {
        prompt: "For travel times 8, 9, 10, 11 and 42 min, choose a typical measure and give the range.",
        solution: "The median is 10 min and resists the extreme value. The range is \\(42-8=34\\) min."
      }
    },
    formulaCard: {
      title: 'Measures of centre & spread',
      primaryFormula: '\\bar{x} = \\dfrac{\\sum x}{n} \\qquad \\text{Range} = x_{\\max} - x_{\\min}',
      chips: [
        { label: 'Median', tex: '\\text{Middle value of ORDERED list}' },
        { label: 'Mode', tex: '\\text{Most frequent value}' },
        { label: 'Outlier', tex: '\\text{Pulls Mean, not Median!}' },
      ],
      alignedDerivation: '\\begin{aligned} \\text{Data} &: \\quad 12,\\; 14,\\; 15,\\; 16,\\; 43 \\\\ \\text{Mean} &= \\dfrac{100}{5} = 20 \\quad (\\text{pulled up!}) \\\\ \\text{Median} &= 15 \\quad (\\text{representative centre}) \\end{aligned}',
      trap: 'ALWAYS sort the data from smallest to largest BEFORE picking the median!',
    },
    examples: [
      {
        levelTag: 'Level 1',
        prompt: 'Find the mean, median, mode, and range of \\(6, 4, 9, 6, 10\\).',
        steps: [
          { title: 'Sort first', note: '\\(4, 6, 6, 9, 10\\).', math: '4,\\; 6,\\; 6,\\; 9,\\; 10' },
          { title: 'Mean & Median', note: 'Sum \\(= 35\\), middle is 3rd value.', math: '\\bar{x} = \\dfrac{35}{5} = 7,\\quad \\text{Median} = 6' },
          { title: 'Mode & Range', note: '\\(6\\) repeats twice; \\(10 - 4 = 6\\).', math: '\\text{Mode} = 6,\\quad \\text{Range} = 6' },
        ],
        answer: 'Mean \\(= 7\\), Median \\(= 6\\), Mode \\(= 6\\), Range \\(= 6\\).',
      },
      {
        levelTag: 'Level 2',
        prompt: 'Find the median of six scores: \\(52, 68, 44, 71, 60, 56\\).',
        steps: [
          { title: 'Order all 6 values', note: 'Smallest to largest.', math: '44,\\; 52,\\; 56,\\; 60,\\; 68,\\; 71' },
          { title: 'Average the two middle scores', note: '3rd and 4th values are 56 and 60.', math: '\\text{Median} = \\dfrac{56 + 60}{2}' },
          { title: 'Simplify', note: 'Halfway between 56 and 60.', math: '\\text{Median} = 58' },
        ],
        answer: '\\(58\\)',
      },
      {
        levelTag: 'Level 3',
        prompt: 'Five tests have mean \\(72\\%\\). What score on the 6th test raises the mean to \\(75\\%\\)?',
        steps: [
          { title: 'Current total', note: '\\(5 \\times 72 = 360\\).', math: '\\sum x_5 = 360' },
          { title: 'Target 6-test total', note: '\\(6 \\times 75 = 450\\).', math: '\\sum x_6 = 450' },
          { title: 'Subtract', note: '6th score needed.', math: '450 - 360 = 90\\%' },
        ],
        answer: '\\(90\\%\\)',
      },
    ],
    guided: {
      prompt: 'Weekly pocket money (R): \\(40, 45, 50, 50, 55, 300\\). Should you report mean or median?',
      hint: 'Check how much the R300 outlier changes the mean vs the median.',
      solution: 'Median (R50) is much better—the R300 outlier inflates the mean to R90, higher than 5 of the 6 learners.',
    },
    independent: [
      { prompt: 'Find the range of \\(-3, 5, 11, -1, 8\\).', solution: '\\(11 - (-3) = 14\\).' },
      { prompt: 'Find the median of \\(19, 12, 24, 15, 18, 22\\).', solution: 'Sorted: \\(12, 15, 18, 19, 22, 24 \\Rightarrow \\frac{18 + 19}{2} = 18.5\\).' },
      { prompt: 'Four numbers have mean \\(11\\). Three of them are \\(8, 10, 14\\). Find the fourth.', solution: 'Total \\(= 44\\); \\(44 - 32 = 12\\).' },
    ],
    application: {
      prompt: 'Class A has mean 68% and range 14%; Class B has mean 68% and range 52%. Which class is more consistent?',
      solution: 'Class A—both have the same average, but Class A’s much smaller range (14% vs 52%) shows marks are tightly clustered.',
    },
  },
  {
    id: 'T3-DH-03',
    subtopicId: 't3-charts',
    group: 'Statistical graphs',
    skillCode: 'G9-DATA-DISPERSION-OUTLIERS',
    title: 'Bar, pie, broken-line & scatter charts',
    goal: 'Select and interpret bar graphs, pie charts, broken-line graphs, and scatter plots accurately.',
    hook: 'Which graph shows parts of a whole, change over time or a relationship between two measurements?',
    visualPrompt: 'Choose a chart and explain what it helps you compare. Open the data table to check exact values.',
    visual: 'chartGallery',
    teaching: {
      prerequisite: "Ask what the reader should compare. Categories, proportions, time and paired measurements call for different displays.",
      reasoning: "A pie chart allocates the full 360° in the same proportions as the counts. Bars compare categories, line graphs show ordered change, and scatter plots show an association between paired measurements.",
      notation: "f is a category frequency and N is the total count. The fraction \\(f/N\\) is a share, so multiplying by 360° gives the sector angle in degrees.",
      conditions: "Pie categories should partition one whole. Use a scatter plot for paired observations. Join time values only when that communicates a meaningful trend.",
      misconception: "Histograms group numerical intervals and their bars touch. A category bar chart usually has gaps.",
      check: {
        prompt: "Of 40 learners, 12 walk to school. Find the pie sector angle. Which chart could compare walking and cycling counts for two classes?",
        solution: "108°. The share \\(12/40\\) of 360° is 108°. Use a grouped bar chart to compare the two categories across classes."
      }
    },
    formulaCard: {
      title: 'Choosing the right graph + pie angles',
      primaryFormula: '\\text{Pie sector angle} = \\dfrac{f}{N} \\times 360^\\circ',
      chips: [
        { label: 'Bar / Double bar', tex: '\\text{Compare categories}' },
        { label: 'Broken-line', tex: '\\text{Trend over time}' },
        { label: 'Scatter plot', tex: '\\text{Positive, negative, or no trend}' },
      ],
      alignedDerivation: '\\begin{aligned} 18 \\text{ of } 72 \\text{ learners} &: \\quad \\dfrac{18}{72} \\times 360^\\circ = 90^\\circ \\\\ \\text{Check} &: \\quad \\sum \\text{all sectors} = 360^\\circ \\end{aligned}',
      trap: 'Never connect scatter-plot dots into a zig-zag line—look for an overall trend (positive, negative, or none)!',
    },
    examples: [
      {
        levelTag: 'Level 1',
        prompt: 'Out of 40 learners, 15 travel by taxi. Find the pie-chart sector angle.',
        steps: [
          { title: 'Fraction of whole', note: '\\(15\\) out of \\(40\\).', math: '\\dfrac{15}{40} = \\dfrac{3}{8}' },
          { title: 'Multiply by 360°', note: 'Full circle is \\(360^\\circ\\).', math: '\\dfrac{3}{8} \\times 360^\\circ' },
          { title: 'Compute', note: '\\(3 \\times 45^\\circ = 135^\\circ\\).', math: '135^\\circ' },
        ],
        answer: '\\(135^\\circ\\)',
      },
      {
        levelTag: 'Level 2',
        prompt: 'A scatter plot compares daily study minutes (\\(x\\)) against test score (\\(y\\)) and slopes upward left to right. Describe the correlation.',
        steps: [
          { title: 'Read direction', note: 'As \\(x\\) increases, \\(y\\) generally increases.', math: 'x \\uparrow \\implies y \\uparrow' },
          { title: 'Name trend', note: 'Upward trend = positive correlation.', math: '\\text{Positive correlation}' },
          { title: 'Check outliers', note: 'Note any isolated dot far from the cluster.', math: '\\text{Strong positive trend}' },
        ],
        answer: 'Positive correlation: more study time is associated with higher test scores.',
      },
      {
        levelTag: 'Level 3',
        prompt: 'A pie sector measures \\(72^\\circ\\) for a survey of 150 households. How many households are in that sector?',
        steps: [
          { title: 'Fraction of 360°', note: '\\(72^\\circ / 360^\\circ = 1/5\\).', math: '\\dfrac{72}{360} = \\dfrac{1}{5}' },
          { title: 'Multiply by total N', note: '\\(\\frac{1}{5} \\times 150\\).', math: '\\dfrac{1}{5} \\times 150 = 30' },
          { title: 'Conclude', note: '30 households.', math: '30 \\text{ households}' },
        ],
        answer: '\\(30\\) households',
      },
    ],
    guided: {
      prompt: 'Which graph best displays monthly rainfall in Durban from Jan to Dec, and why?',
      hint: 'Rainfall changes continuously over time.',
      solution: 'A broken-line graph, because time runs along the horizontal axis and line segments show rises and drops clearly.',
    },
    independent: [
      { prompt: 'Find the pie-chart angle for 9 out of 36 learners.', solution: '\\(\\frac{9}{36} \\times 360^\\circ = 90^\\circ\\).' },
      { prompt: 'On a scatter plot, older cars sell for lower prices. What correlation is this?', solution: 'Negative correlation.' },
      { prompt: 'Which graph best compares Term 1 vs Term 2 averages across 5 subjects?', solution: 'A double bar graph.' },
    ],
    application: {
      prompt: 'A school budget allocates 45% to salaries, 25% to maintenance, 20% to learning materials, and 10% to sport. Find all four pie angles.',
      solution: '\\(162^\\circ, 90^\\circ, 72^\\circ, 36^\\circ\\) (check: \\(162 + 90 + 72 + 36 = 360^\\circ\\)).',
    },
  },
  {
    id: 'T3-DH-04',
    subtopicId: 't3-bias',
    group: 'Critical evaluation & reporting',
    skillCode: 'G9-DATA-DISPERSION-OUTLIERS',
    title: 'Comparing data sets, bias & misleading graphs',
    goal: 'Spot truncated axes, uneven scales, and sampling bias when evaluating statistical claims.',
    hook: 'How can the same 78% vs 81% data look almost equal in one chart yet twice as tall in another?',
    visualPrompt: 'Compare the bars on an axis starting at 0 and one starting at 74. What changes in the picture? What stays the same in the data?',
    visual: 'biasAxisDemo',
    teaching: {
      prerequisite: "Before comparing plots, read the axes, units, sample sizes and how each sample was collected.",
      reasoning: "A truncated bar axis changes the ratio of the visible heights. For a fair report, state what was measured, compare a statistic and a spread, and use the sampling method to limit the claim. A prediction goes beyond the measured data.",
      notation: "In a bar comparison, \\(h_1\\) and \\(h_2\\) are displayed heights. With a shared linear scale from zero, their ratio matches the values' ratio. The values are v₁ and v₂. A report should name its statistic and unit.",
      conditions: "Use the same scale and units for comparison. Comparing unequal groups may call for percentages. A single sample supports a cautious conclusion about the measured group.",
      misconception: "A difference of 5 can look dramatic if a bar begins near the smaller value. A graph can also share honest axes and still come from a biased sample.",
      check: {
        prompt: "Two classes have median travel times 14 and 20 min. Only learners arriving early replied. Write a supported finding and a limitation.",
        solution: "Among respondents, the second class had a median 6 min higher. The early-arrival sample may misrepresent all learners in either class, so do not generalise without better sampling."
      }
    },
    practicalActivity: {
      title: "Plan, graph and report a small study",
      scenario: "A school garden group wants to compare seedlings raised in two areas. Five heights in centimetres are 7, 8, 8, 9 and 13 in Area A and 8, 9, 9, 10 and 10 in Area B. The group picked the five plants nearest the path in each area.",
      tasks: [
        "Write a question, name the population and describe one sampling change that would give plants away from the path a chance to be included.",
        "Make a frequency table for the heights in each area. Draw grouped bars on a count axis that starts at zero, or describe the non-zero bars with labels and counts.",
        "Compare the median and range for the observed plants. Write a two-sentence report with a finding and a limit."
      ],
      reasoning: [
        "One question is whether seedlings in the two areas have different typical heights. The population is all seedlings in those areas. Number the plants and randomly choose five per area.",
        "Area A has one at 7, two at 8, one at 9 and one at 13. Area B has one at 8, two at 9 and two at 10. Label height in cm and frequency as a plant count.",
        "The observed median is 8 cm in A and 9 cm in B. A has a wider observed range, 6 cm compared with 2 cm. The path-side sample limits what we can say about all plants."
      ]
    },
    formulaCard: {
      title: 'Critical graph & data checklist',
      primaryFormula: '\\dfrac{h_2}{h_1}=\\dfrac{v_2}{v_1}\\quad (\\text{common linear scale from zero},\\;v_1>0)',
      chips: [
        { label: 'Check 1', tex: '\\text{Does y-axis start at 0?}' },
        { label: 'Check 2', tex: '\\text{Are grid steps equal?}' },
        { label: 'Check 3', tex: '\\text{Who was sampled and how many?}' },
      ],
      alignedDerivation: '\\begin{aligned} \\text{True ratio} &: \\quad \\dfrac{81}{78} \\approx 1.04 \\;(\\text{only } 4\\% \\text{ higher}) \\\\ \\text{Truncated at 74} &: \\quad \\dfrac{81 - 74}{78 - 74} = \\dfrac{7}{4} = 1.75 \\;(\\text{looks } 75\\% \\text{ taller!}) \\end{aligned}',
      trap: 'NEVER judge bar charts by bar height alone—ALWAYS read the starting value on the vertical axis first!',
    },
    examples: [
      {
        levelTag: 'Level 1',
        prompt: 'An advert shows Brand B’s bar at 81% looking nearly double Brand A’s bar at 78%. Explain the trick.',
        steps: [
          { title: 'Compare actual values', note: 'Only 3 percentage points apart.', math: '81\\% - 78\\% = 3\\%' },
          { title: 'Inspect y-axis start', note: 'Axis was truncated near 74% instead of 0%.', math: 'y_{\\min} = 74 \\neq 0' },
          { title: 'State distortion', note: 'Visual height exaggerates a tiny gap.', math: '\\text{Truncated vertical axis bias}' },
        ],
        answer: 'The vertical axis was truncated above 0, exaggerating a small 3-point difference.',
      },
      {
        levelTag: 'Level 2',
        prompt: 'An online poll asks “Do you agree our amazing stadium upgrade is worth it?” and gets 85% Yes from 20 replies. Give two flaws.',
        steps: [
          { title: 'Leading wording', note: 'The word “amazing” pushes respondents toward Yes.', math: '\\text{Loaded question bias}' },
          { title: 'Tiny voluntary sample', note: 'Only 20 self-selected internet replies.', math: 'n = 20 \\;(\\text{non-representative})' },
          { title: 'Conclusion', note: 'Cannot generalise to the whole town.', math: '\\text{Invalid claim}' },
        ],
        answer: 'Leading/loaded wording and a tiny self-selected sample of 20 respondents.',
      },
      {
        levelTag: 'Level 3',
        prompt: 'A pictograph doubles BOTH width and height of a house icon to show doubled sales. Why is that misleading?',
        steps: [
          { title: 'Visual impression = area', note: 'Eyes compare 2D icon area, not height.', math: 'k = 2 \\implies \\text{Area} \\times 2^2 = 4' },
          { title: 'Compare to true data', note: 'Sales only doubled (×2), yet icon area quadrupled (×4).', math: '4\\times \\text{ looks vs } 2\\times \\text{ data}' },
          { title: 'Fix', note: 'Stack two identical-size icons instead.', math: '\\text{Keep icon size fixed}' },
        ],
        answer: 'Doubling both height and width quadruples the icon’s area (4×), making a 2× increase look four times larger.',
      },
    ],
    guided: {
      prompt: 'A broken-line graph puts months Jan, Feb, Mar, Aug, Dec at equal horizontal spacing. Why is the slope misleading?',
      hint: 'Check the time gaps between consecutive labels on the x-axis.',
      solution: 'Uneven time intervals (1 month vs 5 months vs 4 months) distort the rate of change and flatten rapid shifts.',
    },
    independent: [
      { prompt: 'If a bar graph starts its y-axis at 50, how does a bar for 60 compare visually to a bar for 55?', solution: 'Visible heights are 10 vs 5, making 60 look twice as large as 55 when it is only 9% larger.' },
      { prompt: 'Name one way to fix a misleading truncated bar chart.', solution: 'Start the vertical axis at 0 with uniform scale intervals.' },
      { prompt: 'Why is a survey of 12 friends weak evidence for a national headline?', solution: 'Tiny sample size and convenience bias—it does not represent the national population.' },
    ],
    application: {
      prompt: 'Write a 2-sentence balanced summary comparing Team A (median 74, range 12) and Team B (median 76, range 38).',
      solution: 'Team B achieved a slightly higher typical score (median 76 vs 74), but Team A was far more consistent (range 12 vs 38). Choosing Team A carries less risk of very low performances.',
    },
  },
];

export const PROBABILITY_SECTIONS: readonly FormulaPathwaySection<ProbabilityVisualKind>[] = [
  {
    id: 'T3-PR-01',
    subtopicId: 't3-outcomes',
    group: 'Equally likely outcomes',
    skillCode: 'G9-PROB-TWO-WAY-TABLE',
    title: 'Equally likely outcomes & complements',
    goal: 'Calculate theoretical probabilities as fractions, decimals, and percentages on the 0-to-1 scale.',
    hook: 'If you know the chance of rain is \\(35\\%\\), why is the chance of NO rain automatically \\(65\\%\\)?',
    visualPrompt: 'Change the marble counts and check how the three colour probabilities still add to 1.',
    visual: 'marbleProbChart',
    teaching: {
      prerequisite: "List every possible outcome once and check whether each outcome is equally likely.",
      reasoning: "If each elementary outcome is equally likely, it carries the same share of the total probability. Add the shares in an event. Every outcome is either in the event or its complement.",
      notation: "S is the sample space, E an event, \\(n(S)\\) the number of possible outcomes and \\(n(E)\\) the number in E. P is a probability from 0 to 1.",
      conditions: "Counting gives probability only with equally likely elementary outcomes. For a complement, use the same sample space and the same experiment.",
      misconception: "Two colour names do not mean two equally likely outcomes. A bag with six green and one red counter gives different colour chances.",
      check: {
        prompt: "A fair six-sided die is rolled. Find the probability of not rolling a multiple of 3.",
        solution: "The multiples are 3 and 6. Four outcomes are in the complement, so \\(4/6=2/3\\)."
      }
    },
    formulaCard: {
      title: 'Theoretical probability & complement',
      primaryFormula: 'P(E) = \\dfrac{n(E)}{n(S)} \\qquad 0 \\le P(E) \\le 1 \\qquad P(\\text{not } E) = 1 - P(E)',
      chips: [
        { label: 'Impossible', tex: 'P = 0 \\;(0\\%)' },
        { label: 'Even chance', tex: 'P = \\tfrac{1}{2} = 0.5 \\;(50\\%)' },
        { label: 'Certain', tex: 'P = 1 \\;(100\\%)' },
      ],
      alignedDerivation: '\\begin{aligned} n(S) &= 3 + 5 + 2 = 10 \\\\ P(\\text{red}) &= \\dfrac{3}{10} = 0.3 = 30\\% \\\\ P(\\text{not red}) &= 1 - 0.3 = 0.7 = 70\\% \\end{aligned}',
      trap: 'Probabilities can NEVER exceed \\(1\\) (or \\(100\\%\\)) and can NEVER be negative!',
    },
    examples: [
      {
        levelTag: 'Level 1',
        prompt: 'A fair 6-sided die is rolled. Find \\(P(\\text{even})\\) and \\(P(> 4)\\).',
        steps: [
          { title: 'List sample space', note: '\\(S = \\{1, 2, 3, 4, 5, 6\\}\\), so \\(n(S) = 6\\).', math: 'n(S) = 6' },
          { title: 'Even numbers', note: '\\(\\{2, 4, 6\\}\\) has 3 outcomes.', math: 'P(\\text{even}) = \\dfrac{3}{6} = \\dfrac{1}{2} = 50\\%' },
          { title: 'Greater than 4', note: '\\(\\{5, 6\\}\\) has 2 outcomes.', math: 'P(> 4) = \\dfrac{2}{6} = \\dfrac{1}{3}' },
        ],
        answer: '\\(P(\\text{even}) = \\dfrac{1}{2}\\); \\(P(> 4) = \\dfrac{1}{3}\\).',
      },
      {
        levelTag: 'Level 2',
        prompt: 'A letter is chosen at random from “ODYSSEUS”. Find \\(P(\\text{S})\\) and \\(P(\\text{not S})\\).',
        steps: [
          { title: 'Count all letters', note: 'O-D-Y-S-S-E-U-S has 8 letters.', math: 'n(S) = 8' },
          { title: 'Count letter S', note: 'There are 3 S’s.', math: 'P(\\text{S}) = \\dfrac{3}{8} = 0.375' },
          { title: 'Complement', note: '\\(1 - \\frac{3}{8}\\).', math: 'P(\\text{not S}) = \\dfrac{5}{8} = 0.625' },
        ],
        answer: '\\(P(\\text{S}) = \\dfrac{3}{8}\\); \\(P(\\text{not S}) = \\dfrac{5}{8}\\).',
      },
      {
        levelTag: 'Level 3',
        prompt: 'A bag has 4 red, 6 blue, and \\(k\\) green balls. If \\(P(\\text{green}) = \\frac{1}{3}\\), find \\(k\\).',
        steps: [
          { title: 'Set up probability equation', note: 'Total balls \\(= 10 + k\\).', math: '\\dfrac{k}{10 + k} = \\dfrac{1}{3}' },
          { title: 'Cross-multiply', note: '\\(3k = 10 + k\\).', math: '2k = 10' },
          { title: 'Solve & check', note: '\\(5 / 15 = 1/3\\).', math: 'k = 5' },
        ],
        answer: '\\(k = 5\\)',
      },
    ],
    guided: {
      prompt: 'A standard 52-card deck has 4 aces. One card is drawn. Find \\(P(\\text{ace})\\) and \\(P(\\text{not ace})\\) in simplest form.',
      hint: 'Simplify \\(\\frac{4}{52}\\) first, then subtract from 1.',
      solution: '\\(P(\\text{ace}) = \\frac{4}{52} = \\frac{1}{13}\\); \\(P(\\text{not ace}) = \\frac{12}{13}\\).',
    },
    independent: [
      { prompt: 'A spinner has 8 equal sectors numbered 1–8. Find \\(P(\\text{prime})\\).', solution: 'Primes are \\(\\{2, 3, 5, 7\\}\\): \\(\\frac{4}{8} = \\frac{1}{2}\\).' },
      { prompt: 'If \\(P(\\text{win}) = 0.28\\), find \\(P(\\text{not win})\\).', solution: '\\(1 - 0.28 = 0.72\\).' },
      { prompt: 'Can a probability ever be \\(1.2\\) or \\(-0.1\\)?', solution: 'No: every probability lies in \\([0; 1]\\).' },
    ],
    application: {
      prompt: 'A raffle sells 200 tickets. Thabo buys 5 tickets. What is the probability he does NOT win first prize?',
      solution: '\\(P(\\text{win}) = \\frac{5}{200} = 0.025\\), so \\(P(\\text{not win}) = 1 - 0.025 = 0.975 = 97.5\\%\\).',
    },
  },
  {
    id: 'T3-PR-02',
    subtopicId: 't3-compound-events',
    group: 'Compound events',
    skillCode: 'G9-PROB-TWO-WAY-TABLE',
    aliasSkillCodes: ['G9-PROB-TREE-RELATIVE-FREQ'],
    title: 'Compound events: two-way tables & trees',
    goal: 'Organise multi-stage outcomes with two-way tables and tree diagrams to compute compound probabilities.',
    hook: 'Why do you MULTIPLY probabilities along a tree branch (AND), yet ADD separate winning paths (OR)?',
    visualPrompt: 'Select events and compare the cells in the two-way table with the row and column totals.',
    visual: 'twoWayLab',
    teaching: {
      prerequisite: "Use a table or branches to track which outcomes can occur together and which are alternatives.",
      reasoning: "Multiply along a path to keep only outcomes that meet both conditions. With independent events the second chance stays the same. Add disjoint paths because each outcome is counted once.",
      notation: "A and B are events. AND means their intersection and OR includes either or both. Branch probabilities measure shares among the outcomes still possible.",
      conditions: "Use the simple product of the two original probabilities for independent events. For dependent events update the second chance. Add directly only for disjoint events.",
      misconception: "If outcomes overlap, adding both event totals double-counts the overlap. Drawing without replacement can change the composition for the second draw.",
      check: {
        prompt: "A bag has 2 red and 2 blue counters. Draw two without replacement. Find the chance of red then blue and explain the second factor.",
        solution: "\\((2/4)(2/3)=1/3\\). The first red is removed, so two of the three remaining counters are blue."
      }
    },
    formulaCard: {
      title: 'Compound probability rules',
      primaryFormula: 'P(A \\text{ and } B) = P(A) \\times P(B) \\qquad (\\text{independent}) \\qquad P(A \\text{ or } B) = P(A) + P(B) \\;(\\text{disjoint})',
      chips: [
        { label: 'Two-way table', tex: '\\text{Grid of } (\\text{Stage 1} \\times \\text{Stage 2})' },
        { label: 'Along branch', tex: '\\text{Multiply (AND)}' },
        { label: 'Across paths', tex: '\\text{Add (OR)}' },
      ],
      alignedDerivation: '\\begin{aligned} \\text{Two coins} &: \\quad \\{HH,\\; HT,\\; TH,\\; TT\\} \\\\ P(\\text{at least 1 H}) &= \\dfrac{1}{4} + \\dfrac{1}{4} + \\dfrac{1}{4} = \\dfrac{3}{4} \\\\ \\text{Shortcut} &: \\quad 1 - P(TT) = 1 - \\dfrac{1}{4} = \\dfrac{3}{4} \\end{aligned}',
      trap: 'NEVER add branch probabilities along a single path—\\(\\frac{1}{2} + \\frac{1}{2} = 1\\) is WRONG for \\(P(H\\text{ then }H)\\)!',
    },
    examples: [
      {
        levelTag: 'Level 1',
        prompt: 'A coin is tossed AND a 6-sided die is rolled. Find \\(P(\\text{Head and } 6)\\).',
        steps: [
          { title: 'Total sample space', note: '\\(2 \\times 6 = 12\\) equally likely outcomes.', math: 'n(S) = 2 \\times 6 = 12' },
          { title: 'Multiply independent branches', note: '\\(P(H) = \\frac{1}{2}\\), \\(P(6) = \\frac{1}{6}\\).', math: 'P(H \\text{ and } 6) = \\dfrac{1}{2} \\times \\dfrac{1}{6}' },
          { title: 'Result', note: '1 matching cell out of 12.', math: '\\dfrac{1}{12}' },
        ],
        answer: '\\(\\dfrac{1}{12}\\)',
      },
      {
        levelTag: 'Level 2',
        prompt: 'Two fair 6-sided dice are rolled and their sum is recorded. Find \\(P(\\text{sum} = 7)\\).',
        steps: [
          { title: 'Grid size', note: '\\(6 \\times 6 = 36\\) ordered pairs.', math: 'n(S) = 36' },
          { title: 'List pairs summing to 7', note: '\\((1;6),(2;5),(3;4),(4;3),(5;2),(6;1)\\).', math: 'n(E) = 6' },
          { title: 'Simplify fraction', note: '\\(6 / 36\\).', math: 'P(\\text{sum} = 7) = \\dfrac{6}{36} = \\dfrac{1}{6}' },
        ],
        answer: '\\(\\dfrac{1}{6}\\)',
      },
      {
        levelTag: 'Level 3',
        prompt: 'A bag has 3 red and 2 blue marbles. Two are drawn WITHOUT replacement. Find \\(P(\\text{both red})\\).',
        steps: [
          { title: 'First draw', note: '3 red out of 5.', math: 'P(R_1) = \\dfrac{3}{5}' },
          { title: 'Second draw (1 fewer!)', note: '2 red left out of 4 remaining.', math: 'P(R_2 \\mid R_1) = \\dfrac{2}{4} = \\dfrac{1}{2}' },
          { title: 'Multiply along branch', note: '\\(\\frac{3}{5} \\times \\frac{1}{2}\\).', math: 'P(R_1 R_2) = \\dfrac{3}{10}' },
        ],
        answer: '\\(\\dfrac{3}{10}\\)',
      },
    ],
    guided: {
      prompt: 'A coin is tossed 3 times. Use the complement shortcut to find \\(P(\\text{at least one Head})\\).',
      hint: 'Only ONE outcome out of \\(2^3 = 8\\) has zero heads: \\(TTT\\).',
      solution: '\\(1 - P(TTT) = 1 - \\left(\\frac{1}{2}\\right)^3 = 1 - \\frac{1}{8} = \\frac{7}{8}\\).',
    },
    independent: [
      { prompt: 'Two coins are tossed. Find \\(P(\\text{exactly one Head})\\).', solution: '\\(\\{HT, TH\\} \\Rightarrow \\frac{2}{4} = \\frac{1}{2}\\).' },
      { prompt: 'A spinner (1, 2, 3) is spun twice. Find \\(P(\\text{same number twice})\\).', solution: '\\(\\{(1;1),(2;2),(3;3)\\}\\) out of 9 \\(\\Rightarrow \\frac{3}{9} = \\frac{1}{3}\\).' },
      { prompt: 'In a class of 30, 12 play soccer, 10 play netball, and 8 play neither (none play both). Find \\(P(\\text{soccer or netball})\\).', solution: '\\(\\frac{12 + 10}{30} = \\frac{22}{30} = \\frac{11}{15}\\).' },
    ],
    application: {
      prompt: 'A traffic light is green 60% of the time and independent of a second light that is green 50% of the time. Find the chance BOTH are green.',
      solution: '\\(0.6 \\times 0.5 = 0.30 = 30\\%\\).',
    },
  },
  {
    id: 'T3-PR-03',
    subtopicId: 't3-frequency',
    group: 'Experimental probability',
    skillCode: 'G9-PROB-TREE-RELATIVE-FREQ',
    title: 'Relative frequency vs theoretical probability',
    goal: 'Compare experimental relative frequency with theoretical probability and explain long-run convergence.',
    hook: 'If 10 rolls of a fair die give zero sixes, is the die rigged—or just too small a sample?',
    visualPrompt: 'Add simulated die rolls and compare the observed share of sixes with the predicted share of one-sixth.',
    visual: 'relativeFreqLab',
    teaching: {
      prerequisite: "Distinguish a prediction about an experiment from what you count after actually doing it.",
      reasoning: "Relative frequency is the share of observed trials that match the event. Under stable trial conditions, large repeated samples generally vary less around the theoretical probability than small ones.",
      notation: "The numerator is the observed event count and the denominator is the total trial count. Their ratio is unitless.",
      conditions: "Use at least one trial and the same event definition. Experimental and theoretical probabilities can differ even after many trials.",
      misconception: "A fair coin does not owe a tail after several heads. The chance on an independent next toss is still one-half.",
      check: {
        prompt: "A die lands on six 18 times in 90 rolls. Compare the observed share with a fair-die prediction.",
        solution: "The observed share is \\(18/90=1/5\\) or 20%. A fair die predicts \\(1/6\\), about 16.7%. This difference alone does not establish bias."
      }
    },
    formulaCard: {
      title: 'Experimental relative frequency',
      primaryFormula: '\\text{Relative frequency} = \\dfrac{\\text{number of times event occurs}}{\\text{total number of trials}}',
      chips: [
        { label: 'Few trials', tex: '\\text{Large random variation}' },
        { label: 'Many trials', tex: '\\text{Rel. freq} \\to P_{\\text{theoretical}}' },
        { label: 'Expected count', tex: 'E = n \\times P(E)' },
      ],
      alignedDerivation: '\\begin{aligned} 120 \\text{ fair die rolls} &: \\quad E(\\text{sixes}) = 120 \\times \\dfrac{1}{6} = 20 \\\\ \\text{Observed } 17 &: \\quad \\text{Rel. freq} = \\dfrac{17}{120} \\approx 0.142 \\approx 0.167 \\end{aligned}',
      trap: 'A fair coin has NO memory—five heads in a row does NOT make tails “due” on the 6th toss!',
    },
    examples: [
      {
        levelTag: 'Level 1',
        prompt: 'A thumbtack lands point-up 34 times in 50 tosses. Find its experimental relative frequency.',
        steps: [
          { title: 'Divide observed by trials', note: '34 favourable out of 50.', math: '\\dfrac{34}{50}' },
          { title: 'Convert to decimal & %', note: 'Multiply top and bottom by 2.', math: '\\dfrac{68}{100} = 0.68 = 68\\%' },
          { title: 'Why experimental?', note: 'Thumbtacks are not symmetric, so theory alone cannot predict it.', math: '0.68 \\;(68\\%)' },
        ],
        answer: '\\(0.68\\) (\\(68\\%\\))',
      },
      {
        levelTag: 'Level 2',
        prompt: 'A fair die is rolled 300 times. How many times do you EXPECT to roll a multiple of 3?',
        steps: [
          { title: 'Theoretical probability', note: 'Multiples of 3 are \\(\\{3, 6\\}\\).', math: 'P(\\text{mult of 3}) = \\dfrac{2}{6} = \\dfrac{1}{3}' },
          { title: 'Multiply by n = 300', note: '\\(E = n \\times P\\).', math: 'E = 300 \\times \\dfrac{1}{3}' },
          { title: 'Conclude', note: 'Expect roughly 100 times.', math: '100 \\text{ times}' },
        ],
        answer: '\\(100\\) times',
      },
      {
        levelTag: 'Level 3',
        prompt: 'Learner A flips a coin 10 times (7 heads). Learner B flips it 1 000 times (508 heads). Whose estimate of \\(P(H)\\) is more reliable?',
        steps: [
          { title: 'Compute both relative frequencies', note: 'A: \\(0.70\\); B: \\(0.508\\).', math: '0.70 \\text{ vs } 0.508' },
          { title: 'Compare to 0.50', note: 'B is within \\(0.008\\) of theoretical \\(0.5\\).', math: '|0.508 - 0.5| = 0.008' },
          { title: 'Explain why', note: 'More trials average out short-term random streaks.', math: '\\text{Learner B (larger } n \\text{)}' },
        ],
        answer: 'Learner B (\\(0.508\\)), because larger trial counts smooth out random fluctuation.',
      },
    ],
    guided: {
      prompt: 'A factory tests 200 light bulbs and finds 6 defective. Estimate how many bulbs are defective in a batch of 5 000.',
      hint: 'Find relative frequency \\(\\frac{6}{200}\\), then multiply by \\(5\\,000\\).',
      solution: '\\(\\frac{6}{200} = 0.03\\); expected defective \\(= 5\\,000 \\times 0.03 = 150\\) bulbs.',
    },
    independent: [
      { prompt: 'In 80 free throws, Sipho scores 52. Find his relative frequency as a percentage.', solution: '\\(\\frac{52}{80} = 0.65 = 65\\%\\).' },
      { prompt: 'A fair coin is tossed 400 times. How many tails are expected?', solution: '\\(400 \\times 0.5 = 200\\) tails.' },
      { prompt: 'True or false: after 4 tails in a row, the next fair coin toss has a >50% chance of heads.', solution: 'False—each toss is independent, so \\(P(H)\\) stays exactly \\(0.5\\).' },
    ],
    application: {
      prompt: 'A weather model had 84 accurate rain forecasts in 120 days. In a 30-day month, how many accurate forecasts should you expect?',
      solution: 'Relative frequency \\(= \\frac{84}{120} = 0.70\\); expected accurate days \\(= 30 \\times 0.70 = 21\\) days.',
    },
  },
];
