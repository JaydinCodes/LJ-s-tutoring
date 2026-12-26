-- Project Odysseus: Grade 9 Term 4 learning topics, 3D geometry, surface area/volume,
-- and transformation geometry skill mappings, draft mastery policies, and owner-approved
-- interactive pathway lessons.
--
-- Non-destructive & additive:
-- - Preserves all Term 1, Term 2 (3 topics, 20 skills), and Term 3 (6 topics) foundations.
-- - Uses canonical dot-notation skill codes (G9.3D.*, G9.VOL.*, G9.TRANS.*) consistent with
--   G9.ALG.*/G9.EQN.*/G9.FUNC.*/G9.GRAPH.* so Grade 8-11 G9-* spine counts stay invariant.
-- - Seeds draft pilot mastery policies under term = 4 so Term 4 appears in availableTerms
--   alongside Terms 1-3 in the Student Portal Learn view.

-- 1. Register Grade 9 Term 4 topics under CAPS-MATH-G9-2026.
insert into public.curriculum_topics (curriculum_area_id, code, name, description, term, display_order)
select area.id, seed.code, seed.name, seed.description, 4::smallint, seed.display_order
from public.curriculum_areas area
join public.curriculum_versions version on version.id = area.curriculum_version_id
join (values
  ('GEOMETRY', 'GEOMETRY-OF-3D-OBJECTS', 'Geometry of 3D objects', 'Classify the five Platonic solids with Euler''s formula, compare curved and flat surfaces, and match 3D objects to their nets.', 1),
  ('MEASUREMENT', 'SURFACE-AREA-AND-VOLUME', 'Surface area and volume of 3D objects', 'Convert cubic and capacity units, calculate surface area via nets, find volume and capacity, and predict dimensional scaling.', 2),
  ('GEOMETRY', 'TRANSFORMATION-GEOMETRY', 'Transformation geometry', 'Apply and identify reflections, translations, rotations, enlargements, and scale effects on perimeter and area on the coordinate plane.', 3)
) as seed(area_code, code, name, description, display_order) on seed.area_code = area.code
where version.code = 'CAPS-MATH-G9-2026'
on conflict (curriculum_area_id, code) do update
set name = excluded.name,
    description = excluded.description,
    term = excluded.term,
    display_order = excluded.display_order,
    updated_at = now();

-- 2. Add atomic Grade 9 Term 4 skills (dot-notation, teacher_review) and question families.
with term4_new_skills(topic_code, skill_code, strand, topic, title, description, cognitive_level, representation) as (
  values
    ('GEOMETRY-OF-3D-OBJECTS', 'G9.3D.PLATONIC_NETS', 'Space and Shape', 'Geometry of 3D objects', 'Platonic solids, curved surfaces, and nets', 'Compare the five Platonic solids using faces, edges, vertices and Euler''s formula, distinguish spheres and cylinders, and fold nets into 3D solids.', 'procedure', 'diagram'),
    ('SURFACE-AREA-AND-VOLUME', 'G9.VOL.UNITS_SURFACE_AREA', 'Measurement', 'Surface area and volume of 3D objects', 'Units and surface area of right prisms and cylinders', 'Convert square, cubic, and capacity SI units and calculate total surface area of cubes, rectangular and triangular prisms, and cylinders from their nets.', 'procedure', 'mixed'),
    ('SURFACE-AREA-AND-VOLUME', 'G9.VOL.VOLUME_SCALING', 'Measurement', 'Surface area and volume of 3D objects', 'Volume, capacity, and dimensional scaling', 'Calculate the volume and liquid capacity of right prisms and cylinders and predict how multiplying dimensions scales surface area and volume.', 'application', 'mixed'),
    ('TRANSFORMATION-GEOMETRY', 'G9.TRANS.RIGID_MOTIONS', 'Space and Shape', 'Transformation geometry', 'Reflections, translations, and rotations', 'Reflect points and polygons in either axis or y = x, translate figures by coordinate shifts, and rotate shapes by 90 degrees or 180 degrees about the origin.', 'procedure', 'graph'),
    ('TRANSFORMATION-GEOMETRY', 'G9.TRANS.IDENTIFY_RULE', 'Space and Shape', 'Transformation geometry', 'Identifying transformation rules from coordinates', 'Compare object and image coordinates to name the exact rigid transformation or coordinate mapping and justify congruence.', 'reasoning', 'graph'),
    ('TRANSFORMATION-GEOMETRY', 'G9.TRANS.ENLARGEMENT_SCALE', 'Space and Shape', 'Transformation geometry', 'Enlargements, reductions, and scale effects', 'Apply a scale factor k from the origin to enlarge or reduce figures and relate k to changes in side length, perimeter, and area.', 'application', 'graph')
), inserted as (
  insert into public.curriculum_skills (subject_id, grade, curriculum, strand, topic, skill_code, title, description, cognitive_level, review_status)
  select subject.id, 'Grade 9', 'CAPS', term4_new_skills.strand, term4_new_skills.topic, term4_new_skills.skill_code,
    term4_new_skills.title, term4_new_skills.description, term4_new_skills.cognitive_level, 'teacher_review'
  from term4_new_skills
  join public.subjects subject on subject.name = 'Mathematics' and subject.grade = 'Grade 9' and subject.curriculum = 'CAPS'
  on conflict (skill_code) do update set
    strand = excluded.strand,
    topic = excluded.topic,
    title = excluded.title,
    description = excluded.description,
    cognitive_level = excluded.cognitive_level,
    updated_at = now()
  returning id, skill_code, title, description, cognitive_level
)
insert into public.curriculum_question_types (skill_id, question_type_code, title, description, representation, cognitive_demand, source_reference, review_status)
select inserted.id, inserted.skill_code || '-FORM', inserted.title || ' question family', inserted.description,
  term4_new_skills.representation,
  case when inserted.cognitive_level = 'reasoning' then 'reasoning'
       when inserted.cognitive_level = 'application' then 'application'
       else 'procedure' end,
  'Project Odysseus Grade 9 Term 4 curriculum foundation; teacher verification required.', 'teacher_review'
from inserted
join term4_new_skills using (skill_code)
on conflict (question_type_code) do update set
  title = excluded.title,
  description = excluded.description,
  representation = excluded.representation,
  cognitive_demand = excluded.cognitive_demand,
  source_reference = excluded.source_reference,
  updated_at = now();

-- 3. Map all six Grade 9 Term 4 skills under CAPS-MATH-G9-2026 with term = 4.
insert into public.grade9_skill_metadata (curriculum_skill_id, curriculum_version_id, curriculum_topic_id, term, valid_from, display_order)
select skill.id, version.id, topic.id, 4::smallint, date '2026-01-01', seed.display_order
from public.curriculum_versions version
join public.curriculum_areas area on area.curriculum_version_id = version.id
join public.curriculum_topics topic on topic.curriculum_area_id = area.id
join (values
  ('GEOMETRY-OF-3D-OBJECTS', 'G9.3D.PLATONIC_NETS', 1),
  ('SURFACE-AREA-AND-VOLUME', 'G9.VOL.UNITS_SURFACE_AREA', 1),
  ('SURFACE-AREA-AND-VOLUME', 'G9.VOL.VOLUME_SCALING', 2),
  ('TRANSFORMATION-GEOMETRY', 'G9.TRANS.RIGID_MOTIONS', 1),
  ('TRANSFORMATION-GEOMETRY', 'G9.TRANS.IDENTIFY_RULE', 2),
  ('TRANSFORMATION-GEOMETRY', 'G9.TRANS.ENLARGEMENT_SCALE', 3)
) as seed(topic_code, skill_code, display_order) on seed.topic_code = topic.code
join public.curriculum_skills skill on skill.skill_code = seed.skill_code
where version.code = 'CAPS-MATH-G9-2026'
on conflict (curriculum_version_id, curriculum_skill_id) do update
set curriculum_topic_id = excluded.curriculum_topic_id,
    term = excluded.term,
    display_order = excluded.display_order;

-- 4. Strictly acyclic prerequisite links connecting Term 3 foundations into Term 4.
with links(skill_code, prerequisite_skill_code, strength) as (
  values
    ('G9.3D.PLATONIC_NETS', 'G9-GEOM-TRIANGLE-EXTERIOR', 0.85::numeric),
    ('G9.VOL.UNITS_SURFACE_AREA', 'G9-MEAS-POLYGON-CIRCLE-SCALE', 1.00::numeric),
    ('G9.VOL.UNITS_SURFACE_AREA', 'G9.3D.PLATONIC_NETS', 0.90::numeric),
    ('G9.VOL.VOLUME_SCALING', 'G9.VOL.UNITS_SURFACE_AREA', 1.00::numeric),
    ('G9.TRANS.RIGID_MOTIONS', 'G9.GRAPH.CARTESIAN_PLANE', 1.00::numeric),
    ('G9.TRANS.IDENTIFY_RULE', 'G9.TRANS.RIGID_MOTIONS', 1.00::numeric),
    ('G9.TRANS.ENLARGEMENT_SCALE', 'G9.TRANS.RIGID_MOTIONS', 0.90::numeric),
    ('G9.TRANS.ENLARGEMENT_SCALE', 'G9-MEAS-POLYGON-CIRCLE-SCALE', 0.95::numeric)
)
insert into public.skill_prerequisites (skill_id, prerequisite_skill_id, strength)
select skill.id, prerequisite.id, links.strength
from links
join public.curriculum_skills skill on skill.skill_code = links.skill_code
join public.curriculum_skills prerequisite on prerequisite.skill_code = links.prerequisite_skill_code
on conflict (skill_id, prerequisite_skill_id) do update set strength = excluded.strength;

-- 5. Seed draft pilot mastery policies for Term 4 topics (keeps formal mastery draft-gated
--    while advertising Term 4 in availableTerms for the Student Portal Learn view).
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
  ('GEOMETRY-OF-3D-OBJECTS', 'G9-T4-3D-OBJECTS-MASTERY', 'Grade 9 Term 4 Geometry of 3D Objects pilot policy'),
  ('SURFACE-AREA-AND-VOLUME', 'G9-T4-SURFACE-VOLUME-MASTERY', 'Grade 9 Term 4 Surface Area and Volume pilot policy'),
  ('TRANSFORMATION-GEOMETRY', 'G9-T4-TRANSFORMATIONS-MASTERY', 'Grade 9 Term 4 Transformation Geometry pilot policy')
) as seed(topic_code, code, name) on seed.topic_code = topic.code
where version.code = 'CAPS-MATH-G9-2026'
on conflict (curriculum_topic_id, code, version) do nothing;

insert into public.topic_mastery_policy_skills (topic_mastery_policy_id, skill_id, is_essential, is_critical, requires_reasoning_evidence)
select policy.id, skill.id, true, true, seed.requires_reasoning
from public.topic_mastery_policies policy
join (values
  ('G9-T4-3D-OBJECTS-MASTERY', 'G9.3D.PLATONIC_NETS', false),
  ('G9-T4-SURFACE-VOLUME-MASTERY', 'G9.VOL.UNITS_SURFACE_AREA', false),
  ('G9-T4-SURFACE-VOLUME-MASTERY', 'G9.VOL.VOLUME_SCALING', true),
  ('G9-T4-TRANSFORMATIONS-MASTERY', 'G9.TRANS.RIGID_MOTIONS', false),
  ('G9-T4-TRANSFORMATIONS-MASTERY', 'G9.TRANS.IDENTIFY_RULE', true),
  ('G9-T4-TRANSFORMATIONS-MASTERY', 'G9.TRANS.ENLARGEMENT_SCALE', true)
) as seed(policy_code, skill_code, requires_reasoning) on seed.policy_code = policy.code
join public.curriculum_skills skill on skill.skill_code = seed.skill_code
on conflict (topic_mastery_policy_id, skill_id) do update set
  is_essential = excluded.is_essential,
  is_critical = excluded.is_critical,
  requires_reasoning_evidence = excluded.requires_reasoning_evidence;

-- 6. Publish owner-approved interactive pathway explanations for all six Term 4 skills.
with authored(skill_code, title, learning_objective, explanation, worked_example, common_misconception) as (
values
  ('G9.3D.PLATONIC_NETS', 'Platonic solids, curved surfaces, and nets', 'Classify the five Platonic solids with Euler''s formula, compare curved and flat surfaces, and match 3D solids to nets.', 'Exactly five convex polyhedra have congruent regular polygon faces meeting identically at every vertex: tetrahedron, cube, octahedron, dodecahedron, and icosahedron. Every convex polyhedron obeys Euler''s formula F + V - E = 2. Spheres have one continuous curved surface and no edges, while cylinders combine two congruent circular flat faces with one curved rectangular wrap.', 'Verify Euler''s formula for a regular octahedron (8 triangular faces, 6 vertices, 12 edges).
1. Substitute F = 8, V = 6, E = 12 into F + V - E.
2. Compute 8 + 6 - 12 = 2.
3. Because F + V - E = 2, the edge count is confirmed.', 'Do not confuse a cylinder''s net with two circles and a square: the wrap width equals the circumference 2πr, not the diameter.'),
  ('G9.VOL.UNITS_SURFACE_AREA', 'SI units and surface area of 3D objects', 'Convert square, cubic, and capacity SI units accurately and calculate total surface area of right prisms and cylinders via nets.', 'When converting cubic units, cube the linear factor: 1 m³ = 100³ cm³ = 1 000 000 cm³, and 1 cm³ = 1 mL, 1 L = 1 000 cm³, 1 m³ = 1 000 L = 1 kL. Surface area is the sum of every outer face in the net: for a closed cylinder, SA = 2πr² + 2πrh; for a rectangular prism, SA = 2(lb + lh + bh).', 'Find the total surface area of a closed cylinder with radius r = 5 cm and height h = 10 cm (use π ≈ 3.14).
1. Two circular ends: 2πr² = 2 × 3.14 × 25 = 157 cm².
2. Curved side: 2πrh = 2 × 3.14 × 5 × 10 = 314 cm².
3. Total SA = 157 + 314 = 471 cm².', 'Remember to square the conversion factor for area and cube it for volume—multiplying m³ by 100 instead of 1 000 000 is a common error.'),
  ('G9.VOL.VOLUME_SCALING', 'Volume, capacity, and doubling dimensions', 'Calculate volume and liquid capacity of right prisms and cylinders and predict how scaling dimensions affects surface area and volume.', 'Every right prism or cylinder satisfies V = Area of base × perpendicular height (V = lbh for a box, V = ½b_tri × h_tri × H for a triangular prism, V = πr²h for a cylinder). Multiplying one dimension by k multiplies volume by k; multiplying all three dimensions by k multiplies surface area by k² and volume by k³.', 'A rectangular JoJo-style crate has l = 50 cm, b = 40 cm, h = 30 cm. Find its capacity in litres.
1. Volume V = 50 × 40 × 30 = 60 000 cm³.
2. Convert using 1 L = 1 000 cm³: 60 000 ÷ 1 000 = 60 L.
3. If all three edges double (k = 2), new volume = 60 × 2³ = 480 L.', 'Doubling every edge of a 3D box multiplies volume by 2³ = 8, not by 2.'),
  ('G9.TRANS.RIGID_MOTIONS', 'Reflections, translations, and rotations', 'Apply reflections, translations, and origin rotations to points and shapes on the Cartesian plane.', 'Rigid transformations preserve lengths and angles, producing congruent images. Reflections reverse orientation: across the x-axis (x; y) → (x; −y), across the y-axis → (−x; y), and across y = x → (y; x). Translations shift every point by (x + a; y + b). Origin rotations map (x; y) to (−y; x) for 90° anticlockwise, (y; −x) for 90° clockwise, and (−x; −y) for 180°.', 'Rotate P(3; −2) by 90° anticlockwise about the origin, then translate by (−1; 4).
1. 90° anticlockwise rule (x; y) → (−y; x): P''(2; 3).
2. Translate by (−1; 4): P''''(2 − 1; 3 + 4) = (1; 7).
3. Check distance from origin before translation: √(3² + 2²) = √13 = √(2² + 3²).', 'When reflecting in the x-axis, the y-coordinate changes sign while x stays fixed—do not negate x.'),
  ('G9.TRANS.IDENTIFY_RULE', 'Identifying a transformation from coordinates', 'Determine the exact coordinate rule and geometric description from object and image vertex coordinates.', 'Compare at least two corresponding vertex pairs to identify a transformation: check whether side lengths changed (similarity vs congruence), whether a constant vector (x'' − x; y'' − y) fits every vertex (translation), or whether coordinates flipped sign or swapped (reflection or rotation).', 'Given A(2; 5) → A''(5; 2) and B(−1; 4) → B''(4; −1), identify the transformation.
1. Notice every image swaps x and y with no sign change: (x; y) → (y; x).
2. Distances are preserved and orientation reverses.
3. Conclusion: reflection across the line y = x.', 'Always test your rule on at least two vertices—a single point like (2; 2) can satisfy multiple rules at once.'),
  ('G9.TRANS.ENLARGEMENT_SCALE', 'Enlargements, reductions, and scale effects', 'Enlarge or reduce figures about the origin by scale factor k and predict perimeter and area changes.', 'An enlargement (k > 1) or reduction (0 < k < 1) centred at the origin maps every point (x; y) → (kx; ky). The image is similar (|||) to the original: angles remain equal, every side length and the perimeter multiply by k, and the area multiplies by k².', 'A triangle with perimeter 18 cm and area 12 cm² is enlarged by scale factor k = 3 from the origin. Find the new perimeter and area.
1. New perimeter = 3 × 18 = 54 cm.
2. New area = 3² × 12 = 9 × 12 = 108 cm².
3. Every vertex (x; y) moves to (3x; 3y).', 'Area scales by k², not k: a reduction with k = ½ divides perimeter by 2 but divides area by 4.')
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
  'Owner-approved Grade 9 Term 4 interactive learning pathway content.'
from authored
join public.curriculum_skills skill on skill.skill_code = authored.skill_code
left join reviewer on true
on conflict (curriculum_skill_id) do nothing;
