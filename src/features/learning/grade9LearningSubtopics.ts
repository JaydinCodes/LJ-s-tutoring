type SubtopicDefinition = {
  title: string;
  skillCodes: readonly string[];
};

const subtopics: Record<string, readonly SubtopicDefinition[]> = {
  'WHOLE-NUMBERS': [
    { title: 'Number sets', skillCodes: ['G9-NUM-REAL-IRRATIONAL'] },
    { title: 'Prime factors', skillCodes: ['G9-NUM-WHOLE-HCF-LCM'] },
    { title: 'HCF and LCM', skillCodes: ['G9-NUM-WHOLE-HCF-LCM'] },
    { title: 'Ratio and rate', skillCodes: ['G9-NUM-RATIO-RATE'] },
    { title: 'Direct and inverse proportion', skillCodes: ['G9-NUM-DIRECT-INVERSE-PROPORTION'] },
    { title: 'Financial mathematics', skillCodes: ['G9-NUM-FINANCIAL-APPLICATIONS'] },
  ],
  INTEGERS: [
    { title: 'Addition and subtraction', skillCodes: ['G9-NUM-INTEGERS-OPERATIONS'] },
    { title: 'Multiplication and division', skillCodes: ['G9-NUM-INTEGERS-OPERATIONS'] },
    { title: 'Properties and order', skillCodes: ['G9-NUM-INTEGERS-OPERATIONS'] },
    { title: 'Integer powers and roots', skillCodes: ['G9-NUM-INTEGERS-POWERS-ROOTS'] },
  ],
  EXPONENTS: [
    { title: 'Exponential form', skillCodes: ['G9-EXP-LAWS-EXTENDED'] },
    { title: 'Exponent laws', skillCodes: ['G9-EXP-LAWS-EXTENDED'] },
    { title: 'Zero and negative exponents', skillCodes: ['G9-EXP-NEGATIVE-SCI'] },
    { title: 'Scientific notation', skillCodes: ['G9-EXP-SCI-NOTATION-EXTENSION'] },
  ],
  'NUMERIC-GEOMETRIC-PATTERNS': [
    { title: 'Recognising numeric patterns', skillCodes: ['G9-PAT-NUMERIC-STRUCTURE'] },
    { title: 'Visual growing patterns', skillCodes: ['G9-PAT-GEOMETRIC-VISUAL'] },
    { title: 'General rules and justification', skillCodes: ['G9-PAT-GENERAL-RULE'] },
  ],
  'FUNCTIONS-RELATIONSHIPS': [
    { title: 'Inputs and outputs', skillCodes: ['G9.FUNC.INPUT_OUTPUT'] },
    { title: 'Rules from relationships', skillCodes: ['G9.FUNC.RULE_FROM_TABLE'] },
    { title: 'Equivalent representations', skillCodes: ['G9.FUNC.EQUIVALENT_FORMS', 'G9-FUNC-EQUIVALENT-FORMS'] },
  ],
  'ALGEBRAIC-EXPRESSIONS': [
    { title: 'Parts of an expression', skillCodes: ['G9.ALG.LANGUAGE'] },
    { title: 'Classifying terms', skillCodes: ['G9.ALG.LANGUAGE', 'G9.ALG.LIKE_TERMS'] },
    { title: 'Simplification and substitution', skillCodes: ['G9.ALG.LIKE_TERMS', 'G9.ALG.SUBSTITUTION'] },
    { title: 'Products, quotients and powers', skillCodes: ['G9.ALG.EXPAND.MONOMIAL'] },
    { title: 'Distributive law and expansion', skillCodes: ['G9.ALG.DISTRIBUTIVE', 'G9.ALG.EXPAND.BINOMIAL', 'G9.ALG.EXPAND.BINOMIAL_SQUARE'] },
    { title: 'Common factors', skillCodes: ['G9.ALG.FACTOR.COMMON'] },
    { title: 'Special products and trinomials', skillCodes: ['G9.ALG.FACTOR.DOTS', 'G9.ALG.FACTOR.TRINOMIAL'] },
    { title: 'Algebraic fractions', skillCodes: ['G9.ALG.FRACTIONS.SIMPLIFY'] },
  ],
  'ALGEBRAIC-EQUATIONS': [
    { title: 'Equations as balances', skillCodes: ['G9.EQN.MULTI_STEP'] },
    { title: 'Brackets and fractions', skillCodes: ['G9.EQN.BRACKETS', 'G9.EQN.FRACTIONS'] },
    { title: 'Zero-product reasoning', skillCodes: ['G9.EQN.ZERO_PRODUCT'] },
    { title: 'Factorise to solve', skillCodes: ['G9.EQN.FACTORISED'] },
    { title: 'Exponent-based equations', skillCodes: ['G9.EQN.EXPONENTIAL'] },
  ],
  'LINEAR-GRAPHS': [
    { title: 'Global graph interpretation', skillCodes: [] },
    { title: 'Cartesian plane and plotting', skillCodes: ['G9.GRAPH.CARTESIAN_PLANE', 'G9.GRAPH.ORDERED_PAIRS', 'G9.GRAPH.TABLE_FROM_RULE', 'G9.GRAPH.PLOT_POINTS', 'G9.GRAPH.LINEAR_DRAW'] },
    { title: 'Gradient and intercepts', skillCodes: ['G9.GRAPH.GRADIENT', 'G9.GRAPH.X_INTERCEPT', 'G9.GRAPH.Y_INTERCEPT'] },
    { title: 'From graph to equation', skillCodes: ['G9.GRAPH.EQUATION_FROM_GRAPH', 'G9.GRAPH.RULE_FROM_TABLE', 'G9.GRAPH.COMPARE_RELATIONSHIPS', 'G9.GRAPH.REPRESENTATION_TRANSLATE'] },
  ],
  'GEOMETRY-OF-STRAIGHT-LINES': [
    { title: 'Intersecting and perpendicular lines', skillCodes: ['G9-GEOM-LINES-REASONS'] },
    { title: 'Parallel lines and a transversal', skillCodes: ['G9-GEOM-LINES-REASONS'] },
    { title: 'Multi-step reasoning', skillCodes: ['G9-GEOM-LINES-REASONS'] },
  ],
};

export function groupTopicSkills<Skill extends { skillCode: string }>(topicCode: string, skills: readonly Skill[]): Array<{ title: string; skills: Skill[] }> {
  const definitions = subtopics[topicCode];
  if (!definitions) return skills.length ? [{ title: 'Lessons', skills: [...skills] }] : [];

  const assigned = new Set<string>();
  const groups = definitions.map((definition) => {
    const items = skills.filter((skill) => definition.skillCodes.includes(skill.skillCode));
    items.forEach((skill) => assigned.add(skill.skillCode));
    return { title: definition.title, skills: items };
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