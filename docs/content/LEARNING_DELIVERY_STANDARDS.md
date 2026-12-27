# Odysseus instructional delivery standard

Packet 06A applies to Grade 9 Learning Studio lessons. The [Packet 06B coverage matrix](GRADE9_INSTRUCTIONAL_COVERAGE.md) records the year-wide rollout and current gaps. Begin with a curriculum skill and a question the learner should be able to answer independently. Preserve the published skill, prerequisite and assessment links when adding a teaching section.

## What the audit found

| Surface | Finding | Delivery decision |
| --- | --- | --- |
| Learning Studio topic route | Topic, curriculum skill and lesson availability come from learner-scoped Supabase responses. The legacy lesson shows a worked explanation and a separate fixed activity. | Keep the same availability checks, route parameters and progress records. |
| FormulaPathway | A hook and a visual can leave the idea implicit. Formula chips can name operations without explaining symbols or conditions. Three examples with the same reveal pattern can make Guided repetitive. | Let authors put a concept, prerequisite, representation, notation and formula in a purposeful order. Fade support within an existing example by showing its first step and asking the learner to complete the rest. |
| Practise and Apply | Local checks can present solutions before a learner has tried, and some Apply items repeat the Guided procedure. Bank practice was separate from FormulaPathway. | Put the approved question-bank entry point in Practise. Retain unscored checks as additional practice. Use a new context and ask for a decision, calculation and explanation in Apply. |
| Question bank | The independent-practice service already filters approved, eligible versions, excludes reserved questions and chooses by skill, readiness and previous exposure. The learner receives staged hints and post-attempt solutions. Some items have only a generic hint or no response-specific misconception. | Reuse the current selection and evidence pipeline. Show the server's misconception or distractor cue when returned, with a general review prompt as fallback. Open the full worked explanation on request. |
| Maths and visuals | Authored lesson strings use explicit TeX delimiters or legacy plain text. The shared Temml renderer outputs MathML. Existing visualisers provide usable representations, but their purpose needs to be stated. | Use the existing renderer and visual components. Pair every visual with something to predict or inspect and give a meaningful textual explanation. |

## Authoring by stage

- **Discover** starts with a situation or pattern the learner can reason about. Explain why it matters, check a real prerequisite, and introduce terms as they become useful. Include an example and a nearby non-example. When introducing a formula, explain each quantity and operation, when the relationship holds, and the units where relevant. Ask the learner to predict something before changing a visual.
- **Guided** shows why a step preserves equality, fits the structure or helps answer the question. Pair at least one modelled example with an example the learner must finish. Give only the opening lines for a completion example, then invite comparison. Choose examples that expose a different decision as difficulty grows.
- **Practise** uses the bank aligned to the existing curriculum skill. The existing selector weighs mastery, prior answers, prerequisites and exposure, and adapts difficulty during the session. Author a first hint that directs attention to the next decision and reserve the full working for a post-attempt reveal. Describe a wrong choice by the mathematical idea involved. Keep local self-checks visibly unscored and avoid reusing diagnostic or assessment prompts.
- **Apply** asks the learner to choose the method in a changed context, interpret the result, justify it and explain the concept in their own words. Provide comparison criteria or model reasoning after the learner's attempt. Close with a brief summary the learner can use on another problem.

## Teaching methods benchmarked

- Khan Academy sequences foundational skills and uses performance on skill-specific practice to indicate where more work is useful. Odysseus reuses its own readiness and question-selection service and retains its own formal mastery rules. [Khan Academy mastery learning](https://en.khanacademy.org/khan-for-educators/khan-for-educators-advanced-course/x2e5750eab575b791%3Akhan-for-educators-advanced/x2e5750eab575b791%3Amastery-learning-on-khan-academy/a/mastery-learning-on-khan-academy)
- Siyavula's Grade 9 patterns teaching moves between arrangements, observations, tables and rules. Odysseus uses the same principle of connecting representations through original examples and questions. [Siyavula Grade 9 Patterns](https://www.siyavula.com/read/za/mathematics/grade-9/patterns/06-patterns)
- The What Works Clearinghouse recommends alternating worked examples with problems, linking concrete and abstract representations, and asking explanatory questions. The EEF describes fading completed steps and prompting learners to explain their choices. These principles inform the partial examples and Apply tasks. [What Works Clearinghouse practice guide](https://ies.ed.gov/ncee/wwc/PracticeGuide/1), [EEF on worked examples](https://educationendowmentfoundation.org.uk/news/eef-blog-working-with-worked-examples-simple-techniques-to-enhance-their-effectiveness)

## Implementation and coverage

The optional instruction field on the existing FormulaPathway section selects ordered Discover blocks, a skill-specific practice prompt, and an Apply task and summary. Omit blocks that add no teaching value. A worked example can opt into a completion prompt without changing the section's existing example list. Interactive blocks reuse the visual selected by the section. Unconverted sections retain their existing Discover, Guided and Apply content and get the shared bank link in Practise.

| Pilot | Curriculum key | Instructional focus |
| --- | --- | --- |
| Zero and negative exponents | G9-EXP-NEGATIVE-SCI / T1-EXP-03 | Work backwards with a division ladder, explain the reciprocal and non-zero condition, and compare two dilutions. |
| Difference of two squares | G9.ALG.FACTOR.DOTS / T2-AE-09 | Connect area to factoring, distinguish squared expressions, and compare the material used by two frames. |

The pilots use the existing pathway flag and availability checks. Content lives with the corresponding section in source control and requires review before wider rollout. The Practise link opens the existing bank for that skill. The fixed activity and its completion evidence remain available. Transfer and extra self-checks are formative writing and discussion prompts with comparison material. The server records independent-practice responses through its existing session. Response-specific cues from the submission result last for the current page visit. On reload the saved result and worked explanation are available through the session.

At the close of Packet 06A, wider application of the standards was an authoring follow-up. The Packet 06B matrix records where that follow-up has since been implemented. Depth of approved question coverage, hint quality and response-specific feedback vary by skill. Check the target environment's catalogue before rollout. Use a fresh local or mocked environment for verification, with the existing pathway flag enabled.

## Local review

Use the usual Learning Studio local environment and enable the existing pathway flag.

```powershell
$env:VITE_WHOLE_NUMBERS_PATHWAY = 'true'
npm run dev:react
```

For browser tests with mocked learner and bank responses, run npm from this worktree.

```powershell
$env:VITE_WHOLE_NUMBERS_PATHWAY = 'true'
npm run test:e2e -- term2-formula-pathways.spec.ts independent-practice.spec.ts --workers=1
```

A read-only check of the available local Supabase fixtures found three eligible difference-of-squares questions in the local practice pool. The separate practice-release fixture had two draft starter items for each pilot skill and served neither skill from its eligible pool. Treat live catalogue coverage and the pilots' learner outcomes as unverified.

## Review checklist

1. Open the lesson from the topic and from its existing deep link. Confirm availability and previous progress come from the existing journey.
2. Check the maths, example/non-example, formula conditions, units and transfer reasoning. Inspect MathML at phone width and operate visual controls and disclosures by keyboard.
3. Follow Practise to the same curriculum skill. Try a hint, an incorrect and a correct answer, the solution reveal, and the empty state. Reload a session and return to the lesson.
4. Confirm fixed practice and formal checkpoints remain reachable. Check that any new authored material fits the local publication and review boundary.

