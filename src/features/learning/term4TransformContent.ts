import type { FormulaPathwaySection } from './FormulaPathway';

export type TransformVisualKind =
  | 'reflection-board'
  | 'translation-board'
  | 'rotation-board'
  | 'identify-board'
  | 'enlargement-board'
  | 'scale-area-board';

export type TransformSection = FormulaPathwaySection<TransformVisualKind>;

export const TRANSFORM_TOPIC = 'TRANSFORMATION-GEOMETRY';

export const TRANSFORM_SECTIONS: readonly TransformSection[] = [
  {
    id: 'T4-TR-01',
    subtopicId: 't4-reflections',
    group: 'Rigid transformations',
    skillCode: 'G9.TRANS.RIGID_MOTIONS',
    title: 'Reflections',
    goal: 'Reflect points and polygons across both axes and the line y = x.',
    hook: 'A mirror flips a shape’s direction while keeping every length exact.',
    visualPrompt: 'Choose a mirror line and drag point A to watch the reflected triangle move live.',
    visual: 'reflection-board',
    teaching: {
      prerequisite: "Use a number line to find the point the same distance on the other side of zero.",
      reasoning: "A reflection sends each point across the mirror along a perpendicular line and keeps the mirror as the midpoint. Across the x-axis, x stays fixed because the movement is vertical.",
      notation: "x and y are horizontal and vertical coordinates. The three rules shown are for the x-axis, y-axis and \\(y=x\\), in that order.",
      conditions: "Use the rule for the stated mirror line. A point on that line stays fixed. Distances and angle measures are preserved.",
      misconception: "Reflection in the x-axis changes y. Changing x instead reflects in the y-axis.",
      check: {
        prompt: "Reflect \\((-3;2)\\) in \\(y=x\\). Explain how you could check the rule.",
        solution: "The image is \\((2;-3)\\). The coordinates swap. Swapping again gives the original point."
      }
    },
    formulaCard: {
      title: 'Coordinate reflection rules',
      primaryFormula: '(x; y) \\to (x; -y) \\quad \\vert \\quad (-x; y) \\quad \\vert \\quad (y; x)',
      chips: [
        { label: 'Across x-axis', tex: '(x; y) \\to (x; -y)' },
        { label: 'Across y-axis', tex: '(x; y) \\to (-x; y)' },
        { label: 'Across y = x', tex: '(x; y) \\to (y; x)' },
        { label: 'Congruence', tex: '\\triangle ABC \\equiv \\triangle A\'B\'C\'' },
      ],
      alignedDerivation: '\\begin{aligned} P(3; -4) &\\xrightarrow{\\;x\\text{-axis}\\;} P\'(3; 4) \\\\ P(3; -4) &\\xrightarrow{\\;y\\text{-axis}\\;} P\'(-3; -4) \\\\ P(3; -4) &\\xrightarrow{\\;y = x\\;} P\'(-4; 3) \\end{aligned}',
      trap: 'Reflecting in the \\(x\\)-axis changes the sign of \\(y\\), not \\(x\\); reflecting in \\(y = x\\) swaps the coordinates without changing their signs.',
    },
    examples: [
      {
        levelTag: 'Level 1',
        prompt: 'Reflect \\(A(4; -2)\\) across the \\(x\\)-axis and across the \\(y\\)-axis.',
        steps: [
          { title: 'Reflect in the x-axis', note: 'Keep \\(x\\) fixed and negate \\(y\\).', math: 'A(4; -2) \\to A_1(4; -(-2)) = (4; 2)' },
          { title: 'Reflect in the y-axis', note: 'Negate \\(x\\) and keep \\(y\\) fixed.', math: 'A(4; -2) \\to A_2(-4; -2)' },
          { title: 'Check perpendicular distance', note: 'Each image sits the same distance on the opposite side of its mirror line.', math: '|y| = 2 \\text{ from } x\\text{-axis}, \\quad |x| = 4 \\text{ from } y\\text{-axis}' },
        ],
        answer: 'Across \\(x\\)-axis: \\((4; 2)\\); across \\(y\\)-axis: \\((-4; -2)\\).',
      },
      {
        levelTag: 'Level 2',
        prompt: 'Reflect \\(\\triangle PQR\\) with \\(P(1; 3),\\; Q(4; 3),\\; R(4; 1)\\) across the line \\(y = x\\).',
        steps: [
          { title: 'Recall the \\(y = x\\) rule', note: 'Swap each point’s \\(x\\)- and \\(y\\)-coordinates.', math: '(x; y) \\to (y; x)' },
          { title: 'Transform all three vertices', note: 'Apply the swap to \\(P, Q, R\\).', math: 'P\'(3; 1), \\quad Q\'(3; 4), \\quad R\'(1; 4)' },
          { title: 'Check congruence', note: 'Side \\(PQ = 3\\) maps to vertical segment \\(P\'Q\' = 3\\).', math: '\\triangle PQR \\equiv \\triangle P\'Q\'R\'' },
        ],
        answer: '\\(P\'(3; 1),\\; Q\'(3; 4),\\; R\'(1; 4)\\).',
      },
      {
        levelTag: 'Level 3',
        prompt: 'Point \\(K(-5; 2)\\) is reflected across the \\(y\\)-axis to \\(K\'\\), then reflected across \\(y = x\\) to \\(K\'\'\\). Find \\(K\'\'\\).',
        steps: [
          { title: 'First reflection (y-axis)', note: 'Negate the \\(x\\)-coordinate.', math: 'K(-5; 2) \\to K\'(5; 2)' },
          { title: 'Second reflection (y = x)', note: 'Swap \\(x\\) and \\(y\\) of \\(K\'\\).', math: 'K\'(5; 2) \\to K\'\'(2; 5)' },
          { title: 'Notice the combined effect', note: '\\((-5; 2) \\to (2; 5)\\) matches a \\(90^\\circ\\) clockwise rotation!', math: '(x; y) \\to (y; -x)' },
        ],
        answer: '\\(K\'\'(2; 5)\\).',
      },
    ],
    guided: {
      prompt: 'Find the image of \\(M(-3; -7)\\) when reflected across (a) the \\(x\\)-axis, and (b) the line \\(y = x\\).',
      hint: 'Use \\((x; -y)\\) for the \\(x\\)-axis and \\((y; x)\\) for \\(y = x\\).',
      solution: '(a) \\(M\'(-3; 7)\\); (b) \\(M\'\'(-7; -3)\\).',
    },
    independent: [
      { prompt: 'Reflect \\(B(-6; 5)\\) across the \\(y\\)-axis.', solution: '\\(B\'(6; 5)\\).' },
      { prompt: 'Which points stay completely unchanged when reflected across the line \\(y = x\\)?', solution: 'Every point lying on the mirror line \\(y = x\\) itself (where \\(x = y\\), such as \\((3; 3)\\)).' },
      { prompt: 'If \\(C\'(2; -9)\\) is the reflection of \\(C\\) in the \\(x\\)-axis, find \\(C\\).', solution: 'Reflecting back reverses the rule: \\(C(2; 9)\\).' },
    ],
    application: {
      prompt: 'A graphic designer reflects a Ndebele geometric tile motif with vertices \\((1; 2),\\; (4; 2),\\; (2; 5)\\) across the \\(y\\)-axis to complete a symmetrical panel. List the image vertices and total width of the combined symmetrical design.',
      solution: 'Image vertices: \\((-1; 2),\\; (-4; 2),\\; (-2; 5)\\). Total width runs from \\(x = -4\\) to \\(x = 4\\), which is \\(8\\) units.',
    },
  },
  {
    id: 'T4-TR-02',
    subtopicId: 't4-translations',
    group: 'Rigid transformations',
    skillCode: 'G9.TRANS.RIGID_MOTIONS',
    title: 'Translations',
    goal: 'Translate points and polygons across quadrants using coordinate shift rules.',
    hook: 'A translation slides every point by the exact same horizontal and vertical step.',
    visualPrompt: 'Slide horizontal shift a and vertical shift b, or drag A, to inspect translation vectors.',
    visual: 'translation-board',
    teaching: {
      prerequisite: "A move of 3 right and 2 down takes you along the coordinate axes.",
      reasoning: "A translation gives every point the same displacement. Because differences between corresponding coordinates stay unchanged, side vectors and shape stay unchanged.",
      notation: "In \\((x;y)\\mapsto(x+a;y+b)\\), a is horizontal displacement and b vertical displacement in grid units. The arrow means maps to.",
      conditions: "Use the same vector on every point. Negative a means move left and negative b means move down.",
      misconception: "The translation vector is a change, not an absolute destination.",
      check: {
        prompt: "A translation takes A from (2,5) to (−1,6). Where does it take B from (4,0), and why?",
        solution: "The displacement is (−3,+1). B goes to \\((1;1)\\) using that same displacement."
      }
    },
    formulaCard: {
      title: 'Translation coordinate rule',
      primaryFormula: '(x; y) \\to (x + a;\\; y + b)',
      chips: [
        { label: 'Right a units', tex: 'x + a \\; (a > 0)' },
        { label: 'Left a units', tex: 'x - a' },
        { label: 'Up b units', tex: 'y + b \\; (b > 0)' },
        { label: 'Down b units', tex: 'y - b' },
      ],
      alignedDerivation: '\\begin{aligned} \\text{Rule: } (x; y) &\\to (x - 4;\\; y + 3) \\\\ A(2; -1) &\\to A\'(2 - 4;\\; -1 + 3) = A\'(-2; 2) \\\\ \\text{Inverse: } (x\'; y\') &\\to (x\' + 4;\\; y\' - 3) \\end{aligned}',
      trap: 'Left means subtract from \\(x\\) and down means subtract from \\(y\\) — never swap the horizontal and vertical shifts.',
    },
    examples: [
      {
        levelTag: 'Level 1',
        prompt: 'Translate \\(A(-2; 5)\\) by 4 units right and 3 units down.',
        steps: [
          { title: 'Write the coordinate rule', note: 'Right adds 4 to \\(x\\); down subtracts 3 from \\(y\\).', math: '(x; y) \\to (x + 4;\\; y - 3)' },
          { title: 'Substitute \\(A(-2; 5)\\)', note: 'Evaluate each coordinate carefully.', math: 'A\'(-2 + 4;\\; 5 - 3)' },
          { title: 'Simplify', note: 'Write the final ordered pair.', math: 'A\'(2; 2)' },
        ],
        answer: '\\(A\'(2; 2)\\).',
      },
      {
        levelTag: 'Level 2',
        prompt: 'A translation maps \\(P(3; -4)\\) to \\(P\'(-2; 1)\\). Find the rule and apply it to \\(Q(0; -6)\\).',
        steps: [
          { title: 'Find horizontal shift \\(a\\)', note: 'Subtract original \\(x\\) from image \\(x\'\\).', math: 'a = -2 - 3 = -5 \\;(\\text{5 units left})' },
          { title: 'Find vertical shift \\(b\\)', note: 'Subtract original \\(y\\) from image \\(y\'\\).', math: 'b = 1 - (-4) = +5 \\;(\\text{5 units up})' },
          { title: 'Apply \\((x - 5;\\; y + 5)\\) to \\(Q\\)', note: 'Shift both coordinates of \\(Q(0; -6)\\).', math: 'Q\'(0 - 5;\\; -6 + 5) = Q\'(-5; -1)' },
        ],
        answer: 'Rule \\((x; y) \\to (x - 5;\\; y + 5)\\); \\(Q\'(-5; -1)\\).',
      },
      {
        levelTag: 'Level 3',
        prompt: 'Point \\(T\'(1; -3)\\) is the image of \\(T\\) under \\((x; y) \\to (x + 6;\\; y - 4)\\). Find the original point \\(T\\).',
        steps: [
          { title: 'Set up coordinate equations', note: 'Match original plus shift to image.', math: 'x + 6 = 1, \\quad y - 4 = -3' },
          { title: 'Solve using inverse operations', note: 'Undo +6 and −4.', math: 'x = 1 - 6 = -5, \\quad y = -3 + 4 = 1' },
          { title: 'Verify forward', note: '\\((-5 + 6;\\; 1 - 4) = (1; -3)\\).', math: 'T(-5; 1) \\;\\checkmark' },
        ],
        answer: '\\(T(-5; 1)\\).',
      },
    ],
    guided: {
      prompt: 'Translate \\(\\triangle ABC\\) with \\(A(-1; 2),\\; B(2; 2),\\; C(0; 5)\\) using \\((x; y) \\to (x + 3;\\; y - 4)\\).',
      hint: 'Add 3 to every \\(x\\)-coordinate and subtract 4 from every \\(y\\)-coordinate.',
      solution: '\\(A\'(2; -2),\\; B\'(5; -2),\\; C\'(3; 1)\\).',
    },
    independent: [
      { prompt: 'Translate \\((4; -7)\\) by 6 units left and 2 units up.', solution: '\\((4 - 6;\\; -7 + 2) = (-2; -5)\\).' },
      { prompt: 'Write the translation rule mapping \\((-3; 1)\\) to \\((2; -4)\\).', solution: '\\((x; y) \\to (x + 5;\\; y - 5)\\) (5 right, 5 down).' },
      { prompt: 'Does a translation change a triangle’s orientation or area?', solution: 'No — translations preserve side lengths, angles, area, and orientation.' },
    ],
    application: {
      prompt: 'A drone surveying a Free State solar farm moves from grid node \\((-4; 3)\\) to \\((2; -1)\\), then repeats the exact same translation vector to its next checkpoint. Find the final coordinates.',
      solution: 'Vector: \\(a = 2 - (-4) = +6\\), \\(b = -1 - 3 = -4\\). Next checkpoint: \\((2 + 6;\\; -1 - 4) = (8; -5)\\).',
    },
  },
  {
    id: 'T4-TR-03',
    subtopicId: 't4-rotations',
    group: 'Rigid transformations',
    skillCode: 'G9.TRANS.RIGID_MOTIONS',
    title: 'Rotations',
    goal: 'Rotate points and shapes by 90° or 180° about the origin.',
    hook: 'Every rotated point swings along a circle centred at the origin.',
    visualPrompt: 'Choose 90° anticlockwise, 90° clockwise, or 180° and drag P around the origin circle.',
    visual: 'rotation-board',
    teaching: {
      prerequisite: "A quarter-turn changes a pointing direction by 90°. Follow the positive x-axis to see what happens to a horizontal step.",
      reasoning: "A rotation turns every point about a centre through the same angle, preserving distance to the centre. A counterclockwise quarter-turn turns right into up and up into left, giving \\((-y;x)\\).",
      notation: "x and y are the original coordinates. CW means clockwise and CCW counterclockwise. The rules use degrees and centre \\((0;0)\\).",
      conditions: "For another centre, measure displacement from that centre first, rotate the displacement, then add the centre back.",
      misconception: "Swapping x and y alone is a reflection in \\(y=x\\), not a quarter-turn.",
      check: {
        prompt: "Rotate \\((3;-2)\\) by 90° clockwise about the origin. Check the distance from the centre.",
        solution: "The point becomes \\((-2;-3)\\). The squared distance is 13 before and after."
      }
    },
    formulaCard: {
      title: 'Origin rotation rules',
      primaryFormula: '90^\\circ\\text{ CCW: } (-y; x) \\quad\\vert\\quad 90^\\circ\\text{ CW: } (y; -x) \\quad\\vert\\quad 180^\\circ\\text{: } (-x; -y)',
      chips: [
        { label: '90° anticlockwise', tex: '(x; y) \\to (-y; x)' },
        { label: '90° clockwise', tex: '(x; y) \\to (y; -x)' },
        { label: '180° (either way)', tex: '(x; y) \\to (-x; -y)' },
        { label: 'Radius preserved', tex: 'OP\' = OP' },
      ],
      alignedDerivation: '\\begin{aligned} P(3; 2) &\\xrightarrow{\\;90^\\circ\\text{ CCW}\\;} P\'(-2; 3) \\quad (\\text{Q I} \\to \\text{Q II}) \\\\ P(3; 2) &\\xrightarrow{\\;90^\\circ\\text{ CW}\\;} P\'(2; -3) \\quad (\\text{Q I} \\to \\text{Q IV}) \\\\ P(3; 2) &\\xrightarrow{\\;180^\\circ\\;} P\'(-3; -2) \\quad (\\text{Q I} \\to \\text{Q III}) \\end{aligned}',
      trap: 'Check which quadrant the image should land in! A \\(90^\\circ\\) turn always swaps the numerical magnitudes of \\(x\\) and \\(y\\), while \\(180^\\circ\\) keeps them in place and flips both signs.',
    },
    examples: [
      {
        levelTag: 'Level 1',
        prompt: 'Rotate \\(P(4; 1)\\) about the origin by \\(90^\\circ\\) anticlockwise and by \\(180^\\circ\\).',
        steps: [
          { title: 'Apply \\(90^\\circ\\) anticlockwise rule', note: 'Use \\((x; y) \\to (-y; x)\\).', math: 'P(4; 1) \\to P_1(-1; 4)' },
          { title: 'Apply \\(180^\\circ\\) rule', note: 'Negate both coordinates: \\((x; y) \\to (-x; -y)\\).', math: 'P(4; 1) \\to P_2(-4; -1)' },
          { title: 'Verify quadrant jumps', note: 'Q I \\(\\to\\) Q II for \\(90^\\circ\\) CCW; Q I \\(\\to\\) Q III for \\(180^\\circ\\).', math: 'OP = \\sqrt{4^2 + 1^2} = \\sqrt{17} \\;\\checkmark' },
        ],
        answer: '\\(90^\\circ\\) CCW: \\((-1; 4)\\); \\(180^\\circ\\): \\((-4; -1)\\).',
      },
      {
        levelTag: 'Level 2',
        prompt: 'Rotate \\(A(-2; -5)\\) by \\(90^\\circ\\) clockwise about the origin.',
        steps: [
          { title: 'Write the \\(90^\\circ\\) CW rule', note: 'Swap and negate the original \\(x\\).', math: '(x; y) \\to (y; -x)' },
          { title: 'Watch the double negative', note: 'With \\(x = -2\\), \\(-x = -(-2) = +2\\).', math: 'A\'(-5; -(-2)) = (-5; 2)' },
          { title: 'Check quadrant move', note: 'Q III turning \\(90^\\circ\\) clockwise lands in Q II (\\(x < 0, y > 0\\)).', math: '(-5; 2) \\in \\text{Q II} \\;\\checkmark' },
        ],
        answer: '\\(A\'(-5; 2)\\).',
      },
      {
        levelTag: 'Level 3',
        prompt: 'Rotate \\(B(5; 2)\\) by \\(90^\\circ\\) anticlockwise about the point \\(C(1; 1)\\) instead of the origin.',
        steps: [
          { title: 'Shift centre \\(C(1; 1)\\) to origin', note: 'Subtract \\((1; 1)\\) from \\(B\\).', math: 'B_{\\text{rel}} = (5 - 1;\\; 2 - 1) = (4; 1)' },
          { title: 'Rotate relative vector \\(90^\\circ\\) CCW', note: 'Apply \\((u; v) \\to (-v; u)\\).', math: '(4; 1) \\to (-1; 4)' },
          { title: 'Shift back to centre \\(C(1; 1)\\)', note: 'Add \\((1; 1)\\) back.', math: 'B\' = (-1 + 1;\\; 4 + 1) = (0; 5)' },
        ],
        answer: '\\(B\'(0; 5)\\).',
      },
    ],
    guided: {
      prompt: 'Rotate \\(Q(-3; 4)\\) about the origin by (a) \\(90^\\circ\\) clockwise, and (b) \\(180^\\circ\\).',
      hint: 'Use \\((y; -x)\\) for \\(90^\\circ\\) CW and \\((-x; -y)\\) for \\(180^\\circ\\).',
      solution: '(a) \\((4; 3)\\); (b) \\((3; -4)\\).',
    },
    independent: [
      { prompt: 'Rotate \\((2; -6)\\) by \\(90^\\circ\\) anticlockwise about the origin.', solution: '\\((6; 2)\\).' },
      { prompt: 'Why does \\(270^\\circ\\) anticlockwise produce the exact same image as \\(90^\\circ\\) clockwise?', solution: 'Because \\(270^\\circ + 90^\\circ = 360^\\circ\\) completes one full turn back to the same position.' },
      { prompt: 'Rotate \\((-1; 5)\\) by \\(180^\\circ\\) about the origin.', solution: '\\((1; -5)\\).' },
    ],
    application: {
      prompt: 'A wind-turbine blade tip in the Eastern Cape passes through \\((6; 8)\\) relative to the hub at \\((0; 0)\\). Find its exact coordinates after turning \\(90^\\circ\\) clockwise and verify its radius stays \\(10\\text{ m}\\).',
      solution: '\\(90^\\circ\\) CW rule \\((y; -x)\\) gives \\((8; -6)\\). Radius \\(= \\sqrt{8^2 + (-6)^2} = \\sqrt{100} = 10\\text{ m}\\).',
    },
  },
  {
    id: 'T4-TR-04',
    subtopicId: 't4-identify',
    group: 'Identifying rules',
    skillCode: 'G9.TRANS.IDENTIFY_RULE',
    title: 'Identifying a transformation',
    goal: 'Compare object and image vertices to name the exact transformation rule.',
    hook: 'Check two vertices — one pair alone can disguise the real rule.',
    visualPrompt: 'Inspect each mystery pair of triangles on the grid before revealing the exact rule.',
    visual: 'identify-board',
    teaching: {
      prerequisite: "Match each point with its named image before comparing their coordinates.",
      reasoning: "Test an invariant. Translation keeps every displacement the same. Reflection places each segment to its image at right angles to a common mirror. Rotation preserves distance from a common centre and turns through a common angle.",
      notation: "The original figure is the object and the transformed figure is the image. A prime marks an image point. A vector records coordinate change.",
      conditions: "Check more than one matching point. A symmetric figure or a point on a mirror can be consistent with several rules.",
      misconception: "A changed sign at one point is only a clue. Check all corresponding points and the exact mirror or centre.",
      check: {
        prompt: "A(1,2) moves to A′(3,1); B(4,3) moves to B′(6,2). Which translation fits both?",
        solution: "The vector \\((2;-1)\\). Both x coordinates increase by 2 and both y coordinates decrease by 1."
      }
    },
    formulaCard: {
      title: 'Four-step detective test',
      primaryFormula: '\\text{Size change?} \\to \\text{Constant shift?} \\to \\text{Sign flip / swap?}',
      chips: [
        { label: 'Constant (a; b)', tex: '\\text{Translation } (x+a;\\; y+b)' },
        { label: 'One sign flips', tex: '\\text{Axis reflection}' },
        { label: 'Swap x and y', tex: 'y = x \\text{ or } 90^\\circ \\text{ rotation}' },
        { label: 'Both signs flip', tex: '180^\\circ \\text{ origin rotation}' },
      ],
      alignedDerivation: '\\begin{aligned} A(1; 4) \\to A\'(-4; 1), \\quad B(3; 2) \\to B\'(-2; 3) \\\\ \\text{Pattern: } (x; y) \\to (-y; x) \\\\ \\therefore\\; \\text{Rotation } 90^\\circ \\text{ anticlockwise about origin} \\end{aligned}',
      trap: 'Always name all required details: mirror line for a reflection, shift vector for a translation, angle + direction + centre for a rotation.',
    },
    examples: [
      {
        levelTag: 'Level 1',
        prompt: 'Describe the single transformation mapping \\(A(2; 3) \\to A\'(-2; 3)\\) and \\(B(5; -1) \\to B\'(-5; -1)\\).',
        steps: [
          { title: 'Compare coordinates', note: 'Every \\(y\\)-value stays identical while every \\(x\\)-value flips sign.', math: '(x; y) \\to (-x; y)' },
          { title: 'Match to standard rules', note: 'Negating \\(x\\) alone reflects horizontally across the vertical axis.', math: '\\text{Mirror line: } y\\text{-axis } (x = 0)' },
          { title: 'State full description', note: 'Include both type and mirror line.', math: '\\text{Reflection across the } y\\text{-axis}' },
        ],
        answer: 'Reflection across the \\(y\\)-axis: \\((x; y) \\to (-x; y)\\).',
      },
      {
        levelTag: 'Level 2',
        prompt: 'Identify the single transformation mapping \\(P(-1; 2) \\to P\'(3; -3)\\) and \\(Q(2; 5) \\to Q\'(6; 0)\\).',
        steps: [
          { title: 'Test differences \\(x\' - x\\) and \\(y\' - y\\)', note: 'Check \\(P\\) first.', math: '(3 - (-1);\\; -3 - 2) = (+4;\\; -5)' },
          { title: 'Verify on second vertex \\(Q\\)', note: 'Does the same vector work for \\(Q\\)?', math: '(6 - 2;\\; 0 - 5) = (+4;\\; -5) \\;\\checkmark' },
          { title: 'State the translation clearly', note: 'Give units right/left and up/down.', math: '\\text{Translation 4 units right and 5 units down}' },
        ],
        answer: 'Translation 4 units right and 5 units down: \\((x; y) \\to (x + 4;\\; y - 5)\\).',
      },
      {
        levelTag: 'Level 3',
        prompt: 'Identify the transformation mapping \\(D(2; 5) \\to D\'(5; -2)\\) and \\(E(-1; 3) \\to E\'(3; 1)\\).',
        steps: [
          { title: 'Test for constant translation', note: '\\(D\' - D = (3; -7) \\ne E\' - E = (4; -2)\\), so not a translation.', math: '\\text{Not a translation}' },
          { title: 'Inspect coordinate swap and sign', note: 'Image \\(x\' = y\\) and image \\(y\' = -x\\) on both points.', math: '(2; 5) \\to (5; -2), \\quad (-1; 3) \\to (3; 1)' },
          { title: 'Name angle, direction and centre', note: '\\((x; y) \\to (y; -x)\\) is a \\(90^\\circ\\) clockwise origin rotation.', math: '\\text{Rotation } 90^\\circ \\text{ clockwise about } (0; 0)' },
        ],
        answer: 'Rotation of \\(90^\\circ\\) clockwise about the origin: \\((x; y) \\to (y; -x)\\).',
      },
    ],
    guided: {
      prompt: 'Vertices \\(A(1; -4) \\to A\'(-1; 4)\\) and \\(B(3; 2) \\to B\'(-3; -2)\\). Describe the transformation fully.',
      hint: 'Notice both signs changed while \\(x\\) and \\(y\\) did not swap.',
      solution: 'Rotation of \\(180^\\circ\\) about the origin: \\((x; y) \\to (-x; -y)\\).',
    },
    independent: [
      { prompt: 'Name the transformation: \\((1; 4) \\to (4; 1)\\) and \\((-2; 3) \\to (3; -2)\\).', solution: 'Reflection across the line \\(y = x\\): \\((x; y) \\to (y; x)\\).' },
      { prompt: 'Name the transformation: \\((0; 2) \\to (-3; 6)\\) and \\((4; -1) \\to (1; 3)\\).', solution: 'Translation 3 units left and 4 units up: \\((x; y) \\to (x - 3;\\; y + 4)\\).' },
      { prompt: 'Why is testing only \\((2; 2) \\to (-2; -2)\\) not enough to prove the transformation is a \\(180^\\circ\\) rotation?', solution: 'A translation by \\((-4; -4)\\) or an enlargement by \\(k = -1\\) also maps \\((2; 2)\\) to \\((-2; -2)\\); a second non-collinear point is needed.' },
    ],
    application: {
      prompt: 'An animation sprite moves from \\(A(2; 1),\\; B(5; 1),\\; C(2; 3)\\) to \\(A\'(-1; 2),\\; B\'(-1; 5),\\; C\'(-3; 2)\\). Identify the exact transformation and confirm congruence.',
      solution: 'Every vertex obeys \\((x; y) \\to (-y; x)\\): rotation \\(90^\\circ\\) anticlockwise about the origin. Side lengths stay \\(AB = A\'B\' = 3\\) and \\(AC = A\'C\' = 2\\), so \\(\\triangle ABC \\equiv \\triangle A\'B\'C\'\\).',
    },
  },
  {
    id: 'T4-TR-05',
    subtopicId: 't4-scale-factor',
    group: 'Enlargements & reductions',
    skillCode: 'G9.TRANS.ENLARGEMENT_SCALE',
    title: 'Enlargements and reductions',
    goal: 'Scale shapes from the origin using scale factor k.',
    hook: 'Multiply every coordinate by k — the shape zooms along rays from the origin.',
    visualPrompt: 'Slide scale factor k from 0.5 (reduction) to 3 (enlargement) and drag vertex A.',
    visual: 'enlargement-board',
    teaching: {
      prerequisite: "Draw a ray from the centre through a point and measure how far the point is from the centre.",
      reasoning: "An enlargement multiplies each displacement from the centre by the same factor. On the coordinate plane with origin as centre, that multiplies both coordinates. Equal corresponding angles make the figures similar.",
      notation: "x and y are coordinates relative to the origin and k is the dimensionless scale factor. The image is \\((kx;ky)\\).",
      conditions: "Here \\(k>0\\). Factors above 1 enlarge, factors between 0 and 1 reduce, and factor 1 keeps the same figure. With another centre, use relative coordinates.",
      misconception: "Adding a fixed amount to each coordinate translates instead of scaling. Multiplying just one coordinate changes the shape.",
      check: {
        prompt: "Scale \\((-4;6)\\) by \\(1/2\\) about the origin and explain the position of its image.",
        solution: "\\((-2;3)\\). It is halfway from the origin to the original point along the same ray."
      }
    },
    formulaCard: {
      title: 'Origin enlargement / reduction rule',
      primaryFormula: '(x; y) \\to (kx;\\; ky)',
      chips: [
        { label: 'Enlargement', tex: 'k > 1' },
        { label: 'Reduction', tex: '0 < k < 1' },
        { label: 'Find k', tex: 'k = \\dfrac{A\'B\'}{AB} = \\dfrac{x\'}{x}' },
        { label: 'Similarity', tex: '\\triangle ABC \\;\\vert\\vert\\vert\\; \\triangle A\'B\'C\'' },
      ],
      alignedDerivation: '\\begin{aligned} k = 2: \\quad A(1; 3) &\\to A\'(2; 6) \\\\ k = \\tfrac{1}{2}: \\quad B(4; -2) &\\to B\'(2; -1) \\\\ \\text{All angles stay equal; } &\\text{sides stay in ratio } k : 1 \\end{aligned}',
      trap: 'An enlargement produces a similar (\\(\\vert\\vert\\vert\\)) figure, not a congruent one (unless \\(k = 1\\)); every angle stays unchanged!',
    },
    examples: [
      {
        levelTag: 'Level 1',
        prompt: 'Enlarge \\(\\triangle ABC\\) with \\(A(1; 2),\\; B(3; 1),\\; C(2; 4)\\) from the origin by scale factor \\(k = 2\\).',
        steps: [
          { title: 'Write the coordinate rule', note: 'Multiply both coordinates by \\(k = 2\\).', math: '(x; y) \\to (2x;\\; 2y)' },
          { title: 'Compute every image vertex', note: 'Double both numbers in each pair.', math: 'A\'(2; 4), \\quad B\'(6; 2), \\quad C\'(4; 8)' },
          { title: 'Check origin rays', note: 'Origin, \\(A\\), and \\(A\'\\) all lie on the same straight ray.', math: '\\frac{4}{2} = \\frac{2}{1} = 2 \\;\\checkmark' },
        ],
        answer: '\\(A\'(2; 4),\\; B\'(6; 2),\\; C\'(4; 8)\\).',
      },
      {
        levelTag: 'Level 2',
        prompt: 'Reduce rectangle \\(PQRS\\) with \\(P(-6; 3),\\; Q(6; 3),\\; R(6; -3),\\; S(-6; -3)\\) by scale factor \\(k = \\frac{1}{3}\\) from the origin.',
        steps: [
          { title: 'Recognise reduction', note: 'Since \\(0 < \\frac{1}{3} < 1\\), the image shrinks toward the origin.', math: '(x; y) \\to \\left(\\frac{1}{3}x;\\; \\frac{1}{3}y\\right)' },
          { title: 'Divide every coordinate by 3', note: 'Preserve all negative signs.', math: 'P\'(-2; 1),\\; Q\'(2; 1),\\; R\'(2; -1),\\; S\'(-2; -1)' },
          { title: 'Check side ratio', note: 'Original width 12 reduces to width 4 (\\(\\frac{4}{12} = \\frac{1}{3}\\)).', math: '\\frac{P\'Q\'}{PQ} = \\frac{4}{12} = \\frac{1}{3} \\;\\checkmark' },
        ],
        answer: '\\(P\'(-2; 1),\\; Q\'(2; 1),\\; R\'(2; -1),\\; S\'(-2; -1)\\).',
      },
      {
        levelTag: 'Level 3',
        prompt: 'An enlargement centred at the origin maps \\(M(4; -6)\\) to \\(M\'(6; -9)\\). Find \\(k\\) and the image of \\(N(-2; 8)\\).',
        steps: [
          { title: 'Compute scale factor \\(k\\)', note: 'Divide image coordinate by original coordinate.', math: 'k = \\frac{6}{4} = \\frac{3}{2} = 1{,}5' },
          { title: 'Verify with \\(y\\)-coordinates', note: 'Both ratios must match.', math: '\\frac{-9}{-6} = \\frac{3}{2} = 1{,}5 \\;\\checkmark' },
          { title: 'Apply \\(k = 1{,}5\\) to \\(N(-2; 8)\\)', note: 'Multiply each coordinate by \\(1{,}5\\).', math: 'N\'(-3; 12)' },
        ],
        answer: '\\(k = 1{,}5\\) (enlargement); \\(N\'(-3; 12)\\).',
      },
    ],
    guided: {
      prompt: 'A triangle has vertex \\(K(-4; 6)\\) and is transformed from the origin by \\(k = \\frac{1}{2}\\). State whether it is an enlargement or reduction and find \\(K\'\\).',
      hint: 'Check if \\(k < 1\\), then multiply both coordinates by \\(\\frac{1}{2}\\).',
      solution: 'Reduction (since \\(0 < \\frac{1}{2} < 1\\)); \\(K\'(-2; 3)\\).',
    },
    independent: [
      { prompt: 'Enlarge \\(A(-2; 5)\\) from the origin by \\(k = 3\\).', solution: '\\(A\'(-6; 15)\\).' },
      { prompt: 'Find the scale factor \\(k\\) if \\(B(8; -4) \\to B\'(2; -1)\\) from the origin.', solution: '\\(k = \\frac{2}{8} = \\frac{1}{4}\\) (reduction).' },
      { prompt: 'If \\(\\angle B = 52^\\circ\\) in \\(\\triangle ABC\\) and the triangle is enlarged by \\(k = 4\\), what is \\(\\angle B\'\\)?', solution: '\\(\\angle B\' = 52^\\circ\\) — enlargements never change angles.' },
    ],
    application: {
      prompt: 'An architect in Pretoria draws a room corner at \\((2; 3)\\) on a blueprint and scales it by \\(k = 2{,}5\\) from the origin for a poster print. Find the poster coordinates and state the similarity ratio.',
      solution: 'Poster coordinates: \\((2 \\times 2{,}5;\\; 3 \\times 2{,}5) = (5; 7{,}5)\\). Similarity ratio \\(= 5 : 2\\) (or \\(2{,}5 : 1\\)).',
    },
  },
  {
    id: 'T4-TR-06',
    subtopicId: 't4-scale-effects',
    group: 'Enlargements & reductions',
    skillCode: 'G9.TRANS.ENLARGEMENT_SCALE',
    title: 'Scale, perimeter and area',
    goal: 'Compare how scale factor k multiplies perimeter (×k) versus area (×k²).',
    hook: 'Triple every side of a figure and its area jumps by nine, not three!',
    visualPrompt: 'Slide scale factor k to see Perimeter grow by ×k while Area grows by ×k².',
    visual: 'scale-area-board',
    teaching: {
      prerequisite: "A perimeter adds lengths. An area counts products of perpendicular lengths.",
      reasoning: "Every edge of a similar copy is multiplied by k. The copy's perimeter scales by k, and multiplying two scaled dimensions gives the area factor \\(k^2\\).",
      notation: "P and A are the original perimeter and area. \\(P'\\) and \\(A'\\) are the image measures. k is the positive, unitless linear scale.",
      conditions: "Use length units for perimeter and square units for area. The rule works for uniform similarity scaling, including reductions.",
      misconception: "A reduction of the side lengths to one-third reduces area to one-ninth, not one-third.",
      check: {
        prompt: "A shape has perimeter 30 cm and area 50 cm². Scale it by factor 1.5. Find both new measures and explain the difference.",
        solution: "45 cm and 112.5 cm². Use factors 1.5 and \\(1.5^2=2.25\\) respectively."
      }
    },
    formulaCard: {
      title: 'Perimeter and area scaling laws',
      primaryFormula: 'P\' = k \\cdot P, \\qquad A\' = k^2 \\cdot A',
      chips: [
        { label: 'Side ratio', tex: '\\dfrac{\\text{Side}\'}{\\text{Side}} = k' },
        { label: 'Perimeter ratio', tex: '\\dfrac{P\'}{P} = k' },
        { label: 'Area ratio', tex: '\\dfrac{A\'}{A} = k^2' },
        { label: 'Find k from area', tex: 'k = \\sqrt{\\dfrac{A\'}{A}}' },
      ],
      alignedDerivation: '\\begin{aligned} \\text{Original } 3\\text{-}4\\text{-}5\\text{ } \\triangle: \\quad P &= 12,\\quad A = 6 \\\\ \\text{At } k = 3: \\quad P\' &= 3(12) = 36 \\\\ A\' &= 3^2(6) = 9(6) = 54 \\end{aligned}',
      trap: 'Area is 2-dimensional (length × breadth), so scale factor \\(k\\) multiplies area twice (\\(k^2\\)), never once!',
    },
    examples: [
      {
        levelTag: 'Level 1',
        prompt: 'A polygon has perimeter \\(20\\text{ cm}\\) and area \\(18\\text{ cm}^2\\). It is enlarged by \\(k = 3\\). Find the new perimeter and area.',
        steps: [
          { title: 'Multiply perimeter by \\(k\\)', note: 'Perimeter is a 1D length.', math: 'P\' = 3 \\times 20 = 60\\text{ cm}' },
          { title: 'Multiply area by \\(k^2\\)', note: 'Square the scale factor: \\(3^2 = 9\\).', math: 'A\' = 3^2 \\times 18 = 9 \\times 18' },
          { title: 'Evaluate', note: 'State both answers with correct units.', math: 'A\' = 162\\text{ cm}^2' },
        ],
        answer: 'New perimeter \\(= 60\\text{ cm}\\); new area \\(= 162\\text{ cm}^2\\).',
      },
      {
        levelTag: 'Level 2',
        prompt: 'A rectangle of perimeter \\(36\\text{ cm}\\) and area \\(80\\text{ cm}^2\\) is reduced by \\(k = \\frac{1}{2}\\). Find the new perimeter and area.',
        steps: [
          { title: 'Scale perimeter by \\(\\frac{1}{2}\\)', note: 'Halve the perimeter.', math: 'P\' = \\frac{1}{2} \\times 36 = 18\\text{ cm}' },
          { title: 'Scale area by \\(\\left(\\frac{1}{2}\\right)^2\\)', note: 'Squaring \\(\\frac{1}{2}\\) gives \\(\\frac{1}{4}\\).', math: 'A\' = \\frac{1}{4} \\times 80 = 20\\text{ cm}^2' },
          { title: 'Check why', note: 'Both length and breadth halve, cutting area to one quarter.', math: '\\frac{1}{2} \\times \\frac{1}{2} = \\frac{1}{4} \\;\\checkmark' },
        ],
        answer: 'New perimeter \\(= 18\\text{ cm}\\); new area \\(= 20\\text{ cm}^2\\).',
      },
      {
        levelTag: 'Level 3',
        prompt: 'A shape’s area increases from \\(12\\text{ cm}^2\\) to \\(192\\text{ cm}^2\\) under an enlargement. Find the scale factor \\(k\\) and the factor by which its perimeter increases.',
        steps: [
          { title: 'Compute the area ratio \\(k^2\\)', note: 'Divide image area by original area.', math: 'k^2 = \\frac{192}{12} = 16' },
          { title: 'Take the positive square root', note: 'Scale factor is positive.', math: 'k = \\sqrt{16} = 4' },
          { title: 'State perimeter multiplier', note: 'Perimeter multiplies by \\(k\\).', math: 'P\' = 4P' },
        ],
        answer: 'Scale factor \\(k = 4\\); perimeter multiplies by \\(4\\).',
      },
    ],
    guided: {
      prompt: 'A triangle on a grid has vertices \\((0; 0),\\; (4; 0),\\; (0; 3)\\) and is enlarged by \\(k = 2\\). Compare original and image perimeters and areas.',
      hint: 'Original right triangle has sides \\(3, 4, 5\\), so \\(P = 12\\) and \\(A = 6\\).',
      solution: 'Original \\(P = 12,\\; A = 6\\). Image \\(P\' = 2(12) = 24\\) and \\(A\' = 2^2(6) = 24\\).',
    },
    independent: [
      { prompt: 'A square of area \\(9\\text{ cm}^2\\) is enlarged by \\(k = 5\\). Find its new area.', solution: '\\(5^2 \\times 9 = 225\\text{ cm}^2\\).' },
      { prompt: 'If a reduction divides every side by 3 (\\(k = \\frac{1}{3}\\)), what fraction of the original area remains?', solution: '\\(\\left(\\frac{1}{3}\\right)^2 = \\frac{1}{9}\\).' },
      { prompt: 'Two similar triangles have areas \\(25\\text{ cm}^2\\) and \\(100\\text{ cm}^2\\). Find the ratio of their perimeters.', solution: '\\(k^2 = \\frac{100}{25} = 4 \\implies k = 2\\), so perimeters are in ratio \\(1 : 2\\).' },
    ],
    application: {
      prompt: 'A school mural in Soweto is enlarged from a small design (area \\(0{,}5\\text{ m}^2\\), border trim \\(3\\text{ m}\\)) by scale factor \\(k = 4\\). How much border trim and how many square metres of paint are needed?',
      solution: 'Border trim (perimeter) \\(= 4 \\times 3 = 12\\text{ m}\\). Paint area \\(= 4^2 \\times 0{,}5 = 16 \\times 0{,}5 = 8\\text{ m}^2\\).',
    },
  },
];
