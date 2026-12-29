# Grade 9 instructional coverage

This source audit covers **17 ATP topic entries, 77 subtopics and 88 existing pathway sections**. Algebraic expressions appears in Terms 1 and 2. The audit follows the repository [2026 ATP sequence](../product/GRADE9_2026_ATP.md) and uses the supplied one-page *Grade 9 year plan* in the worksheet collection as a supplementary pacing and problem-type reference.

The supplied plan sequences distributivity and factorisation early and explicitly asks for Pythagoras, including circular contexts, in Term 3. The ATP remains the navigation sequence. The Pythagoras teaching sits within the existing unknown-measures section, with a right-triangle diagram, an area proof, a chord example and an unscored check. It carries no new mastery claim.

## How to read the matrix

- **Retained** sections already had a useful context, explanation, example sequence, visual and practice. Whole Numbers keeps its purpose-built lesson flow. The two 06A pilots keep their authored Discover and Apply blocks.

- **Strengthened** sections already had a goal, a visual, worked steps and checks. Packet 06B fills the recurrent gaps with an explicit prerequisite, a reason for the rule, notation and conditions or units, misconception feedback and a distinct unscored concept check. Existing worked examples and fixed practice remain in place.

- **Supplemented** means the indicated teaching was previously implicit or underrepresented. The listed existing section now carries it. Some ATP subtopics intentionally share a section or a broader runtime skill. Empty skill arrays in the ATP outline are not evidence of a new standalone published skill.

The audit reviewed each section’s curriculum placement, prerequisite explanation, conceptual reasoning, accuracy, language, formula use, visual, worked examples, misconceptions and checks. This is a repository review of authored teaching and scenario maths. Publication and historically recorded skill evidence still come from the existing learner-scoped catalogue and activities.

**Reviewed lesson and resources** opens the approved explanation, objective, worked example and resources returned by the learner topic RPC. The interactive pathways keep their checked-in demonstrations and teaching activities. Review changes to the database content and changes to the interactive pathway independently.

## Term 1 · Whole numbers

| ATP subtopic ID | Existing section(s) | Instructional evidence and level of change |
| --- | --- | --- |
| t1-sets | T1-WN-01, T1-WN-02 | Retained · Nested sets, decimal explorer and number line extension in the reviewed studio |
| t1-prime-factors | T1-WN-03 | Retained · Factor tree with products and multiple split routes |
| t1-hcf-lcm | T1-WN-04, T1-WN-05 | Retained · Factor tree, equal packs and synchronised timelines |
| t1-ratio-rate | T1-WN-06, T1-WN-07 | Retained · Batch bars and unit-price receipt |
| t1-proportion | T1-WN-08, T1-WN-09 | Strengthened · Line through zero and fixed worker-hour model |
| t1-finance | T1-WN-10, T1-WN-11, T1-WN-12, T1-WN-13, T1-WN-14, T1-WN-15, T1-WN-16, T1-WN-17, T1-WN-18, T1-WN-19 | Strengthened · Hundred square, receipts, balance and interest models |

### Whole Numbers route comparison

| Learner surface | Authoritative role | Coverage relevant to consolidation |
| --- | --- | --- |
| Reviewed lesson (`learning_skill_content` + learner topic RPCs) | **Authoritative source** for skill availability, approved lesson copy, recorded practice, baseline/endline assessments, and mastery evidence | Serves the approved explanation and worked example for each mapped skill and links to the existing recorded activity where available. |
| Interactive studio (`WholeNumbersStudio.tsx`) + `studentLearningPresentation.ts` | Checked-in production learner presentation and interactive discovery scenes | Six scenes cover number families, factor arrays (24-cone `FactorsStage`), two factor-tree choices (dual-route 60 factor tree), HCF and LCM, proportional reasoning, and a discount and configurable-VAT receipt. Preserves `?discovery=factors\|prime-factorisation\|common` deep links, SVG `√2`/`π` proofs, and `studentLearningPresentation.ts` learner-friendly titles/worked examples (`−7`, `√81`, `√20`). |
| Guided pathway (`WholeNumbersPathway.tsx` + `wholeNumbersPathwayContent.ts`) | Draft (`WHOLE_NUMBERS_PATHWAY_REVIEW_STATUS = 'draft'`) 19-section pathway | Nineteen sections (`T1-WN-01`..`T1-WN-19`) cover the five Whole Numbers skills plus budgets, simple and compound interest, loans/hire purchase, exchange rates, commission/rentals, and mixed financial problems with worked examples and practice. |

#### Whole Numbers section-by-section equivalence (`T1-WN-01`..`T1-WN-19`)

| Section | Mapped DB skill (`learning_skill_content`) | `WholeNumbersPathway` (`wholeNumbersPathwayContent.ts`) | `WholeNumbersStudio` & `studentLearningPresentation` | Unique interactive visuals / examples / deep links |
| --- | --- | --- | --- | --- |
| `T1-WN-01` | `G9-NUM-REAL-IRRATIONAL` | Number families (`families` nested set visual, 4 worked examples) | `NumberFamiliesStage` (`count`, `zero`, `negative`, `fraction`, `root`, `pi`) + `NumberFamiliesExplorer`; `studentLearningPresentation` hook, 5 concept steps, hierarchy, and visual worked examples (`−7`, `√81`, `√20`) | SVG `√2` unit-square diagonal proof and SVG `π` circle ratio (`C ÷ d = π`) in `WholeNumbersStudio`; `number-line`, `perfect-square`, and `between-squares` worked-example visuals in `studentLearningPresentation` |
| `T1-WN-02` | `G9-NUM-REAL-IRRATIONAL` | Rational and irrational numbers (`decimals` explorer, 4 worked examples) | Shared `NumberFamiliesStage` + `NumberFamiliesExplorer` | `WholeNumbersPathway` adds terminating vs repeating vs non-repeating decimal toggle (`1/4`, `1/3`, `√2`, `π`) |
| `T1-WN-03` | `G9-NUM-WHOLE-HCF-LCM` | Prime factorisation (`factorTree` slider 2–60, 4 worked examples) | `FactorsStage` (`?discovery=factors`) and `PrimeFactorisationStage` (`?discovery=prime-factorisation`) | Deep links `?discovery=factors` and `?discovery=prime-factorisation`; 24-cone interactive `FactorsStage` array (`1×24`, `2×12`, `3×8`, `4×6`); dual-route 60 factor tree (`6 × 10` vs `4 × 15`) |
| `T1-WN-04` | `G9-NUM-WHOLE-HCF-LCM` | Highest common factor (`hcf` two-slider visual + `HcfSnackPacks` discover/tree/practice/apply, 4 worked examples) | `CommonFactorsStage` (`?discovery=common`, HCF 24 cm & 36 cm ribbon scene) | Deep link `?discovery=common`; `HcfSnackPacks` dedicated four-stage flow in pathway vs ribbon visual in studio |
| `T1-WN-05` | `G9-NUM-WHOLE-HCF-LCM` | Lowest common multiple (`lcm` two-slider timeline, 4 worked examples) | `CommonFactorsStage` (`?discovery=common`, LCM 6 min & 8 min timeline) | Deep link `?discovery=common` shared with HCF |
| `T1-WN-06` | `G9-NUM-RATIO-RATE` | Ratios and equivalent ratios (`ratio` batch bars, 3 worked examples) | `ProportionStage` (2:3 juice mixer slider) | Combined ratio/rate/proportion card in `WholeNumbersStudio` vs split per-section visuals in `WholeNumbersPathway` |
| `T1-WN-07` | `G9-NUM-RATIO-RATE` | Unit rates (`rate` R24 snack pack receipt, 3 worked examples) | `ProportionStage` (3 notebooks for R45 → R15/notebook rate card) | Pathway isolates unit-rate receipt slider (`2`–`12` snacks) |
| `T1-WN-08` | `G9-NUM-DIRECT-INVERSE-PROPORTION` | Direct proportion (`direct` SVG line through origin, 3 worked examples) | `ProportionStage` (direct notebook-pack scaling card) | Pathway adds interactive SVG origin-line graph (`y = 2x`) |
| `T1-WN-09` | `G9-NUM-DIRECT-INVERSE-PROPORTION` | Inverse proportion (`inverse` 24 worker-hour bars, 3 worked examples) | `ProportionStage` (24 worker-hour card) | Pathway isolates `1`–`12` worker slider and comparison bar |
| `T1-WN-10` | `G9-NUM-FINANCIAL-APPLICATIONS` | Percentages and decimal fractions (`percent` 100-square grid, 3 worked examples) | Not separated in `WholeNumbersStudio` (covered by DB skill copy) | 100-square percentage grid in pathway |
| `T1-WN-11` | `G9-NUM-FINANCIAL-APPLICATIONS` | Discounts and VAT (`discount` R250 receipt, 3 worked examples) | `FinancialStage` (R250 receipt with discount slider + configurable VAT rate input, 0–25%, default 15%) | Configurable VAT rate control (`#receipt-vat`) in `WholeNumbersStudio` (pathway uses fixed 15% examples without a VAT slider) |
| `T1-WN-12` | `G9-NUM-FINANCIAL-APPLICATIONS` | Profit and loss (`profit` R80 cost vs selling price bars, 3 worked examples) | `FinancialStage` caption (R80 cost / R100 sale → 25% profit example) | Interactive profit/loss bar comparison in pathway |
| `T1-WN-13` | `G9-NUM-FINANCIAL-APPLICATIONS` | Budgets and accounts (`budget` R300 balance receipt, 3 worked examples) | No dedicated studio scene (DB skill copy only) | Pathway-only interactive budget balance receipt |
| `T1-WN-14` | `G9-NUM-FINANCIAL-APPLICATIONS` | Simple interest (`simple` 0–6 year bar series, 3 worked examples) | No dedicated studio scene (DB skill copy only) | Pathway-only simple-interest year slider |
| `T1-WN-15` | `G9-NUM-FINANCIAL-APPLICATIONS` | Compound interest (`compound` simple vs compound bars, 3 worked examples) | No dedicated studio scene (DB skill copy only) | Pathway-only simple vs compound comparison visual |
| `T1-WN-16` | `G9-NUM-FINANCIAL-APPLICATIONS` | Loans and hire purchase (`hire` deposit + monthly instalments receipt, 3 worked examples) | No dedicated studio scene (DB skill copy only) | Pathway-only hire-purchase instalment slider |
| `T1-WN-17` | `G9-NUM-FINANCIAL-APPLICATIONS` | Exchange rates (`exchange` R18/US\$1 converter receipt, 3 worked examples) | No dedicated studio scene (DB skill copy only) | Pathway-only currency conversion slider |
| `T1-WN-18` | `G9-NUM-FINANCIAL-APPLICATIONS` | Commission and rentals (`rental` R50 + R30/day receipt, 3 worked examples) | No dedicated studio scene (DB skill copy only) | Pathway-only rental day slider |
| `T1-WN-19` | `G9-NUM-FINANCIAL-APPLICATIONS` | Mixed financial problems (`mixed` Shop A vs Shop B receipt, 3 worked examples) | No dedicated studio scene (DB skill copy only) | Pathway-only comparative shopping decision visual |

#### Term 1–4 pathway ownership and authoritative boundary

| Term / Pathway module | Sections | Authoritative DB / RPC layer | Checked-in TypeScript pathway layer |
| --- | --- | --- | --- |
| Term 1 · Whole numbers (`WholeNumbersPathway.tsx`, `WholeNumbersStudio.tsx`) | `T1-WN-01`..`T1-WN-19` (19) | Supabase `learning_skill_content`, topic/skill availability, recorded practice (`evaluate-learning-attempt`), baseline/endline assessments, and mastery state | Interactive visuals, guided worked examples, unscored concept checks, and discovery scenes (`WHOLE_NUMBERS_PATHWAY_REVIEW_STATUS = 'draft'`) |
| Term 1 · Integers, Exponents, Patterns (`IntegersPathway.tsx`, `ExponentsPathway.tsx`, `PatternsPathway.tsx`) | `T1-INT-01`..`04`, `T1-EXP-01`..`04`, `T1-PAT-01`..`03` (11) | Same Supabase DB / RPC authority | Interactive number-line, exponent/reciprocal, and pattern visuals + guided examples |
| Term 2 · Functions, Algebra, Equations, Graphs, Straight Lines (`Term2AlgebraPathway.tsx`, `Term2GraphsGeometryPathway.tsx`, `FormulaPathway.tsx`) | `T2-FN-01`..`03`, `T2-AE-01`..`11`, `T2-EQ-01`..`06`, `T2-GR-01`..`04`, `T2-GL-01`..`03` (27) | Same Supabase DB / RPC authority | Interactive algebra grids, balance models, Cartesian plotters, and angle-transversal diagrams |
| Term 3 · 2D Shapes, Area & Perimeter, Data Handling, Probability (`Term3GeometryPathway.tsx`, `Term3DataProbPathway.tsx`) | `T3-2D-01`..`07`, `T3-AP-01`..`04`, `T3-DH-01`..`04`, `T3-PR-01`..`03` (18) | Same Supabase DB / RPC authority | Interactive triangle/polygon/Pythagoras, histogram/chart, and probability simulators |
| Term 4 · 3D Objects, Surface Area & Volume, Transformations (`Term4SolidsPathway.tsx`, `Term4TransformPathway.tsx`) | `T4-3D-01`..`03`, `T4-SV-01`..`04`, `T4-TR-01`..`06` (13) | Same Supabase DB / RPC authority | Interactive solid/net, volume-scaling, and coordinate-transformation visuals |

#### Consolidation decision (H-09)

**Decision: Keep `WholeNumbersStudio.tsx` and `studentLearningPresentation.ts` intact until `WholeNumbersPathway.tsx` is curriculum-approved and enabled in production.** Do not retire or delete `WholeNumbersStudio.tsx` or `studentLearningPresentation.ts` while `WHOLE_NUMBERS_PATHWAY_REVIEW_STATUS` remains `'draft'` and production learners rely on the studio route.

Consolidation prerequisites before retiring `WholeNumbersStudio.tsx` and `studentLearningPresentation.ts`:
1. **Curriculum sign-off & production enablement**: Complete human curriculum review of all 19 sections (`T1-WN-01`..`T1-WN-19`), promote `WHOLE_NUMBERS_PATHWAY_REVIEW_STATUS` past `'draft'`, and enable `WholeNumbersPathway` in production.
2. **Deep-link compatibility**: Preserve or cleanly redirect `?discovery=factors`, `?discovery=prime-factorisation`, and `?discovery=common` into the corresponding pathway sections (`T1-WN-03`, `T1-WN-04`, `T1-WN-05`) so existing bookmarks and tutor links do not break.
3. **Interactive visual parity**: Carry forward (or explicitly sign off on replacing) the unique studio visuals not currently replicated in `WholeNumbersPathway`: the 24-cone `FactorsStage` array, the dual-route 60 factor tree (`6 × 10` vs `4 × 15`), the SVG `√2` and `π` proofs, and the configurable VAT rate control (`#receipt-vat`).
4. **Presentation & DB alignment**: Reconcile `studentLearningPresentation.ts` learner-facing titles/summaries and `NumberFamiliesVisuals` worked-example visuals (`−7`, `√81`, `√20`) with approved `learning_skill_content` records so Supabase remains the single authoritative source for skill availability, practice, assessments, and approved copy.

## Term 1 · Integers

| ATP subtopic ID | Existing section(s) | Instructional evidence and level of change |
| --- | --- | --- |
| t1-integer-operations | T1-INT-01 | Strengthened · Number-line moves and reversing a change |
| t1-integer-products | T1-INT-02 | Strengthened · Sign matrix and inverse-operation check |
| t1-integer-properties | T1-INT-03 | Strengthened · Operation stepper and full signed distribution |
| t1-integer-powers | T1-INT-04 | Strengthened · Bracket comparison and principal roots |

## Term 1 · Exponents

| ATP subtopic ID | Existing section(s) | Instructional evidence and level of change |
| --- | --- | --- |
| t1-exponential-form | T1-EXP-01 | Strengthened · Growth model and repeated factors |
| t1-exponent-laws | T1-EXP-02 | Strengthened · Expanded factors and cancellation |
| t1-negative-powers | T1-EXP-03 | Retained · Reciprocal ladder and dilution comparison |
| t1-scientific-notation | T1-EXP-04 | Strengthened · Place-value scale and comparable measurements |

## Term 1 · Numeric and geometric patterns

| ATP subtopic ID | Existing section(s) | Instructional evidence and level of change |
| --- | --- | --- |
| t1-numeric-patterns | T1-PAT-01 | Strengthened · Term inspector and changing gaps |
| t1-visual-patterns | T1-PAT-02 | Strengthened · Growing tiles and fixed contribution |
| t1-pattern-rules | T1-PAT-03 | Strengthened · Rule tester and position counting |

## Term 1 · Functions and relationships

| ATP subtopic ID | Existing section(s) | Instructional evidence and level of change |
| --- | --- | --- |
| t1-inputs | T2-FN-01 | Strengthened · Reversible flow machine |
| t1-table-rules | T2-FN-02 | Strengthened · Table jumps and fixed charge |
| t1-equivalent-forms | T2-FN-03 | Strengthened · Rule, table and graph cross-check |

## Term 1 · Algebraic expressions

| ATP subtopic ID | Existing section(s) | Instructional evidence and level of change |
| --- | --- | --- |
| t1-expression-parts | T2-AE-01 | Strengthened · Term anatomy and cost expression |
| t1-classify-terms | T2-AE-01, T2-AE-02 | Strengthened · Term anatomy and combining like pieces |

## Term 2 · Algebraic expressions

| ATP subtopic ID | Existing section(s) | Instructional evidence and level of change |
| --- | --- | --- |
| t2-substitution | T2-AE-02, T2-AE-03 | Strengthened · Like-term grouping and signed substitution |
| t2-products | T2-AE-05 | Strengthened · Monomial quotient and domain |
| t2-expansion | T2-AE-04, T2-AE-06, T2-AE-07 | Strengthened · Distributive grid, binomial contacts and three-column extension |
| t2-common-factors | T2-AE-08 | Strengthened · Common-factor model and grouping |
| t2-trinomials | T2-AE-09, T2-AE-10 | Strengthened · Square area comparison and signed factor pairs |
| t2-fractions | T2-AE-11 | Strengthened · Cancellation and original denominator |

## Term 2 · Algebraic equations

| ATP subtopic ID | Existing section(s) | Instructional evidence and level of change |
| --- | --- | --- |
| t2-balances | T2-EQ-01 | Strengthened · Scale model and reversible steps |
| t2-brackets | T2-EQ-02, T2-EQ-03 | Strengthened · Expanded balance and denominator restrictions |
| t2-zero-product | T2-EQ-04 | Strengthened · Two zero-factor cases |
| t2-factorise | T2-EQ-05 | Strengthened · Zero-product bridge and checking roots |
| t2-exponential-equations | T2-EQ-06 | Strengthened · Common-base comparison |

## Term 2 · Graphs

| ATP subtopic ID | Existing section(s) | Instructional evidence and level of change |
| --- | --- | --- |
| t2-graph-trends | T2-GR-01 | Supplemented · Distance-time journey with a maximum and discrete comparison |
| t2-plotting | T2-GR-01 | Strengthened · Cartesian plotter and coordinate order |
| t2-gradient | T2-GR-02, T2-GR-03 | Strengthened · Similar slope triangles and axis crossings |
| t2-line-equation | T2-GR-04 | Strengthened · Two points and fixed starting value |

## Term 2 · Geometry of straight lines

| ATP subtopic ID | Existing section(s) | Instructional evidence and level of change |
| --- | --- | --- |
| t2-intersecting-lines | T2-GL-01 | Strengthened · Movable crossing and shared supplement |
| t2-parallel-lines | T2-GL-02 | Strengthened · Transversal with named angle pairs |
| t2-angle-reasons | T2-GL-03 | Strengthened · Diagram and deduction chain |

## Term 3 · Geometry of 2D shapes

| ATP subtopic ID | Existing section(s) | Instructional evidence and level of change |
| --- | --- | --- |
| t3-triangles | T3-2D-01 | Strengthened · Side and angle classification |
| t3-triangle-angles | T3-2D-02 | Strengthened · Triangle and extension model |
| t3-quadrilaterals | T3-2D-03 | Strengthened · Shape family comparison and diagonal |
| t3-diagonals | T3-2D-04 | Strengthened · Polygon fan and interior sum |
| t3-congruence | T3-2D-05 | Strengthened · Triangle construction tests and counterexamples |
| t3-similarity | T3-2D-06 | Strengthened · Scale factors and matching sides |
| t3-missing-measures | T3-2D-07 | Supplemented · Proof steps and right-triangle square dissection |

## Term 3 · Area and perimeter

| ATP subtopic ID | Existing section(s) | Instructional evidence and level of change |
| --- | --- | --- |
| t3-area-units | T3-AP-01 | Strengthened · Square-unit grid and conversion factor |
| t3-polygons | T3-AP-02 | Strengthened · Area decomposition and boundary length |
| t3-circles | T3-AP-03 | Strengthened · Radius, circumference and sector rearrangement |
| t3-scaling-area | T3-AP-04 | Strengthened · Dimension scaling and square units |

## Term 3 · Data handling

| ATP subtopic ID | Existing section(s) | Instructional evidence and level of change |
| --- | --- | --- |
| t3-collect | T3-DH-01 | Supplemented · Travel-time collection question and common units |
| t3-sample | T3-DH-01 | Supplemented · Population, sampling plan and bias |
| t3-organise | T3-DH-01 | Strengthened · Histogram bins and endpoint convention |
| t3-centre | T3-DH-02 | Strengthened · Fair-share mean and ordered median |
| t3-spread | T3-DH-02 | Strengthened · Outlier model and observed range |
| t3-bars | T3-DH-01, T3-DH-03 | Supplemented · Equal-width histogram and grouped bar data table |
| t3-charts | T3-DH-03 | Supplemented · Four chart views with tabular equivalents |
| t3-compare | T3-DH-02, T3-DH-04 | Supplemented · Median and spread, scales and comparison limits |
| t3-bias | T3-DH-04 | Strengthened · Truncated scale and nonrepresentative sample |
| t3-report | T3-DH-04 | Supplemented · Worked conclusion with a sampling limitation |

## Term 3 · Probability

| ATP subtopic ID | Existing section(s) | Instructional evidence and level of change |
| --- | --- | --- |
| t3-outcomes | T3-PR-01 | Strengthened · Marble distribution and complement |
| t3-compound-events | T3-PR-02 | Strengthened · Two-way table and changed branch probabilities |
| t3-frequency | T3-PR-03 | Strengthened · Trial simulator and observed versus predicted shares |

## Term 4 · Geometry of 3D objects

| ATP subtopic ID | Existing section(s) | Instructional evidence and level of change |
| --- | --- | --- |
| t4-platonic-solids | T4-3D-01 | Strengthened · Solid models, regular faces and Euler counts |
| t4-curved-surfaces | T4-3D-02 | Strengthened · Cylinder wrap and sphere comparison |
| t4-nets | T4-3D-03 | Strengthened · Hinged nets and shared-edge count |

## Term 4 · Surface area and volume of 3D objects

| ATP subtopic ID | Existing section(s) | Instructional evidence and level of change |
| --- | --- | --- |
| t4-units | T4-SV-01 | Strengthened · Unit ladder and cubic conversion |
| t4-surface-area | T4-SV-02 | Strengthened · Right-prism net and open container |
| t4-volume | T4-SV-03 | Strengthened · Cross-sections, capacity and cubic units |
| t4-scaling-volume | T4-SV-04 | Strengthened · Scaled solids and independent dimensions |

## Term 4 · Transformation geometry

| ATP subtopic ID | Existing section(s) | Instructional evidence and level of change |
| --- | --- | --- |
| t4-reflections | T4-TR-01 | Strengthened · Mirror grid and preserved distance |
| t4-translations | T4-TR-02 | Strengthened · Grid positions and common displacement |
| t4-rotations | T4-TR-03 | Strengthened · Grid and displacement from a centre |
| t4-identify | T4-TR-04 | Strengthened · Rule comparison across matching vertices |
| t4-scale-factor | T4-TR-05 | Strengthened · Enlargement grid and centre rays |
| t4-scale-effects | T4-TR-06 | Strengthened · Grid squares and perimeter versus area |

## Follow-through

| Gap from the Packet 06B review | What learners or reviewers can use | Evidence boundary |
| --- | --- | --- |
| Independent practice depth | 31 original questions across 21 mapped skills, with two hints and a worked solution each. The batch adds three zero and negative exponent questions, including a complex item, plus variants for number, algebra, graphs, geometry, statistics, probability, net counting, measurement and transformations. | The first-party release migration makes the original Q.G9.FOLLOWUP. batch available through standard deployment after validation. Local verification found all 31 eligible after automated release. Packet 06C includes the batch in adaptive selection by existing skill. Availability by CAPS thinking level still depends on the approved items mapped to each skill. |
| Advanced worksheet variants | Five extra Guided examples with an unfinished step to complete. They cover two-by-three expansion, grouping with a negative factor, a non-monic quadratic, a quadratic numerator with an excluded root, and an exponential equation with different-looking bases. | Existing example links retain their positions. The relevant skills keep their existing marking and evidence contracts. |
| Practical activities | Six Apply activities cover a perpendicular-bisector construction, a labelled journey graph, triangle construction, a Pythagoras ramp calculation, a complete data investigation, and a paper cube net with a way to use the existing folding model. Each activity has instructions and a comparison the learner can reveal. | Learners self-check constructions, graphs, notebook reasoning and folds. Opening a comparison does not record that the work was performed. |
| Topic-level evidence | The new graph, data and Pythagoras tasks make it possible to check understanding within their existing lessons. The draft bank adds items aligned to identifiable existing skills such as gradient and data dispersion. | There is no separate Grade 9 runtime skill for Pythagoras in the checked mappings. A standalone Pythagoras, global graph, or data collection-to-report mastery record needs approved curriculum and question mappings. |

### What separate evidence would measure

| Concept | Evidence in the follow-through | Evidence needed for a separate result |
| --- | --- | --- |
| Pythagoras | The ramp task and the right-triangle lesson extension check selection of the hypotenuse and a length calculation. | Check use of the right-angle condition, both unknown-length cases and a diagram where the learner must identify the triangle. Keep this evidence separate from the existing exterior-angle skill. |
| Global graph interpretation | The journey task checks axis labels, maximum, flat interval and the limits of inference. The bank can record gradient under its existing skill. | Require interpretation of graph shape and domain, including discrete data and intervals where the slope changes. A correct gradient alone cannot support the wider result. |
| Data collection to reporting | The study asks for a sampling plan, grouped bars, median and range, and a limited conclusion. The bank can record data dispersion under its existing skill. | Review the collection method, justified display and written conclusion against a rubric. Accurate arithmetic alone cannot show that the sample and reporting choices were sound. |

## Release and preview

The existing pathway flag and published-parent checks apply to these additions. The [independent practice runbook](INDEPENDENT_LEARNING_PRACTICE.md) describes the automated batch release and local verification.

For the teaching criteria and local preview instructions, see the [instructional delivery standard](LEARNING_DELIVERY_STANDARDS.md).
