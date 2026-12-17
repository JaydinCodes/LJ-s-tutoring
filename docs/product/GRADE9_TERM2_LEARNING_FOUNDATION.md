# Grade 9 Term 2 Learning Foundation

**Status:** Sprint 1 foundation and multi-term journey support. The curriculum taxonomy, topic policies, and formal assessment definitions remain review-gated. No new learner-facing Grade 9 Term 2 content is published by this work.

## Scope and sources

The mapped South African DBE CAPS / 2026 ATP Term 2 sequence (aligned to [MATHS_CURRICULUM_MAP.md](MATHS_CURRICULUM_MAP.md)) is:

1. **Algebraic Expressions** (`ALGEBRAIC-EXPRESSIONS`)
2. **Algebraic Equations** (`ALGEBRAIC-EQUATIONS`)
3. **Functions and Relationships** (`FUNCTIONS-RELATIONSHIPS`)

The migration (`supabase/migrations/20261201120000_grade9_term2_learning_foundation.sql`) extends the existing `CAPS-MATH-G9-2026` curriculum version, `grade9_skill_metadata`, `skill_prerequisites`, `misconceptions`, `topic_mastery_policies`, and `learning_assessment_definitions`. It reuses the 16 dot-coded Term 2 skills already seeded in `20260826120612_grade9_evidence_learning_system.sql` (`G9.ALG.*` and `G9.EQN.*`) without renaming or duplicating existing evidence streams, and adds the missing CAPS Term 2 atomic skills (`G9.EQN.EXPONENTIAL` and `G9.FUNC.*`).

Grade 8 prerequisite material remains a targeted bridge, never a mandatory Grade 8 restart. Candidate external videos remain optional, unverified, and review-gated.

## Curriculum map and prerequisite graph

| Topic | Essential Grade 9 Term 2 skills | Critical skills (policy-gated) | Targeted Grade 8 & Term 1 bridges |
| --- | --- | --- | --- |
| Algebraic Expressions (`ALGEBRAIC-EXPRESSIONS`) | `G9.ALG.LANGUAGE`, `G9.ALG.LIKE_TERMS`, `G9.ALG.SUBSTITUTION`, `G9.ALG.DISTRIBUTIVE`, `G9.ALG.EXPAND.MONOMIAL`, `G9.ALG.EXPAND.BINOMIAL` (reasoning), `G9.ALG.EXPAND.BINOMIAL_SQUARE` (reasoning), `G9.ALG.FACTOR.COMMON`, `G9.ALG.FACTOR.DOTS` (reasoning), `G9.ALG.FACTOR.TRINOMIAL` (reasoning), `G9.ALG.FRACTIONS.SIMPLIFY` (reasoning) | `G9.ALG.DISTRIBUTIVE`, `G9.ALG.EXPAND.BINOMIAL`, `G9.ALG.FACTOR.COMMON`, `G9.ALG.FACTOR.DOTS` | `G8-ALG-LANGUAGE-TERMS`, `G8-ALG-SIMPLIFY-LIKE-TERMS`, `G8-NUM-INTEGERS-OPERATIONS`, `G8-EXP-LAWS-SCI`, `G9-EXP-LAWS-EXTENDED` |
| Algebraic Equations (`ALGEBRAIC-EQUATIONS`) | `G9.EQN.MULTI_STEP`, `G9.EQN.BRACKETS`, `G9.EQN.FRACTIONS` (reasoning), `G9.EQN.ZERO_PRODUCT`, `G9.EQN.FACTORISED` (reasoning), `G9.EQN.EXPONENTIAL` (reasoning) | `G9.EQN.MULTI_STEP`, `G9.EQN.BRACKETS`, `G9.EQN.FRACTIONS`, `G9.EQN.FACTORISED` | `G8-EQ-LINEAR-INVERSES`, `G8-NUM-FRACTIONS-OPERATIONS`, `G9-EXP-LAWS-EXTENDED`, `G9-EXP-NEGATIVE-SCI` |
| Functions and Relationships (`FUNCTIONS-RELATIONSHIPS`) | `G9.FUNC.INPUT_OUTPUT`, `G9.FUNC.RULE_FROM_TABLE` (reasoning), `G9.FUNC.EQUIVALENT_FORMS` (reasoning) | `G9.FUNC.INPUT_OUTPUT`, `G9.FUNC.RULE_FROM_TABLE`, `G9.FUNC.EQUIVALENT_FORMS` | `G8-FUNC-INPUT-OUTPUT`, `G8-PAT-REPRESENT-RULE`, `G8-GRAPH-PLOT-ORDERED-PAIRS`, `G9-PAT-GENERAL-RULE` |

The `skill_prerequisites` graph contains only directional teaching dependencies (strictly acyclic). Unknown prerequisite evidence produces an optional diagnostic recommendation rather than a failed prerequisite, and unrelated self-paced topics remain accessible.

## Misconception coverage

Term 2 builds on the six algebraic misconceptions seeded in `20260826120612_grade9_evidence_learning_system.sql` and adds seven Term 2 diagnostic misconceptions:

- `BINOMIAL_SQUARE_OMITS_MIDDLE_TERM` (`G9.ALG.EXPAND.BINOMIAL_SQUARE`)
- `ALGEBRAIC_FRACTION_TERM_CANCELLATION` (`G9.ALG.FRACTIONS.SIMPLIFY`)
- `EQUATION_FRACTION_PARTIAL_LCD` (`G9.EQN.FRACTIONS`)
- `EXPONENTIAL_EQUATION_DIVIDES_BY_BASE` (`G9.EQN.EXPONENTIAL`)
- `FUNCTION_INPUT_OUTPUT_REVERSED` (`G9.FUNC.INPUT_OUTPUT`)
- `FUNCTION_RULE_CONSTANT_ONLY` (`G9.FUNC.RULE_FROM_TABLE`)
- `FUNCTION_REPRESENTATION_MISMATCH` (`G9.FUNC.EQUIVALENT_FORMS`)

## Topic mastery policies (draft)

Three versioned, draft-only pilot policies are seeded using the same operating thresholds as Term 1:

- `G9-T2-ALG-EXPR-MASTERY` (Algebraic Expressions — 11 essential skills, 4 critical skills)
- `G9-T2-ALG-EQN-MASTERY` (Algebraic Equations — 6 essential skills, 4 critical skills)
- `G9-T2-FUNC-MASTERY` (Functions and Relationships — 3 essential skills, 3 critical skills)

Pilot defaults:
- 80% overall achievement threshold;
- 100% critical-skill coverage (with 4 critical-skill items per independent formal form, matching Term 1's 16–18 question form envelope);
- at least 2 independent mathematical-reasoning items at 80% or better;
- 90% strong-baseline threshold;
- 1 scored attempt per formal assessment question; 3 attempts per practice question;
- `allow_qualifying_assignment_evidence = false` by default.

## Formal assessment definitions (draft)

13 draft formal assessment definitions are seeded under `term = 2` (with no linked questions yet):

| Code | Type | Route | Default duration |
| --- | --- | --- | --- |
| `G9-T2-ENTRY-BASELINE-A` | `entry_baseline` | `standard` | 20 minutes |
| `G9-T2-ALG-EXPR-MASTERY-TOPIC-BASELINE` | `topic_baseline` | `standard` | 12 minutes |
| `G9-T2-ALG-EXPR-MASTERY-ENDLINE` | `endline` | `standard` | 20 minutes |
| `G9-T2-ALG-EXPR-MASTERY-MASTERY-CHALLENGE` | `mastery_challenge` | `standard` | 15 minutes |
| `G9-T2-ALG-EXPR-MASTERY-ENDLINE-REASSESSMENT-B` | `endline` | `reassessment` | 20 minutes |
| `G9-T2-ALG-EQN-MASTERY-TOPIC-BASELINE` | `topic_baseline` | `standard` | 12 minutes |
| `G9-T2-ALG-EQN-MASTERY-ENDLINE` | `endline` | `standard` | 20 minutes |
| `G9-T2-ALG-EQN-MASTERY-MASTERY-CHALLENGE` | `mastery_challenge` | `standard` | 15 minutes |
| `G9-T2-ALG-EQN-MASTERY-ENDLINE-REASSESSMENT-B` | `endline` | `reassessment` | 20 minutes |
| `G9-T2-FUNC-MASTERY-TOPIC-BASELINE` | `topic_baseline` | `standard` | 12 minutes |
| `G9-T2-FUNC-MASTERY-ENDLINE` | `endline` | `standard` | 20 minutes |
| `G9-T2-FUNC-MASTERY-MASTERY-CHALLENGE` | `mastery_challenge` | `standard` | 15 minutes |
| `G9-T2-FUNC-MASTERY-ENDLINE-REASSESSMENT-B` | `endline` | `reassessment` | 20 minutes |

## Multi-term architecture (backwards-compatible with Term 1)

- `learning_assessment_definitions.term` scopes entry baselines and topic forms cleanly per term.
- New term-aware RPCs (`get_my_grade9_learning_journey(p_term)`, `get_my_grade9_topic_learning_map(p_topic_code)`, `set_my_grade9_learning_context(...)`, `get_grade9_learning_journey_readiness(p_term)`, and `get_grade9_term2_assessment_content_coverage()`) power multi-term journeys and admin readiness.
- Existing Term 1 RPC signatures (`get_my_grade9_term1_learning_journey()`, `get_my_grade9_term1_topic_learning_map(text)`, `set_my_grade9_term1_learning_context(...)`, `get_grade9_term1_learning_journey_readiness()`) remain intact and zero-downtime compatible.
- The learner Learning Overview renders a Term 1 / Term 2 switcher whenever multiple terms have configured policies (`availableTerms`), and topic, lesson, activity, and assessment-result routes carry the active term automatically.

## Next sprint handover (Term 2 Sprint 2 & Sprint 3)

1. Author the canonical Term 2 instructional & formative practice pack (`scripts/grade9-term2-learning-content.cjs` + generator + QA) covering all 20 Grade 9 Term 2 skills and the 3 new Grade 8 algebra/functions bridge skills (`G8-ALG-LANGUAGE-TERMS`, `G8-ALG-SIMPLIFY-LIKE-TERMS`, `G8-EQ-LINEAR-INVERSES`, `G8-FUNC-INPUT-OUTPUT`, `G8-GRAPH-PLOT-ORDERED-PAIRS`), with explicit per-distractor feedback and 4 practice MCQs per skill.
2. Author the canonical Term 2 formal assessment bank (`scripts/grade9-term2-assessment-content.cjs` + generator + form validation QA) populating the 13 draft forms with mutually independent question blocks and 4 items per critical skill.
3. Obtain independent mathematical/CAPS academic review before approving any skill, lesson, activity, policy, or assessment form.
