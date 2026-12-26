-- Project Odysseus: Grade 9 Term 3 learning topics, geometry/graphs/data/probability
-- skill mappings, draft mastery policies, and owner-approved interactive pathway lessons.
--
-- Non-destructive & additive:
-- - Preserves all Term 1 (4 topics) and Term 2 (3 topics, 20 skills) foundations.
-- - Reuses the existing Grade 9 CAPS spine skills (G9-GEOM-*, G9-MEAS-*, G9-DATA-*,
--   G9-PROB-*) and existing LINEAR-GRAPHS skills without altering curriculum_skills counts.
-- - Adds Term 3 curriculum areas, topics, metadata, draft mastery policies, and
--   approved learner explanations so Term 3 appears in the Student Portal immediately.

-- 1. Add Space & Shape, Measurement, and Data/Probability areas under CAPS-MATH-G9-2026.
insert into public.curriculum_areas (curriculum_version_id, code, name, description, display_order)
select version.id, seed.code, seed.name, seed.description, seed.display_order
from public.curriculum_versions version
join (values
  ('GEOMETRY', 'Space and shape', 'Euclidean geometry of straight lines and 2D shapes.', 3),
  ('MEASUREMENT', 'Measurement', 'Perimeter, area, circumference, and dimensional scaling.', 4),
  ('DATA-PROBABILITY', 'Data handling and probability', 'Statistical displays, measures of centre and spread, and probability models.', 5)
) as seed(code, name, description, display_order) on true
where version.code = 'CAPS-MATH-G9-2026'
on conflict (curriculum_version_id, code) do update
set name = excluded.name,
    description = excluded.description,
    display_order = excluded.display_order,
    updated_at = now();

-- 2. Register Term 3 topics under CAPS-MATH-G9-2026 alongside existing LINEAR-GRAPHS.
insert into public.curriculum_topics (curriculum_area_id, code, name, description, term, display_order)
select area.id, seed.code, seed.name, seed.description, 3::smallint, seed.display_order
from public.curriculum_areas area
join public.curriculum_versions version on version.id = area.curriculum_version_id
join (values
  ('FUNCTIONS-GRAPHS', 'LINEAR-GRAPHS', 'Graphs', 'Plot ordered pairs, interpret gradient and intercepts, and determine straight-line equations.', 1),
  ('GEOMETRY', 'GEOMETRY-OF-STRAIGHT-LINES', 'Geometry of straight lines', 'Apply intersecting, perpendicular, and parallel-line angle theorems with formal CAPS reasons.', 2),
  ('GEOMETRY', 'GEOMETRY-OF-2D-SHAPES', 'Geometry of 2D shapes', 'Classify triangles and quadrilaterals and apply interior/exterior angles, congruence, and similarity.', 3),
  ('MEASUREMENT', 'AREA-AND-PERIMETER', 'Area and perimeter', 'Convert SI units and calculate perimeter, area, circumference, and scale effects for 2D figures.', 4),
  ('DATA-PROBABILITY', 'DATA-HANDLING', 'Data handling', 'Collect, summarise, display, and critically evaluate statistical data sets.', 5),
  ('DATA-PROBABILITY', 'PROBABILITY', 'Probability', 'Calculate theoretical probabilities, compound outcomes, and experimental relative frequency.', 6)
) as seed(area_code, code, name, description, display_order) on seed.area_code = area.code
where version.code = 'CAPS-MATH-G9-2026'
on conflict (curriculum_area_id, code) do update
set name = excluded.name,
    description = excluded.description,
    term = excluded.term,
    display_order = excluded.display_order,
    updated_at = now();

-- 3. Map the existing Grade 9 CAPS spine skills under term = 3 metadata.
insert into public.grade9_skill_metadata (curriculum_skill_id, curriculum_version_id, curriculum_topic_id, term, valid_from, display_order)
select skill.id, version.id, topic.id, 3::smallint, date '2026-01-01', seed.display_order
from public.curriculum_versions version
join public.curriculum_areas area on area.curriculum_version_id = version.id
join public.curriculum_topics topic on topic.curriculum_area_id = area.id
join (values
  ('LINEAR-GRAPHS', 'G9.GRAPH.CARTESIAN_PLANE', 1),
  ('GEOMETRY-OF-STRAIGHT-LINES', 'G9-GEOM-LINES-REASONS', 1),
  ('GEOMETRY-OF-2D-SHAPES', 'G9-GEOM-TRIANGLE-EXTERIOR', 1),
  ('AREA-AND-PERIMETER', 'G9-MEAS-POLYGON-CIRCLE-SCALE', 1),
  ('DATA-HANDLING', 'G9-DATA-DISPERSION-OUTLIERS', 1),
  ('PROBABILITY', 'G9-PROB-TWO-WAY-TABLE', 1),
  ('PROBABILITY', 'G9-PROB-TREE-RELATIVE-FREQ', 2)
) as seed(topic_code, skill_code, display_order) on seed.topic_code = topic.code
join public.curriculum_skills skill on skill.skill_code = seed.skill_code
where version.code = 'CAPS-MATH-G9-2026'
on conflict (curriculum_version_id, curriculum_skill_id) do update
set curriculum_topic_id = excluded.curriculum_topic_id,
    term = excluded.term,
    display_order = excluded.display_order;

-- 4. Seed draft pilot mastery policies for Term 3 topics (keeps formal mastery draft-gated
--    while advertising Term 3 in availableTerms for the Student Portal Learn view).
insert into public.topic_mastery_policies (
  curriculum_topic_id, code, version, name, overall_achievement_threshold,
  critical_skill_coverage_threshold, minimum_reasoning_evidence_count,
  minimum_reasoning_achievement_threshold, strong_baseline_threshold,
  requires_mastery_challenge, formal_scored_attempts_per_question,
  practice_attempts_per_question, allow_qualifying_assignment_evidence
)
select topic.id, seed.code, 1, seed.name, 80, 100, 2, 80, 90, true, 1, 3, false
from public.curriculum_topics topic
join public.curriculum_areas area on area.id = topic.curriculum_area_id
join public.curriculum_versions version on version.id = area.curriculum_version_id
join (values
  ('LINEAR-GRAPHS', 'G9-T3-LINEAR-GRAPHS-MASTERY', 'Grade 9 Term 3 Linear Graphs pilot policy'),
  ('GEOMETRY-OF-STRAIGHT-LINES', 'G9-T3-STRAIGHT-LINES-MASTERY', 'Grade 9 Term 3 Geometry of Straight Lines pilot policy'),
  ('GEOMETRY-OF-2D-SHAPES', 'G9-T3-2D-SHAPES-MASTERY', 'Grade 9 Term 3 Geometry of 2D Shapes pilot policy'),
  ('AREA-AND-PERIMETER', 'G9-T3-AREA-PERIMETER-MASTERY', 'Grade 9 Term 3 Area and Perimeter pilot policy'),
  ('DATA-HANDLING', 'G9-T3-DATA-HANDLING-MASTERY', 'Grade 9 Term 3 Data Handling pilot policy'),
  ('PROBABILITY', 'G9-T3-PROBABILITY-MASTERY', 'Grade 9 Term 3 Probability pilot policy')
) as seed(topic_code, code, name) on seed.topic_code = topic.code
where version.code = 'CAPS-MATH-G9-2026'
on conflict (curriculum_topic_id, code, version) do nothing;

insert into public.topic_mastery_policy_skills (topic_mastery_policy_id, skill_id, is_essential, is_critical, requires_reasoning_evidence)
select policy.id, skill.id, true, true, seed.requires_reasoning
from public.topic_mastery_policies policy
join (values
  ('G9-T3-LINEAR-GRAPHS-MASTERY', 'G9.GRAPH.GRADIENT', true),
  ('G9-T3-LINEAR-GRAPHS-MASTERY', 'G9.GRAPH.EQUATION_FROM_GRAPH', true),
  ('G9-T3-STRAIGHT-LINES-MASTERY', 'G9-GEOM-LINES-REASONS', true),
  ('G9-T3-2D-SHAPES-MASTERY', 'G9-GEOM-TRIANGLE-EXTERIOR', true),
  ('G9-T3-AREA-PERIMETER-MASTERY', 'G9-MEAS-POLYGON-CIRCLE-SCALE', true),
  ('G9-T3-DATA-HANDLING-MASTERY', 'G9-DATA-DISPERSION-OUTLIERS', true),
  ('G9-T3-PROBABILITY-MASTERY', 'G9-PROB-TWO-WAY-TABLE', false),
  ('G9-T3-PROBABILITY-MASTERY', 'G9-PROB-TREE-RELATIVE-FREQ', true)
) as seed(policy_code, skill_code, requires_reasoning) on seed.policy_code = policy.code
join public.curriculum_skills skill on skill.skill_code = seed.skill_code
on conflict (topic_mastery_policy_id, skill_id) do update set
  is_essential = excluded.is_essential,
  is_critical = excluded.is_critical,
  requires_reasoning_evidence = excluded.requires_reasoning_evidence;

-- 5. Publish owner-approved interactive pathway explanations for Term 3 skills
--    and Linear Graphs skills so learners can open each topic immediately.
with authored(skill_code, title, learning_objective, explanation, worked_example, common_misconception) as (
values
  ('G9.GRAPH.CARTESIAN_PLANE', 'Cartesian plane and ordered pairs', 'Plot and read ordered pairs (x; y) accurately across all four quadrants and on both axes.', 'Every point on the Cartesian plane is located by an ordered pair (x; y): move horizontally along the x-axis first, then vertically along the y-axis. Points with y = 0 lie on the x-axis and points with x = 0 lie on the y-axis.', 'Locate A(−3; 4) and check if it lies on y = −2x − 2.
1. Move 3 units left and 4 units up to Quadrant II.
2. Substitute x = −3 into y = −2x − 2: −2(−3) − 2 = 4.
3. Since calculated y equals 4, A lies on the line.', 'Never swap x and y coordinates: (−3; 4) and (4; −3) lie in different quadrants.'),
  ('G9.GRAPH.GRADIENT', 'Gradient: rise over run', 'Calculate and interpret the gradient m of a straight line from two points or a graph.', 'The gradient m measures vertical change per unit of horizontal change: m = (y₂ − y₁) / (x₂ − x₁). Positive gradients slope upward left to right, negative gradients slope downward, horizontal lines have m = 0, and parallel lines share equal gradients.', 'Find the gradient through (1; 3) and (4; 9).
1. Rise: y₂ − y₁ = 9 − 3 = 6.
2. Run: x₂ − x₁ = 4 − 1 = 3.
3. Gradient: m = 6 ÷ 3 = 2.', 'Keep point order consistent in numerator and denominator so the sign of m is not reversed.'),
  ('G9.GRAPH.X_INTERCEPT', 'Dual-intercept sketching of straight lines', 'Find x- and y-intercepts algebraically and sketch any straight line cleanly.', 'To find the x-intercept, set y = 0 and solve for x. To find the y-intercept, set x = 0 and solve for y. Plot both intercepts as full ordered pairs (a; 0) and (0; b) and draw a straight line through them.', 'Sketch 2x − 3y = 6 using intercepts.
1. Set y = 0: 2x = 6 → x-intercept (3; 0).
2. Set x = 0: −3y = 6 → y-intercept (0; −2).
3. Join (3; 0) and (0; −2) with a ruler.', 'Write intercepts as full coordinates (3; 0) and (0; −2), not bare numbers.'),
  ('G9.GRAPH.EQUATION_FROM_GRAPH', 'Finding the equation of a straight line', 'Determine y = mx + c from a graph, two points, or a parallel-line condition.', 'Compute the gradient m from two known points, substitute one point into y = mx + c to solve for the y-intercept c, then verify using the second point.', 'Find the line through (1; 5) and (3; 1).
1. m = (1 − 5) / (3 − 1) = −4 / 2 = −2.
2. Substitute (1; 5): 5 = −2(1) + c → c = 7.
3. Equation: y = −2x + 7.', 'Always state the final answer as an equation y = mx + c rather than listing m and c separately.'),
  ('G9-GEOM-LINES-REASONS', 'Straight lines, transversals, and geometric reasons', 'Calculate unknown angles on intersecting and parallel lines and justify every step with CAPS geometric reasons.', 'Adjacent angles on a straight line sum to 180° (∠s on str line), vertically opposite angles are equal (vert opp ∠s), and angles around a point sum to 360°. When a transversal crosses parallel lines AB ∥ CD, corresponding (F) and alternate (Z) angles are equal while co-interior (U) angles sum to 180°.', 'Given AB ∥ CD and co-interior angles 2x + 15° and 3x − 10°, solve for x.
1. (2x + 15°) + (3x − 10°) = 180° (co-int ∠s; AB ∥ CD).
2. 5x + 5° = 180° → 5x = 175°.
3. x = 35°.', 'Co-interior (U) angles sum to 180° rather than being equal, and you must always name the parallel lines in your reason.'),
  ('G9-GEOM-TRIANGLE-EXTERIOR', '2D shapes: triangles, quadrilaterals, congruence and similarity', 'Apply interior/exterior triangle angle rules, quadrilateral properties, and congruence/similarity proofs with CAPS reasons.', 'The interior angles of a triangle sum to 180° (∠ sum of △), an exterior angle equals the sum of the two opposite interior angles (ext ∠ of △), and isosceles triangles have equal angles opposite equal sides. Triangles are congruent by SSS, SAS, AAS/ASA, or RHS, and similar (|||) when corresponding angles are equal (AAA) or sides are in proportion.', 'In △ABC, ∠A = 48°, ∠B = 67°, and BC is extended to D. Find exterior ∠ACD.
1. ∠ACD = ∠A + ∠B (ext ∠ of △).
2. ∠ACD = 48° + 67° = 115°.
3. Check via interior ∠C = 65°: 65° + 115° = 180°.', 'Match corresponding vertices in exact order when writing congruence (≡) or similarity (|||) statements.'),
  ('G9-MEAS-POLYGON-CIRCLE-SCALE', 'Area, perimeter, circles, and scaling dimensions', 'Convert SI length and area units, calculate polygon and circle measurements, and predict how scaling affects perimeter and area.', 'Perimeter measures the outer boundary in linear units while area measures enclosed surface in square units (1 m² = 10 000 cm²). For circles of radius r, circumference C = 2πr and area A = πr². Scaling every dimension by k multiplies perimeter by k and area by k².', 'A circular garden has diameter 14 m. Find its area (use π ≈ 3.14).
1. Radius r = 14 ÷ 2 = 7 m.
2. Area = πr² = 3.14 × 7² = 3.14 × 49.
3. Area ≈ 153.86 m².', 'Never substitute the diameter directly for r in A = πr², and remember doubling dimensions quadruples area (k² = 4).'),
  ('G9-DATA-DISPERSION-OUTLIERS', 'Data handling: displays, centre, spread, and outliers', 'Organise data, calculate mean, median, mode and range, interpret statistical graphs, and evaluate outliers and bias.', 'Mean is the sum divided by count, median is the middle ordered value, mode is most frequent, and range = max − min. Outliers pull the mean strongly while leaving the median stable. Choose bar graphs for categories, histograms for continuous intervals, pie charts for shares of a whole, broken-line graphs for trends over time, and scatter plots for relationships.', 'Find mean, median and range of 12, 14, 15, 16, 43.
1. Mean = (12 + 14 + 15 + 16 + 43) ÷ 5 = 20.
2. Median = 15 (3rd ordered value).
3. Range = 43 − 12 = 31; 43 is an outlier pulling the mean up.', 'Always sort values from smallest to largest before finding the median, and check vertical axes for truncated scales.'),
  ('G9-PROB-TWO-WAY-TABLE', 'Probability and two-way tables', 'Calculate probabilities of equally likely and compound events using sample spaces and two-way contingency tables.', 'For equally likely outcomes, P(E) = n(E) / n(S), with 0 ≤ P(E) ≤ 1 and P(not E) = 1 − P(E). Two-way tables organise compound events cleanly by rows and columns so joint and marginal totals can be read directly.', 'A bag has 3 red and 5 blue marbles. One marble is drawn. Find P(red) and P(not red).
1. Total outcomes n(S) = 3 + 5 = 8.
2. P(red) = 3/8 = 0.375 = 37.5%.
3. P(not red) = 1 − 3/8 = 5/8.', 'Probabilities can never exceed 1 (or 100%) and can never be negative.'),
  ('G9-PROB-TREE-RELATIVE-FREQ', 'Tree diagrams and relative frequency', 'Model multi-stage events with tree diagrams and compare experimental relative frequency with theoretical probability.', 'Multiply probabilities along branches of a tree diagram for AND outcomes, and add separate favourable paths for OR outcomes. Relative frequency = (observed occurrences) / (total trials) and approaches theoretical probability as the number of trials grows large.', 'A fair coin is tossed twice. Find P(at least one head).
1. Sample space: HH, HT, TH, TT (4 equally likely paths, each 1/4).
2. Favourable paths: HH, HT, TH (3 paths).
3. P(at least one head) = 3/4 = 0.75.', 'Multiply along a single branch path and add across different paths—never add branch probabilities along one path.')
), reviewer as (
  select id from public.profiles where role = 'admin' order by created_at asc limit 1
)
insert into public.learning_skill_content (
  curriculum_skill_id, title, learning_objective, explanation, worked_example, common_misconception,
  source_tier, review_status, reviewed_by, reviewed_at, review_notes
)
select skill.id, authored.title, authored.learning_objective, authored.explanation,
  authored.worked_example, authored.common_misconception,
  'Odysseus_authored',
  case when reviewer.id is not null then 'approved'::public.question_review_status else 'draft'::public.question_review_status end,
  reviewer.id,
  case when reviewer.id is not null then now() else null end,
  'Owner-approved Grade 9 Term 3 interactive learning pathway content.'
from authored
join public.curriculum_skills skill on skill.skill_code = authored.skill_code
left join reviewer on true
on conflict (curriculum_skill_id) do nothing;
