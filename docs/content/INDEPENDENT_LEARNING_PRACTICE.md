# Grade 9 independent practice

Open **Learning → Independent practice** to practise Grade 9 Mathematics by term, topic and skill. The route starts on the term selected in Learning. A link on each topic opens the corresponding practice options.

## Starter library

The release ships 102 original questions with hints and worked solutions. It includes two per active Grade 9 skill mapped to a term in the existing CAPS Mathematics contract.

| Term | Mapped skills | New starter questions |
| --- | ---: | ---: |
| 1 | 13 | 26 |
| 2 | 20 | 40 |
| 3 | 12 | 24 |
| 4 | 6 | 12 |

The starter bank gives short practice on each mapped skill. The deeper subtopics in the year plan and additional thinking levels can receive more practice as the bank grows. The skill and thinking-level choices come from the eligible bank. Long sessions can end early when the selector runs out of distinct suitable questions. Worksheet prompts are available from the Worksheet questions tab for eligible Grade 9 learners.

## Delivery

- The session uses versioned, approved first-party questions and excludes items reserved for diagnostics, formal assessment and delayed retrieval. Learning Studio and tutor homework continue to use their existing delivery paths.
- A session saves the selected version, hint use and response. Correct independent answers can open a harder question. Incorrect answers favour easier variants. Opening hints, submitting and continuing are retry-safe.
- The deterministic evaluator accepts supported equivalent mathematical forms. A worked explanation appears after marking. A response requiring review is saved as formative evidence and the session can continue.
- A protected catalogue exposes only term, topic, skill and available thinking levels. The learner sees the question and opened hints before submitting. The answer key stays on the server.
- Mathematical prompts, hints and worked solutions use the existing MathML renderer. Coordinate diagrams use the supplied points and expose the same information in text. Optional illustrations are optimised local WebP images.

## Database and release

`20261227120000_independent_learning_practice.sql` adds the private practice tables and learner RPCs. The existing `evaluate-learning-attempt` Edge Function handles practice through its existing evaluation and mastery pipeline. `20261227121000_grade9_independent_practice_library.sql` seeds the canonical bank using the existing active platform administrator for release attribution and records the approval event. A clean installation without an eligible administrator retains these versions as drafts. The initial pool includes the starter namespace and three previously verified difference-of-squares questions.

Run the normal app CI and Release Gates on the proposed release commit. Deploy the migrations, the evaluator and the frontend through the existing production workflow. If access to the new route must be withdrawn, revert its frontend links and route first. Keep the versioned content and attempt evidence when preparing a forward correction.

## Verification commands

```powershell
npm run typecheck:react
node --test tests/frontend/learning-response-evaluator.test.cjs tests/frontend/ci-quality-gates.test.cjs
npx supabase test db supabase/tests/database/independent_learning_practice.test.sql supabase/tests/database/grade9_independent_practice_library.test.sql supabase/tests/database/guided_bank_progression.test.sql --local
npm run test:e2e -- independent-practice.spec.ts --workers=1
```

The data checks count both questions for every active mapped skill and check that each question has a valid answer configuration, a hint and a worked solution. The frontend verification compiles all 102 prompts, hints and solutions with Temml and exercises their configured answers through the production evaluator.

## Grade 9 follow-through batch

The first-party batch adds 31 original questions across 21 existing skills. Each version has two ordered hints and a worked solution. The seed migration creates the versions and the follow-up release migration validates and publishes the original batch as part of deployment. Both are safe to rerun. The release targets the original Q.G9.FOLLOWUP. versions and uses the existing platform release attribution. Fresh databases without an active platform administrator retain the seed versions as drafts until the release migration is rerun after administrator provisioning.

The database regression test verifies the eligible pool and the learner hint, response and feedback path after automated release. It also checks that an installation without release attribution exposes none of the batch. Local verification runs the actual release migration and rolls back the database changes. The frontend evaluator test checks the notation, answer form and wrong answers for the new questions. The lesson activities and worked examples can be reviewed through the existing pathway preview independently of bank release.

For a rollback after publication, retire the affected question versions using the existing content controls. Existing attempts stay linked to the versions they used.

## Packet 06C guided delivery

Learning Studio links carry the current ATP subtopic, skill and return stage into the existing bank. Subtopics with a shared curriculum mapping use the approved questions for that skill. The Apply lesson retains its contextual reasoning activity. Its bank link opens with L4 selected, and the practice page explains how to choose another level if that skill has no approved L4 questions.

A set starts at the chosen difficulty. The selector considers prerequisite and mastery evidence, the latest mistake, available misconception tags, previous exposure, representation, answer type and difficulty. CAPS thinking levels have their own filter. The available questions set the length of the session. The first-party follow-through batch enters the eligible pool on approval under the existing release migration.

On the next question for the same skill, one independently correct response leaves one hint available and two consecutive independently correct responses ask the learner to work independently. A mistake, a hinted response or an unmarked answer restores the authored hint ladder. The server enforces the limit. The attempt and its hint events remain in the existing formative evidence records.

Incorrect responses can show a tagged misconception or an authored distractor explanation when the evidence supports it. Learners can reveal worked solutions after marking and continue to a distinct follow-up when available. Publishing a new eligible version changes new selections. An older pin stays usable while that version is still eligible.

The existing evaluator accepts one structured response per bank item. Multipart working and open reasoning stay in the lesson comparison or the existing written-review flow. Picking L4 changes the thinking-level filter. The approved bank determines which topics can offer those items. Assignments and formal assessment keep their existing delivery contracts.
