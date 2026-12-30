# Grade 9 Mathematics: module and lesson plan

**Purpose:** detail the teachable subtopics and lessons within the existing student learning journey. This is a planning document, not a database migration or a publication action.

**Authority:** the owner is the educator and has authorized the design direction. No separate external educator review is assumed. The existing authorized administrator approval and publication controls still determine what the portal can deliver; this document does not assert that new content has already been published.

**Source:** [DBE 2026 Grade 9 Mathematics ATP](https://www.education.gov.za/Portals/0/Documents/Recovery%20plan%20page/2026%20ATPs/2026_ATP_Mathematics_Grade%209.pdf), PDF pages 1-5. Local pacing may differ. The [existing LMS proposal](GRADE9_LMS_DESIGN_PROPOSAL.md) contains the discovery audit and visual study.

The [full-year 2026 outline](GRADE9_2026_ATP.md) continues this sequence through Terms 3 and 4. This document retains the detailed first-half lesson proposals and the original publication evidence.

## The learner journey stays intact

Keep the existing Learn dashboard, progress page, topic baseline, practice runner, endline/mastery challenge, feedback and next-action logic. The refinement is inside a topic: **module -> subtopic -> short lessons -> existing practice**. A subtopic groups related lessons; it is not automatically a new topic, assessment, policy, mastery score or database skill. Use the existing topic baseline and endline rather than asking students to take a formal assessment for every subtopic. Existing prerequisites and skill evidence remain authoritative.

Examples and lesson timings in this plan are proposals, not claims about published content or learner performance. Some existing skills and lessons cover multiple subtopics; reuse them where suitable and split instruction only where it helps the learner. Check actual availability through the target environment's existing readiness functions before presenting material as available.

## Implementation status

Packet 06A pilots deeper instruction on two sections of the existing four-stage pathway. The [instructional delivery standard](../content/LEARNING_DELIVERY_STANDARDS.md) covers the authoring criteria and remaining gaps.

The student topic map now groups server-provided skills into this 40-subtopic outline. Unmapped skills remain accessible, and a subtopic without a mapped lesson is explicitly labelled as unavailable. Where one approved lesson covers related subtopics, it is labelled as shared and uses the same skill and progress record. Lesson views retain the existing practice and assessment flow, show their subtopic, and offer previous/next available lessons. Worked-example rendering preserves authored numbered steps.

The owner authorised local publication of the existing packs: Term 1 has 19 lessons, 19 activities and 17 forms; Term 2 has 25 lessons, 25 activities and 13 forms. This was applied only to local Supabase through audited administrator workflows, not to production. A forward migration corrected seven Term 2 assessment items before the local release; the corrected review export uses the corresponding source overlay while the earlier generated migration remains unchanged.

This is not yet a full implementation of every planned lesson. The server currently stores one lesson per skill; separate lesson sequences, new practice and accessible illustrations still need authoring and a compatible content model. In particular, the existing journey and formal assessment metadata still place functions in Term 2 and linear graphs in Term 3; straight-line geometry is not yet a configured topic in this journey. Consequently, the outline cannot make these modules available in their ATP terms by itself. A versioned curriculum/assessment migration and tests protecting historical sessions are still required; do not treat display labels as evidence that these changes are complete.

## How to read the plans

Each row is a **subtopic**. The numbered items are the suggested short lessons in teaching order, not a promise that a separate lesson already exists for each item. Each row also includes a practical learning activity and an example independent check. The check is illustrative and formative; it is not an endline question or a claim that one answer establishes mastery. An authored lesson should name its objective, use a short explanation and representation, show a worked or investigated example, provide supported practice and feedback, then use a different unassisted check and a brief summary. Actual time estimates should come from the finished material and learner use.

**Mapping notation:** codes are existing repository skill identifiers, not newly created records. `T1 pack` and `T2 pack` mean authored lesson data exists in the respective source files, not that every proposed sublesson, every question, or a live approved release exists. `Partial` means the linked skill or content covers only part of the row. `Gap` means the detailed lesson or representation has not been established by this audit. Preserve existing skill codes and records, even where an ATP term placement changes. The [Term 1 pack](../../scripts/grade9-term1-learning-content.cjs) contains 13 Grade 9 and six bridge lessons; the [Term 2 pack](../../scripts/grade9-term2-learning-content.cjs) contains 20 Grade 9 and five bridge lessons. Published status is environment-dependent.

## Term 1

### 1. Whole numbers and applications

**Outcome:** classify real numbers, use factors and multiples, and reason with ratio, proportion and financial contexts. **Useful foundations:** Grade 8 number properties, fractions and decimals. A bridge is optional when evidence is missing or indicates a gap.

| Subtopic | Short lesson sequence | Teaching activity and independent check | Existing mapping |
| --- | --- | --- | --- |
| Number sets | 1. Natural and whole numbers. 2. Integers and rational numbers. 3. Irrational and real numbers. | Sort overlapping number sets and explain why a number can have more than one label. Check: classify `-3`, `0.25` and `sqrt(2)` and justify. | `G9-NUM-REAL-IRRATIONAL` (T1 pack). |
| Prime factors | 1. Factors, multiples and primes. 2. Prime-factor trees. 3. Verify a factorisation. | Compare factor trees for 84; multiply factors back. Check: express 72 as prime factors. | `G9-NUM-WHOLE-HCF-LCM` (T1 pack). |
| HCF and LCM | 1. Common factors and HCF. 2. Common multiples and LCM. 3. Choose the appropriate method in context. | Use grouping and repeating-event models; contrast HCF and LCM. Check: two events repeat every 12 and 18 minutes; when do they next coincide? | `G9-NUM-WHOLE-HCF-LCM` (T1 pack). |
| Ratio and rate | 1. Equivalent ratios. 2. Sharing in a ratio. 3. Unit rates and units. | Scale a recipe and compare unit prices. Check: simplify `18:24` and find the unit rate for 150 km in 3 hours. | `G9-NUM-RATIO-RATE` (T1 pack); sharing needs coverage verification. |
| Proportion | 1. Recognise direct proportion. 2. Recognise inverse proportion under stated conditions. 3. Solve and interpret proportional problems. | Contrast constant unit price with a fixed job shared by equally productive workers. Check: 8 identical taps take 6 hours; how long for 12 under the same conditions? | `G9-NUM-DIRECT-INVERSE-PROPORTION` (T1 pack). |
| Financial mathematics | 1. Percentages, profit, loss, discount and VAT. 2. Budgets, accounts and loans. 3. Simple and compound interest. 4. Hire purchase, exchange rates, commission and rentals. | Compare labelled statements and explain which amount is the base. Check: calculate one year's simple interest on R1 000 at 10%; distinguish interest from the final balance. | `G9-NUM-FINANCIAL-APPLICATIONS` (T1 pack); existing lesson focuses on commission, rental and compound interest, so remaining contexts are **partial**. |

**Feedback focus:** decimal form alone does not determine rationality; HCF must divide each number whereas LCM must be a multiple; do not assume every pair of increasing quantities is directly proportional. Use explicit conditions in financial and inverse-proportion examples.

### 2. Integers

**Outcome:** calculate accurately with signed integers, powers and roots, and explain sign decisions. **Useful foundations:** number line, magnitude, multiplication facts and operation order.

| Subtopic | Short lesson sequence | Teaching activity and independent check | Existing mapping |
| --- | --- | --- | --- |
| Addition and subtraction | 1. Opposites and integer addition. 2. Subtracting positive and negative integers. 3. Contexts and number-line reasoning. | Move on a number line and compare `-4 - 7` with `-4 - (-7)`. Check: evaluate both and explain the different directions. | `G9-NUM-INTEGERS-OPERATIONS` (T1 pack). |
| Multiplication and division | 1. Sign patterns in products. 2. Division signs and the zero restriction. 3. Mixed integer operations. | Extend a product pattern through zero and check signs by inverse operations. Check: evaluate `18 / (3 - 6)`. | `G9-NUM-INTEGERS-OPERATIONS` (T1 pack). |
| Properties and order | 1. Commutative and associative properties. 2. Distributive property and inverses. 3. Brackets and order of operations. | Use counterexamples to show subtraction is not commutative. Check: compare `(-2) - 5` and `5 - (-2)`. | `G9-NUM-INTEGERS-OPERATIONS` (T1 pack; property-specific coverage partial). |
| Powers and roots | 1. Squares versus negative signs. 2. Cubes and cube roots. 3. Squares, cubes and roots in mixed operations. | Contrast `(-5)^2` and `-(5^2)`; connect powers with roots. Check: compute both expressions and the cube root of `-216`. | `G9-NUM-INTEGERS-POWERS-ROOTS` (T1 pack). |

**Feedback focus:** keep a negative sign attached to the appropriate base; `sqrt(25)` denotes the non-negative principal root, while an equation such as `x^2 = 25` has two solutions.

### 3. Exponents and scientific notation

**Outcome:** represent and calculate with integer exponents and interpret scientific notation. **Useful foundations:** multiplication/division of integers, fractions and powers.

| Subtopic | Short lesson sequence | Teaching activity and independent check | Existing mapping |
| --- | --- | --- | --- |
| Exponential form | 1. Base and exponent. 2. Expand and compare powers. 3. Negative bases and brackets. | Build repeated products; compare `(-2)^4` with `-2^4`. Check: write `3^4` as a product and calculate. | `G8-EXP-LAWS-SCI` bridge; `G9-EXP-LAWS-EXTENDED` (T1 pack). |
| Exponent laws | 1. Product and quotient with the same base. 2. Power of a power. 3. Powers of products and mixed expressions. | Explain the rules using repeated factors, not slogans. Check: simplify `a^5 / a^2` for `a != 0` and explain the cancellation. | `G9-EXP-LAWS-EXTENDED` (T1 pack). |
| Zero and negative powers | 1. Zero exponent. 2. Negative exponent as reciprocal. 3. Mixed calculations and restrictions. | Extend `2^2, 2^1, 2^0, 2^-1`; state why a zero base is excluded for negative exponents. Check: evaluate `2^-3`. | `G9-EXP-NEGATIVE-SCI` (T1 pack). |
| Scientific notation | 1. Coefficient and power of ten. 2. Large values. 3. Small values with negative powers. 4. Compare and calculate in context. | Shift between ordinary and scientific form and estimate order of magnitude. Check: write `0.00042` as `4.2 x 10^-4`. | `G9-EXP-SCI-NOTATION-EXTENSION` and `G9-EXP-NEGATIVE-SCI` (T1 pack). The ATP includes this in Term 1; the current supplementary placement needs adjustment. |

**Feedback focus:** `a^-n` is `1/a^n`, not a negative answer; scientific notation requires a coefficient at least 1 and less than 10. State `a != 0` where division or negative exponents require it.

### 4. Numeric and geometric patterns

**Outcome:** explore, represent and justify patterns, including examples beyond constant differences. **Useful foundations:** arithmetic, tables, multiplication and symbolic language.

| Subtopic | Short lesson sequence | Teaching activity and independent check | Existing mapping |
| --- | --- | --- | --- |
| Recognising structure | 1. Extend numeric sequences. 2. Compare differences and ratios. 3. Explore non-constant patterns. | Contrast `2, 5, 8, ...` with `1, 4, 9, ...`; explain what changes. Check: continue each sequence and describe the reason. | `G9-PAT-NUMERIC-STRUCTURE` (T1 pack); non-linear and non-constant-ratio coverage **partial**. |
| Visual growing patterns | 1. Count tiles or matchsticks. 2. Build a term-position table. 3. Explain a visual rule. | Show a drawing and a text description of growth, then represent counts in a table. Check: a pattern starts with 4 tiles and gains 3 each step; find step 4 and explain. | `G9-PAT-GEOMETRIC-VISUAL` (T1 pack). |
| General rules and justification | 1. Term number versus term value. 2. Find and test a linear rule. 3. Describe or justify a rule from a diagram/table. | Compare a verbal rule with `3n + 1`; test several terms and justify the constant. Check: find the rule for `4, 7, 10, ...`. | `G9-PAT-GENERAL-RULE` (T1 pack, linear); richer justification and invented/non-linear patterns may need additional content. |

**Feedback focus:** a list of first differences is evidence about a pattern, not a proof of a unique rule; distinguish term position from term value. Use investigation and explanations, not only calculations.

### 5. Functions and relationships

**Outcome:** determine inputs, outputs and rules, and connect equivalent representations. **Useful foundations:** patterns, operations and simple equations. The ATP places this in Term 1 even though the current multi-term pack places these skill records in Term 2.

| Subtopic | Short lesson sequence | Teaching activity and independent check | Existing mapping |
| --- | --- | --- | --- |
| Inputs and outputs | 1. Interpret a flow diagram. 2. Calculate outputs from a rule. 3. Work backwards to find an input. | Act out a two-operation function machine and undo the operations in reverse order. Check: for `y = 2x + 3`, find `y` when `x = 4` and `x` when `y = 11`. | `G9.FUNC.INPUT_OUTPUT` (T2 pack; term placement mismatch). |
| Rules from relationships | 1. Complete a table. 2. Find and test a rule. 3. Describe the rule in words. | Contrast additive and multiplicative changes; test the proposed rule against all rows. Check: `x: 0,1,2`; `y: 3,5,7`: find and explain a rule. | `G9.FUNC.RULE_FROM_TABLE` (T2 pack; term placement mismatch). |
| Equivalent representations | 1. Translate words, tables and flow diagrams. 2. Connect formulae and equations. 3. Relate ordered pairs and Cartesian graphs. | Match representations of one relationship and explain a mismatch. Check: state two ordered pairs satisfying `y = 2x + 3`. | `G9.FUNC.EQUIVALENT_FORMS` (T2 pack); graph-based representations require suitable assets and coverage checks. |

**Feedback focus:** input and output are not interchangeable; a constant change in output is not itself the full rule. Connections to graphs prepare for Term 2 without assuming a student has completed the whole graphs module.

### 6. Algebraic language

**Outcome:** read and classify expressions as preparation for Term 2 manipulation. **Useful foundations:** exponent notation, signed integers and number properties.

| Subtopic | Short lesson sequence | Teaching activity and independent check | Existing mapping |
| --- | --- | --- | --- |
| Parts of an expression | 1. Variables and constants. 2. Terms, coefficients and exponents. 3. Algebraic writing conventions and signs. | Annotate `5x^2 - 4x - 9`; explain the sign of each term. Check: identify the coefficient of `x` and the constant. | `G9.ALG.LANGUAGE` (T2 pack; Term 1 ATP placement for introductory content). |
| Classifying terms | 1. Like versus unlike terms. 2. Monomial, binomial and trinomial. 3. Explain classifications using examples and counterexamples. | Sort expressions by variable factors, exponents and term count. Check: explain why `3x` and `3x^2` are unlike. | `G9.ALG.LIKE_TERMS`, `G9.ALG.LANGUAGE` (T2 pack; introductory subset is Term 1). |

**Feedback focus:** the sign belongs to the term; a coefficient is not the exponent; the number of terms determines the named expression type, not its highest power.

**Term 1 school assessment context:** DBE page 1 lists an assignment on whole numbers, integers and exponents and a test across the term's topics. Keep these school tasks distinct from the existing platform baseline/endline. Align actual scheduling with the school's arrangements.

## Term 2

### 7. Algebraic expressions

**Outcome:** manipulate equivalent expressions, expand, factorise and simplify with appropriate restrictions. **Useful foundations:** Term 1 algebraic language, integers, fractions and exponent laws.

| Subtopic | Short lesson sequence | Teaching activity and independent check | Existing mapping |
| --- | --- | --- | --- |
| Simplification and substitution | 1. Combine like terms. 2. Substitute signed values. 3. Apply rational-number properties and exponent laws. | Compare `3x + 2x` with `3x * 2x`; evaluate an expression at a negative value. Check: simplify `4a^2 - 6a + a^2 + 2a`. | `G9.ALG.LIKE_TERMS`, `G9.ALG.SUBSTITUTION` (T2 pack). |
| Products, quotients and powers of terms | 1. Multiply and divide monomials. 2. Multiply/divide a polynomial by a monomial. 3. Squares, cubes and roots of permissible terms. | Show distribution and preserve domain restrictions. Check: simplify `6x^2 / 3x` for `x != 0`. | `G9.ALG.EXPAND.MONOMIAL` (T2 pack); division and roots coverage **partial**. |
| Distributive law and expansion | 1. Multiply a monomial by a bracket. 2. Multiply two binomials using an area model. 3. Square a binomial and compare with a difference of squares. | Connect each product to an area cell and then collect like terms. Check: expand `(x + 2)^2`; explain the middle term. | `G9.ALG.DISTRIBUTIVE`, `G9.ALG.EXPAND.BINOMIAL`, `G9.ALG.EXPAND.BINOMIAL_SQUARE` (T2 pack). |
| Common factors | 1. Identify numerical and variable factors. 2. Factorise by a common factor. 3. Verify by expansion. | Colour common factors in each term. Check: factorise `6x^2 + 9x` and expand to verify. | `G9.ALG.FACTOR.COMMON` (T2 pack). |
| Special products and trinomials | 1. Difference of two squares. 2. Trinomials `x^2 + bx + c`. 3. Take out a common factor before factorising the remaining trinomial. | Compare factorisation with reverse expansion and include a non-example. Check: factorise `x^2 + 5x + 6` and verify. | `G9.ALG.FACTOR.DOTS`, `G9.ALG.FACTOR.TRINOMIAL` (T2 pack). Follow the ATP scope for trinomials with a common factor. |
| Algebraic fractions | 1. Factor numerator and denominator. 2. Cancel common factors, not terms. 3. State excluded values and check. | Contrast `(x^2 - 1)/(x - 1)` with invalid cancellation in `(x + 1)/x`. Check: simplify the first expression for `x != 1`. | `G9.ALG.FRACTIONS.SIMPLIFY` (T2 pack); assess restriction coverage. |

**Feedback focus:** `(a + b)^2` has a middle term; unlike terms cannot be combined; only common factors cancel, and excluded denominator values remain excluded after simplification.

### 8. Algebraic equations

**Outcome:** set up, solve and check equations, including equations involving factors. **Useful foundations:** inverse operations, substitution, expansion and factorisation.

| Subtopic | Short lesson sequence | Teaching activity and independent check | Existing mapping |
| --- | --- | --- | --- |
| Equations as balances | 1. Translate a situation into an equation. 2. Inverse operations and equivalent equations. 3. Check by substitution. | Use balance reasoning and reverse operations. Check: solve `3x + 4 = 19` and substitute the result. | `G9.EQN.MULTI_STEP` (T2 pack); context-setting coverage partial. |
| Brackets and fractions | 1. Distribute and collect terms. 2. Clear numerical denominators on both sides. 3. Check each solution. | Model applying the same operation to every term. Check: solve `2(x + 3) = 14`. | `G9.EQN.BRACKETS`, `G9.EQN.FRACTIONS` (T2 pack). |
| Zero-product reasoning | 1. Explore when a product is zero. 2. Solve equations already in factor form. 3. Verify all solutions. | Contrast a zero product with a nonzero product: the same inference is not valid for `ab = 6`. Check: solve `(x - 2)(x + 3) = 0`. | `G9.EQN.ZERO_PRODUCT` (T2 pack). |
| Factorise to solve | 1. Rearrange to zero. 2. Factorise using an appropriate method. 3. Solve and check all roots. | Compare an equation in expanded form and its factorised form. Check: solve `x^2 + 5x + 6 = 0`. | `G9.EQN.FACTORISED` (T2 pack). |
| Exponent-based equations | 1. Match simple powers of the same nonzero base. 2. Verify the solution. | Use repeated powers and explain the limitations of the chosen base. Check: solve `2^x = 8`. | `G9.EQN.EXPONENTIAL` (T2 pack). Treat as an existing additional skill; map its exact ATP scope before making it essential to every learner. |

**Feedback focus:** equations require maintaining equality, not just moving signs; a product must equal zero before applying the zero-product principle. Show both possible roots and check them.

### 9. Graphs

**Outcome:** interpret global graphs and features, plot linear graphs and relate graphs to equations. **Useful foundations:** ordered pairs, functions, substitution and signed numbers.

| Subtopic | Short lesson sequence | Teaching activity and independent check | Existing mapping |
| --- | --- | --- | --- |
| Global graph interpretation | 1. Read axes, units and scale. 2. Increasing, decreasing, constant and turning points. 3. Linear/non-linear and discrete/continuous contexts. | Read a journey or water-level story from a graph, including a text alternative. Check: describe what a horizontal distance-time section means in context. | `G8-GRAPH-GLOBAL-FEATURES` foundation; Grade 9 lesson coverage **gap/verify**. |
| Cartesian plane and plotting | 1. Ordered pairs and quadrants. 2. Create a table from a rule. 3. Plot points and draw an appropriate graph. | Show horizontal-then-vertical movement and use a table. Check: list two points on `y = 2x + 1` and describe where to plot them. | `G9.GRAPH.ORDERED_PAIRS`, `G9.GRAPH.TABLE_FROM_RULE`, `G9.GRAPH.PLOT_POINTS`, `G9.GRAPH.LINEAR_DRAW` exist in the instructional pilot; original metadata uses Term 3. Verify approved material and term placement. |
| Gradient and intercepts | 1. Find and interpret gradient. 2. Read the y-intercept. 3. Find the x-intercept. | Label rise and run consistently and identify which coordinate is zero at each intercept. Check: for `y = 2x - 4`, state the gradient and both intercepts. | `G9.GRAPH.GRADIENT`, `G9.GRAPH.X_INTERCEPT`, `G9.GRAPH.Y_INTERCEPT` exist in the pilot; verify term placement and content. |
| From graph to equation | 1. Find gradient from two points. 2. Combine gradient and y-intercept. 3. Interpret an equation in context. | Compare graphs with the same intercept but different gradients. Check: a line has gradient 2 and y-intercept -1; write its equation. | `G9.GRAPH.EQUATION_FROM_GRAPH` exists in the pilot; verify delivery and coverage. |

**Feedback focus:** use `change in y / change in x` with consistent point order; an x-intercept has `y = 0`. A question claiming a graph must actually provide an accessible graph or describe the situation as verbal/tabular.

### 10. Geometry of straight lines

**Outcome:** solve and justify angle relationships involving perpendicular, intersecting and parallel lines with a transversal. **Useful foundations:** angle measurement, angles on a straight line and angle notation.

| Subtopic | Short lesson sequence | Teaching activity and independent check | Existing mapping |
| --- | --- | --- | --- |
| Intersecting and perpendicular lines | 1. Angles on a straight line. 2. Vertically opposite angles. 3. Perpendicular lines and right angles. | Mark a diagram with angle values and reasons. Check: if one angle at intersecting lines is 65 degrees, give its vertically opposite and adjacent angles with reasons. | `G9-GEOM-LINES-REASONS` exists as a broad skill; specific Grade 9 lesson/practice coverage **gap/verify**. |
| Parallel lines and transversal | 1. Corresponding angles. 2. Alternate angles. 3. Co-interior angles and their sum. | Identify angle positions in several orientations; explain why the parallel-line condition matters. Check: if a corresponding angle is 70 degrees, determine its pair and a co-interior partner. | `G9-GEOM-LINES-REASONS`; Grade 8 bridge `G8-GEOM-LINE-ANGLES`. Specific Grade 9 learning content **gap/verify**. |
| Multi-step reasoning | 1. Select the relevant relationship. 2. Chain steps with a reason for each. 3. Check diagram assumptions and solve contextual problems. | Annotate a non-scale diagram; accept equivalent valid chains of reasoning. Check: solve a two-step diagram and name the relationship used at each step. | `G9-GEOM-LINES-REASONS`; accessible diagrams and reason-based response/evaluation need design and coverage verification. |

**Feedback focus:** never assume lines are parallel because they look parallel; distinguish equal corresponding/alternate angles from co-interior angles summing to 180 degrees. Text equivalents must state line relationships explicitly.

**Term 2 school assessment context:** DBE page 4 specifies an investigation on one Term 2 topic before teaching that selected topic, followed by a test covering Terms 1 and 2. This is separate from the existing platform baseline and endline. A teacher-managed investigation can use existing school/assignment workflows; do not require a separate LMS assessment engine.

## A complete lesson plan: expanding a binomial square

**Location:** Term 2 > Algebraic expressions > Distributive law and expansion > Squaring a binomial. **Existing anchor:** `G9.ALG.EXPAND.BINOMIAL_SQUARE`. **Goal:** expand `(x + 2)^2` and explain why the middle term is `4x`. **Prerequisites:** powers as repeated multiplication, distributing a monomial and combining like terms. Offer the existing Grade 8 bridge or a short refresher when relevant; do not block unrelated work because evidence is unknown.

1. **Retrieve:** Ask what squaring means. Contrast `(x + 2)^2` with `x^2 + 2^2`; do not reveal the next independent answer.
2. **Represent:** Rewrite `(x + 2)^2` as `(x + 2)(x + 2)`. An area model has four parts: `x^2`, `2x`, `2x` and `4`. Provide the same information as text for screen-reader users.
3. **Work through:** Add the four partial products: `x^2 + 2x + 2x + 4 = x^2 + 4x + 4`. Check at `x = 1`: both sides equal 9.
4. **Guided practice:** Expand `(x + 3)^2` with a hint to multiply both terms in the first bracket by both in the second. Explain that `x^2 + 9` omits `3x + 3x`; let the learner retry.
5. **Independent check:** Use a different question such as `(x + 4)^2`; a correct expansion is `x^2 + 8x + 16`. Ask the learner to explain where `8x` comes from. Record assisted and unassisted work distinctly using the existing activity/evidence contracts.
6. **Reflect and continue:** Summarise the four products and the combined middle term. Return to the subtopic or proceed to the next published lesson. Completion of practice is not formal topic mastery; the existing eligible endline/challenge decides that.

## A complete lesson plan: corresponding angles

**Location:** Term 2 > Geometry of straight lines > Parallel lines and transversal > Corresponding angles. **Existing anchor:** `G9-GEOM-LINES-REASONS` (broad). **Goal:** identify corresponding angles formed when parallel lines are cut by a transversal and justify their equality. **Prerequisites:** angle notation, intersecting lines and understanding parallel lines.

1. **Activate:** Show or describe two parallel lines cut by one transversal. Label matching positions at both intersections; explicitly state that the lines are parallel.
2. **Investigate:** Compare the same-position angles, first measuring on a labelled diagram and then describing the relationship in words. A diagram is not evidence that unmarked lines are parallel.
3. **Worked example:** If an angle is 70 degrees, its corresponding angle is 70 degrees because corresponding angles between parallel lines are equal. Show the labels and reason alongside the numerical answer.
4. **Guided practice:** Rotate the diagram and ask the learner to identify the matching position. A hint names the matching corners rather than giving the answer.
5. **Independent check:** Present a new labelled parallel-line diagram with an angle of 115 degrees; identify the corresponding angle and give the reason. An adjacent angle is 65 degrees if it forms a straight line. Accept a valid written explanation rather than relying solely on multiple choice.
6. **Reflect and continue:** Distinguish corresponding from co-interior angles. Revisit intersecting-line relationships if the reason is confused; continue using the existing topic workflow.

## Delivery order and integration

1. **Keep the present experience:** no new dashboard, progress page, baseline, endline, assessment engine or identity system. Place subtopics inside the existing module/topic map and preserve existing lesson deep links and student evidence.
2. **Reconcile placement:** project Term 1 functions and algebraic language and Term 2 graphs and straight lines from the verified ATP without renaming or deleting existing canonical IDs. Existing functions and graph records have other term metadata; a display-only regrouping is not enough if journey eligibility, formal assessment scope and routes still use old term values. Plan an additive, version-aware mapping and test existing historical sessions before changing it.
3. **Map before authoring:** catalogue each planned lesson against the source packs, canonical skill, existing practice, feedback and assessment coverage. Mark each as usable, needs splitting/extension, or missing. A skill identifier alone is not proof of learner-facing material. Keep published and draft states distinct.
4. **Fill instructional gaps:** prioritise ATP-referenced content without a complete lesson, including non-linear patterns, financial contexts, graph interpretation, straight-line reasoning and accessible visual activities. Reuse authored material and adapt it rather than rewriting the entire pack.
5. **Reuse assessment boundaries:** route from subtopic work back to the existing topic baseline, practice, formal endline/challenge and feedback. Do not promise that a baseline/endline already exists for a newly mapped module until readiness confirms it; configure missing coverage using the existing system. Formal results and historical evidence retain their original scope and versions.
6. **Owner-directed release:** the owner is the educator; no separate educator sign-off is required by this plan. Use the existing authorised approval/publication workflow and verify mathematics, accessibility, permissions, server-side eligibility and actual deployment readiness. This planning task does not itself approve records, change flags or publish material.

The immediately actionable next step is a subtopic-to-existing-lesson and activity inventory, then a small vertical slice in the current topic/lesson UI. Preserve ATP source/version and the existing journey; do not implement a parallel LMS or derive mastery from reading pages.