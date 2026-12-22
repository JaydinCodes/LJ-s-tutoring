// DBE 2026 Grade 9 Mathematics ATP. Teaching order is independent of the live journey.
// An empty skill list means that no approved skill mapping is known for that subtopic.
type SubtopicDefinition = {
  id: string;
  title: string;
  goal: string;
  skillCodes: readonly string[];
  pathwaySections?: readonly number[];
};

export type Grade9Topic = {
  term: 1 | 2 | 3 | 4;
  topicCode: string;
  title: string;
  hours: number;
  subtopics: readonly SubtopicDefinition[];
};

export const grade9YearPlan: readonly Grade9Topic[] = [
  {
    term: 1, topicCode: 'WHOLE-NUMBERS', title: 'Whole numbers', hours: 7,
    subtopics: [
      {
        id: 't1-sets', title: 'Number sets',
        goal: 'Sort natural numbers, whole numbers and integers. Distinguish rational and irrational numbers within the real numbers.',
        skillCodes: ['G9-NUM-REAL-IRRATIONAL'], pathwaySections: [1, 2],
      },
      {
        id: 't1-prime-factors', title: 'Prime factors',
        goal: 'List factors and multiples, build a prime factor tree and check the product.',
        skillCodes: ['G9-NUM-WHOLE-HCF-LCM'], pathwaySections: [3],
      },
      {
        id: 't1-hcf-lcm', title: 'HCF and LCM',
        goal: 'Find the highest common factor and lowest common multiple. Decide which one solves a sharing or timing problem.',
        skillCodes: ['G9-NUM-WHOLE-HCF-LCM'], pathwaySections: [4, 5],
      },
      {
        id: 't1-ratio-rate', title: 'Ratio and rate',
        goal: 'Simplify ratios, share quantities in a given ratio and compare unit rates.',
        skillCodes: ['G9-NUM-RATIO-RATE'], pathwaySections: [6, 7],
      },
      {
        id: 't1-proportion', title: 'Direct and inverse proportion',
        goal: 'Recognise when quantities change in direct or inverse proportion and find missing values.',
        skillCodes: ['G9-NUM-DIRECT-INVERSE-PROPORTION'], pathwaySections: [8, 9],
      },
      {
        id: 't1-finance', title: 'Financial mathematics',
        goal: 'Use percentages and decimals for profit, loss, discounts and VAT. Compare budgets, accounts, loans, hire purchase, simple and compound interest, exchange rates, commission and rentals.',
        skillCodes: ['G9-NUM-FINANCIAL-APPLICATIONS'], pathwaySections: [10, 11, 12, 13, 14, 15, 16, 17, 18, 19],
      },
    ],
  },
  {
    term: 1, topicCode: 'INTEGERS', title: 'Integers', hours: 4.5,
    subtopics: [
      {
        id: 't1-integer-operations', title: 'Addition and subtraction',
        goal: 'Use opposites and a number line to add and subtract positive and negative integers.',
        skillCodes: ['G9-NUM-INTEGERS-OPERATIONS'],
      },
      {
        id: 't1-integer-products', title: 'Multiplication and division',
        goal: 'Predict the sign of a product or quotient, then solve mixed calculations.',
        skillCodes: ['G9-NUM-INTEGERS-OPERATIONS'],
      },
      {
        id: 't1-integer-properties', title: 'Properties and order',
        goal: 'Use the commutative, associative and distributive laws, inverses and the order of operations.',
        skillCodes: ['G9-NUM-INTEGERS-OPERATIONS'],
      },
      {
        id: 't1-integer-powers', title: 'Integer powers and roots',
        goal: 'Work with squares, cubes and their roots. Check how brackets change the sign.',
        skillCodes: ['G9-NUM-INTEGERS-POWERS-ROOTS'],
      },
    ],
  },
  {
    term: 1, topicCode: 'EXPONENTS', title: 'Exponents', hours: 9,
    subtopics: [
      {
        id: 't1-exponential-form', title: 'Exponential form',
        goal: 'Identify the base and exponent, expand powers and compare their values.',
        skillCodes: ['G9-EXP-LAWS-EXTENDED'],
      },
      {
        id: 't1-exponent-laws', title: 'Exponent laws',
        goal: 'Multiply and divide powers with a common base. Raise products and powers to a power.',
        skillCodes: ['G9-EXP-LAWS-EXTENDED'],
      },
      {
        id: 't1-negative-powers', title: 'Zero and negative exponents',
        goal: 'Use the zero exponent and write negative powers as reciprocals for non-zero bases.',
        skillCodes: ['G9-EXP-NEGATIVE-SCI'],
      },
      {
        id: 't1-scientific-notation', title: 'Scientific notation',
        goal: 'Write large and small numbers using powers of ten. Compare and calculate with them in context.',
        skillCodes: ['G9-EXP-SCI-NOTATION-EXTENSION'],
      },
    ],
  },
  {
    term: 1, topicCode: 'NUMERIC-GEOMETRIC-PATTERNS', title: 'Numeric and geometric patterns', hours: 7,
    subtopics: [
      {
        id: 't1-numeric-patterns', title: 'Recognising numeric patterns',
        goal: 'Compare differences and ratios. Extend sequences even when neither stays constant.',
        skillCodes: ['G9-PAT-NUMERIC-STRUCTURE'],
      },
      {
        id: 't1-visual-patterns', title: 'Visual growing patterns',
        goal: 'Build your own pattern using diagrams or objects. Record each position and its value in a table.',
        skillCodes: ['G9-PAT-GEOMETRIC-VISUAL'],
      },
      {
        id: 't1-pattern-rules', title: 'General rules and justification',
        goal: 'Predict a distant term. Explain and test the general rule in words and algebra.',
        skillCodes: ['G9-PAT-GENERAL-RULE'],
      },
    ],
  },
  {
    term: 1, topicCode: 'FUNCTIONS-RELATIONSHIPS', title: 'Functions and relationships', hours: 4.5,
    subtopics: [
      {
        id: 't1-inputs', title: 'Inputs and outputs',
        goal: 'Follow a flow diagram or formula to calculate an output. Reverse the steps to recover the input.',
        skillCodes: ['G9.FUNC.INPUT_OUTPUT'],
      },
      {
        id: 't1-table-rules', title: 'Rules from relationships',
        goal: 'Complete a table, describe a rule in words and test it with another pair of values.',
        skillCodes: ['G9.FUNC.RULE_FROM_TABLE'],
      },
      {
        id: 't1-equivalent-forms', title: 'Equivalent representations',
        goal: 'Check whether descriptions, diagrams, tables, equations, formulae and graphs show the same relationship.',
        skillCodes: ['G9.FUNC.EQUIVALENT_FORMS', 'G9-FUNC-EQUIVALENT-FORMS'],
      },
    ],
  },
  {
    term: 1, topicCode: 'ALGEBRAIC-EXPRESSIONS', title: 'Algebraic expressions', hours: 4.5,
    subtopics: [
      {
        id: 't1-expression-parts', title: 'Parts of an expression',
        goal: 'Read algebraic notation. Identify variables, constants, coefficients and exponents.',
        skillCodes: ['G9.ALG.LANGUAGE'],
      },
      {
        id: 't1-classify-terms', title: 'Classifying terms',
        goal: 'Distinguish like and unlike terms. Classify monomials, binomials and trinomials.',
        skillCodes: ['G9.ALG.LANGUAGE', 'G9.ALG.LIKE_TERMS'],
      },
    ],
  },
  {
    term: 2, topicCode: 'ALGEBRAIC-EXPRESSIONS', title: 'Algebraic expressions', hours: 11.5,
    subtopics: [
      {
        id: 't2-substitution', title: 'Simplification and substitution',
        goal: 'Collect like terms and substitute signed values, common fractions and decimals.',
        skillCodes: ['G9.ALG.LIKE_TERMS', 'G9.ALG.SUBSTITUTION'],
      },
      {
        id: 't2-products', title: 'Products, quotients and powers',
        goal: 'Multiply or divide polynomials by a monomial. Work with powers and roots of terms.',
        skillCodes: ['G9.ALG.EXPAND.MONOMIAL'],
      },
      {
        id: 't2-expansion', title: 'Distributive law and expansion',
        goal: 'Expand brackets, multiply two binomials and square a binomial.',
        skillCodes: ['G9.ALG.DISTRIBUTIVE', 'G9.ALG.EXPAND.BINOMIAL', 'G9.ALG.EXPAND.BINOMIAL_SQUARE'],
      },
      {
        id: 't2-common-factors', title: 'Common factors',
        goal: 'Find the common number or variable factor and check your answer by expanding.',
        skillCodes: ['G9.ALG.FACTOR.COMMON'],
      },
      {
        id: 't2-trinomials', title: 'Special products and trinomials',
        goal: 'Recognise a difference of squares and factorise quadratic trinomials, taking out any common factor first.',
        skillCodes: ['G9.ALG.FACTOR.DOTS', 'G9.ALG.FACTOR.TRINOMIAL'],
      },
      {
        id: 't2-fractions', title: 'Algebraic fractions',
        goal: 'Factorise before cancelling common factors. Identify values that make a denominator zero.',
        skillCodes: ['G9.ALG.FRACTIONS.SIMPLIFY'],
      },
    ],
  },
  {
    term: 2, topicCode: 'ALGEBRAIC-EQUATIONS', title: 'Algebraic equations', hours: 9,
    subtopics: [
      {
        id: 't2-balances', title: 'Equations as balances',
        goal: 'Model a problem, solve by inspection or inverse operations and check by substitution. Generate ordered pairs.',
        skillCodes: ['G9.EQN.MULTI_STEP'],
      },
      {
        id: 't2-brackets', title: 'Brackets and fractions',
        goal: 'Expand brackets and clear numerical denominators on both sides.',
        skillCodes: ['G9.EQN.BRACKETS', 'G9.EQN.FRACTIONS'],
      },
      {
        id: 't2-zero-product', title: 'Zero-product reasoning',
        goal: 'Explain when a product is zero. Solve equations already written as a product of factors.',
        skillCodes: ['G9.EQN.ZERO_PRODUCT'],
      },
      {
        id: 't2-factorise', title: 'Factorise to solve',
        goal: 'Rearrange to zero, choose a factorisation method and check every solution.',
        skillCodes: ['G9.EQN.FACTORISED'],
      },
      {
        id: 't2-exponential-equations', title: 'Exponent-based equations',
        goal: 'Use the laws of exponents to solve equations with matching bases.',
        skillCodes: ['G9.EQN.EXPONENTIAL'],
      },
    ],
  },
  {
    term: 2, topicCode: 'LINEAR-GRAPHS', title: 'Graphs', hours: 9,
    subtopics: [
      {
        id: 't2-graph-trends', title: 'Global graph interpretation',
        goal: 'Read scales, maxima, minima and trends. Compare linear and non-linear graphs, discrete and continuous data.',
        skillCodes: [],
      },
      {
        id: 't2-plotting', title: 'Cartesian plane and plotting',
        goal: 'Sketch a situation. Make a table of ordered pairs from an equation and plot a straight line.',
        skillCodes: ['G9.GRAPH.CARTESIAN_PLANE', 'G9.GRAPH.ORDERED_PAIRS', 'G9.GRAPH.TABLE_FROM_RULE', 'G9.GRAPH.PLOT_POINTS', 'G9.GRAPH.LINEAR_DRAW'],
      },
      {
        id: 't2-gradient', title: 'Gradient and intercepts',
        goal: 'Find the rise per unit of run. Locate the intercepts on both axes and explain their meaning.',
        skillCodes: ['G9.GRAPH.GRADIENT', 'G9.GRAPH.X_INTERCEPT', 'G9.GRAPH.Y_INTERCEPT'],
      },
      {
        id: 't2-line-equation', title: 'From graph to equation',
        goal: 'Use two points and the vertical intercept to find the equation of a straight line.',
        skillCodes: ['G9.GRAPH.EQUATION_FROM_GRAPH', 'G9.GRAPH.RULE_FROM_TABLE', 'G9.GRAPH.COMPARE_RELATIONSHIPS', 'G9.GRAPH.REPRESENTATION_TRANSLATE'],
      },
    ],
  },
  {
    term: 2, topicCode: 'GEOMETRY-OF-STRAIGHT-LINES', title: 'Geometry of straight lines', hours: 9,
    subtopics: [
      {
        id: 't2-intersecting-lines', title: 'Intersecting and perpendicular lines',
        goal: 'Identify right angles, adjacent angles on a straight line and vertically opposite angles.',
        skillCodes: ['G9-GEOM-LINES-REASONS'],
      },
      {
        id: 't2-parallel-lines', title: 'Parallel lines and a transversal',
        goal: 'Recognise corresponding, alternate and co-interior angles when a transversal crosses parallel lines.',
        skillCodes: ['G9-GEOM-LINES-REASONS'],
      },
      {
        id: 't2-angle-reasons', title: 'Multi-step reasoning',
        goal: 'Find unknown angles in several steps and give a geometric reason for each step.',
        skillCodes: ['G9-GEOM-LINES-REASONS'],
      },
    ],
  },
  {
    term: 3, topicCode: 'GEOMETRY-OF-2D-SHAPES', title: 'Geometry of 2D shapes', hours: 9,
    subtopics: [
      {
        id: 't3-triangles', title: 'Classifying triangles',
        goal: 'Use sides and angles to recognise equilateral, isosceles and right-angled triangles.',
        skillCodes: [],
      },
      {
        id: 't3-triangle-angles', title: 'Interior and exterior angles',
        goal: 'Use an accurate construction to compare an exterior angle with the two opposite interior angles.',
        skillCodes: [],
      },
      {
        id: 't3-quadrilaterals', title: 'Classifying quadrilaterals',
        goal: 'Compare sides and angles in parallelograms, rectangles, squares, rhombi, trapeziums and kites.',
        skillCodes: [],
      },
      {
        id: 't3-diagonals', title: 'Diagonals and polygon angles',
        goal: 'Investigate diagonals on constructed figures. Split polygons into triangles to explain their interior angle sums.',
        skillCodes: [],
      },
      {
        id: 't3-congruence', title: 'Congruent triangles',
        goal: 'Test which sides and angles are enough to fix the size and shape of a triangle.',
        skillCodes: [],
      },
      {
        id: 't3-similarity', title: 'Similar triangles',
        goal: 'Identify equal corresponding angles and compare the ratios of corresponding sides.',
        skillCodes: [],
      },
      {
        id: 't3-missing-measures', title: 'Unknown sides and angles',
        goal: 'Use congruence, similarity and the properties of triangles and quadrilaterals to justify missing measures.',
        skillCodes: [],
      },
    ],
  },
  {
    term: 3, topicCode: 'AREA-AND-PERIMETER', title: 'Area and perimeter', hours: 4.5,
    subtopics: [
      {
        id: 't3-area-units', title: 'Lengths and square units',
        goal: 'Convert SI units and choose a suitable unit for a boundary or a surface.',
        skillCodes: [],
      },
      {
        id: 't3-polygons', title: 'Perimeter and area of polygons',
        goal: 'Break a shape into familiar parts. Identify which edges count towards its outer boundary.',
        skillCodes: [],
      },
      {
        id: 't3-circles', title: 'Circumference and area of circles',
        goal: 'Choose the radius or diameter and use the correct formula for a circular space.',
        skillCodes: [],
      },
      {
        id: 't3-scaling-area', title: 'Changing dimensions',
        goal: 'Double one dimension and then both. Compare the changes in perimeter and area.',
        skillCodes: [],
      },
    ],
  },
  {
    term: 3, topicCode: 'DATA-HANDLING', title: 'Data handling', hours: 10.5,
    subtopics: [
      {
        id: 't3-collect', title: 'Questions and data collection',
        goal: 'Pose a social, economic or environmental question. Justify a source and a collection method.',
        skillCodes: [],
      },
      {
        id: 't3-sample', title: 'Samples and populations',
        goal: 'Identify the population and choose a representative sample.',
        skillCodes: [],
      },
      {
        id: 't3-organise', title: 'Organising data',
        goal: 'Group numerical observations by intervals or by more than one criterion.',
        skillCodes: [],
      },
      {
        id: 't3-centre', title: 'Mean, median and mode',
        goal: 'Calculate each measure of centre and decide which best represents the data.',
        skillCodes: [],
      },
      {
        id: 't3-spread', title: 'Range and outliers',
        goal: 'Compare spreads and investigate how extreme values affect summary statistics.',
        skillCodes: [],
      },
      {
        id: 't3-bars', title: 'Bar graphs and histograms',
        goal: 'Draw single and double bar graphs. Choose intervals for a histogram.',
        skillCodes: [],
      },
      {
        id: 't3-charts', title: 'Pie charts, broken-line graphs and scatter plots',
        goal: 'Choose a graph to show proportions, changes over time or relationships between variables.',
        skillCodes: [],
      },
      {
        id: 't3-compare', title: 'Comparing data sets',
        goal: 'Read graphs critically and compare two sets of data about the same issue.',
        skillCodes: [],
      },
      {
        id: 't3-bias', title: 'Errors and bias',
        goal: 'Check how sampling, collection methods and graph scales could affect conclusions.',
        skillCodes: [],
      },
      {
        id: 't3-report', title: 'Reporting findings',
        goal: 'Use suitable statistics to support a conclusion and explain a prediction in a short paragraph.',
        skillCodes: [],
      },
    ],
  },
  {
    term: 3, topicCode: 'PROBABILITY', title: 'Probability', hours: 4.5,
    subtopics: [
      {
        id: 't3-outcomes', title: 'Equally likely outcomes',
        goal: 'List the possible outcomes of a simple experiment and find each probability.',
        skillCodes: [],
      },
      {
        id: 't3-compound-events', title: 'Compound events',
        goal: 'Use a two-way table or tree diagram to organise outcomes and calculate probabilities.',
        skillCodes: [],
      },
      {
        id: 't3-frequency', title: 'Relative frequency',
        goal: 'Predict results, run an experiment and explain why observed frequencies may differ from probabilities.',
        skillCodes: [],
      },
    ],
  },
  {
    term: 4, topicCode: 'GEOMETRY-OF-3D-OBJECTS', title: 'Geometry of 3D objects', hours: 4.5,
    subtopics: [
      {
        id: 't4-platonic-solids', title: 'The five Platonic solids',
        goal: 'Compare face shapes and count the faces, edges and vertices of each solid.',
        skillCodes: [],
      },
      {
        id: 't4-curved-surfaces', title: 'Spheres and cylinders',
        goal: 'Recognise flat and curved surfaces and describe how the two objects differ.',
        skillCodes: [],
      },
      {
        id: 't4-nets', title: 'Nets and models',
        goal: 'Fold nets to build cubes, prisms, pyramids and cylinders.',
        skillCodes: [],
      },
    ],
  },
  {
    term: 4, topicCode: 'SURFACE-AREA-AND-VOLUME', title: 'Surface area and volume of 3D objects', hours: 4.5,
    subtopics: [
      {
        id: 't4-units', title: 'Area, volume and capacity units',
        goal: 'Convert between square and cubic SI units, millilitres, litres and kilolitres.',
        skillCodes: [],
      },
      {
        id: 't4-surface-area', title: 'Surface area',
        goal: 'Use nets to calculate the outside area of cubes, rectangular and triangular prisms and cylinders.',
        skillCodes: [],
      },
      {
        id: 't4-volume', title: 'Volume and capacity',
        goal: 'Use the area of the base and the perpendicular height to calculate how much a right prism or cylinder can hold.',
        skillCodes: [],
      },
      {
        id: 't4-scaling-volume', title: 'Doubling dimensions',
        goal: 'Investigate how doubling one or more dimensions of a right prism or cylinder changes its volume.',
        skillCodes: [],
      },
    ],
  },
  {
    term: 4, topicCode: 'TRANSFORMATION-GEOMETRY', title: 'Transformation geometry', hours: 9,
    subtopics: [
      {
        id: 't4-reflections', title: 'Reflections',
        goal: 'Reflect points, line segments and shapes in either axis and in the line y = x.',
        skillCodes: [],
      },
      {
        id: 't4-translations', title: 'Translations',
        goal: 'Move points and figures within and across quadrants on the coordinate plane.',
        skillCodes: [],
      },
      {
        id: 't4-rotations', title: 'Rotations',
        goal: 'Rotate a shape about a given point using a direction and angle.',
        skillCodes: [],
      },
      {
        id: 't4-identify', title: 'Identifying a transformation',
        goal: 'Compare original and image coordinates to describe a possible transformation.',
        skillCodes: [],
      },
      {
        id: 't4-scale-factor', title: 'Enlargements and reductions',
        goal: 'Use a scale factor to determine the new coordinates of each vertex.',
        skillCodes: [],
      },
      {
        id: 't4-scale-effects', title: 'Scale, perimeter and area',
        goal: 'Compare the factor for lengths and perimeters with the factor for area.',
        skillCodes: [],
      },
    ],
  },
];

export const GRADE9_DIAGRAM_TOPICS: ReadonlySet<string> = new Set([
  'NUMERIC-GEOMETRIC-PATTERNS',
  'FUNCTIONS-RELATIONSHIPS',
  'LINEAR-GRAPHS',
  'GEOMETRY-OF-STRAIGHT-LINES',
  'GEOMETRY-OF-2D-SHAPES',
  'AREA-AND-PERIMETER',
  'GEOMETRY-OF-3D-OBJECTS',
  'SURFACE-AREA-AND-VOLUME',
  'TRANSFORMATION-GEOMETRY',
]);

export function groupTopicSkills<Skill extends { skillCode: string }>(topicCode: string, skills: readonly Skill[]): Array<{ title: string; goal?: string; skills: Skill[] }> {
  // The portal has a single Algebraic Expressions route covering two ATP blocks.
  const definitions = grade9YearPlan.filter(topic => topic.topicCode === topicCode).flatMap(topic => topic.subtopics);
  if (!definitions.length) return skills.length ? [{ title: 'Lessons', skills: [...skills] }] : [];

  const assigned = new Set<string>();
  const groups: Array<{ title: string; goal?: string; skills: Skill[] }> = definitions.map((definition) => {
    const items = skills.filter((skill) => definition.skillCodes.includes(skill.skillCode));
    items.forEach((skill) => assigned.add(skill.skillCode));
    return { title: definition.title, goal: definition.goal, skills: items };
  });
  const remaining = skills.filter((skill) => !assigned.has(skill.skillCode));
  if (remaining.length) groups.push({ title: 'More lessons', skills: remaining });
  return groups;
}

export function workedExampleSteps(example: string): string[] {
  const lines = example.split(/\r?\n/).map((line) => line.trim()).filter(Boolean);
  if (lines.length > 1) return lines.map((line) => line.replace(/^\d+[.)]\s+/, ''));
  if (!lines.length) return [];
  return Array.from(new Intl.Segmenter('en', { granularity: 'sentence' }).segment(lines[0]), ({ segment }) => segment.trim()).filter(Boolean);
}
