import type { FormulaPathwaySection } from './FormulaPathway';

export type Shapes2DVisualKind =
  | 'triangleClassifier'
  | 'triangleExterior'
  | 'quadClassifier'
  | 'polygonDiagonals'
  | 'congruenceLab'
  | 'similarityScale'
  | 'shapesProof';

export type AreaPerimeterVisualKind =
  | 'siUnitSquares'
  | 'polygonAreaLab'
  | 'circleLab'
  | 'dimensionScaling';

export const SHAPES_2D_TOPIC = 'GEOMETRY-OF-2D-SHAPES' as const;
export const AREA_PERIMETER_TOPIC = 'AREA-AND-PERIMETER' as const;

export const SHAPES_2D_SECTIONS: readonly FormulaPathwaySection<Shapes2DVisualKind>[] = [
  {
    id: 'T3-2D-01',
    subtopicId: 't3-triangles',
    group: 'Triangles',
    skillCode: 'G9-GEOM-TRIANGLE-EXTERIOR',
    title: 'Classifying triangles by sides and angles',
    goal: 'Classify equilateral, isosceles, scalene, and right-angled triangles and use equal-angle rules.',
    hook: 'If two sides of a triangle are equal, why MUST the two opposite base angles also be equal?',
    visualPrompt: 'Drag vertex C on the board to transform the triangle between isosceles, right-angled, and scalene.',
    visual: 'triangleClassifier',
    teaching: {
      prerequisite: "A triangle can be described by the lengths of its sides and independently by the sizes of its angles.",
      reasoning: "Folding an isosceles triangle along its symmetry line pairs the two sides and their opposite angles. This explains why matching sides give matching angles and why the reverse relationship holds.",
      notation: "AB and AC are side lengths. \\(\\hat B\\) and \\(\\hat C\\) are the angles opposite those sides. The double arrow indicates both directions of the relationship.",
      conditions: "Compare measures rather than judging a sketch. A side classification and an angle classification can both apply.",
      misconception: "An isosceles right triangle exists. A triangle with three equal sides has three 60° angles and cannot be right-angled.",
      check: {
        prompt: "A triangle has sides 5, 5 and 8 cm. Which two angles are equal, and how can you locate them?",
        solution: "The angles opposite the two 5 cm sides are equal. They are the angles at the ends of the 8 cm base."
      }
    },
    formulaCard: {
      title: 'Triangle classification rules (CAPS)',
      primaryFormula: 'AB = AC \\iff \\hat{B} = \\hat{C} \\quad (\\angle\\text{s opp equal sides})',
      chips: [
        { label: 'Equilateral', tex: '3 \\text{ equal sides, } 60^\\circ \\text{ each}' },
        { label: 'Isosceles', tex: '2 \\text{ equal sides, } 2 \\text{ equal } \\angle\\text{s}' },
        { label: 'Right-angled', tex: '1 \\text{ angle} = 90^\\circ' },
      ],
      alignedDerivation: '\\begin{aligned} \\hat{B} &= \\hat{C} = x && (\\angle\\text{s opp equal sides}) \\\\ x + x + 40^\\circ &= 180^\\circ && (\\angle\\text{ sum of } \\triangle) \\\\ 2x &= 140^\\circ \\Rightarrow x = 70^\\circ \\end{aligned}',
      trap: 'Check WHICH two sides carry equal tick marks—the equal angles sit OPPOSITE those exact two sides!',
    },
    examples: [
      {
        levelTag: 'Level 1',
        prompt: 'In equilateral \\(\\triangle PQR\\), find \\(\\hat{P}\\) with a reason.',
        steps: [
          { title: 'Equal angles', note: 'All three angles are equal.', math: '\\hat{P} = \\hat{Q} = \\hat{R}' },
          { title: 'Divide 180° by 3', note: 'Interior angles sum to \\(180^\\circ\\).', math: '3\\hat{P} = 180^\\circ \\;(\\angle\\text{ sum of } \\triangle)' },
          { title: 'Conclude', note: 'Every equilateral angle is \\(60^\\circ\\).', math: '\\hat{P} = 60^\\circ \\;(\\text{equil } \\triangle)' },
        ],
        answer: '\\(\\hat{P} = 60^\\circ\\) (equil \\(\\triangle\\))',
      },
      {
        levelTag: 'Level 2',
        prompt: 'In \\(\\triangle ABC\\), \\(AB = AC\\) and apex \\(\\hat{A} = 52^\\circ\\). Find \\(\\hat{B}\\).',
        steps: [
          { title: 'Mark equal base angles', note: 'Opposite equal sides \\(AB\\) and \\(AC\\).', math: '\\hat{B} = \\hat{C} \\;(\\angle\\text{s opp equal sides})' },
          { title: 'Use triangle sum', note: '\\(52^\\circ + 2\\hat{B} = 180^\\circ\\).', math: '2\\hat{B} = 128^\\circ \\;(\\angle\\text{ sum of } \\triangle)' },
          { title: 'Divide by 2', note: 'Check: \\(52^\\circ + 64^\\circ + 64^\\circ = 180^\\circ\\).', math: '\\hat{B} = 64^\\circ' },
        ],
        answer: '\\(\\hat{B} = 64^\\circ\\)',
      },
      {
        levelTag: 'Level 3',
        prompt: 'In \\(\\triangle DEF\\), \\(DE = DF\\), \\(\\hat{E} = 2x + 10^\\circ\\), and \\(\\hat{D} = x\\). Find \\(x\\).',
        steps: [
          { title: 'Find angle F', note: 'Opposite equal sides \\(DE = DF\\).', math: '\\hat{F} = \\hat{E} = 2x + 10^\\circ \\;(\\angle\\text{s opp equal sides})' },
          { title: 'Sum to 180°', note: '\\(x + (2x + 10^\\circ) + (2x + 10^\\circ) = 180^\\circ\\).', math: '5x + 20^\\circ = 180^\\circ \\;(\\angle\\text{ sum of } \\triangle)' },
          { title: 'Solve', note: '\\(5x = 160^\\circ\\).', math: 'x = 32^\\circ' },
        ],
        answer: '\\(x = 32^\\circ\\)',
      },
    ],
    guided: {
      prompt: 'In isosceles \\(\\triangle KLM\\), \\(KL = KM\\) and base angle \\(\\hat{L} = 68^\\circ\\). Find apex \\(\\hat{K}\\).',
      hint: '\\(\\hat{M} = \\hat{L} = 68^\\circ\\), then subtract both from \\(180^\\circ\\).',
      solution: '\\(\\hat{M} = 68^\\circ\\) (\\(\\angle\\)s opp equal sides); \\(\\hat{K} = 180^\\circ - 136^\\circ = 44^\\circ\\) (\\(\\angle\\) sum of \\(\\triangle\\)).',
    },
    independent: [
      { prompt: 'Can a triangle have two obtuse angles? Explain.', solution: 'No: two obtuse angles already exceed \\(180^\\circ\\).' },
      { prompt: 'In right-angled \\(\\triangle ABC\\), \\(\\hat{B} = 90^\\circ\\) and \\(\\hat{A} = 37^\\circ\\). Find \\(\\hat{C}\\).', solution: '\\(\\hat{C} = 180^\\circ - 90^\\circ - 37^\\circ = 53^\\circ\\) (\\(\\angle\\) sum of \\(\\triangle\\)).' },
      { prompt: 'In \\(\\triangle XYZ\\), \\(\\hat{Y} = \\hat{Z} = 72^\\circ\\). Which two sides are equal?', solution: '\\(XY = XZ\\) (sides opp equal \\(\\angle\\)s).' },
    ],
    application: {
      prompt: 'A roof truss is an isosceles triangle with apex angle \\(116^\\circ\\). Find each slope angle at the eaves.',
      solution: '\\(2x + 116^\\circ = 180^\\circ \\Rightarrow 2x = 64^\\circ \\Rightarrow x = 32^\\circ\\) at each eave.',
    },
  },
  {
    id: 'T3-2D-02',
    subtopicId: 't3-triangle-angles',
    group: 'Triangles',
    skillCode: 'G9-GEOM-TRIANGLE-EXTERIOR',
    title: 'Interior and exterior angles of triangles',
    goal: 'Apply the exterior angle theorem directly and justify every calculation with CAPS reasons.',
    hook: 'Why does extending one side of any triangle make the outside angle equal the TWO opposite inside angles?',
    visualPrompt: 'Drag vertex A to see the exterior angle always equal ∠A + ∠B.',
    visual: 'triangleExterior',
    teaching: {
      prerequisite: "A straight angle is 180°. The three interior angles of a triangle also total 180°.",
      reasoning: "Extending a side makes the exterior angle and its neighbouring interior angle supplementary. Both the exterior angle and the sum of the two remote interior angles are what remains after subtracting that same interior angle from 180°.",
      notation: "The exterior angle at C is formed by one side and an extension of another. A and B name the two opposite interior angles.",
      conditions: "The rule concerns the exterior angle adjacent to the interior angle at the extended vertex. Angles are measured in degrees.",
      misconception: "The neighbouring interior angle is excluded from the remote pair. It is used in the straight-line sum.",
      check: {
        prompt: "A triangle has interior angles 42° and 77° at A and B. Find the adjacent exterior angle at C and explain.",
        solution: "119°. The interior angle at C is 61°, so the exterior angle is \\(180°-61°=42°+77°=119°\\)."
      }
    },
    formulaCard: {
      title: 'Exterior angle of a triangle',
      primaryFormula: '\\hat{C}_{\\text{ext}} = \\hat{A} + \\hat{B} \\qquad (\\text{ext } \\angle \\text{ of } \\triangle)',
      chips: [
        { label: 'Why it works', tex: '\\hat{C}_{\\text{int}} + \\hat{C}_{\\text{ext}} = 180^\\circ = \\hat{A} + \\hat{B} + \\hat{C}_{\\text{int}}' },
        { label: 'CAPS reason', tex: '\\text{ext } \\angle \\text{ of } \\triangle' },
        { label: 'Straight side', tex: '\\text{One side must extend straight!}' },
      ],
      alignedDerivation: '\\begin{aligned} 124^\\circ &= x + 52^\\circ && (\\text{ext } \\angle \\text{ of } \\triangle) \\\\ x &= 124^\\circ - 52^\\circ = 72^\\circ \\end{aligned}',
      trap: 'An exterior angle is formed by extending ONE side straight—never use the reflex angle around a corner!',
    },
    examples: [
      {
        levelTag: 'Level 1',
        prompt: 'In \\(\\triangle ABC\\), \\(\\hat{A} = 48^\\circ\\) and \\(\\hat{B} = 67^\\circ\\). Side \\(BC\\) extends to \\(D\\). Find \\(\\angle ACD\\).',
        steps: [
          { title: 'Spot opposite interior angles', note: '\\(\\hat{A}\\) and \\(\\hat{B}\\) are opposite \\(\\angle ACD\\).', math: '\\angle ACD = \\hat{A} + \\hat{B} \\;(\\text{ext } \\angle \\text{ of } \\triangle)' },
          { title: 'Substitute', note: 'Add \\(48^\\circ + 67^\\circ\\).', math: '\\angle ACD = 48^\\circ + 67^\\circ' },
          { title: 'Finish', note: 'Direct 1-step calculation!', math: '\\angle ACD = 115^\\circ' },
        ],
        answer: '\\(\\angle ACD = 115^\\circ\\) (ext \\(\\angle\\) of \\(\\triangle\\))',
      },
      {
        levelTag: 'Level 2',
        prompt: 'Exterior \\(\\angle ACD = 132^\\circ\\) and \\(\\hat{A} = 58^\\circ\\). Find \\(\\hat{B}\\).',
        steps: [
          { title: 'Set up exterior theorem', note: 'Exterior equals sum of opposite interiors.', math: '58^\\circ + \\hat{B} = 132^\\circ \\;(\\text{ext } \\angle \\text{ of } \\triangle)' },
          { title: 'Subtract 58°', note: 'Isolate \\(\\hat{B}\\).', math: '\\hat{B} = 132^\\circ - 58^\\circ' },
          { title: 'Verify', note: 'Interior \\(\\hat{C} = 48^\\circ\\), and \\(58^\\circ + 74^\\circ + 48^\\circ = 180^\\circ\\).', math: '\\hat{B} = 74^\\circ' },
        ],
        answer: '\\(\\hat{B} = 74^\\circ\\)',
      },
      {
        levelTag: 'Level 3',
        prompt: 'Exterior angle is \\(4x - 10^\\circ\\); opposite interior angles are \\(x + 25^\\circ\\) and \\(2x - 5^\\circ\\). Solve for \\(x\\).',
        steps: [
          { title: 'Write equation', note: 'Use ext \\(\\angle\\) of \\(\\triangle\\).', math: '4x - 10^\\circ = (x + 25^\\circ) + (2x - 5^\\circ)' },
          { title: 'Collect RHS', note: '\\(3x + 20^\\circ\\).', math: '4x - 10^\\circ = 3x + 20^\\circ' },
          { title: 'Solve for x', note: 'Check exterior \\(= 110^\\circ = 55^\\circ + 55^\\circ\\).', math: 'x = 30^\\circ' },
        ],
        answer: '\\(x = 30^\\circ\\)',
      },
    ],
    guided: {
      prompt: 'In \\(\\triangle PQR\\), \\(PQ = PR\\) and exterior angle at \\(R\\) is \\(118^\\circ\\). Find \\(\\hat{P}\\).',
      hint: 'First find interior \\(\\hat{R} = 180^\\circ - 118^\\circ\\), then match \\(\\hat{Q} = \\hat{R}\\).',
      solution: '\\(\\hat{R}_{\\text{int}} = 62^\\circ\\) (\\(\\angle\\)s on str line), \\(\\hat{Q} = 62^\\circ\\), so \\(\\hat{P} = 118^\\circ - 62^\\circ = 56^\\circ\\) (ext \\(\\angle\\) of \\(\\triangle\\)).',
    },
    independent: [
      { prompt: 'Opposite interior angles are \\(39^\\circ\\) and \\(84^\\circ\\). Find the exterior angle.', solution: '\\(39^\\circ + 84^\\circ = 123^\\circ\\) (ext \\(\\angle\\) of \\(\\triangle\\)).' },
      { prompt: 'Exterior angle is \\(96^\\circ\\) and opposite interior angles are equal. Find each.', solution: '\\(2x = 96^\\circ \\Rightarrow x = 48^\\circ\\).' },
      { prompt: 'Exterior angle is \\(3x\\) and opposite interiors are \\(x + 15^\\circ\\) and \\(x + 35^\\circ\\). Find \\(x\\).', solution: '\\(3x = 2x + 50^\\circ \\Rightarrow x = 50^\\circ\\).' },
    ],
    application: {
      prompt: 'A boat sails along \\(AB\\) then turns sharply by exterior angle \\(105^\\circ\\) onto \\(BC\\). If \\(\\hat{A} = 38^\\circ\\), find \\(\\hat{C}\\).',
      solution: '\\(38^\\circ + \\hat{C} = 105^\\circ\\) (ext \\(\\angle\\) of \\(\\triangle\\)) \\(\\Rightarrow \\hat{C} = 67^\\circ\\).',
    },
  },
  {
    id: 'T3-2D-03',
    subtopicId: 't3-quadrilaterals',
    group: 'Quadrilaterals & polygons',
    skillCode: 'G9-GEOM-TRIANGLE-EXTERIOR',
    title: 'Classifying quadrilaterals and properties',
    goal: 'Distinguish parallelograms, rectangles, rhombi, squares, trapezia, and kites using sides and angles.',
    hook: 'Why is every square a rectangle AND a rhombus, yet not every rhombus is a square?',
    visualPrompt: 'Switch between the six special quadrilaterals to inspect parallel sides, right angles, and diagonals.',
    visual: 'quadClassifier',
    teaching: {
      prerequisite: "A diagonal joins two vertices that are not neighbours. Drawing one across a convex quadrilateral gives two triangles.",
      reasoning: "The two triangles account for all four corner angles, so the total is two times 180°. Individual measurements and equalities help distinguish special quadrilaterals.",
      notation: "A quadrilateral has four sides. A parallelogram has two pairs of opposite parallel sides. A rectangle adds right angles, a rhombus adds equal sides, and a square has both.",
      conditions: "The angle sum applies to simple quadrilaterals. In a concave one choose the diagonal that stays inside. Use given markings to classify a shape.",
      misconception: "A square is also a rectangle and a rhombus. The categories can overlap.",
      check: {
        prompt: "A quadrilateral has angles 94°, 86°, 94° and an unknown angle. Find it. Do the angles prove it is a rectangle?",
        solution: "86° by the 360° sum. A rectangle has four 90° angles, so this one is not a rectangle."
      }
    },
    formulaCard: {
      title: 'Quadrilateral hierarchy',
      primaryFormula: '\\sum \\text{interior } \\angle\\text{s of any quad} = 360^\\circ',
      chips: [
        { label: 'Parallelogram', tex: '\\text{opp sides } \\parallel \\text{ and equal}' },
        { label: 'Rhombus', tex: '4 \\text{ equal sides, diag } \\perp' },
        { label: 'Kite', tex: '2 \\text{ pairs adj sides equal, diag } \\perp' },
      ],
      alignedDerivation: '\\begin{aligned} \\text{Parallelogram} &\\rightarrow +90^\\circ \\text{ angles} \\rightarrow \\text{Rectangle} \\\\ \\text{Parallelogram} &\\rightarrow +4 \\text{ equal sides} \\rightarrow \\text{Rhombus} \\\\ \\text{Rectangle} + \\text{Rhombus} &= \\text{Square} \\end{aligned}',
      trap: 'A trapezium needs ONLY ONE pair of opposite sides parallel; a kite has adjacent (not opposite) sides equal!',
    },
    examples: [
      {
        levelTag: 'Level 1',
        prompt: 'In parallelogram \\(ABCD\\), \\(\\hat{A} = 72^\\circ\\). Find \\(\\hat{B}\\) and \\(\\hat{C}\\) with reasons.',
        steps: [
          { title: 'Opposite angle C', note: 'Opposite angles of a parm are equal.', math: '\\hat{C} = 72^\\circ \\;(\\text{opp } \\angle\\text{s of parm})' },
          { title: 'Co-interior angle B', note: '\\(AD \\parallel BC\\), so \\(\\hat{A} + \\hat{B} = 180^\\circ\\).', math: '\\hat{B} = 180^\\circ - 72^\\circ = 108^\\circ' },
          { title: 'Reason', note: 'Name the parallel sides.', math: '\\text{co-int } \\angle\\text{s};\\; AD \\parallel BC' },
        ],
        answer: '\\(\\hat{B} = 108^\\circ\\), \\(\\hat{C} = 72^\\circ\\).',
      },
      {
        levelTag: 'Level 2',
        prompt: 'In kite \\(PQRS\\), \\(PQ = PS\\), \\(RQ = RS\\), \\(\\hat{P} = 80^\\circ\\), and \\(\\hat{R} = 50^\\circ\\). Find \\(\\hat{Q}\\).',
        steps: [
          { title: 'Equal angles between unequal sides', note: 'Symmetry axis is \\(PR\\), so \\(\\hat{Q} = \\hat{S}\\).', math: '\\hat{Q} = \\hat{S} \\;(\\text{opp } \\angle\\text{s of kite})' },
          { title: 'Quad angle sum', note: 'All four sum to \\(360^\\circ\\).', math: '80^\\circ + 50^\\circ + 2\\hat{Q} = 360^\\circ' },
          { title: 'Solve', note: '\\(2\\hat{Q} = 230^\\circ\\).', math: '\\hat{Q} = 115^\\circ' },
        ],
        answer: '\\(\\hat{Q} = 115^\\circ\\)',
      },
      {
        levelTag: 'Level 3',
        prompt: 'In rhombus \\(KLMN\\), diagonal \\(KM\\) makes \\(\\angle LKM = 28^\\circ\\). Find \\(\\hat{K}\\) and \\(\\hat{L}\\).',
        steps: [
          { title: 'Diagonals bisect corner angles', note: 'Property of a rhombus.', math: '\\hat{K} = 2 \\times 28^\\circ = 56^\\circ \\;(\\text{diag of rhombus bisects } \\angle)' },
          { title: 'Co-interior angle L', note: '\\(KN \\parallel LM\\).', math: '\\hat{L} = 180^\\circ - 56^\\circ = 124^\\circ' },
          { title: 'Check', note: '\\(56^\\circ + 124^\\circ + 56^\\circ + 124^\\circ = 360^\\circ\\).', math: '\\hat{K} = 56^\\circ,\\; \\hat{L} = 124^\\circ' },
        ],
        answer: '\\(\\hat{K} = 56^\\circ\\), \\(\\hat{L} = 124^\\circ\\).',
      },
    ],
    guided: {
      prompt: 'In trapezium \\(ABCD\\) with \\(AB \\parallel DC\\), \\(\\hat{A} = 114^\\circ\\). Find \\(\\hat{D}\\).',
      hint: '\\(\\hat{A}\\) and \\(\\hat{D}\\) are co-interior between \\(AB \\parallel DC\\).',
      solution: '\\(\\hat{D} = 180^\\circ - 114^\\circ = 66^\\circ\\) (co-int \\(\\angle\\)s; \\(AB \\parallel DC\\)).',
    },
    independent: [
      { prompt: 'Three angles of a quadrilateral are \\(85^\\circ, 95^\\circ, 110^\\circ\\). Find the fourth.', solution: '\\(360^\\circ - 290^\\circ = 70^\\circ\\).' },
      { prompt: 'Name the two quadrilaterals whose diagonals are ALWAYS perpendicular and bisect each other.', solution: 'Rhombus and square.' },
      { prompt: 'In rectangle \\(ABCD\\), \\(AC = 14\\text{ cm}\\) and diagonals meet at \\(O\\). Find \\(OB\\).', solution: 'Diagonals are equal and bisect each other: \\(OB = 7\\text{ cm}\\).' },
    ],
    application: {
      prompt: 'A carpenter checks that a wooden window frame has opposite sides equal AND equal diagonals. Why is it guaranteed to be a rectangle?',
      solution: 'Equal opposite sides make it a parallelogram; equal diagonals force every corner angle to be \\(90^\\circ\\), making it a rectangle.',
    },
  },
  {
    id: 'T3-2D-04',
    subtopicId: 't3-diagonals',
    group: 'Quadrilaterals & polygons',
    skillCode: 'G9-GEOM-TRIANGLE-EXTERIOR',
    title: 'Diagonals and interior angles of polygons',
    goal: 'Split any \\(n\\)-sided polygon into \\((n - 2)\\) triangles to find interior angle sums.',
    hook: 'Why does every extra side on a polygon add exactly \\(180^\\circ\\) to its interior angle sum?',
    visualPrompt: 'Slide the number of sides n to watch diagonals split the polygon into (n − 2) triangles.',
    visual: 'polygonDiagonals',
    teaching: {
      prerequisite: "A triangle uses three vertices and its angles total 180°. Try splitting a pentagon with diagonals from one vertex.",
      reasoning: "For a convex polygon, diagonals from a single corner create \\(n-2\\) triangles. Their angles fit together to make the interior angles, giving the sum.",
      notation: "n is the number of sides, \\(S_n\\) the total interior angle measure in degrees. A regular polygon has equal sides and equal angles.",
      conditions: "The total holds for simple polygons. The illustrated fan from one vertex stays inside a convex polygon. Divide by n only when the angles are equal.",
      misconception: "The sum and one interior angle are different quantities. Dividing an irregular polygon sum by n only gives its average.",
      check: {
        prompt: "Find the interior angle sum of a heptagon and one angle if it is regular.",
        solution: "\\((7-2)180°=900°\\). If regular, each angle is \\(900°/7\\), approximately 128.6°."
      }
    },
    formulaCard: {
      title: 'Polygon interior angle sum',
      primaryFormula: 'S_n = (n - 2) \\times 180^\\circ \\qquad \\text{Regular interior } \\angle = \\dfrac{(n - 2) \\times 180^\\circ}{n}',
      chips: [
        { label: 'Pentagon (n=5)', tex: '3 \\times 180^\\circ = 540^\\circ' },
        { label: 'Hexagon (n=6)', tex: '4 \\times 180^\\circ = 720^\\circ' },
        { label: 'Exterior sum', tex: '\\sum \\text{ext } \\angle\\text{s} = 360^\\circ' },
      ],
      alignedDerivation: '\\begin{aligned} n = 6 &: \\quad S_6 = (6 - 2) \\times 180^\\circ = 720^\\circ \\\\ \\text{Each } \\angle &= \\dfrac{720^\\circ}{6} = 120^\\circ \\end{aligned}',
      trap: 'Subtract \\(2\\) BEFORE multiplying by \\(180^\\circ\\)—a pentagon splits into \\(3\\) triangles, not \\(5\\)!',
    },
    examples: [
      {
        levelTag: 'Level 1',
        prompt: 'Find the interior angle sum of an octagon (\\(n = 8\\)).',
        steps: [
          { title: 'Count triangles', note: '\\(n - 2 = 8 - 2 = 6\\) triangles.', math: '8 - 2 = 6' },
          { title: 'Multiply by 180°', note: 'Each triangle holds \\(180^\\circ\\).', math: 'S_8 = 6 \\times 180^\\circ' },
          { title: 'Finish', note: 'Total interior sum.', math: 'S_8 = 1080^\\circ' },
        ],
        answer: '\\(1080^\\circ\\)',
      },
      {
        levelTag: 'Level 2',
        prompt: 'Find the size of one interior angle of a regular decagon (\\(n = 10\\)).',
        steps: [
          { title: 'Find total sum', note: '\\((10 - 2) \\times 180^\\circ = 1440^\\circ\\).', math: 'S_{10} = 1440^\\circ' },
          { title: 'Divide by 10 equal angles', note: 'Regular polygons have equal angles.', math: '\\dfrac{1440^\\circ}{10} = 144^\\circ' },
          { title: 'Quick check via exterior', note: '\\(360^\\circ \\div 10 = 36^\\circ\\) and \\(180^\\circ - 36^\\circ = 144^\\circ\\).', math: '144^\\circ \\;\\checkmark' },
        ],
        answer: '\\(144^\\circ\\)',
      },
      {
        levelTag: 'Level 3',
        prompt: 'A regular polygon has interior angle \\(150^\\circ\\). How many sides does it have?',
        steps: [
          { title: 'Find exterior angle', note: 'Adjacent on straight line.', math: '\\text{ext } \\angle = 180^\\circ - 150^\\circ = 30^\\circ' },
          { title: 'Divide 360° by exterior angle', note: 'All exterior angles sum to \\(360^\\circ\\).', math: 'n = \\dfrac{360^\\circ}{30^\\circ}' },
          { title: 'Conclude', note: '12-sided dodecagon.', math: 'n = 12' },
        ],
        answer: '\\(12\\) sides',
      },
    ],
    guided: {
      prompt: 'Four angles of a pentagon are \\(100^\\circ, 110^\\circ, 115^\\circ, 95^\\circ\\). Find the fifth angle.',
      hint: 'A pentagon has interior sum \\((5 - 2) \\times 180^\\circ = 540^\\circ\\).',
      solution: '\\(540^\\circ - (100^\\circ + 110^\\circ + 115^\\circ + 95^\\circ) = 540^\\circ - 420^\\circ = 120^\\circ\\).',
    },
    independent: [
      { prompt: 'Find the interior angle sum of a heptagon (7 sides).', solution: '\\((7 - 2) \\times 180^\\circ = 900^\\circ\\).' },
      { prompt: 'Find each interior angle of a regular pentagon.', solution: '\\(540^\\circ \\div 5 = 108^\\circ\\).' },
      { prompt: 'How many sides has a polygon with interior angle sum \\(1800^\\circ\\)?', solution: '\\(n - 2 = 10 \\Rightarrow n = 12\\) sides.' },
    ],
    application: {
      prompt: 'Why do regular hexagons tile a honeycomb floor with no gaps, while regular pentagons leave gaps?',
      solution: 'Three hexagons meet cleanly: \\(3 \\times 120^\\circ = 360^\\circ\\). Pentagons have \\(108^\\circ\\) corners, and \\(108^\\circ\\) does not divide \\(360^\\circ\\) evenly.',
    },
  },
  {
    id: 'T3-2D-05',
    subtopicId: 't3-congruence',
    group: 'Congruence & similarity',
    skillCode: 'G9-GEOM-TRIANGLE-EXTERIOR',
    title: 'Congruent triangles (SSS · SAS · AAS · RHS)',
    goal: 'Prove two triangles are identical in size and shape using the four valid congruence cases.',
    hook: 'Why do SSS, SAS, AAS, and RHS guarantee congruent triangles, while AAA does NOT?',
    visualPrompt: 'Toggle valid congruence cases vs the AAA trap to inspect identical vs resized triangles.',
    visual: 'congruenceLab',
    teaching: {
      prerequisite: "Turning a tracing or flipping it does not change side lengths or angle sizes.",
      reasoning: "Congruence tests give enough information to reconstruct one size and shape. For SAS, two lengths and their included angle determine where the third side must go.",
      notation: "The symbol \\(\\equiv\\) means congruent. Vertex order specifies correspondence. SSS uses three sides, SAS an included angle, AAS or ASA two angles and a side, and RHS a right angle, hypotenuse and one leg.",
      conditions: "Use equal corresponding measurements. SAS needs the angle between the given sides. RHS specifically requires right triangles.",
      misconception: "AAA fixes shape but can allow different sizes. An angle outside a pair of given sides does not generally prove congruence.",
      check: {
        prompt: "Two triangles each have sides 4 cm and 7 cm with a 60° angle between them. What test applies, and why?",
        solution: "SAS. The two sides and the angle between them match, so the triangles are congruent."
      }
    },
    practicalActivity: {
      title: "Build two triangles from the same three lengths",
      scenario: "Use a ruler, compass and paper. You can also describe the two possible arc crossings and how they compare.",
      tasks: [
        "Draw AB, 7 cm long. Draw arcs 5 cm from A and 6 cm from B. Mark their crossing C above AB and join AC and BC.",
        "Find the arc crossing below AB and make the second triangle. Label corresponding sides before comparing them.",
        "Predict what happens if the two compass openings are 3 cm and 4 cm instead. Explain why."
      ],
      reasoning: [
        "The two triangles have matching lengths 7, 5 and 6 cm. SSS fixes their shape and size. One is the reflection of the other across AB.",
        "The 3 cm and 4 cm arcs touch at one point on AB because their radii add to 7 cm. The three points lie on one line and have no triangular area."
      ]
    },
    formulaCard: {
      title: 'Four congruence conditions (≡)',
      primaryFormula: '\\triangle ABC \\equiv \\triangle DEF \\quad (\\text{SSS, SAS, AAS/ASA, or RHS})',
      chips: [
        { label: 'SAS', tex: '\\text{Angle MUST sit between the 2 sides}' },
        { label: 'RHS', tex: '90^\\circ + \\text{Hypotenuse} + \\text{Side}' },
        { label: 'Invalid', tex: '\\text{AAA} \\;\\times \\quad \\text{SSA} \\;\\times' },
      ],
      alignedDerivation: '\\begin{aligned} 1.\\;& AB = DE && (\\text{given}) \\\\ 2.\\;& \\hat{B} = \\hat{E} && (\\text{given}) \\\\ 3.\\;& BC = EF && (\\text{given}) \\\\ \\therefore\\;& \\triangle ABC \\equiv \\triangle DEF && (\\text{SAS}) \\end{aligned}',
      trap: 'Vertex order MUST match! If \\(\\hat{A} = \\hat{F}\\), write \\(A\\) and \\(F\\) in the same position.',
    },
    examples: [
      {
        levelTag: 'Level 1',
        prompt: 'In \\(\\triangle ABC\\) and \\(\\triangle PQR\\), \\(AB = PQ = 5\\), \\(BC = QR = 7\\), and \\(AC = PR = 8\\). Write the congruence proof.',
        steps: [
          { title: 'List 3 matching pairs', note: 'All three pairs of sides are equal.', math: 'AB = PQ,\\; BC = QR,\\; AC = PR' },
          { title: 'Match vertex order', note: '\\(A \\leftrightarrow P,\\; B \\leftrightarrow Q,\\; C \\leftrightarrow R\\).', math: '\\triangle ABC \\equiv \\triangle PQR' },
          { title: 'State condition', note: 'Three sides equal.', math: '(\\text{SSS})' },
        ],
        answer: '\\(\\triangle ABC \\equiv \\triangle PQR\\) (SSS)',
      },
      {
        levelTag: 'Level 2',
        prompt: 'Segments \\(AB\\) and \\(CD\\) bisect each other at \\(O\\). Prove \\(\\triangle AOC \\equiv \\triangle BOD\\).',
        steps: [
          { title: 'Two side pairs from bisection', note: '\\(AO = BO\\) and \\(CO = DO\\).', math: 'AO = BO,\\quad CO = DO \\;(\\text{given})' },
          { title: 'Included angle at O', note: 'Vertically opposite angles sit between those sides.', math: '\\angle AOC = \\angle BOD \\;(\\text{vert opp } \\angle\\text{s})' },
          { title: 'Conclude', note: 'Side–Included Angle–Side.', math: '\\triangle AOC \\equiv \\triangle BOD \\;(\\text{SAS})' },
        ],
        answer: '\\(\\triangle AOC \\equiv \\triangle BOD\\) (SAS)',
      },
      {
        levelTag: 'Level 3',
        prompt: 'In \\(\\triangle ABD\\) and \\(\\triangle CBD\\), \\(\\angle ADB = \\angle CDB = 90^\\circ\\) and \\(AB = CB\\). Prove congruence.',
        steps: [
          { title: 'Right angles', note: 'Both triangles have a \\(90^\\circ\\) angle.', math: '\\angle ADB = \\angle CDB = 90^\\circ \\;(\\text{given})' },
          { title: 'Equal hypotenuses', note: 'Opposite the right angles.', math: 'AB = CB \\;(\\text{given})' },
          { title: 'Common side BD', note: 'Shared leg gives RHS.', math: 'BD = BD \\;(\\text{common}) \\Rightarrow \\triangle ABD \\equiv \\triangle CBD \\;(\\text{RHS})' },
        ],
        answer: '\\(\\triangle ABD \\equiv \\triangle CBD\\) (RHS)',
      },
    ],
    guided: {
      prompt: 'Two right-angled triangles have legs \\(6\\text{ cm}\\) and \\(8\\text{ cm}\\). Is the reason RHS or SAS?',
      hint: 'Do you know the hypotenuse, or the two legs around the \\(90^\\circ\\) included angle?',
      solution: 'SAS (two legs and the included \\(90^\\circ\\) angle—RHS specifically requires the hypotenuse!).',
    },
    independent: [
      { prompt: 'Why is AAA not a valid test for congruent triangles?', solution: 'Equal angles fix shape, not size—e.g. a small and large equilateral triangle both have \\(60^\\circ, 60^\\circ, 60^\\circ\\).' },
      { prompt: 'If \\(\\triangle KLM \\equiv \\triangle XYZ\\), which side equals \\(KM\\)?', solution: '\\(XZ\\) (1st and 3rd vertices match).' },
      { prompt: 'In \\(\\triangle ABC\\) and \\(\\triangle ADC\\), \\(AB = AD\\), \\(BC = DC\\), and \\(AC\\) is common. State the case.', solution: '\\(\\triangle ABC \\equiv \\triangle ADC\\) (SSS).' },
    ],
    application: {
      prompt: 'Bridge builders brace steel frames with triangles rather than rectangles. How does SSS congruence explain why triangles stay rigid?',
      solution: 'Once the three bar lengths are fixed, SSS guarantees only ONE unique triangle shape exists—the frame cannot deform without bending a steel bar.',
    },
  },
  {
    id: 'T3-2D-06',
    subtopicId: 't3-similarity',
    group: 'Congruence & similarity',
    skillCode: 'G9-GEOM-TRIANGLE-EXTERIOR',
    title: 'Similar triangles and side ratios',
    goal: 'Prove similarity (\\(\\parallel\\parallel\\parallel\\)) via AAA or proportional sides and compute unknown lengths.',
    hook: 'If two triangles share the exact same three angles, how do their side lengths relate?',
    visualPrompt: 'Slide scale factor k to resize △DEF and verify every side ratio stays equal to k.',
    visual: 'similarityScale',
    teaching: {
      prerequisite: "A map can shrink distances while keeping the same layout. Compare the scale using matching sides.",
      reasoning: "Uniform scale multiplies all sides by the same factor and preserves angles. Equal corresponding angles fix a shape, so the matching lengths differ by one scale factor.",
      notation: "The similar-triangle notation fixes the vertex correspondence. k is the dimensionless scale factor from ABC to DEF, with DE corresponding to AB.",
      conditions: "Compare matching sides in the same direction. Use a positive scale factor from one triangle to the other.",
      misconception: "Equal angles do not make lengths equal. Reversing only one ratio breaks the common scale factor.",
      check: {
        prompt: "If ABC is similar to DEF, AB=6 cm, DE=9 cm and BC=8 cm, find EF and explain.",
        solution: "EF is 12 cm. The scale from ABC to DEF is \\(9/6=1.5\\), and BC corresponds to EF."
      }
    },
    formulaCard: {
      title: 'Similar triangles (|||)',
      primaryFormula: '\\triangle ABC \\;|||\\; \\triangle DEF \\implies \\dfrac{DE}{AB} = \\dfrac{EF}{BC} = \\dfrac{DF}{AC} = k',
      chips: [
        { label: 'Angle test', tex: '\\text{AAA (2 equal } \\angle\\text{s} \\Rightarrow 3\\text{rd equal)}' },
        { label: 'Side test', tex: '\\text{All 3 side ratios equal}' },
        { label: 'Order', tex: '\\text{Match equal angles in order!}' },
      ],
      alignedDerivation: '\\begin{aligned} \\dfrac{x}{6} &= \\dfrac{15}{10} \\\\ x &= 6 \\times 1.5 = 9 \\end{aligned}',
      trap: 'Keep all numerator sides from the SAME triangle and all denominator sides from the OTHER triangle!',
    },
    examples: [
      {
        levelTag: 'Level 1',
        prompt: 'Given \\(\\triangle ABC \\;|||\\; \\triangle DEF\\) with \\(AB = 4\\), \\(DE = 12\\), and \\(BC = 5\\), find \\(EF\\).',
        steps: [
          { title: 'Find scale factor k', note: 'Ratio of matching sides \\(DE : AB\\).', math: 'k = \\dfrac{DE}{AB} = \\dfrac{12}{4} = 3' },
          { title: 'Set equal ratio', note: '\\(EF / BC = 3\\).', math: '\\dfrac{EF}{5} = 3' },
          { title: 'Solve', note: 'Multiply by 5.', math: 'EF = 15' },
        ],
        answer: '\\(EF = 15\\)',
      },
      {
        levelTag: 'Level 2',
        prompt: 'In \\(\\triangle ABC\\), \\(DE \\parallel BC\\) with \\(D\\) on \\(AB\\) and \\(E\\) on \\(AC\\). Prove \\(\\triangle ADE \\;|||\\; \\triangle ABC\\).',
        steps: [
          { title: 'Common angle A', note: 'Shared by both triangles.', math: '\\hat{A} = \\hat{A} \\;(\\text{common})' },
          { title: 'Corresponding angles', note: 'Because \\(DE \\parallel BC\\).', math: '\\angle ADE = \\hat{B} \\;(\\text{corr } \\angle\\text{s};\\; DE \\parallel BC)' },
          { title: 'Third angle & conclude', note: 'Remaining angles are automatically equal.', math: '\\triangle ADE \\;|||\\; \\triangle ABC \\;(\\text{AAA})' },
        ],
        answer: '\\(\\triangle ADE \\;|||\\; \\triangle ABC\\) (AAA)',
      },
      {
        levelTag: 'Level 3',
        prompt: 'Using \\(\\triangle ADE \\;|||\\; \\triangle ABC\\) with \\(AD = 6\\), \\(DB = 3\\), and \\(DE = 8\\), find \\(BC\\).',
        steps: [
          { title: 'Find FULL side AB', note: 'Do not use \\(DB = 3\\) alone!', math: 'AB = AD + DB = 6 + 3 = 9' },
          { title: 'Write matching ratio', note: '\\(BC / DE = AB / AD\\).', math: '\\dfrac{BC}{8} = \\dfrac{9}{6} = \\dfrac{3}{2}' },
          { title: 'Solve', note: '\\(BC = 8 \\times 1.5\\).', math: 'BC = 12' },
        ],
        answer: '\\(BC = 12\\)',
      },
    ],
    guided: {
      prompt: 'Triangles have sides \\(3, 4, 5\\) and \\(7.5, 10, x\\) and are similar. Find \\(x\\).',
      hint: 'Find \\(k = 7.5 \\div 3 = 10 \\div 4\\), then multiply \\(5\\) by \\(k\\).',
      solution: '\\(k = 2.5\\), so \\(x = 5 \\times 2.5 = 12.5\\).',
    },
    independent: [
      { prompt: 'Are triangles with sides \\(4, 6, 8\\) and \\(6, 9, 12\\) similar?', solution: 'Yes: \\(6/4 = 9/6 = 12/8 = 1.5\\) (sides in proportion).' },
      { prompt: 'If \\(\\triangle PQR \\;|||\\; \\triangle XYZ\\), \\(PQ = 8\\), \\(XY = 2\\), and \\(PR = 12\\), find \\(XZ\\).', solution: '\\(k = 2/8 = 1/4\\), so \\(XZ = 12 \\times 1/4 = 3\\).' },
      { prompt: 'Are all squares similar? Explain briefly.', solution: 'Yes: all angles are \\(90^\\circ\\) and all four sides scale by the same factor \\(k\\).' },
    ],
    application: {
      prompt: 'A \\(1.6\\text{ m}\\) learner casts a \\(2.4\\text{ m}\\) shadow while a nearby tree casts a \\(9\\text{ m}\\) shadow. Find the tree’s height.',
      solution: 'Sun rays form similar right triangles: \\(\\dfrac{h}{1.6} = \\dfrac{9}{2.4} = 3.75 \\Rightarrow h = 6\\text{ m}\\).',
    },
  },
  {
    id: 'T3-2D-07',
    subtopicId: 't3-missing-measures',
    group: 'Congruence & similarity',
    skillCode: 'G9-GEOM-TRIANGLE-EXTERIOR',
    title: 'Solving unknown sides & angles with reasons',
    goal: 'Combine triangle, quadrilateral, congruence, and similarity theorems in formal Statement | Reason proofs.',
    hook: 'When a geometry rider mixes parallel lines, isosceles triangles, and congruence, where should you start?',
    visualPrompt: 'Step through a combined geometry rider on the interactive board.',
    visual: 'shapesProof',
    teaching: {
      prerequisite: "Use a diagram to separate facts that are given from measurements that need proof.",
      reasoning: "Match triangles by a congruence or similarity test. Once their relationship is justified, their matching sides are equal or have proportional lengths. This lets a result from one part of the figure unlock another.",
      notation: "The proof outline records givens, the justified relationship and the deduction. Corresponding vertices have the same position in the ordered triangle names.",
      conditions: "A side equality requires congruence or another valid reason. Similarity alone supplies ratios. Measurements from a sketch do not supply evidence.",
      misconception: "Assuming the target equality to prove congruence would be circular. First establish a test from independent facts.",
      check: {
        prompt: "Similar triangles have corresponding sides 4 cm and 10 cm. A second side of the smaller triangle is 6 cm. Find its corresponding side and state a reason.",
        solution: "15 cm. The common scale factor is \\(10/4=2.5\\), so the matching side is \\(6(2.5)\\)."
      }
    },
    practicalActivity: {
      title: "Check whether a ramp fits",
      scenario: "A stage platform is 1.2 m high. A straight ramp starts on level ground 3.5 m horizontally from the platform. You have a board 3.6 m long.",
      tasks: [
        "Sketch a right triangle. Label the perpendicular lengths and identify which side the board must cover.",
        "Work out how long a board must be to span the two points. Decide whether 3.6 m is enough.",
        "Explain why adding the two perpendicular distances does not give the board length."
      ],
      reasoning: [
        "The height and horizontal run are the legs. The board is the hypotenuse because it is opposite the right angle.",
        "The squared length is 1.44 + 12.25 = 13.69 square metres. Its positive square root is 3.7 m, so the available board is 0.1 m too short.",
        "Adding 1.2 m and 3.5 m measures a two-segment path. The board follows the straight diagonal."
      ]
    },
    formulaCard: {
      title: 'Geometry rider toolkit',
      primaryFormula: '\\text{Mark givens} \\rightarrow \\text{Find } \\equiv \\text{ or } ||| \\rightarrow \\text{Deduce equal } \\angle\\text{s or sides}',
      chips: [
        { label: 'Step 1', tex: '\\text{Mark } \\parallel,\\; =,\\; 90^\\circ \\text{ on figure}' },
        { label: 'Step 2', tex: '\\text{Prove } \\triangle_1 \\equiv \\triangle_2 \\text{ or } |||' },
        { label: 'Step 3', tex: '\\text{Read off target with reason}' },
      ],
      alignedDerivation: '\\begin{aligned} \\triangle ABE &\\equiv \\triangle CDE && (\\text{AAS}) \\\\ \\therefore BE &= DE && (\\equiv \\triangle\\text{s}) \\end{aligned}',
      trap: 'Never use what you are asked to PROVE as a given step inside your own proof!',
    },
    examples: [
      {
        levelTag: 'Level 1',
        prompt: 'In parallelogram \\(ABCD\\), prove \\(\\triangle ABD \\equiv \\triangle CDB\\).',
        steps: [
          { title: 'Opposite sides equal', note: '\\(AB = CD\\) and \\(AD = CB\\).', math: 'AB = CD,\\; AD = CB \\;(\\text{opp sides of parm})' },
          { title: 'Shared diagonal', note: '\\(BD\\) lies in both triangles.', math: 'BD = DB \\;(\\text{common})' },
          { title: 'Conclude', note: 'SSS congruence.', math: '\\triangle ABD \\equiv \\triangle CDB \\;(\\text{SSS})' },
        ],
        answer: '\\(\\triangle ABD \\equiv \\triangle CDB\\) (SSS)',
      },
      {
        levelTag: 'Level 2',
        prompt: 'Given \\(AB \\parallel CD\\), \\(AB = CD\\), and \\(AD\\) intersects \\(BC\\) at \\(E\\). Prove \\(AE = DE\\).',
        steps: [
          { title: 'Alternate angles', note: 'Use \\(AB \\parallel CD\\).', math: '\\hat{A} = \\hat{D},\\; \\hat{B} = \\hat{C} \\;(\\text{alt } \\angle\\text{s};\\; AB \\parallel CD)' },
          { title: 'Prove congruence', note: 'With \\(AB = CD\\) given.', math: '\\triangle ABE \\equiv \\triangle DCE \\;(\\text{ASA})' },
          { title: 'Deduce target side', note: 'Matching sides of congruent triangles.', math: 'AE = DE \\;(\\equiv \\triangle\\text{s})' },
        ],
        answer: '\\(AE = DE\\) (\\(\\equiv \\triangle\\)s)',
      },
      {
        levelTag: 'Level 3',
        prompt: 'In \\(\\triangle PQR\\), \\(ST \\parallel QR\\), \\(PS = 4\\), \\(SQ = 6\\), and \\(PT = 5\\). Find \\(TR\\).',
        steps: [
          { title: 'Similarity', note: '\\(\\triangle PST \\;|||\\; \\triangle PQR\\) (AAA via \\(ST \\parallel QR\\)).', math: '\\dfrac{PQ}{PS} = \\dfrac{PR}{PT}' },
          { title: 'Substitute PQ = 10', note: '\\(PQ = 4 + 6 = 10\\).', math: '\\dfrac{10}{4} = \\dfrac{PR}{5} \\Rightarrow PR = 12.5' },
          { title: 'Subtract PT', note: '\\(TR = PR - PT\\).', math: 'TR = 12.5 - 5 = 7.5' },
        ],
        answer: '\\(TR = 7.5\\)',
      },
    ],
    guided: {
      prompt: 'In kite \\(ABCD\\), \\(AB = AD\\) and \\(CB = CD\\). Prove \\(\\hat{B} = \\hat{D}\\).',
      hint: 'Join diagonal \\(AC\\) and prove \\(\\triangle ABC \\equiv \\triangle ADC\\) by SSS.',
      solution: '\\(AB = AD\\), \\(CB = CD\\) (given), \\(AC\\) common \\(\\Rightarrow \\triangle ABC \\equiv \\triangle ADC\\) (SSS) \\(\\Rightarrow \\hat{B} = \\hat{D}\\) (\\(\\equiv \\triangle\\)s).',
    },
    independent: [
      { prompt: 'In isosceles \\(\\triangle ABC\\) (\\(AB = AC\\)), \\(M\\) is the midpoint of \\(BC\\). Prove \\(\\triangle ABM \\equiv \\triangle ACM\\).', solution: '\\(AB = AC\\), \\(BM = CM\\), \\(AM\\) common (SSS).' },
      { prompt: 'From the previous proof, deduce why \\(AM \\perp BC\\).', solution: '\\(\\angle AMB = \\angle AMC\\) (\\(\\equiv \\triangle\\)s) and they sum to \\(180^\\circ\\) (\\(\\angle\\)s on str line), so each is \\(90^\\circ\\).' },
      { prompt: 'In \\(\\triangle ABC \\;|||\\; \\triangle PQR\\), \\(\\hat{A} = 42^\\circ\\) and \\(\\hat{Q} = 68^\\circ\\). Find \\(\\hat{C}\\).', solution: '\\(\\hat{B} = \\hat{Q} = 68^\\circ\\), so \\(\\hat{C} = 180^\\circ - 110^\\circ = 70^\\circ\\).' },
    ],
    application: {
      prompt: 'To measure river width \\(AB\\) without crossing, a surveyor builds right-angled \\(\\triangle CDE \\;|||\\; \\triangle CBA\\) on the bank with \\(CB = 12\\text{ m}\\), \\(CD = 4\\text{ m}\\), and \\(DE = 7\\text{ m}\\). Find \\(AB\\).',
      solution: '\\(\\dfrac{AB}{DE} = \\dfrac{CB}{CD} \\Rightarrow \\dfrac{AB}{7} = \\dfrac{12}{4} = 3 \\Rightarrow AB = 21\\text{ m}\\).',
    },
  },
];

export const AREA_PERIMETER_SECTIONS: readonly FormulaPathwaySection<AreaPerimeterVisualKind>[] = [
  {
    id: 'T3-AP-01',
    subtopicId: 't3-area-units',
    group: 'Measurement & units',
    skillCode: 'G9-MEAS-POLYGON-CIRCLE-SCALE',
    title: 'SI lengths and square area units',
    goal: 'Convert between mm, cm, m, and km for length and square the factor for area units.',
    hook: 'Why does \\(1\\text{ m}^2\\) hold \\(10\\,000\\text{ cm}^2\\) instead of just \\(100\\text{ cm}^2\\)?',
    visualPrompt: 'Slide the subdivision factor to see why area squares the length conversion factor.',
    visual: 'siUnitSquares',
    teaching: {
      prerequisite: "A length counts intervals along one direction. An area counts small squares in rows and columns.",
      reasoning: "One metre square has 100 rows with 100 centimetre squares in each row. The length conversion applies along both dimensions, giving a factor of 10 000 for area.",
      notation: "m and cm measure length. \\(\\mathrm{m}^2\\) and \\(\\mathrm{cm}^2\\) measure square units. The exponent 2 signals two dimensions.",
      conditions: "Use one length unit when multiplying dimensions. Reverse a conversion by dividing by its factor.",
      misconception: "Multiplying by 100 converts metres to centimetres but does not convert square metres to square centimetres.",
      check: {
        prompt: "A panel covers 0.25 m². Convert to cm² and explain why 25 cm² is too small.",
        solution: "\\(0.25(10\\,000)=2\\,500\\) cm². Each square metre contains 100 by 100 centimetre squares."
      }
    },
    formulaCard: {
      title: 'Length vs Area unit conversions',
      primaryFormula: '1\\text{ m} = 100\\text{ cm} \\implies 1\\text{ m}^2 = 100^2\\text{ cm}^2 = 10\\,000\\text{ cm}^2',
      chips: [
        { label: 'mm² ↔ cm²', tex: '1\\text{ cm}^2 = 10^2 = 100\\text{ mm}^2' },
        { label: 'cm² ↔ m²', tex: '1\\text{ m}^2 = 100^2 = 10\\,000\\text{ cm}^2' },
        { label: 'm² ↔ km²', tex: '1\\text{ km}^2 = 1000^2 = 10^6\\text{ m}^2' },
      ],
      alignedDerivation: '\\begin{aligned} 3.5\\text{ m}^2 &= 3.5 \\times 10\\,000\\text{ cm}^2 = 35\\,000\\text{ cm}^2 \\\\ 450\\text{ mm}^2 &= 450 \\div 100\\text{ cm}^2 = 4.5\\text{ cm}^2 \\end{aligned}',
      trap: 'Never convert \\(\\text{m}^2\\) to \\(\\text{cm}^2\\) by multiplying by \\(100\\)—BOTH length and width convert, so multiply by \\(100^2 = 10\\,000\\)!',
    },
    examples: [
      {
        levelTag: 'Level 1',
        prompt: 'Convert \\(2.4\\text{ m}^2\\) to \\(\\text{cm}^2\\).',
        steps: [
          { title: 'Recall factor', note: '\\(1\\text{ m}^2 = 10\\,000\\text{ cm}^2\\).', math: '100^2 = 10\\,000' },
          { title: 'Multiply', note: 'Larger unit to smaller unit multiplies.', math: '2.4 \\times 10\\,000' },
          { title: 'Finish', note: 'State unit clearly.', math: '24\\,000\\text{ cm}^2' },
        ],
        answer: '\\(24\\,000\\text{ cm}^2\\)',
      },
      {
        levelTag: 'Level 2',
        prompt: 'Convert \\(85\\,000\\text{ cm}^2\\) to \\(\\text{m}^2\\).',
        steps: [
          { title: 'Choose operation', note: 'Smaller unit to larger unit divides.', math: '\\div 10\\,000' },
          { title: 'Compute', note: 'Shift decimal four places left.', math: '85\\,000 \\div 10\\,000' },
          { title: 'Result', note: 'Exact square metres.', math: '8.5\\text{ m}^2' },
        ],
        answer: '\\(8.5\\text{ m}^2\\)',
      },
      {
        levelTag: 'Level 3',
        prompt: 'A rectangular wall is \\(3.2\\text{ m}\\) by \\(250\\text{ cm}\\). Find its area in \\(\\text{m}^2\\).',
        steps: [
          { title: 'Match linear units FIRST', note: '\\(250\\text{ cm} = 2.5\\text{ m}\\).', math: '250 \\div 100 = 2.5\\text{ m}' },
          { title: 'Multiply length × width', note: 'Both in metres now.', math: 'A = 3.2 \\times 2.5' },
          { title: 'Conclude', note: 'Clean answer in \\(\\text{m}^2\\).', math: 'A = 8\\text{ m}^2' },
        ],
        answer: '\\(8\\text{ m}^2\\)',
      },
    ],
    guided: {
      prompt: 'Convert \\(6.2\\text{ cm}^2\\) to \\(\\text{mm}^2\\).',
      hint: '\\(1\\text{ cm} = 10\\text{ mm}\\), so \\(1\\text{ cm}^2 = 10^2\\text{ mm}^2\\).',
      solution: '\\(6.2 \\times 100 = 620\\text{ mm}^2\\).',
    },
    independent: [
      { prompt: 'Convert \\(0.75\\text{ m}^2\\) to \\(\\text{cm}^2\\).', solution: '\\(0.75 \\times 10\\,000 = 7\\,500\\text{ cm}^2\\).' },
      { prompt: 'Convert \\(1\\,250\\text{ mm}^2\\) to \\(\\text{cm}^2\\).', solution: '\\(1\\,250 \\div 100 = 12.5\\text{ cm}^2\\).' },
      { prompt: 'How many \\(25\\text{ cm} \\times 25\\text{ cm}\\) floor tiles cover a \\(5\\text{ m}^2\\) bathroom?', solution: 'Tile area \\(= 625\\text{ cm}^2\\); floor \\(= 50\\,000\\text{ cm}^2\\); \\(50\\,000 \\div 625 = 80\\) tiles.' },
    ],
    application: {
      prompt: 'A school sports field is \\(120\\text{ m}\\) by \\(75\\text{ m}\\). Express its area in hectares (\\(1\\text{ ha} = 10\\,000\\text{ m}^2\\)).',
      solution: '\\(A = 120 \\times 75 = 9\\,000\\text{ m}^2 = 9\\,000 \\div 10\\,000 = 0.9\\text{ ha}\\).',
    },
  },
  {
    id: 'T3-AP-02',
    subtopicId: 't3-polygons',
    group: 'Polygons & circles',
    skillCode: 'G9-MEAS-POLYGON-CIRCLE-SCALE',
    title: 'Perimeter and area of polygons',
    goal: 'Calculate perimeter and area of triangles, parallelograms, trapezia, kites, and composite shapes.',
    hook: 'Why does a parallelogram’s area use PERPENDICULAR height \\(h\\) instead of the slanted side?',
    visualPrompt: 'Switch between triangle, parallelogram, and trapezium and drag the apex to see area depend only on perpendicular height.',
    visual: 'polygonAreaLab',
    teaching: {
      prerequisite: "A rectangle covers b rows or columns in one direction and h units in the perpendicular direction.",
      reasoning: "Slide the triangular end of a parallelogram to the other end to form a rectangle with the same area. Two matching triangles form a parallelogram. Two matching trapeziums form a parallelogram with base \\(a+b\\).",
      notation: "A is area, b is a chosen base, h is perpendicular height, and a and b in the trapezium formula are its parallel sides.",
      conditions: "Use the same length unit for all dimensions and square units for area. Perimeter adds only the boundary edges.",
      misconception: "A sloping side is not the height unless it is perpendicular to the base. Shared interior edges are excluded from an outer perimeter.",
      check: {
        prompt: "A trapezium has parallel sides 6 cm and 10 cm and height 4 cm. Find the area and explain the factor of one-half.",
        solution: "32 cm². Two copies fit into a parallelogram of base 16 cm and height 4 cm, so one copy occupies half."
      }
    },
    formulaCard: {
      title: 'Core polygon area formulae',
      primaryFormula: 'A_{\\triangle} = \\tfrac{1}{2}bh \\qquad A_{\\text{parm}} = bh \\qquad A_{\\text{trap}} = \\tfrac{1}{2}(a + b)h',
      chips: [
        { label: 'Kite / Rhombus', tex: 'A = \\tfrac{1}{2} d_1 d_2' },
        { label: 'Height rule', tex: 'h \\perp b \\text{ (always 90°!)}' },
        { label: 'Perimeter', tex: '\\text{Outer boundary ONLY}' },
      ],
      alignedDerivation: '\\begin{aligned} A_{\\text{trap}} &= \\dfrac{1}{2}(a + b)h \\\\ &= \\dfrac{1}{2}(7 + 13)(6) = 60\\text{ cm}^2 \\end{aligned}',
      trap: 'Never use a slanted edge as height \\(h\\) in area—and never include interior cutting lines in perimeter!',
    },
    examples: [
      {
        levelTag: 'Level 1',
        prompt: 'Find the area of a triangle with base \\(14\\text{ cm}\\) and perpendicular height \\(9\\text{ cm}\\).',
        steps: [
          { title: 'Write formula', note: 'Half base times perpendicular height.', math: 'A = \\dfrac{1}{2}bh' },
          { title: 'Substitute', note: '\\(b = 14,\\; h = 9\\).', math: 'A = \\dfrac{1}{2}(14)(9)' },
          { title: 'Evaluate', note: '\\(7 \\times 9 = 63\\).', math: 'A = 63\\text{ cm}^2' },
        ],
        answer: '\\(63\\text{ cm}^2\\)',
      },
      {
        levelTag: 'Level 2',
        prompt: 'Find the area of a trapezium with parallel sides \\(8\\text{ m}\\) and \\(14\\text{ m}\\) and height \\(5\\text{ m}\\).',
        steps: [
          { title: 'Write formula', note: 'Average of parallel sides × height.', math: 'A = \\dfrac{1}{2}(a + b)h' },
          { title: 'Add parallel sides first', note: '\\(8 + 14 = 22\\).', math: 'A = \\dfrac{1}{2}(22)(5)' },
          { title: 'Multiply', note: '\\(11 \\times 5 = 55\\).', math: 'A = 55\\text{ m}^2' },
        ],
        answer: '\\(55\\text{ m}^2\\)',
      },
      {
        levelTag: 'Level 3',
        prompt: 'A kite has area \\(54\\text{ cm}^2\\) and one diagonal \\(d_1 = 9\\text{ cm}\\). Find the other diagonal \\(d_2\\).',
        steps: [
          { title: 'Use kite formula', note: '\\(A = \\frac{1}{2}d_1 d_2\\).', math: '54 = \\dfrac{1}{2}(9)d_2' },
          { title: 'Multiply by 2', note: 'Clear fraction.', math: '108 = 9d_2' },
          { title: 'Divide by 9', note: 'Check: \\(\\frac{1}{2}(9)(12) = 54\\).', math: 'd_2 = 12\\text{ cm}' },
        ],
        answer: '\\(12\\text{ cm}\\)',
      },
    ],
    guided: {
      prompt: 'A parallelogram has sides \\(10\\text{ cm}\\) and \\(6\\text{ cm}\\), and perpendicular height \\(5\\text{ cm}\\) onto the \\(10\\text{ cm}\\) base. Find perimeter AND area.',
      hint: 'Perimeter uses BOTH outer sides; area uses ONLY base \\(10\\) and height \\(5\\).',
      solution: 'Perimeter \\(= 2(10 + 6) = 32\\text{ cm}\\); Area \\(= 10 \\times 5 = 50\\text{ cm}^2\\).',
    },
    independent: [
      { prompt: 'Find the area of a rhombus with diagonals \\(10\\text{ cm}\\) and \\(16\\text{ cm}\\).', solution: '\\(A = \\frac{1}{2}(10)(16) = 80\\text{ cm}^2\\).' },
      { prompt: 'A triangle has area \\(42\\text{ m}^2\\) and base \\(12\\text{ m}\\). Find its height.', solution: '\\(42 = 6h \\Rightarrow h = 7\\text{ m}\\).' },
      { prompt: 'An L-shape is a \\(10\\text{ m} \\times 8\\text{ m}\\) rectangle minus a \\(4\\text{ m} \\times 3\\text{ m}\\) corner. Find its area.', solution: '\\(80 - 12 = 68\\text{ m}^2\\).' },
    ],
    application: {
      prompt: 'A paving block is a trapezium with parallel sides \\(24\\text{ cm}\\) and \\(16\\text{ cm}\\) and height \\(10\\text{ cm}\\). How many blocks cover \\(4\\text{ m}^2\\)?',
      solution: 'Block area \\(= \\frac{1}{2}(40)(10) = 200\\text{ cm}^2\\); \\(4\\text{ m}^2 = 40\\,000\\text{ cm}^2\\); \\(40\\,000 \\div 200 = 200\\) blocks.',
    },
  },
  {
    id: 'T3-AP-03',
    subtopicId: 't3-circles',
    group: 'Polygons & circles',
    skillCode: 'G9-MEAS-POLYGON-CIRCLE-SCALE',
    title: 'Circumference and area of circles',
    goal: 'Distinguish radius and diameter and apply \\(C = 2\\pi r\\) and \\(A = \\pi r^2\\) accurately.',
    hook: 'How do you keep \\(2\\pi r\\) (circumference) and \\(\\pi r^2\\) (area) from EVER getting mixed up?',
    visualPrompt: 'Drag the handle on the circle edge to change radius r and compare diameter, circumference, and area live.',
    visual: 'circleLab',
    teaching: {
      prerequisite: "Walk once around a circle to imagine its circumference. The area covers the inside.",
      reasoning: "The circumference is always \\(\\pi\\) times the diameter. Cutting the circle into many narrow sectors and alternating them gives a shape close to a rectangle of height r and length half the circumference, so the area approaches \\(\\pi r^2\\).",
      notation: "r is radius, d is diameter, C is circumference, A is area, and \\(\\pi\\) is the ratio of circumference to diameter.",
      conditions: "Use consistent length units. C is in length units and A in square units. Keep \\(\\pi\\) until the final rounding step.",
      misconception: "A diameter is twice the radius. Substituting d into \\(\\pi r^2\\) would make the result four times too large.",
      check: {
        prompt: "A circular sign has diameter 20 cm. Give the exact perimeter and area with units.",
        solution: "\\(C=20\\pi\\) cm and \\(A=100\\pi\\) cm², because the radius is 10 cm."
      }
    },
    formulaCard: {
      title: 'Circle measurement formulae',
      primaryFormula: 'd = 2r \\qquad C = 2\\pi r = \\pi d \\qquad A = \\pi r^2',
      chips: [
        { label: 'Units check', tex: 'r \\text{ (linear)} \\rightarrow C \\text{ (cm)}' },
        { label: 'Squared check', tex: 'r^2 \\text{ (square)} \\rightarrow A \\text{ (cm}^2\\text{)}' },
        { label: 'Semicircle', tex: 'P = \\pi r + 2r' },
      ],
      alignedDerivation: '\\begin{aligned} d = 14\\text{ cm} &\\Rightarrow r = 7\\text{ cm} \\\\ C &= 2\\pi(7) = 14\\pi \\approx 43.98\\text{ cm} \\\\ A &= \\pi(7)^2 = 49\\pi \\approx 153.94\\text{ cm}^2 \\end{aligned}',
      trap: 'If a problem gives DIAMETER \\(d\\), halve it to get \\(r\\) BEFORE squaring in \\(A = \\pi r^2\\)!',
    },
    examples: [
      {
        levelTag: 'Level 1',
        prompt: 'Find the circumference and area of a circle of radius \\(5\\text{ cm}\\) (leave in terms of \\(\\pi\\) and to 2 d.p.).',
        steps: [
          { title: 'Circumference', note: '\\(C = 2\\pi(5)\\).', math: 'C = 10\\pi \\approx 31.42\\text{ cm}' },
          { title: 'Area', note: '\\(A = \\pi(5)^2\\).', math: 'A = 25\\pi \\approx 78.54\\text{ cm}^2' },
          { title: 'Unit check', note: 'cm for boundary, \\(\\text{cm}^2\\) for surface.', math: '31.42\\text{ cm};\\quad 78.54\\text{ cm}^2' },
        ],
        answer: '\\(C \\approx 31.42\\text{ cm}\\); \\(A \\approx 78.54\\text{ cm}^2\\).',
      },
      {
        levelTag: 'Level 2',
        prompt: 'Find the perimeter of a semicircle of diameter \\(12\\text{ m}\\) (use \\(\\pi \\approx 3.14\\)).',
        steps: [
          { title: 'Find radius', note: '\\(r = 12 \\div 2 = 6\\text{ m}\\).', math: 'r = 6\\text{ m}' },
          { title: 'Curved arc', note: 'Half a full circumference \\(= \\pi r\\).', math: '\\text{Arc} = 3.14 \\times 6 = 18.84\\text{ m}' },
          { title: 'Add straight diameter!', note: 'A closed semicircle includes its flat base.', math: 'P = 18.84 + 12 = 30.84\\text{ m}' },
        ],
        answer: '\\(30.84\\text{ m}\\)',
      },
      {
        levelTag: 'Level 3',
        prompt: 'A circular pond has area \\(78.5\\text{ m}^2\\). Using \\(\\pi \\approx 3.14\\), find its radius.',
        steps: [
          { title: 'Substitute into area formula', note: '\\(3.14r^2 = 78.5\\).', math: 'r^2 = \\dfrac{78.5}{3.14} = 25' },
          { title: 'Take positive square root', note: 'Radius must be positive.', math: 'r = \\sqrt{25} = 5\\text{ m}' },
          { title: 'Verify', note: '\\(3.14 \\times 5^2 = 78.5\\).', math: 'r = 5\\text{ m} \\;\\checkmark' },
        ],
        answer: '\\(r = 5\\text{ m}\\)',
      },
    ],
    guided: {
      prompt: 'Find the area of a pizza with diameter \\(30\\text{ cm}\\) (use \\(\\pi \\approx 3.14\\)).',
      hint: 'Halve \\(30\\) first so \\(r = 15\\text{ cm}\\).',
      solution: '\\(A = 3.14 \\times 15^2 = 3.14 \\times 225 = 706.5\\text{ cm}^2\\).',
    },
    independent: [
      { prompt: 'Find the circumference of a wheel with diameter \\(70\\text{ cm}\\) (use \\(\\pi \\approx \\frac{22}{7}\\)).', solution: '\\(C = \\frac{22}{7} \\times 70 = 220\\text{ cm}\\).' },
      { prompt: 'Find the area of a quarter-circle of radius \\(8\\text{ cm}\\) in terms of \\(\\pi\\).', solution: '\\(\\frac{1}{4}\\pi(8)^2 = 16\\pi\\text{ cm}^2\\).' },
      { prompt: 'Find the ring area between circles of radii \\(6\\text{ m}\\) and \\(4\\text{ m}\\) in terms of \\(\\pi\\).', solution: '\\(\\pi(6^2 - 4^2) = 20\\pi\\text{ m}^2\\).' },
    ],
    application: {
      prompt: 'How many full rotations does a bicycle wheel of diameter \\(0.7\\text{ m}\\) make over \\(220\\text{ m}\\) (use \\(\\pi \\approx \\frac{22}{7}\\))?',
      solution: 'One turn \\(= \\frac{22}{7}(0.7) = 2.2\\text{ m}\\); turns \\(= 220 \\div 2.2 = 100\\) full rotations.',
    },
  },
  {
    id: 'T3-AP-04',
    subtopicId: 't3-scaling-area',
    group: 'Scaling dimensions',
    skillCode: 'G9-MEAS-POLYGON-CIRCLE-SCALE',
    title: 'Changing dimensions: perimeter vs area',
    goal: 'Predict how scaling one or both dimensions by \\(k\\) transforms perimeter and area.',
    hook: 'If you double BOTH length and width of a poster, why do you need FOUR times the paper, not twice?',
    visualPrompt: 'Slide scale factor k to see perimeter grow by k while area grows by k².',
    visual: 'dimensionScaling',
    teaching: {
      prerequisite: "Doubling the sides of a square forms two rows and two columns of copies of the original square.",
      reasoning: "Uniform scaling multiplies every edge length by k, so every boundary segment scales by k. Area multiplies two lengths, so the factor is \\(k^2\\).",
      notation: "k is the positive, unitless linear scale factor. P is perimeter in length units, and A is area in square units.",
      conditions: "Use \\(k^2\\) only for uniform, similar scaling. If just one side of a rectangle changes, calculate from the new dimensions.",
      misconception: "Doubling just one dimension doubles a rectangle's area. Doubling both dimensions quadruples it.",
      check: {
        prompt: "A \\(3\\text{ m}\\) by \\(5\\text{ m}\\) mat is enlarged uniformly by factor 2. Compare its perimeter and area.",
        solution: "Perimeter changes from 16 m to 32 m. Area changes from 15 m² to 60 m². The factors are 2 and 4."
      }
    },
    formulaCard: {
      title: '2D scaling laws',
      primaryFormula: 'P_{\\text{new}} = k \\cdot P \\qquad A_{\\text{new}} = k^2 \\cdot A',
      chips: [
        { label: 'One side ×k', tex: 'A_{\\text{new}} = k \\cdot A' },
        { label: 'Both sides ×2', tex: 'P \\times 2,\\quad A \\times 4' },
        { label: 'Both sides ×3', tex: 'P \\times 3,\\quad A \\times 9' },
      ],
      alignedDerivation: '\\begin{aligned} A_{\\text{orig}} &= l \\times w \\\\ A_{\\text{new}} &= (kl)(kw) = k^2(lw) = k^2 A_{\\text{orig}} \\end{aligned}',
      trap: 'Scaling BOTH dimensions multiplies area by \\(k^2\\)—never confuse doubling one side (\\(\\times 2\\)) with doubling both (\\(\\times 4\\))!',
    },
    examples: [
      {
        levelTag: 'Level 1',
        prompt: 'A \\(3\\text{ m} \\times 2\\text{ m}\\) garden has both dimensions doubled. Compare old and new perimeter and area.',
        steps: [
          { title: 'Original values', note: '\\(P = 10\\text{ m}\\), \\(A = 6\\text{ m}^2\\).', math: 'P = 10,\\; A = 6' },
          { title: 'Doubled (6 m × 4 m)', note: '\\(P_{\\text{new}} = 20\\text{ m}\\), \\(A_{\\text{new}} = 24\\text{ m}^2\\).', math: 'P_{\\text{new}} = 20,\\; A_{\\text{new}} = 24' },
          { title: 'Compare ratios', note: '\\(P\\) doubled (\\(\\times 2\\)); \\(A\\) quadrupled (\\(\\times 4\\)).', math: '20 = 2(10),\\quad 24 = 2^2(6)' },
        ],
        answer: 'Perimeter \\(\\times 2\\) (\\(20\\text{ m}\\)); Area \\(\\times 4\\) (\\(24\\text{ m}^2\\)).',
      },
      {
        levelTag: 'Level 2',
        prompt: 'A circle’s radius is tripled from \\(r\\) to \\(3r\\). By what factor do circumference and area change?',
        steps: [
          { title: 'New circumference', note: '\\(C_{\\text{new}} = 2\\pi(3r) = 3(2\\pi r)\\).', math: 'C_{\\text{new}} = 3C' },
          { title: 'New area', note: '\\(A_{\\text{new}} = \\pi(3r)^2 = 9\\pi r^2\\).', math: 'A_{\\text{new}} = 9A' },
          { title: 'General rule', note: 'Matches \\(k\\) and \\(k^2\\).', math: 'C \\times 3,\\quad A \\times 9' },
        ],
        answer: 'Circumference \\(\\times 3\\); Area \\(\\times 9\\).',
      },
      {
        levelTag: 'Level 3',
        prompt: 'A blueprint scales a hall down by \\(k = \\frac{1}{50}\\). If the hall floor is \\(250\\text{ m}^2\\), find the drawing area in \\(\\text{cm}^2\\).',
        steps: [
          { title: 'Area scale factor', note: '\\(k^2 = (1/50)^2 = 1/2500\\).', math: 'A_{\\text{plan}} = \\dfrac{250}{2500} = 0.1\\text{ m}^2' },
          { title: 'Convert to cm²', note: 'Multiply by \\(10\\,000\\).', math: '0.1 \\times 10\\,000 = 1\\,000\\text{ cm}^2' },
          { title: 'Conclude', note: 'Realistic sheet size.', math: '1\\,000\\text{ cm}^2' },
        ],
        answer: '\\(1\\,000\\text{ cm}^2\\)',
      },
    ],
    guided: {
      prompt: 'A triangle’s base is doubled while its height stays the same. What happens to its area?',
      hint: 'Only ONE dimension changes: \\(\\frac{1}{2}(2b)h\\).',
      solution: 'Area doubles (\\(\\times 2\\)), because only one dimension was multiplied by 2.',
    },
    independent: [
      { prompt: 'A square’s side length is halved. What fraction of the original area remains?', solution: '\\((1/2)^2 = 1/4\\) of the original area.' },
      { prompt: 'If a shape’s area increases by a factor of \\(16\\) after uniform scaling, what was scale factor \\(k\\)?', solution: '\\(k = \\sqrt{16} = 4\\).' },
      { prompt: 'A rectangle’s length triples and width doubles. By what factor does area change?', solution: '\\(3 \\times 2 = 6\\) times larger.' },
    ],
    application: {
      prompt: 'A 20 cm pizza costs R70 and a 40 cm pizza costs R140. Which is better value per square cm?',
      solution: 'Doubling the diameter quadruples the area (\\(4\\times\\) as much pizza) for only \\(2\\times\\) the price, so the 40 cm pizza gives twice as much pizza per rand!',
    },
  },
];
