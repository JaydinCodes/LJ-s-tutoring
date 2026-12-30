-- Original practice for the Grade 9 instructional follow-through. These
-- versions stay in the existing review workflow before learner delivery.
with seed(code, skill_code, difficulty, cognitive, representation, answer_type, prompt, expected, first_hint, next_hint, solution) as (
  values
    ('EXP-01', 'G9-EXP-NEGATIVE-SCI', 1, 'routine', 'symbolic', 'fraction', 'Write \(10^{-3}\) as a single fraction.', '1/1000', 'Use a reciprocal when the exponent is negative.', 'Evaluate \(10^3\) as a product of three tens.', 'The reciprocal of \(10^3=1000\) is \(\frac1{1000}\).'),
    ('EXP-02', 'G9-EXP-NEGATIVE-SCI', 2, 'routine', 'symbolic', 'fraction', 'Evaluate \((-3)^{-2}+2^0\) as a fraction.', '10/9', 'Work out the negative power and the zero power separately.', 'The base in the first power is the whole bracket. Its square is positive.', '\((-3)^{-2}=\frac19\) and \(2^0=1\). The sum is \(\frac{10}{9}\).'),
    ('EXP-03', 'G9-EXP-NEGATIVE-SCI', 3, 'complex', 'symbolic', 'fraction', 'Evaluate \(\frac{2^{-4}\cdot2^0}{2^{-1}}\) as a fraction.', '1/8', 'Simplify the factor with exponent zero first.', 'Dividing by \(2^{-1}\) multiplies the numerator by 2.', '\(\frac{2^{-4}\cdot1}{2^{-1}}=2^{-3}=\frac18\).'),
    ('EXP-04', 'G9-EXP-LAWS-EXTENDED', 3, 'complex', 'symbolic', 'numeric', 'Write \(\frac{(3^2)^3\cdot3^5}{3^4}\) as \(3^n\). Find \(n\).', '7', 'Rewrite the power of a power first.', 'After that step the numerator has exponents 6 and 5.', '\(n=2(3)+5-4=7\).'),
    ('NUM-01', 'G9-NUM-WHOLE-HCF-LCM', 2, 'routine', 'verbal', 'numeric', 'A stall makes the greatest possible number of identical bags using all 45 apples and 75 oranges. How many bags can it make?', '15', 'The bag count must divide each total exactly.', 'List the common factors of 45 and 75 and choose the largest.', '\(\mathrm{HCF}(45,75)=15\). Each bag gets three apples and five oranges.'),
    ('NUM-02', 'G9-NUM-WHOLE-HCF-LCM', 3, 'complex', 'verbal', 'numeric', 'Two lights flash together at 08:00 and repeat every 18 seconds and 24 seconds. How many times do they flash together after 08:00 up to and including 08:06?', '5', 'Find the shortest positive interval at which both flash.', 'The joint interval is 72 seconds. Count its positive multiples up to 360.', 'The LCM is 72 seconds. \(360\div72=5\) joint flashes after the start.'),
    ('NUM-03', 'G9-NUM-DIRECT-INVERSE-PROPORTION', 3, 'complex', 'verbal', 'numeric', 'Six identical pumps empty a tank in 18 minutes. They run together for 6 minutes, then two stop. How many more minutes do the four remaining pumps need?', '18', 'Use pump-minutes for the work needed and the work already done.', 'The full job takes \(6(18)\) pump-minutes. The first stage used \(6(6)\).', 'There are \(108-36=72\) pump-minutes left. Four pumps need \(72/4=18\) minutes.'),
    ('NUM-04', 'G9-NUM-FINANCIAL-APPLICATIONS', 3, 'complex', 'verbal', 'numeric', 'An item costs R600 before a 15% discount. A R35 delivery fee is added after the discount. What is the final total in rand?', '545', 'Apply the discount to the item price.', 'Pay 85% of the item price, then add the delivery fee.', '\(600(0.85)+35=510+35=545\) rand.'),
    ('PAT-01', 'G9-PAT-GENERAL-RULE', 3, 'complex', 'verbal', 'algebraic_expression', 'The first display uses 17 lights. Each later display uses 6 more lights than the previous one. Write the number of lights in display \(n\) as an expression in \(n\).', '6n+11', 'Count how many jumps there are from position 1 to position \(n\).', 'Start with 17 and add 6 for each of the \(n-1\) jumps.', '\(17+6(n-1)=6n+11\). At \(n=1\) it returns 17.'),
    ('ALG-01', 'G9.ALG.EXPAND.BINOMIAL', 3, 'complex', 'symbolic', 'algebraic_expression', 'Expand and simplify \((x-2)(x^2+x+5)\).', 'x^3-x^2+3x-10', 'There are two rows of three products.', 'A factor of −2 changes the sign of each term it multiplies.', '\(x^3+x^2+5x-2x^2-2x-10=x^3-x^2+3x-10\).'),
    ('ALG-02', 'G9.ALG.EXPAND.BINOMIAL', 4, 'complex', 'symbolic', 'algebraic_expression', 'Expand and simplify \((2x+1)(x^2-4x+3)\).', '2x^3-7x^2+2x+3', 'Multiply the trinomial by \(2x\) and then by 1.', 'Group the two quadratic terms and the two linear terms separately.', '\(2x^3-8x^2+6x+x^2-4x+3=2x^3-7x^2+2x+3\).'),
    ('ALG-03', 'G9.ALG.FACTOR.COMMON', 3, 'complex', 'symbolic', 'factorised_expression', 'Factorise \(4x^2-12x+5x-15\) by grouping.', '(4x+5)(x-3)', 'Factor the terms in pairs to look for a shared bracket.', 'The first pair has a factor of \(4x\), and the second a factor of 5.', '\(4x(x-3)+5(x-3)=(4x+5)(x-3)\).'),
    ('ALG-04', 'G9.ALG.FACTOR.COMMON', 4, 'complex', 'symbolic', 'factorised_expression', 'Factorise \(5x^2+10x-3x-6\) by grouping.', '(5x-3)(x+2)', 'Both groups should make the same bracket.', 'Take a negative factor from the second group to leave a positive \(x\) inside.', '\(5x(x+2)-3(x+2)=(5x-3)(x+2)\).'),
    ('ALG-05', 'G9.ALG.FACTOR.TRINOMIAL', 3, 'complex', 'symbolic', 'factorised_expression', 'Factorise \(2x^2+7x+3\).', '(2x+1)(x+3)', 'Split the middle term into parts that add to 7 and multiply to \(2\cdot3\).', 'Use 6 and 1 to split \(7x\).', '\(2x^2+6x+x+3=2x(x+3)+(x+3)=(2x+1)(x+3)\).'),
    ('ALG-06', 'G9.ALG.FACTOR.TRINOMIAL', 4, 'complex', 'symbolic', 'factorised_expression', 'Factorise \(3x^2-11x-4\).', '(3x+1)(x-4)', 'Look for a split with product −12 and sum −11.', 'Split into \(-12x+x\), then find matching brackets.', '\(3x(x-4)+(x-4)=(3x+1)(x-4)\).'),
    ('EQ-01', 'G9.EQN.FRACTIONS', 3, 'complex', 'symbolic', 'linear_equation_solution', 'Solve \(\frac{x+9}{x}=4\).', '3', 'Write the restriction before clearing the denominator.', 'For \(x\ne0\), multiply both sides by \(x\).', '\(x+9=4x\) gives \(x=3\), which satisfies the original equation.'),
    ('EQ-02', 'G9.EQN.FRACTIONS', 4, 'complex', 'symbolic', 'linear_equation_solution', 'Find the solution of \(\frac{x^2-16}{x-4}=0\).', '-4', 'For a fraction to equal zero, its numerator must be zero and the denominator non-zero.', 'Find both roots of the numerator, then apply the restriction on \(x\).', 'Factor \((x-4)(x+4)\). Reject 4 because it gives a zero denominator. Only \(x=-4\) works.'),
    ('EQ-03', 'G9.EQN.EXPONENTIAL', 3, 'complex', 'symbolic', 'linear_equation_solution', 'Solve \(9^x=27^{x-1}\).', '3', 'Both bases are powers of 3.', 'Rewrite the exponents as \(2x\) and \(3(x-1)\).', '\(2x=3x-3\) gives \(x=3\). Both original powers equal 729.'),
    ('GR-01', 'G9.GRAPH.GRADIENT', 2, 'routine', 'verbal', 'numeric', 'A straight graph segment runs from minute 2 at 40 m to minute 6 at 120 m. Give its gradient in metres per minute.', '20', 'Find the change in distance and the change in time.', 'The horizontal change is 4 minutes.', '\((120-40)/(6-2)=20\) metres per minute.'),
    ('GR-02', 'G9.GRAPH.GRADIENT', 3, 'complex', 'verbal', 'numeric', 'Distance from home rises from 0 m to 240 m in six minutes, stays flat for two minutes, then falls to 60 m in three minutes. By how many metres per minute is the return slope steeper in magnitude than the outward slope?', '20', 'Compare the size of the non-zero gradients.', 'Distance changes by 240 m outward and 180 m on the return.', 'The slope magnitudes are \(240/6=40\) and \(180/3=60\), a difference of 20 metres per minute.'),
    ('GR-03', 'G9.GRAPH.EQUATION_FROM_GRAPH', 3, 'complex', 'verbal', 'algebraic_expression', 'Hire costs R47 for 2 hours and R83 for 5 hours. The total is a straight-line function of the number of hours \(x\). Write the expression for the total cost.', '12x+23', 'Find the change in cost per additional hour.', 'Subtract two hours of variable charges from R47 to find the fixed fee.', '\(m=(83-47)/(5-2)=12\) and \(c=47-2(12)=23\), so the expression is \(12x+23\).'),
    ('GEO-01', 'G9-GEOM-LINES-REASONS', 3, 'complex', 'verbal', 'numeric', 'A transversal makes an angle of 128 degrees with one of two parallel lines. The corresponding angle on the other line and angle \(x\) are adjacent on a straight line. Find \(x\) in degrees.', '52', 'Use the parallel lines to identify the corresponding angle first.', 'The corresponding angle is 128 degrees. It and \(x\) form a half-turn.', '\(x=180-128=52\) degrees.'),
    ('GEO-02', 'G9-GEOM-TRIANGLE-EXTERIOR', 3, 'complex', 'verbal', 'numeric', 'An isosceles triangle has an exterior angle of 122 degrees at one end of its base. Find the interior angle opposite the base in degrees.', '64', 'Find the interior angle next to the exterior angle.', 'The two base angles have the same measure.', 'Each base angle is \(180-122=58\). The remaining angle is \(180-116=64\) degrees.'),
    ('MEAS-01', 'G9-MEAS-POLYGON-CIRCLE-SCALE', 3, 'complex', 'verbal', 'numeric', 'A rectangle 14 m by 9 m has a square of side 3 m cut from one corner. Find the remaining area in square metres.', '117', 'Find the whole area and the missing area separately.', 'Subtract the square area from the rectangle area.', '\(14(9)-3^2=126-9=117\) square metres.'),
    ('DATA-01', 'G9-DATA-DISPERSION-OUTLIERS', 2, 'routine', 'verbal', 'numeric', 'Recorded seedling heights in centimetres are 6, 8, 8, 11 and 17. Find their range in centimetres.', '11', 'Locate the smallest and largest observations.', 'The range is how far apart the extremes are.', '\(17-6=11\) centimetres.'),
    ('DATA-02', 'G9-DATA-DISPERSION-OUTLIERS', 3, 'complex', 'verbal', 'numeric', 'Group A recorded travel times of 7, 9, 12, 18 and 44 minutes. Group B recorded 11, 13, 16, 19 and 25 minutes. By how many minutes is Group A''s range greater?', '23', 'Calculate the range within each group first.', 'Use each group''s own largest and smallest value.', '\((44-7)-(25-11)=37-14=23\) minutes.'),
    ('DATA-03', 'G9-DATA-DISPERSION-OUTLIERS', 4, 'complex', 'verbal', 'numeric', 'Six observations have mean 16 minutes. One observation recorded as 30 minutes should have been 18 minutes. Find the corrected mean in minutes.', '14', 'Recover the total from the mean and the count.', 'Replace 30 with 18 in the total, keeping all six observations.', '\((16(6)-30+18)/6=84/6=14\) minutes.'),
    ('PROB-01', 'G9-PROB-TREE-RELATIVE-FREQ', 3, 'complex', 'verbal', 'fraction', 'A bag has 3 orange counters and 5 blue counters. Draw two without replacement. Find the probability of orange followed by blue.', '15/56', 'Follow one path of a probability tree.', 'After drawing orange, seven counters remain and five are blue.', '\(\frac38\cdot\frac57=\frac{15}{56}\).'),
    ('SOL-01', 'G9.3D.PLATONIC_NETS', 3, 'complex', 'verbal', 'numeric', 'A closed octahedron has eight triangular faces. Each edge belongs to two faces. How many edges does the octahedron have?', '12', 'Count each side of all the faces before correcting for shared edges.', 'Every triangular face contributes three sides.', '\(8(3)/2=12\) edges.'),
    ('MEAS-02', 'G9.VOL.UNITS_SURFACE_AREA', 3, 'complex', 'verbal', 'numeric', 'An open rectangular tray has a 10 cm by 7 cm base and four vertical sides each 3 cm high. Find the area of the base and sides in square centimetres.', '172', 'Draw the net with an open top.', 'Use one base, two 10 cm by 3 cm faces and two 7 cm by 3 cm faces.', '\(70+60+42=172\) square centimetres.'),
    ('TRANS-01', 'G9.TRANS.ENLARGEMENT_SCALE', 3, 'complex', 'symbolic', 'coordinate', 'Enlarge \((2;-4)\) about \((1;2)\) by scale factor 3. Give the image coordinates.', '(4,-16)', 'Find the original displacement from the centre.', 'Multiply the displacement \((1;-6)\) by 3, then add it to the centre.', '\((1;2)+(3;-18)=(4;-16)\).')
), curriculum as (
  select id from public.curriculum_versions where code = 'CAPS-MATH-G9-2026'
), resolved as (
  select seed.*, curriculum.id as curriculum_version_id, skill.id as skill_id,
    'Q.G9.FOLLOWUP.' || seed.code as item_code
  from seed
  join public.curriculum_skills skill on skill.skill_code = seed.skill_code and skill.is_active
  join public.grade9_skill_metadata metadata
    on metadata.curriculum_skill_id = skill.id and metadata.valid_until is null
  join curriculum on curriculum.id = metadata.curriculum_version_id
), items as (
  insert into public.question_items(curriculum_version_id, item_code, source_tier, source_notes)
  select curriculum_version_id, item_code, 'Odysseus_authored', 'Original Odysseus Grade 9 follow-through practice.'
  from resolved
  on conflict (curriculum_version_id, item_code) do nothing
  returning id, item_code
), versions as (
  insert into public.question_versions(
    question_item_id, version_number, activity_type, cognitive_level, representation, difficulty,
    calculator_policy, prompt, answer_config, solution, marks, review_status, reasoning_classification, material_change_note
  )
  select items.id, 1, 'independent_practice', seed.cognitive::public.caps_cognitive_level,
    seed.representation::public.math_representation, seed.difficulty::smallint, 'not_applicable', seed.prompt,
    jsonb_build_object('type', seed.answer_type, 'accepted', jsonb_build_array(seed.expected)) ||
      case when seed.answer_type = 'factorised_expression' then '{"required_form":"factorised"}'::jsonb else '{}'::jsonb end,
    seed.solution, 1, 'draft',
    case when seed.cognitive = 'complex' then 'mathematical_reasoning' else 'procedural' end,
    'Original first version for Grade 9 instructional follow-through.'
  from items join resolved seed using (item_code)
  returning id, question_item_id
), links as (
  insert into public.question_version_skill_links(question_version_id, skill_id, relationship_type)
  select versions.id, seed.skill_id, 'primary'
  from versions join items on items.id = versions.question_item_id
  join resolved seed using (item_code)
)
insert into public.question_hints(question_version_id, hint_level, prompt)
select versions.id, hints.level, hints.prompt
from versions join items on items.id = versions.question_item_id
join resolved seed using (item_code)
cross join lateral (values (1, seed.first_hint), (2, seed.next_hint)) hints(level, prompt);
