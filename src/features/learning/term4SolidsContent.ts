import type { FormulaPathwaySection } from './FormulaPathway';

export type Solids3DVisualKind = 'platonic-solids' | 'curved-surfaces' | 'hinged-nets';
export type SurfaceVolumeVisualKind = 'unit-ladder' | 'surface-area-net' | 'volume-capacity' | 'dimension-scaling';

export type Solids3DSection = FormulaPathwaySection<Solids3DVisualKind>;
export type SurfaceVolumeSection = FormulaPathwaySection<SurfaceVolumeVisualKind>;

export const SOLIDS_3D_TOPIC = 'GEOMETRY-OF-3D-OBJECTS';
export const SURFACE_VOLUME_TOPIC = 'SURFACE-AREA-AND-VOLUME';

export const SOLIDS_3D_SECTIONS: readonly Solids3DSection[] = [
  {
    id: 'T4-3D-01',
    subtopicId: 't4-platonic-solids',
    group: 'Platonic solids',
    skillCode: 'G9.3D.PLATONIC_NETS',
    title: 'The five Platonic solids',
    goal: 'Classify all five Platonic solids and verify Euler’s formula.',
    hook: 'Only five 3D shapes can be built from identical regular polygons.',
    visualPrompt: 'Switch between all five Platonic solids and drag to spin them in 3D.',
    visual: 'platonic-solids',
    teaching: {
      prerequisite: "Count the flat faces, line segments where two faces meet, and points where edges meet on a cube.",
      reasoning: "A Platonic solid repeats one regular polygon with the same meeting pattern at each vertex. Three or more face angles must fit around a corner with a sum below 360°. Regular hexagons already meet flat in threes.",
      notation: "F is the number of faces, V vertices and E edges. Euler's relation uses unitless counts. A vertex is one corner, often shared by several faces.",
      conditions: "The relation shown holds for convex polyhedra. A convex polyhedron like a rectangular box can obey it while failing the regular-face condition.",
      misconception: "Counting every face perimeter counts each shared edge twice. Equal-looking faces on a drawing do not prove regularity.",
      check: {
        prompt: "A regular solid has 8 triangular faces and 12 edges. Find its vertices with Euler's relation.",
        solution: "6. \\(8+V-12=2\\) gives \\(V=6\\). This is an octahedron."
      }
    },
    formulaCard: {
      title: 'Euler’s formula for convex polyhedra',
      primaryFormula: 'F + V - E = 2',
      chips: [
        { label: 'Tetrahedron', tex: 'F=4,\\; V=4,\\; E=6' },
        { label: 'Cube', tex: 'F=6,\\; V=8,\\; E=12' },
        { label: 'Octahedron', tex: 'F=8,\\; V=6,\\; E=12' },
        { label: 'Dodecahedron', tex: 'F=12,\\; V=20,\\; E=30' },
      ],
      alignedDerivation: '\\begin{aligned} \\text{Cube: } F + V - E &= 6 + 8 - 12 = 2 \\\\ \\text{Icosahedron: } F + V - E &= 20 + 12 - 30 = 2 \\\\ \\text{Vertex angle sum} &< 360^\\circ \\text{ at every corner} \\end{aligned}',
      trap: 'Regular hexagons have \\(120^\\circ\\) corners, so three hexagons sum to \\(360^\\circ\\) and lie flat instead of closing into a 3D solid.',
    },
    examples: [
      {
        levelTag: 'Level 1',
        prompt: 'Verify Euler’s formula for a regular octahedron.',
        steps: [
          { title: 'List faces, vertices and edges', note: 'An octahedron has 8 triangular faces, 6 vertices, and 12 edges.', math: 'F = 8, \\quad V = 6, \\quad E = 12' },
          { title: 'Substitute into Euler’s formula', note: 'Evaluate \\(F + V - E\\).', math: 'F + V - E = 8 + 6 - 12' },
          { title: 'Check the invariant', note: 'The result equals 2.', math: '14 - 12 = 2 \\;\\checkmark' },
        ],
        answer: '\\(8 + 6 - 12 = 2\\), confirming Euler’s formula.',
      },
      {
        levelTag: 'Level 2',
        prompt: 'A regular dodecahedron has 12 pentagonal faces and 20 vertices. Find its edges \\(E\\).',
        steps: [
          { title: 'Write Euler’s formula', note: 'Rearrange to make \\(E\\) the subject.', math: 'E = F + V - 2' },
          { title: 'Substitute known values', note: 'Use \\(F = 12\\) and \\(V = 20\\).', math: 'E = 12 + 20 - 2' },
          { title: 'Cross-check by counting edges', note: '12 pentagons share every edge in pairs: \\(\\frac{12 \\times 5}{2}\\).', math: 'E = 30 \\quad \\left(\\frac{60}{2} = 30\\right)' },
        ],
        answer: '\\(E = 30\\) edges.',
      },
      {
        levelTag: 'Level 3',
        prompt: 'Explain why a regular icosahedron (5 triangles per vertex) exists, but 6 triangles per vertex cannot form a Platonic solid.',
        steps: [
          { title: 'Find one interior angle', note: 'Every equilateral triangle corner measures \\(60^\\circ\\).', math: '\\angle = 60^\\circ' },
          { title: 'Test 5 triangles at a vertex', note: 'Total angle is less than \\(360^\\circ\\), so the corner folds into 3D.', math: '5 \\times 60^\\circ = 300^\\circ < 360^\\circ' },
          { title: 'Test 6 triangles at a vertex', note: 'Total equals \\(360^\\circ\\), producing a flat tessellation.', math: '6 \\times 60^\\circ = 360^\\circ \\;(\\text{flat plane})' },
        ],
        answer: 'Five triangles sum to \\(300^\\circ < 360^\\circ\\) (closes into 3D); six sum to \\(360^\\circ\\) (flat).',
      },
    ],
    guided: {
      prompt: 'A convex polyhedron has 20 equilateral triangular faces and 30 edges. Find its number of vertices \\(V\\) and name the solid.',
      hint: 'Rearrange \\(F + V - E = 2\\) to \\(V = E - F + 2\\).',
      solution: '\\(V = 30 - 20 + 2 = 12\\). The solid is a regular icosahedron.',
    },
    independent: [
      { prompt: 'Name the Platonic solid with 4 equilateral triangular faces and state \\(F, V, E\\).', solution: 'Regular tetrahedron: \\(F = 4, V = 4, E = 6\\).' },
      { prompt: 'A 12-sided gaming die has 12 identical pentagonal faces. How many vertices does it have if \\(E = 30\\)?', solution: '\\(V = 30 - 12 + 2 = 20\\) vertices (dodecahedron).' },
      { prompt: 'Can four squares meet at every vertex of a convex 3D polyhedron? Give a reason.', solution: 'No: \\(4 \\times 90^\\circ = 360^\\circ\\), which forms a flat grid rather than a closed 3D corner.' },
    ],
    application: {
      prompt: 'A board-game company in Cape Town designs a 20-sided icosahedral die. Each edge gets a \\(1{,}4\\text{ cm}\\) gold trim strip. Find the total length of trim per die.',
      solution: 'An icosahedron has \\(F = 20\\) triangles, so \\(E = \\frac{20 \\times 3}{2} = 30\\) edges. Total trim \\(= 30 \\times 1{,}4 = 42\\text{ cm}\\).',
    },
  },
  {
    id: 'T4-3D-02',
    subtopicId: 't4-curved-surfaces',
    group: 'Curved surfaces',
    skillCode: 'G9.3D.PLATONIC_NETS',
    title: 'Spheres and cylinders',
    goal: 'Compare flat and curved surfaces of spheres and cylinders.',
    hook: 'Why does a soccer ball roll any way while a cold-drink can rolls straight?',
    visualPrompt: 'Toggle Sphere vs Cylinder and adjust radius and height to inspect curved surfaces.',
    visual: 'curved-surfaces',
    teaching: {
      prerequisite: "A circle's circumference is the distance around its boundary. Imagine wrapping paper around a straight cylindrical tin.",
      reasoning: "Cut a cylinder along a straight line from rim to rim and unroll the curved surface. One side of the rectangle spans one complete rim. Its other side is the cylinder height. A sphere has curvature in both directions, so it does not unroll into a rectangle.",
      notation: "C is the rim circumference, r its radius, and \\(\\pi\\) the circumference-to-diameter ratio. The wrap width is C in length units.",
      conditions: "The rectangular wrap model applies to a right circular cylinder. Closed ends are two separate disks when counting surface area.",
      misconception: "The wrap width is \\(2\\pi r\\), not the diameter. The disk areas cannot be counted as part of the rectangle.",
      check: {
        prompt: "A closed tin has radius 4 cm and height 10 cm. Describe the net with exact dimensions.",
        solution: "A rectangle \\(8\\pi\\) cm by 10 cm and two circular disks of radius 4 cm."
      }
    },
    formulaCard: {
      title: 'Curved and flat faces',
      primaryFormula: '\\text{Cylinder wrap width} = C = 2\\pi r',
      chips: [
        { label: 'Sphere', tex: '1\\text{ curved surface},\\; 0\\text{ edges}' },
        { label: 'Cylinder', tex: '2\\text{ flat circles} + 1\\text{ curved wrap}' },
        { label: 'Cylinder edges', tex: '2\\text{ curved circular edges}' },
        { label: 'Vertices', tex: '0\\text{ vertices on both}' },
      ],
      alignedDerivation: '\\begin{aligned} \\text{Sphere: } &\\text{every surface point is distance } r \\text{ from centre} \\\\ \\text{Cylinder: } &\\text{parallel circular bases, radius } r\\text{, height } h \\\\ \\text{Unrolled wrap: } &\\text{rectangle of length } 2\\pi r \\text{ and height } h \\end{aligned}',
      trap: 'A cylinder is not a polyhedron because its curved surface is not a flat polygon.',
    },
    examples: [
      {
        levelTag: 'Level 1',
        prompt: 'Compare the surfaces, edges and vertices of a sphere and a closed cylinder.',
        steps: [
          { title: 'Inspect the sphere', note: 'Smooth everywhere with no corners or joins.', math: '\\text{Sphere: } 0\\text{ flat},\\; 1\\text{ curved},\\; 0\\text{ edges},\\; 0\\text{ vertices}' },
          { title: 'Inspect the cylinder', note: 'Top and bottom are congruent flat circles.', math: '\\text{Cylinder: } 2\\text{ flat},\\; 1\\text{ curved},\\; 2\\text{ curved edges}' },
          { title: 'Note the shared feature', note: 'Neither solid has any sharp vertices.', math: 'V_{\\text{sphere}} = V_{\\text{cylinder}} = 0' },
        ],
        answer: 'Sphere: 1 curved face, 0 edges, 0 vertices. Cylinder: 2 flat + 1 curved face, 2 circular edges, 0 vertices.',
      },
      {
        levelTag: 'Level 2',
        prompt: 'A cylindrical soup tin has radius \\(3{,}5\\text{ cm}\\) and height \\(11\\text{ cm}\\). Find the dimensions of its rectangular paper label (use \\(\\pi \\approx \\frac{22}{7}\\)).',
        steps: [
          { title: 'Match wrap width to circumference', note: 'The label wraps once around the circular base.', math: '\\text{Width} = 2\\pi r' },
          { title: 'Substitute radius', note: 'Use \\(r = 3{,}5 = \\frac{7}{2}\\).', math: '\\text{Width} = 2 \\times \\frac{22}{7} \\times \\frac{7}{2} = 22\\text{ cm}' },
          { title: 'State both dimensions', note: 'Label height matches the tin height.', math: '22\\text{ cm} \\times 11\\text{ cm}' },
        ],
        answer: 'The rectangular label measures \\(22\\text{ cm} \\times 11\\text{ cm}\\).',
      },
      {
        levelTag: 'Level 3',
        prompt: 'A rectangular sheet \\(44\\text{ cm} \\times 15\\text{ cm}\\) is rolled along the \\(44\\text{ cm}\\) edge to form an open cylinder. Find its radius (\\(\\pi \\approx \\frac{22}{7}\\)).',
        steps: [
          { title: 'Equate circumference to rolled edge', note: 'The \\(44\\text{ cm}\\) edge becomes the circle circumference.', math: '2\\pi r = 44' },
          { title: 'Substitute \\(\\pi\\)', note: 'Simplify the coefficient of \\(r\\).', math: '2 \\times \\frac{22}{7} \\times r = 44 \\implies \\frac{44}{7}r = 44' },
          { title: 'Solve for \\(r\\)', note: 'Multiply both sides by \\(\\frac{7}{44}\\).', math: 'r = 7\\text{ cm}' },
        ],
        answer: 'Radius \\(r = 7\\text{ cm}\\) (and height \\(h = 15\\text{ cm}\\)).',
      },
    ],
    guided: {
      prompt: 'A closed cylindrical drum has diameter \\(14\\text{ cm}\\) and height \\(20\\text{ cm}\\). Find the length of its unrolled curved face (use \\(\\pi \\approx \\frac{22}{7}\\)).',
      hint: 'Use \\(C = \\pi d\\) or halve the diameter first to get \\(r = 7\\text{ cm}\\).',
      solution: '\\(C = \\frac{22}{7} \\times 14 = 44\\text{ cm}\\). The unrolled wrap is \\(44\\text{ cm} \\times 20\\text{ cm}\\).',
    },
    independent: [
      { prompt: 'Why can a sphere not be flattened into a single undistorted 2D net?', solution: 'It curves in two directions at once; flattening it always stretches or splits the surface.' },
      { prompt: 'A cylinder has radius \\(5\\text{ cm}\\) and height \\(12\\text{ cm}\\). Find its curved-wrap width using \\(\\pi \\approx 3{,}14\\).', solution: '\\(C = 2 \\times 3{,}14 \\times 5 = 31{,}4\\text{ cm}\\).' },
      { prompt: 'State how many flat faces and how many vertices a hollow open-top cylinder has.', solution: '1 flat circular base, 1 curved surface, and 0 vertices.' },
    ],
    application: {
      prompt: 'A Durban printing press prints labels for cylindrical rooibos tins of radius \\(4\\text{ cm}\\) and height \\(14\\text{ cm}\\), adding \\(1{,}5\\text{ cm}\\) glue overlap. Find the exact cut length of each label (\\(\\pi \\approx 3{,}14\\)).',
      solution: 'Circumference \\(= 2 \\times 3{,}14 \\times 4 = 25{,}12\\text{ cm}\\). With overlap: \\(25{,}12 + 1{,}5 = 26{,}62\\text{ cm}\\) long by \\(14\\text{ cm}\\) high.',
    },
  },
  {
    id: 'T4-3D-03',
    subtopicId: 't4-nets',
    group: 'Nets and models',
    skillCode: 'G9.3D.PLATONIC_NETS',
    title: 'Nets and 3D models',
    goal: 'Match 3D prisms, pyramids and cylinders to their unfolded nets.',
    hook: 'Every cardboard box starts life as one flat folded sheet.',
    visualPrompt: 'Choose a solid and drag the Fold slider to watch the flat 2D net fold into 3D.',
    visual: 'hinged-nets',
    teaching: {
      prerequisite: "Paper panels in a net join along edges. Trace which unjoined edges meet after folding.",
      reasoning: "A net shows every face once. On the closed solid every edge belongs to two faces. Counting every edge around every face therefore counts the total twice.",
      notation: "E is the number of solid edges. The sum counts the number of sides around each face, not the number of outer sides of the flat net.",
      conditions: "The shared-edge rule applies to a closed polyhedron. A valid net folds with each face in its own position and without overlapping faces.",
      misconception: "Six squares are necessary for a cube net, but arranging them in a 2 by 3 rectangle makes faces overlap when folded.",
      check: {
        prompt: "A closed triangular prism has two triangular faces and three rectangular faces. Use face side counts to find the number of edges.",
        solution: "\\((2(3)+3(4))/2=9\\). Each edge was counted from both adjacent faces."
      }
    },
    practicalActivity: {
      title: "Fold and test a cube net",
      scenario: "Use squared paper, a pencil and, if available, scissors and tape. Without materials, use the lesson’s folding model and track which labelled faces can meet.",
      tasks: [
        "Draw four equal squares in a row labelled A, B, C and D. Add E directly above B and F directly below B. Keep each square attached along its full edge.",
        "Predict the face opposite B. Cut around the outside, crease shared edges and fold around B. Track the three pairs of opposite faces.",
        "Sketch a second arrangement of six squares in a 2 by 3 rectangle. Predict where faces will overlap if you try to fold it into a cube."
      ],
      reasoning: [
        "A and C become opposite walls. E and F become another pair of opposite walls. D closes the cube opposite B.",
        "Each face has four edges. Counting 24 face edges counts each cube edge twice, so the cube has 12 edges.",
        "At the middle crossings of the 2 by 3 grid, four square corners meet. That cannot fold to a cube corner, which uses three squares."
      ]
    },
    formulaCard: {
      title: 'Reading a 3D net',
      primaryFormula: 'E = \\frac{\\sum \\text{sides of all faces}}{2}',
      chips: [
        { label: 'Cube net', tex: '6\\text{ congruent squares}' },
        { label: 'Rect prism', tex: '3\\text{ congruent rectangle pairs}' },
        { label: 'Tri prism', tex: '2\\text{ triangles} + 3\\text{ rectangles}' },
        { label: 'Sq pyramid', tex: '1\\text{ square} + 4\\text{ isosceles triangles}' },
      ],
      alignedDerivation: '\\begin{aligned} \\text{Triangular prism faces: } &2(3) + 3(4) = 18\\text{ face sides} \\\\ \\text{Edges when folded: } E &= \\frac{18}{2} = 9 \\\\ \\text{Euler check: } F + V - E &= 5 + 6 - 9 = 2 \\end{aligned}',
      trap: 'Every pair of edges that glue together when folded must have the exact same length.',
    },
    examples: [
      {
        levelTag: 'Level 1',
        prompt: 'A net consists of 1 square of side \\(6\\text{ cm}\\) and 4 congruent isosceles triangles of base \\(6\\text{ cm}\\). Identify the 3D solid.',
        steps: [
          { title: 'Identify the base', note: 'One square polygon sits at the centre.', math: '\\text{Base} = 1\\text{ square}' },
          { title: 'Identify lateral faces', note: 'Four triangles attach to the four square sides and meet at one apex.', math: '\\text{Lateral faces} = 4\\text{ triangles}' },
          { title: 'Name the solid', note: 'Pyramids are named by their base shape.', math: '\\text{Square-based pyramid } (F=5,\\; V=5,\\; E=8)' },
        ],
        answer: 'A square-based pyramid.',
      },
      {
        levelTag: 'Level 2',
        prompt: 'Check whether a net of 2 equilateral triangles (side \\(5\\text{ cm}\\)) and 3 rectangles (\\(5\\text{ cm} \\times 9\\text{ cm}\\)) folds cleanly.',
        steps: [
          { title: 'Check base perimeter vs rectangles', note: 'Each triangle has 3 sides of \\(5\\text{ cm}\\), matching the 3 rectangle widths.', math: '3 \\times 5\\text{ cm} = 3\\text{ matching edges}' },
          { title: 'Check prism length edges', note: 'All three rectangles share the same length \\(9\\text{ cm}\\).', math: '\\text{Prism length} = 9\\text{ cm}' },
          { title: 'Count \\(F, V, E\\)', note: 'Confirm Euler’s formula holds.', math: 'F = 5,\\; V = 6,\\; E = 9 \\implies 5 + 6 - 9 = 2' },
        ],
        answer: 'Yes — it folds cleanly into a right triangular prism.',
      },
      {
        levelTag: 'Level 3',
        prompt: 'In a cross-shaped cube net, the centre square is labelled \\(B\\) (bottom), with \\(N, S, W, E\\) around it and \\(T\\) attached below \\(S\\). Which face is opposite \\(W\\)?',
        steps: [
          { title: 'Fix the bottom face', note: 'Keep \\(B\\) flat on the table.', math: 'B = \\text{bottom}' },
          { title: 'Fold the four walls up', note: '\\(W\\) rises on the left; \\(E\\) rises directly across on the right.', math: 'W \\leftrightarrow E, \\quad N \\leftrightarrow S' },
          { title: 'Close the lid', note: '\\(T\\) folds over \\(S\\) to become the top face opposite \\(B\\).', math: 'T \\leftrightarrow B' },
        ],
        answer: 'Face \\(E\\) is opposite face \\(W\\).',
      },
    ],
    guided: {
      prompt: 'A net has 2 congruent circles of radius \\(4\\text{ cm}\\) attached to opposite sides of a rectangle. What width must the rectangle have to fold into a closed cylinder (\\(\\pi \\approx 3{,}14\\))?',
      hint: 'The rectangle edge touching each circle must match the circle’s circumference.',
      solution: 'Width \\(= 2\\pi r = 2 \\times 3{,}14 \\times 4 = 25{,}12\\text{ cm}\\).',
    },
    independent: [
      { prompt: 'Name the solid formed by folding 6 identical squares arranged in a T-shape.', solution: 'A cube.' },
      { prompt: 'Use \\(E = \\frac{\\sum \\text{face sides}}{2}\\) to find the edges of a square pyramid (1 square + 4 triangles).', solution: '\\(E = \\frac{1(4) + 4(3)}{2} = \\frac{16}{2} = 8\\) edges.' },
      { prompt: 'Why can a net with 2 circles and a rectangle of width \\(2r\\) never fold into a closed cylinder?', solution: 'The circle perimeter is \\(2\\pi r \\approx 6{,}28r\\), which is much longer than \\(2r\\), leaving a huge gap.' },
    ],
    application: {
      prompt: 'A bakery folds flat cardboard nets into rectangular cake boxes measuring \\(25\\text{ cm} \\times 25\\text{ cm} \\times 12\\text{ cm}\\). Find the minimum flat cardboard area needed per net (ignoring glue tabs).',
      solution: 'Two \\(25 \\times 25\\) faces \\(= 1\\,250\\text{ cm}^2\\) plus four \\(25 \\times 12\\) walls \\(= 1\\,200\\text{ cm}^2\\). Total net area \\(= 2\\,450\\text{ cm}^2\\).',
    },
  },
];

export const SURFACE_VOLUME_SECTIONS: readonly SurfaceVolumeSection[] = [
  {
    id: 'T4-SV-01',
    subtopicId: 't4-units',
    group: 'SI units & conversions',
    skillCode: 'G9.VOL.UNITS_SURFACE_AREA',
    title: 'Area, volume and capacity units',
    goal: 'Convert square, cubic and liquid capacity SI units reliably.',
    hook: 'One cubic metre holds one million cubic centimetres — not one hundred.',
    visualPrompt: 'Slide the edge length and compare linear, square, cubic and litre conversions.',
    visual: 'unit-ladder',
    teaching: {
      prerequisite: "A square centimetre measures a surface. A cubic centimetre is the space in a 1 cm by 1 cm by 1 cm cube.",
      reasoning: "Converting a volume repeats the length conversion in three directions. A litre is 1 000 millilitres, and a millilitre occupies one cubic centimetre.",
      notation: "cm³ and m³ measure volume. mL, L and kL measure capacity. The three crossed lengths account for the exponent 3.",
      conditions: "Use internal dimensions for capacity. Keep every length in a common unit before multiplying.",
      misconception: "\\(1\\) m equals \\(100\\) cm, so \\(1\\) m³ equals \\(100^3\\) cm³. Multiplying by 100 scales only one dimension.",
      check: {
        prompt: "A container has an internal volume of 2 400 cm³. Give its capacity in millilitres and litres.",
        solution: "2 400 mL, or 2.4 L."
      }
    },
    formulaCard: {
      title: 'Square, cubic and capacity bridges',
      primaryFormula: '1\\text{ cm}^3 = 1\\text{ mL}, \\quad 1\\text{ L} = 1\\,000\\text{ cm}^3, \\quad 1\\text{ m}^3 = 1\\,000\\text{ L} = 1\\text{ kL}',
      chips: [
        { label: 'Length', tex: '1\\text{ m} = 100\\text{ cm}' },
        { label: 'Area (square)', tex: '1\\text{ m}^2 = 100^2 = 10\\,000\\text{ cm}^2' },
        { label: 'Volume (cube)', tex: '1\\text{ m}^3 = 100^3 = 1\\,000\\,000\\text{ cm}^3' },
        { label: 'mm³ to cm³', tex: '1\\text{ cm}^3 = 10^3 = 1\\,000\\text{ mm}^3' },
      ],
      alignedDerivation: '\\begin{aligned} 1\\text{ m}^3 &= 100\\text{ cm} \\times 100\\text{ cm} \\times 100\\text{ cm} \\\\ &= 1\\,000\\,000\\text{ cm}^3 \\\\ &= 1\\,000\\text{ L} = 1\\text{ kL} \\end{aligned}',
      trap: 'Square the conversion factor for area (\\(\\times 100^2\\)) and cube it for volume (\\(\\times 100^3\\)).',
    },
    examples: [
      {
        levelTag: 'Level 1',
        prompt: 'Convert \\(3{,}5\\text{ L}\\) into \\(\\text{cm}^3\\) and \\(\\text{mL}\\).',
        steps: [
          { title: 'Recall the litre bridge', note: 'Every litre equals \\(1\\,000\\text{ cm}^3\\).', math: '1\\text{ L} = 1\\,000\\text{ cm}^3 = 1\\,000\\text{ mL}' },
          { title: 'Multiply by 1 000', note: 'Move the decimal point three places right.', math: '3{,}5 \\times 1\\,000 = 3\\,500\\text{ cm}^3' },
          { title: 'State capacity in mL', note: '\\(1\\text{ cm}^3 = 1\\text{ mL}\\).', math: '3\\,500\\text{ cm}^3 = 3\\,500\\text{ mL}' },
        ],
        answer: '\\(3\\,500\\text{ cm}^3 = 3\\,500\\text{ mL}\\).',
      },
      {
        levelTag: 'Level 2',
        prompt: 'Convert \\(0{,}04\\text{ m}^3\\) to \\(\\text{cm}^3\\) and to litres.',
        steps: [
          { title: 'Cube the linear factor', note: '\\(1\\text{ m} = 100\\text{ cm}\\), so cube 100.', math: '1\\text{ m}^3 = 100^3\\text{ cm}^3 = 1\\,000\\,000\\text{ cm}^3' },
          { title: 'Convert to \\(\\text{cm}^3\\)', note: 'Multiply \\(0{,}04\\) by \\(10^6\\).', math: '0{,}04 \\times 1\\,000\\,000 = 40\\,000\\text{ cm}^3' },
          { title: 'Convert to litres', note: 'Divide \\(\\text{cm}^3\\) by \\(1\\,000\\) (or multiply \\(\\text{m}^3\\) by \\(1\\,000\\)).', math: '40\\,000 \\div 1\\,000 = 40\\text{ L}' },
        ],
        answer: '\\(40\\,000\\text{ cm}^3 = 40\\text{ L}\\).',
      },
      {
        levelTag: 'Level 3',
        prompt: 'Convert \\(45\\,000\\text{ mm}^2\\) to \\(\\text{cm}^2\\), and \\(45\\,000\\text{ mm}^3\\) to \\(\\text{mL}\\).',
        steps: [
          { title: 'Convert square millimetres', note: 'Divide by \\(10^2 = 100\\).', math: '45\\,000 \\div 100 = 450\\text{ cm}^2' },
          { title: 'Convert cubic millimetres', note: 'Divide by \\(10^3 = 1\\,000\\).', math: '45\\,000 \\div 1\\,000 = 45\\text{ cm}^3' },
          { title: 'Match to millilitres', note: '\\(1\\text{ cm}^3 = 1\\text{ mL}\\).', math: '45\\text{ cm}^3 = 45\\text{ mL}' },
        ],
        answer: '\\(450\\text{ cm}^2\\) and \\(45\\text{ mL}\\).',
      },
    ],
    guided: {
      prompt: 'Convert \\(2{,}4\\text{ m}^3\\) to litres and kilolitres.',
      hint: 'Remember \\(1\\text{ m}^3 = 1\\text{ kL} = 1\\,000\\text{ L}\\).',
      solution: '\\(2{,}4\\text{ m}^3 = 2{,}4\\text{ kL} = 2\\,400\\text{ L}\\).',
    },
    independent: [
      { prompt: 'Convert \\(750\\text{ cm}^3\\) to litres.', solution: '\\(750 \\div 1\\,000 = 0{,}75\\text{ L}\\).' },
      { prompt: 'Convert \\(1{,}8\\text{ m}^2\\) to \\(\\text{cm}^2\\).', solution: '\\(1{,}8 \\times 10\\,000 = 18\\,000\\text{ cm}^2\\).' },
      { prompt: 'Convert \\(6\\,200\\text{ mL}\\) to \\(\\text{cm}^3\\) and \\(\\text{L}\\).', solution: '\\(6\\,200\\text{ cm}^3 = 6{,}2\\text{ L}\\).' },
    ],
    application: {
      prompt: 'A school rainwater JoJo tank holds \\(2{,}5\\text{ kL}\\). How many \\(500\\text{ mL}\\) reusable water bottles can it fill?',
      solution: '\\(2{,}5\\text{ kL} = 2\\,500\\text{ L} = 2\\,500\\,000\\text{ mL}\\). Bottles \\(= 2\\,500\\,000 \\div 500 = 5\\,000\\) bottles.',
    },
  },
  {
    id: 'T4-SV-02',
    subtopicId: 't4-surface-area',
    group: 'Surface area',
    skillCode: 'G9.VOL.UNITS_SURFACE_AREA',
    title: 'Surface area via nets',
    goal: 'Calculate total outer surface area of prisms and cylinders from nets.',
    hook: 'Unfold the 3D object into its net — then add every face.',
    visualPrompt: 'Pick a prism or cylinder, slide Unfold, and watch each face add to total SA.',
    visual: 'surface-area-net',
    teaching: {
      prerequisite: "Lay out a right prism as a net. Find the two identical ends and count the faces connecting them.",
      reasoning: "Each side face has area equal to one base edge times the common height. Adding them gives the base perimeter times height. Add both base areas when the prism is closed.",
      notation: "SA is total surface area, \\(A_{\\text{base}}\\) is one base area, \\(P_{\\text{base}}\\) its perimeter and h the perpendicular distance between the bases.",
      conditions: "The formula is for a closed right prism. A right circular cylinder uses the same wrap reasoning. Omit any missing face for an open container and report square units.",
      misconception: "Volume counts the space inside. Surface area counts the faces or covering needed.",
      check: {
        prompt: "An open box has a square 4 cm base and height 5 cm. How much surface is present, and which part is omitted?",
        solution: "\\(4^2+(4\\cdot4)(5)=96\\) cm². There is no top square."
      }
    },
    formulaCard: {
      title: 'Total surface area formulae',
      primaryFormula: '\\text{SA} = 2A_{\\text{base}} + P_{\\text{base}} \\cdot h',
      chips: [
        { label: 'Cube', tex: '\\text{SA} = 6s^2' },
        { label: 'Rect prism', tex: '\\text{SA} = 2(lb + lh + bh)' },
        { label: 'Tri prism', tex: '\\text{SA} = b_{\\triangle}h_{\\triangle} + P_{\\triangle}H' },
        { label: 'Closed cylinder', tex: '\\text{SA} = 2\\pi r^2 + 2\\pi rh' },
      ],
      alignedDerivation: '\\begin{aligned} \\text{Cylinder } (r=5,\\; h=10): \\quad \\text{SA} &= 2\\pi r^2 + 2\\pi rh \\\\ &= 2\\pi(5)^2 + 2\\pi(5)(10) \\\\ &= 50\\pi + 100\\pi = 150\\pi \\approx 471{,}2\\text{ cm}^2 \\end{aligned}',
      trap: 'Always check whether a container is closed (\\(2\\pi r^2\\)) or open-top (\\(1\\pi r^2\\)) before adding the circular ends.',
    },
    examples: [
      {
        levelTag: 'Level 1',
        prompt: 'Find the total surface area of a closed rectangular prism measuring \\(8\\text{ cm} \\times 5\\text{ cm} \\times 4\\text{ cm}\\).',
        steps: [
          { title: 'Write the net formula', note: 'Six faces form three opposite congruent pairs.', math: '\\text{SA} = 2(lb + lh + bh)' },
          { title: 'Substitute dimensions', note: 'Let \\(l = 8,\\; b = 5,\\; h = 4\\).', math: '\\text{SA} = 2(8 \\times 5 + 8 \\times 4 + 5 \\times 4)' },
          { title: 'Evaluate cleanly', note: 'Add inside brackets first, then double.', math: '\\text{SA} = 2(40 + 32 + 20) = 2(92) = 184\\text{ cm}^2' },
        ],
        answer: '\\(184\\text{ cm}^2\\).',
      },
      {
        levelTag: 'Level 2',
        prompt: 'Find the total surface area of a right-triangular prism with right-triangle base sides \\(3\\text{ cm}, 4\\text{ cm}, 5\\text{ cm}\\) and length \\(10\\text{ cm}\\).',
        steps: [
          { title: 'Find both triangular ends', note: 'Two right triangles combine to \\(b \\times h\\).', math: '2A_{\\triangle} = 2\\left(\\frac{1}{2} \\times 3 \\times 4\\right) = 12\\text{ cm}^2' },
          { title: 'Find the three rectangular walls', note: 'Perimeter of base times prism length.', math: 'P_{\\triangle} \\cdot H = (3 + 4 + 5) \\times 10 = 120\\text{ cm}^2' },
          { title: 'Add ends and wrap', note: 'Combine all 5 net faces.', math: '\\text{SA} = 12 + 120 = 132\\text{ cm}^2' },
        ],
        answer: '\\(132\\text{ cm}^2\\).',
      },
      {
        levelTag: 'Level 3',
        prompt: 'Find the exterior surface area of an open-top cylindrical paint bucket with radius \\(7\\text{ cm}\\) and height \\(20\\text{ cm}\\) (use \\(\\pi \\approx \\frac{22}{7}\\)).',
        steps: [
          { title: 'Adapt formula for open top', note: 'Include only one circular base plus the curved wall.', math: '\\text{SA}_{\\text{open}} = \\pi r^2 + 2\\pi rh' },
          { title: 'Calculate each part', note: 'Notice \\(7\\) cancels cleanly with \\(\\frac{22}{7}\\).', math: '\\frac{22}{7}(49) + 2\\left(\\frac{22}{7}\\right)(7)(20) = 154 + 880' },
          { title: 'Sum the areas', note: 'Give answer in square centimetres.', math: '\\text{SA}_{\\text{open}} = 1\\,034\\text{ cm}^2' },
        ],
        answer: '\\(1\\,034\\text{ cm}^2\\).',
      },
    ],
    guided: {
      prompt: 'Find the total surface area of a closed cylinder with radius \\(5\\text{ cm}\\) and height \\(10\\text{ cm}\\) (use \\(\\pi \\approx 3{,}14\\)).',
      hint: 'Use \\(\\text{SA} = 2\\pi r^2 + 2\\pi rh\\).',
      solution: '\\(2(3{,}14)(25) + 2(3{,}14)(5)(10) = 157 + 314 = 471\\text{ cm}^2\\).',
    },
    independent: [
      { prompt: 'Find the surface area of a cube with edge length \\(6\\text{ cm}\\).', solution: '\\(\\text{SA} = 6 \\times 6^2 = 216\\text{ cm}^2\\).' },
      { prompt: 'Find the surface area of a box measuring \\(10\\text{ cm} \\times 4\\text{ cm} \\times 3\\text{ cm}\\).', solution: '\\(2(40 + 30 + 12) = 164\\text{ cm}^2\\).' },
      { prompt: 'A closed cylinder has diameter \\(14\\text{ cm}\\) and height \\(10\\text{ cm}\\). Find its surface area (\\(\\pi \\approx \\frac{22}{7}\\)).', solution: '\\(r = 7\\text{ cm}\\); \\(\\text{SA} = 2(\\frac{22}{7})(49) + 2(\\frac{22}{7})(7)(10) = 308 + 440 = 748\\text{ cm}^2\\).' },
    ],
    application: {
      prompt: 'A Johannesburg workshop coats the outside of a closed steel water drum (\\(r = 0{,}5\\text{ m},\\; h = 1{,}4\\text{ m}\\)) with anti-rust paint costing R45 per \\(\\text{m}^2\\). Estimate the paint cost (\\(\\pi \\approx 3{,}14\\)).',
      solution: '\\(\\text{SA} = 2(3{,}14)(0{,}25) + 2(3{,}14)(0{,}5)(1{,}4) = 1{,}57 + 4{,}396 = 5{,}966\\text{ m}^2\\). Cost \\(\\approx 5{,}966 \\times 45 = \\text{R}268{,}47\\).',
    },
  },
  {
    id: 'T4-SV-03',
    subtopicId: 't4-volume',
    group: 'Volume and capacity',
    skillCode: 'G9.VOL.VOLUME_SCALING',
    title: 'Volume and capacity',
    goal: 'Calculate prism and cylinder volume and convert directly to litres.',
    hook: 'Every right prism or cylinder stacks identical base slices up to height h.',
    visualPrompt: 'Adjust the base dimensions and height to inspect live volume and litre capacity.',
    visual: 'volume-capacity',
    teaching: {
      prerequisite: "Stack identical layers of cubes. Each layer fills the base and the height counts the layers.",
      reasoning: "A prism or cylinder keeps the same cross-sectional area through its height. Multiplying one cross-section by the height accounts for all the layers.",
      notation: "V is volume, \\(A_{\\text{base}}\\) is base area and h is perpendicular height. Square length units times length units give cubic units.",
      conditions: "Use for a constant cross-section parallel to the base. Use inside measurements for capacity and convert units consistently.",
      misconception: "A pyramid has cross-sections that get smaller. Multiplying its base area by height would overestimate its volume.",
      check: {
        prompt: "A right prism has internal base area 45 cm² and height 8 cm. What volume and capacity does it have?",
        solution: "\\(45(8)=360\\) cm³, equivalent to 360 mL."
      }
    },
    formulaCard: {
      title: 'Volume of right prisms and cylinders',
      primaryFormula: 'V = A_{\\text{base}} \\times h',
      chips: [
        { label: 'Cube', tex: 'V = s^3' },
        { label: 'Rect prism', tex: 'V = l \\times b \\times h' },
        { label: 'Tri prism', tex: 'V = \\tfrac{1}{2} b_{\\triangle} h_{\\triangle} \\cdot H' },
        { label: 'Cylinder', tex: 'V = \\pi r^2 h' },
      ],
      alignedDerivation: '\\begin{aligned} \\text{Cylinder } (r=7\\text{ cm},\\; h=10\\text{ cm}): \\quad V &= \\pi r^2 h \\\\ &= \\frac{22}{7} \\times 7^2 \\times 10 \\\\ &= 1\\,540\\text{ cm}^3 = 1{,}54\\text{ L} \\end{aligned}',
      trap: 'Always square the radius \\(r\\) (never the diameter) in \\(V = \\pi r^2 h\\), and match units before multiplying.',
    },
    examples: [
      {
        levelTag: 'Level 1',
        prompt: 'A rectangular fish tank measures \\(60\\text{ cm} \\times 30\\text{ cm} \\times 40\\text{ cm}\\). Find its capacity in litres.',
        steps: [
          { title: 'Write volume formula', note: 'Multiply base area by height.', math: 'V = l \\times b \\times h' },
          { title: 'Compute cubic centimetres', note: 'All dimensions are already in cm.', math: 'V = 60 \\times 30 \\times 40 = 72\\,000\\text{ cm}^3' },
          { title: 'Convert to litres', note: 'Divide by \\(1\\,000\\) since \\(1\\text{ L} = 1\\,000\\text{ cm}^3\\).', math: '72\\,000 \\div 1\\,000 = 72\\text{ L}' },
        ],
        answer: '\\(72\\text{ L}\\).',
      },
      {
        levelTag: 'Level 2',
        prompt: 'A triangular-prism camping tent has triangular base \\(2\\text{ m}\\) wide, \\(1{,}5\\text{ m}\\) tall, and length \\(3\\text{ m}\\). Find its volume.',
        steps: [
          { title: 'Find triangular base area', note: 'Use \\(A_{\\triangle} = \\frac{1}{2}bh\\).', math: 'A_{\\text{base}} = \\frac{1}{2} \\times 2 \\times 1{,}5 = 1{,}5\\text{ m}^2' },
          { title: 'Multiply by prism length', note: 'The length \\(3\\text{ m}\\) is perpendicular to the triangle.', math: 'V = A_{\\text{base}} \\times H = 1{,}5 \\times 3' },
          { title: 'State volume with units', note: 'Volume is measured in cubic metres.', math: 'V = 4{,}5\\text{ m}^3' },
        ],
        answer: '\\(4{,}5\\text{ m}^3\\).',
      },
      {
        levelTag: 'Level 3',
        prompt: 'Exactly \\(15{,}4\\text{ L}\\) of water is poured into a cylindrical bucket of radius \\(14\\text{ cm}\\). Find the water depth \\(h\\) (\\(\\pi \\approx \\frac{22}{7}\\)).',
        steps: [
          { title: 'Convert capacity to \\(\\text{cm}^3\\)', note: 'Match the radius unit (cm).', math: 'V = 15{,}4 \\times 1\\,000 = 15\\,400\\text{ cm}^3' },
          { title: 'Find base area', note: 'Compute \\(\\pi r^2\\).', math: 'A_{\\text{base}} = \\frac{22}{7} \\times 14^2 = 616\\text{ cm}^2' },
          { title: 'Solve for depth \\(h\\)', note: 'Divide volume by base area.', math: 'h = \\frac{15\\,400}{616} = 25\\text{ cm}' },
        ],
        answer: 'Water depth \\(h = 25\\text{ cm}\\).',
      },
    ],
    guided: {
      prompt: 'A cylindrical coffee tin has radius \\(5\\text{ cm}\\) and height \\(14\\text{ cm}\\). Find its volume in \\(\\text{cm}^3\\) and capacity in \\(\\text{L}\\) (\\(\\pi \\approx 3{,}14\\)).',
      hint: 'Compute \\(V = 3{,}14 \\times 5^2 \\times 14\\), then divide by \\(1\\,000\\).',
      solution: '\\(V = 3{,}14 \\times 25 \\times 14 = 1\\,099\\text{ cm}^3 = 1{,}099\\text{ L}\\).',
    },
    independent: [
      { prompt: 'Find the volume of a cube of edge \\(5\\text{ cm}\\).', solution: '\\(V = 5^3 = 125\\text{ cm}^3\\).' },
      { prompt: 'A rectangular crate measures \\(50\\text{ cm} \\times 40\\text{ cm} \\times 30\\text{ cm}\\). Find its litre capacity.', solution: '\\(V = 60\\,000\\text{ cm}^3 = 60\\text{ L}\\).' },
      { prompt: 'A cylinder has diameter \\(20\\text{ cm}\\) and height \\(15\\text{ cm}\\). Find its volume (\\(\\pi \\approx 3{,}14\\)).', solution: '\\(r = 10\\text{ cm}\\); \\(V = 3{,}14 \\times 100 \\times 15 = 4\\,710\\text{ cm}^3 = 4{,}71\\text{ L}\\).' },
    ],
    application: {
      prompt: 'A cylindrical JoJo water tank has radius \\(1\\text{ m}\\) and height \\(2{,}1\\text{ m}\\). How many kilolitres does it hold when filled to \\(80\\%\\) capacity (\\(\\pi \\approx \\frac{22}{7}\\))?',
      solution: 'Full volume \\(= \\frac{22}{7} \\times 1^2 \\times 2{,}1 = 6{,}6\\text{ m}^3 = 6{,}6\\text{ kL}\\). At \\(80\\%\\): \\(0{,}8 \\times 6{,}6 = 5{,}28\\text{ kL}\\).',
    },
  },
  {
    id: 'T4-SV-04',
    subtopicId: 't4-scaling-volume',
    group: 'Dimensional scaling',
    skillCode: 'G9.VOL.VOLUME_SCALING',
    title: 'Doubling dimensions',
    goal: 'Predict how multiplying 1, 2 or 3 dimensions scales SA and volume.',
    hook: 'Double every side of a water tank — you get 8 times the water!',
    visualPrompt: 'Slide scale factor k and compare Linear (×k), Surface Area (×k²) and Volume (×k³).',
    visual: 'dimension-scaling',
    teaching: {
      prerequisite: "A box doubled in every direction is two boxes wide, two deep and two high.",
      reasoning: "Uniform scaling applies k once to each edge, twice to each face area and three times to the volume. A photograph of one face cannot show the depth factor.",
      notation: "k is the dimensionless length scale factor. L, SA and V mean a length, surface area and volume. Primes or new subscripts identify scaled values.",
      conditions: "Use positive k and the same scale on every dimension. Multiply the actual changed dimensions if the scaling is uneven.",
      misconception: "Doubling all dimensions multiplies volume by 8. Doubling height alone with the same base area only doubles it.",
      check: {
        prompt: "A model box is scaled uniformly by \\(1/2\\). What fraction of its original surface area and volume remain?",
        solution: "\\((1/2)^2=1/4\\) of the area and \\((1/2)^3=1/8\\) of the volume."
      }
    },
    formulaCard: {
      title: '3D scaling laws',
      primaryFormula: 'L_{\\text{new}} = kL, \\quad \\text{SA}_{\\text{new}} = k^2 \\cdot \\text{SA}, \\quad V_{\\text{new}} = k^3 \\cdot V',
      chips: [
        { label: 'Double 1 edge', tex: 'V_{\\text{new}} = 2V' },
        { label: 'Double 2 edges', tex: 'V_{\\text{new}} = 4V' },
        { label: 'Double all 3', tex: '\\text{SA} \\times 4,\\; V \\times 8' },
        { label: 'Double cylinder r', tex: 'V = \\pi(2r)^2 h = 4V' },
      ],
      alignedDerivation: '\\begin{aligned} V_{\\text{new}} &= (kl)(kb)(kh) \\\\ &= k^3 (lbh) = k^3 V \\\\ \\text{At } k = 2: \\quad V_{\\text{new}} &= 2^3 V = 8V \\end{aligned}',
      trap: 'Doubling only a cylinder’s radius quadruples volume (\\(r^2\\) appears twice!), while doubling only height just doubles volume.',
    },
    examples: [
      {
        levelTag: 'Level 1',
        prompt: 'A box has volume \\(24\\text{ cm}^3\\). Find its new volume if (a) only height doubles, and (b) all three dimensions double.',
        steps: [
          { title: 'Double one dimension', note: 'Only \\(h\\) gets a factor of 2.', math: 'V_a = 2 \\times 24 = 48\\text{ cm}^3' },
          { title: 'Double all three dimensions', note: 'Each of \\(l, b, h\\) doubles: \\(2 \\times 2 \\times 2 = 2^3\\).', math: 'V_b = 2^3 \\times 24 = 8 \\times 24' },
          { title: 'Compute final volume', note: 'Compare \\(48\\) vs \\(192\\).', math: 'V_b = 192\\text{ cm}^3' },
        ],
        answer: '(a) \\(48\\text{ cm}^3\\); (b) \\(192\\text{ cm}^3\\).',
      },
      {
        levelTag: 'Level 2',
        prompt: 'A cylinder holds \\(500\\text{ mL}\\). Its radius is doubled while its height stays the same. Find the new capacity.',
        steps: [
          { title: 'Substitute \\(2r\\) into the formula', note: 'Radius is squared in \\(V = \\pi r^2 h\\).', math: 'V_{\\text{new}} = \\pi (2r)^2 h' },
          { title: 'Square the scale factor', note: '\\((2r)^2 = 4r^2\\).', math: 'V_{\\text{new}} = 4(\\pi r^2 h) = 4V' },
          { title: 'Convert to litres', note: 'Multiply \\(500\\text{ mL}\\) by 4.', math: '4 \\times 500\\text{ mL} = 2\\,000\\text{ mL} = 2\\text{ L}' },
        ],
        answer: '\\(2\\,000\\text{ mL} = 2\\text{ L}\\).',
      },
      {
        levelTag: 'Level 3',
        prompt: 'A solid cube has surface area \\(54\\text{ cm}^2\\) and volume \\(27\\text{ cm}^3\\). Every edge is tripled (\\(k = 3\\)). Find the new surface area and volume.',
        steps: [
          { title: 'Scale surface area by \\(k^2\\)', note: 'Area has 2 dimensions: \\(3^2 = 9\\).', math: '\\text{SA}_{\\text{new}} = 3^2 \\times 54 = 9 \\times 54 = 486\\text{ cm}^2' },
          { title: 'Scale volume by \\(k^3\\)', note: 'Volume has 3 dimensions: \\(3^3 = 27\\).', math: 'V_{\\text{new}} = 3^3 \\times 27 = 27 \\times 27 = 729\\text{ cm}^3' },
          { title: 'Check directly via edge', note: 'Original edge \\(s = 3\\text{ cm} \\to 9\\text{ cm}\\); \\(9^3 = 729\\).', math: '6(9^2) = 486,\\; 9^3 = 729 \\;\\checkmark' },
        ],
        answer: 'New SA \\(= 486\\text{ cm}^2\\); new volume \\(= 729\\text{ cm}^3\\).',
      },
    ],
    guided: {
      prompt: 'A rectangular cooler box holds \\(15\\text{ L}\\). If its length and width both double while height stays fixed, what is its new capacity?',
      hint: 'Two dimensions double, so volume multiplies by \\(2 \\times 2 = 4\\).',
      solution: '\\(V_{\\text{new}} = 2 \\times 2 \\times 15 = 60\\text{ L}\\).',
    },
    independent: [
      { prompt: 'Every edge of a cube is halved (\\(k = \\frac{1}{2}\\)). What fraction of the original volume remains?', solution: '\\(\\left(\\frac{1}{2}\\right)^3 = \\frac{1}{8}\\) of the original volume.' },
      { prompt: 'A cylinder’s height is tripled while its radius stays constant. By what factor does its volume change?', solution: 'Volume multiplies by \\(3\\).' },
      { prompt: 'A prism has surface area \\(80\\text{ cm}^2\\). If every edge doubles, find the new surface area.', solution: '\\(2^2 \\times 80 = 320\\text{ cm}^2\\).' },
    ],
    application: {
      prompt: 'An engineer builds a \\(1 : 3\\) scale model of a cylindrical grain silo. The model uses \\(0{,}8\\text{ L}\\) of paint and holds \\(40\\text{ L}\\) of sand. How much paint and grain does the full-size silo need?',
      solution: 'Scale factor \\(k = 3\\). Paint scales with SA (\\(\\times 3^2 = 9\\)): \\(9 \\times 0{,}8 = 7{,}2\\text{ L}\\). Capacity scales with volume (\\(\\times 3^3 = 27\\)): \\(27 \\times 40 = 1\\,080\\text{ L}\\).',
    },
  },
];
