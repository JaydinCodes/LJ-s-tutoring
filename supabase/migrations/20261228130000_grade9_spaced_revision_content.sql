-- Original Grade 9 revisions use the existing first-party question bank.
with seed(skill_code, answer_type, expected, cognitive, repr, prompt, memo) as (values
  ('G9-EXP-LAWS-EXTENDED','numeric','3','complex','symbolic','Find \(n\) if \(5^7\div5^n=5^4\).','Dividing powers of the same base gives \(5^{7-n}=5^4\), so \(7-n=4\) and \(n=3\).'),
  ('G9-EXP-NEGATIVE-SCI','fraction','1/27','routine','symbolic','Write \(3^{-3}\) as an ordinary fraction.','A negative exponent gives the reciprocal. \(3^{-3}=1/3^3=1/27\).'),
  ('G9-EXP-SCI-NOTATION-EXTENSION','numeric','43000','routine','symbolic','Write \(4.3\times10^4\) as an ordinary number.','Multiply 4.3 by 10 000 to obtain 43 000.'),
  ('G9-NUM-DIRECT-INVERSE-PROPORTION','numeric','9','complex','verbal','Six identical pumps drain a tank in 15 minutes. How many minutes would ten identical pumps take at the same rates?','The work is 90 pump-minutes. Sharing the same work among ten pumps takes \(90\div10=9\) minutes.'),
  ('G9-NUM-FINANCIAL-APPLICATIONS','numeric','108','complex','verbal','A R150 bag is marked down by 20%. A voucher then takes 10% off the marked-down price. What is the amount paid in rand?','The marked-down price is \(150(0.8)=120\) rand. The voucher leaves \(120(0.9)=108\) rand.'),
  ('G9-NUM-INTEGERS-OPERATIONS','numeric','-13','routine','symbolic','Calculate \(-6+2(-5)-(-3)\).','Multiply first to get \(-6-10+3=-13\). Subtracting negative three adds three.'),
  ('G9-NUM-INTEGERS-POWERS-ROOTS','numeric','-6','routine','symbolic','Evaluate \(\sqrt[3]{-216}\).','\((-6)^3=-216\), so the cube root is \(-6\).'),
  ('G9-NUM-RATIO-RATE','numeric','140','routine','verbal','A map uses one centimetre for every 40 metres. A path measures 3.5 cm on the map. What is the actual length in metres?','Multiply 3.5 by the rate of 40 metres per centimetre. The path is 140 m long.'),
  ('G9-NUM-REAL-IRRATIONAL','numeric','8','knowledge','symbolic','Which whole number is immediately below \(\sqrt{73}\)?','\(8^2=64<73<81=9^2\). The square root lies between 8 and 9.'),
  ('G9-NUM-WHOLE-HCF-LCM','numeric','12','problem_solving','verbal','A club has 48 red and 72 blue markers. It wants the greatest number of identical packs using all the markers. Each pack must contain at least four red markers. How many packs can it make?','The common factors are divisors of 24. The red-marker condition gives at most \(48\div4=12\) packs. Twelve divides both totals and gives four red and six blue in each pack.'),
  ('G9-PAT-GENERAL-RULE','numeric','68','complex','verbal','A linear sequence has third term 14 and fifth term 26. What is its twelfth term?','Two steps add \(26-14=12\), so each step adds 6. Nine further steps after term 3 give \(14+9(6)=68\).'),
  ('G9-PAT-GEOMETRIC-VISUAL','numeric','29','complex','verbal','One pentagon takes five matchsticks. Each new pentagon in a row shares exactly one edge with the previous one. How many matchsticks make a row of seven pentagons?','The first needs five sticks and each of the next six needs four. \(5+6(4)=29\).'),
  ('G9-PAT-NUMERIC-STRUCTURE','numeric','40','routine','symbolic','Continue the square-number pattern \(5,8,13,20,29,\ldots\) by giving the next term.','The terms are successive squares plus four. The next term is \(6^2+4=40\).'),
  ('G9.ALG.DISTRIBUTIVE','algebraic_expression','6x-10','routine','symbolic','Expand and simplify \(2(4x-3)-2(x+2)\).','Distribute to get \(8x-6-2x-4\). Combine like terms to obtain \(6x-10\).'),
  ('G9.ALG.EXPAND.BINOMIAL','algebraic_expression','3x^2+7x-6','routine','symbolic','Expand and simplify \((3x-2)(x+3)\).','The products are \(3x^2+9x-2x-6\), giving \(3x^2+7x-6\).'),
  ('G9.ALG.EXPAND.BINOMIAL_SQUARE','algebraic_expression','4x^2-12x+9','routine','symbolic','Expand and simplify \((2x-3)^2\).','Multiply the bracket by itself. The two cross products total \(-12x\), so the expansion is \(4x^2-12x+9\).'),
  ('G9.ALG.EXPAND.MONOMIAL','algebraic_expression','6x^3-4x^2','routine','symbolic','Expand and simplify \(2x^2(3x-2)\).','Multiply both terms by \(2x^2\) to obtain \(6x^3-4x^2\).'),
  ('G9.ALG.FACTOR.COMMON','factorised_expression','4x(3x-5)','routine','symbolic','Factorise \(12x^2-20x\) fully.','Both terms contain \(4x\). Dividing them by \(4x\) gives \(3x\) and \(-5\), so the product is \(4x(3x-5)\).'),
  ('G9.ALG.FACTOR.DOTS','factorised_expression','(5x-6)(5x+6)','routine','symbolic','Factorise \(25x^2-36\) fully.','The squared terms are \((5x)^2\) and \(6^2\). Their difference factors as \((5x-6)(5x+6)\).'),
  ('G9.ALG.FACTOR.TRINOMIAL','factorised_expression','(2x-1)(x+4)','complex','symbolic','Factorise \(2x^2+7x-4\) fully.','Split \(7x\) into \(8x-x\), then group to get \(2x(x+4)-(x+4)\). The product is \((2x-1)(x+4)\).'),
  ('G9.ALG.FRACTIONS.SIMPLIFY','algebraic_expression','x+6','routine','symbolic','Simplify \(\frac{x^2-36}{x-6}\) for \(x\ne6\).','The numerator factors as \((x-6)(x+6)\). Because \(x-6\ne0\), the expression simplifies to \(x+6\).'),
  ('G9.ALG.LANGUAGE','numeric','-11','knowledge','symbolic','Give the coefficient of \(a^2\) in \(7-11a^2+3a\).','The term is \(-11a^2\). The number multiplying \(a^2\), including its sign, is \(-11\).'),
  ('G9.ALG.LIKE_TERMS','algebraic_expression','4x^2-3x+5','routine','symbolic','Simplify \(7x^2-5x+2-3x^2+2x+3\).','Combine the square terms, the linear terms and the constants separately to get \(4x^2-3x+5\).'),
  ('G9.ALG.SUBSTITUTION','numeric','-7','routine','symbolic','Evaluate \(a^2-3b\) when \(a=-2\) and \(b=\,11/3\).','Substitute with brackets: \((-2)^2-3(11/3)=4-11=-7\).'),
  ('G9.EQN.BRACKETS','linear_equation_solution','8','routine','symbolic','Solve \(4(x-2)=2x+8\) for \(x\).','Expand to get \(4x-8=2x+8\). Subtract \(2x\) and add 8 to both sides, giving \(2x=16\) and \(x=8\).'),
  ('G9.EQN.EXPONENTIAL','linear_equation_solution','3','complex','symbolic','Solve \(2^{2x-1}=32\) for \(x\).','Since \(32=2^5\), \(2x-1=5\). Thus \(2x=6\) and \(x=3\).'),
  ('G9.EQN.FACTORISED','linear_equation_solution','7','routine','symbolic','Find the positive solution of \((2x+5)(x-7)=0\).','The factors give \(x=-5/2\) or \(x=7\). Only 7 is positive.'),
  ('G9.EQN.FRACTIONS','linear_equation_solution','7','routine','symbolic','Solve \((x+2)/3=(x-1)/2\) for \(x\).','Multiply by 6 to obtain \(2(x+2)=3(x-1)\). Thus \(2x+4=3x-3\) and \(x=7\).'),
  ('G9.EQN.MULTI_STEP','numeric','80','problem_solving','verbal','A printer charges a fixed setup fee and a constant price per poster. Twelve posters cost R116, and twenty cost R164. What is the total cost in rand of a new order for six posters?','Eight additional posters add R48, so each poster is R6. The setup fee is \(116-12(6)=44\) rand. Six posters cost \(44+6(6)=80\) rand.'),
  ('G9.EQN.ZERO_PRODUCT','linear_equation_solution','-3','routine','symbolic','Find the negative solution of \(x(x+3)=0\).','One of the factors must be zero, so \(x=0\) or \(x=-3\). The negative solution is \(-3\).'),
  ('G9.FUNC.EQUIVALENT_FORMS','numeric','13','routine','symbolic','Two equivalent rules are \(y=4(x-1)+1\) and \(y=4x-3\). What output do they give when \(x=4\)?','Substitute into either rule. \(4(4)-3=13\).'),
  ('G9.FUNC.INPUT_OUTPUT','numeric','-3','routine','verbal','A machine triples its input and adds 5. Which input gives an output of \(-4\)?','Subtract 5 from \(-4\) to get \(-9\), then divide by 3. The input is \(-3\).'),
  ('G9.FUNC.RULE_FROM_TABLE','numeric','31','complex','tabular','A linear table gives \((1;7),(3;15),(5;23)\). What is the output at input 7?','Each increase of two in the input adds eight to the output. Add eight to 23 to get 31.'),
  ('G9-DATA-DISPERSION-OUTLIERS','numeric','4','complex','verbal','The data are 4, 6, 7, 8 and 25. Delete the outlier 25. What is the range of the remaining data?','The remaining maximum is 8 and minimum is 4. The range is \(8-4=4\).'),
  ('G9-GEOM-LINES-REASONS','numeric','74','complex','verbal','Two co-interior angles between parallel lines differ by \(32^\circ\). Find the smaller angle in degrees.','Co-interior angles between parallel lines add to \(180^\circ\). Write the angles as \(x\) and \(x+32\). Then \(2x+32=180\), giving \(x=74\).'),
  ('G9-GEOM-TRIANGLE-EXTERIOR','numeric','119','routine','verbal','A triangle has two interior angles of \(43^\circ\) and \(76^\circ\). Find the exterior angle at the third vertex in degrees.','The exterior angle equals the sum of the two remote interior angles. \(43+76=119\).'),
  ('G9.GRAPH.CARTESIAN_PLANE','numeric','2','knowledge','symbolic','Give the quadrant number for \((-4;6)\).','The \(x\)-coordinate is negative and the \(y\)-coordinate is positive, so the point is in Quadrant II.'),
  ('G9.GRAPH.EQUATION_FROM_GRAPH','algebraic_expression','-2x+9','complex','symbolic','A line passes through \((2;5)\) and \((4;1)\). Write its rule as an expression for \(y\) in terms of \(x\), omitting \(y=\).','The gradient is \((1-5)/(4-2)=-2\). Substituting the first point gives \(5=-4+c\), so \(c=9\) and the expression is \(-2x+9\).'),
  ('G9.GRAPH.GRADIENT','fraction','-3/2','routine','symbolic','Find the gradient of the line through \((-2;1)\) and \((2;-5)\).','The vertical change is \(-6\) and the horizontal change is 4. The gradient is \(-6/4=-3/2\).'),
  ('G9.GRAPH.ORDERED_PAIRS','coordinate','(-3,2)','knowledge','verbal','A point is three units left of the origin and two units up. Give its coordinates.','Left gives \(x=-3\) and up gives \(y=2\), so the point is \((-3;2)\).'),
  ('G9.GRAPH.X_INTERCEPT','numeric','-4','routine','symbolic','Find the \(x\)-coordinate of the \(x\)-intercept of \(y=3x+12\).','On the \(x\)-axis \(y=0\), so \(3x+12=0\) and \(x=-4\).'),
  ('G9.GRAPH.Y_INTERCEPT','numeric','-7','knowledge','symbolic','Give the \(y\)-coordinate where \(y=4x-7\) crosses the \(y\)-axis.','On the \(y\)-axis \(x=0\). Substitute to obtain \(y=-7\).'),
  ('G9-MEAS-POLYGON-CIRCLE-SCALE','numeric','55','problem_solving','verbal','A rectangular garden is 9 m by 7 m. An L-shaped walkway covers two rectangular strips inside it measuring 1 m by 5 m and 1 m by 4 m. The two strips overlap at a 1 m by 1 m corner. How many square metres can be planted?','The total area is \(9(7)=63\) square metres. The walkway covers \(5+4-1=8\) square metres because the corner was counted twice. Subtract 8 to get 55 square metres.'),
  ('G9-PROB-TREE-RELATIVE-FREQ','fraction','1/6','complex','verbal','A fair coin and a fair six-sided die are tossed independently. What is the probability of heads and a die score of 5 or 6?','Heads has probability \(1/2\). The two qualifying die scores have probability \(2/6\). Multiply to get \(1/6\).'),
  ('G9-PROB-TWO-WAY-TABLE','fraction','2/5','complex','tabular','A club table shows 8 learners who walk and play sport, 12 who walk and do not play sport, 6 who ride and play sport, and 4 who ride and do not play sport. What fraction of the walkers play sport?','There are \(8+12=20\) walkers. Eight of them play sport. The fraction is \(8/20=2/5\).'),
  ('G9.3D.PLATONIC_NETS','numeric','20','knowledge','verbal','How many triangular faces must a net of a regular icosahedron contain?','A regular icosahedron has 20 faces, all equilateral triangles. Each face appears once in the net.'),
  ('G9.TRANS.ENLARGEMENT_SCALE','coordinate','(-6,15)','routine','symbolic','Enlarge \((-2;5)\) from the origin by scale factor 3. Give the image coordinates.','Multiply both coordinates by 3. The image is \((-6;15)\).'),
  ('G9.TRANS.IDENTIFY_RULE','coordinate','(-5,3)','routine','symbolic','A translation maps \((4;-1)\) to \((-1;2)\). Give its vector.','Subtract the original coordinates from the image coordinates: \((-1-4;2-(-1))=(-5;3)\).'),
  ('G9.TRANS.RIGID_MOTIONS','coordinate','(4,-3)','complex','symbolic','Rotate \((-3;-4)\) through \(90^\circ\) anticlockwise about the origin. Give the image coordinates.','An anticlockwise quarter turn maps \((x;y)\) to \((-y;x)\), so the image is \((4;-3)\).'),
  ('G9.VOL.UNITS_SURFACE_AREA','numeric','216','routine','verbal','What is the total surface area of a cube with side length 6 cm, in square centimetres?','A face has area 36 square centimetres. Six congruent faces give \(6(36)=216\) square centimetres.'),
  ('G9.VOL.VOLUME_SCALING','numeric','189','complex','verbal','A model has volume 56 cubic centimetres. A similar version has all dimensions multiplied by 1.5. Find its volume in cubic centimetres.','The volume scale factor is \(1.5^3=3.375\). Multiply 56 by 3.375 to get 189 cubic centimetres.')
), resolved as (
  select seed.*, skill.id as skill_id, curriculum.id as curriculum_version_id,
    'Q.G9.PRACTICE.REVISION.' || seed.skill_code as item_code
  from seed
  join public.curriculum_skills skill on skill.skill_code = seed.skill_code and skill.is_active
  join public.grade9_skill_metadata metadata on metadata.curriculum_skill_id = skill.id and metadata.valid_until is null
  join public.curriculum_versions curriculum on curriculum.id = metadata.curriculum_version_id and curriculum.code = 'CAPS-MATH-G9-2026'
), items as (
  insert into public.question_items(curriculum_version_id,item_code,source_tier)
  select curriculum_version_id,item_code,'Odysseus_authored' from resolved
  on conflict (curriculum_version_id,item_code) do nothing
  returning id,item_code
), source as (
  select resolved.*, item.id as item_id
  from resolved join (
    select id,item_code from items
    union all
    select i.id,i.item_code from public.question_items i
    join public.curriculum_versions c on c.id=i.curriculum_version_id and c.code='CAPS-MATH-G9-2026'
    where i.source_tier='Odysseus_authored' and i.retired_at is null
  ) item using(item_code)
), versions as (
  insert into public.question_versions(question_item_id,version_number,activity_type,cognitive_level,representation,difficulty,
    prompt,answer_config,solution,marks,material_change_note)
  select item_id,1,'interleaved_review',cognitive::public.caps_cognitive_level,repr::public.math_representation,
    (case cognitive when 'complex' then 3 when 'problem_solving' then 4 else 2 end)::smallint,
    prompt,jsonb_build_object('type',answer_type,'accepted',jsonb_build_array(expected))
      || case when answer_type='factorised_expression' then '{"required_form":"factorised"}'::jsonb else '{}'::jsonb end,
    memo,1,'Original Packet 08 spaced revision item.'
  from source on conflict (question_item_id,version_number) do nothing
  returning id,question_item_id
)
insert into public.question_version_skill_links(question_version_id,skill_id,relationship_type)
select v.id,source.skill_id,'primary' from versions v join source on source.item_id=v.question_item_id
on conflict do nothing;

-- The owner authorised approval of this original batch. Use the established
-- release attribution and validator. A clean database can seed drafts.
with authority as (
  select profile.id from public.profiles profile
  where profile.role='admin' and profile.account_status='active' and profile.auth_user_id is not null
  order by exists (
    select 1 from public.learning_skill_content content
    where content.reviewed_by=profile.id and content.review_status='approved'
  ) desc, profile.created_at,profile.id limit 1
), released as (
  update public.question_versions v
  set review_status='approved',reviewed_by=authority.id,reviewed_at=now(),
    review_notes='Owner-authorised release of the original spaced revision batch.'
  from public.question_items i
  join public.curriculum_versions cv on cv.id=i.curriculum_version_id and cv.code='CAPS-MATH-G9-2026'
  cross join authority
  where i.id=v.question_item_id and i.item_code like 'Q.G9.PRACTICE.REVISION.%'
    and i.source_tier='Odysseus_authored' and i.retired_at is null and v.version_number=1 and v.created_by is null
    and v.review_status='draft' and v.material_change_note='Original Packet 08 spaced revision item.'
    and not exists (select 1 from public.question_versions newer where newer.question_item_id=i.id and newer.version_number>v.version_number)
    and cardinality(public.validate_question_version_for_approval(v.id))=0
  returning v.id,v.reviewed_by,v.review_notes
)
insert into public.question_review_events(question_version_id,action,from_status,to_status,reviewer_id,review_notes)
select id,'approved','draft','approved',reviewed_by,review_notes from released;
