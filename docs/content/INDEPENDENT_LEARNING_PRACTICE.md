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

The starter bank gives short practice on each mapped skill. The deeper subtopics in the year plan and additional thinking levels can receive more practice as the bank grows. The skill and thinking-level choices come from the eligible bank. Long sessions can end early when the selector runs out of distinct suitable questions. The worksheet inventory stays in its separate local review workflow.

## Delivery

- The session uses versioned, approved first-party questions and excludes items reserved for diagnostics, formal assessment and delayed retrieval. Learning Studio and tutor homework continue to use their existing delivery paths.
- A session saves the selected version, hint use and response. Correct independent answers can open a harder question. Incorrect answers favour easier variants. Opening hints, submitting and continuing are retry-safe.
- The deterministic evaluator accepts supported equivalent mathematical forms. A worked explanation appears after marking. A response requiring review is saved as formative evidence and the session can continue.
- A protected catalogue exposes only term, topic, skill and available thinking levels. The learner sees the question and opened hints before submitting. The answer key stays on the server.
- Mathematical prompts, hints and worked solutions use the existing MathML renderer. Coordinate diagrams use the supplied points and expose the same information in text. Optional illustrations are optimised local WebP images.

## Database and release

`20261227120000_independent_learning_practice.sql` adds the private practice tables and learner RPCs. The existing `evaluate-learning-attempt` Edge Function handles practice through its existing evaluation and mastery pipeline. `20261227121000_grade9_independent_practice_library.sql` seeds the canonical bank using the existing active platform administrator for release attribution and records the approval event. A clean installation without an eligible administrator retains these versions as drafts. The release includes only the starter namespace and the three previously verified difference-of-squares questions.

Run the normal app CI and Release Gates on the proposed release commit. Deploy the migrations, the evaluator and the frontend through the existing production workflow. If access to the new route must be withdrawn, revert its frontend links and route first. Keep the versioned content and attempt evidence when preparing a forward correction.

## Verification commands

```powershell
npm run typecheck:react
node --test tests/frontend/learning-response-evaluator.test.cjs tests/frontend/ci-quality-gates.test.cjs
npx supabase test db supabase/tests/database/independent_learning_practice.test.sql supabase/tests/database/grade9_independent_practice_library.test.sql --local
npm run test:e2e -- independent-practice.spec.ts --workers=1
```

The data checks count both questions for every active mapped skill and check that each question has a valid answer configuration, a hint and a worked solution. The frontend verification compiles all 102 prompts, hints and solutions with Temml and exercises their configured answers through the production evaluator.

## Grade 9 follow-through batch

The content-only migration adds 31 original practice drafts across 21 existing skills. Each version has two ordered hints and a worked solution. The migration is repeatable and keeps existing versions, assessment links and historical attempts. Search for **Q.G9.FOLLOWUP.** in **Admin → Learning content** after the migration is applied through the established release process. Submit and approve the drafts through the existing content-review workflow. In a clean environment the earlier **Q.G9.PRACTICE.** starter items can also be drafts, including the two older negative-exponent questions. Review those separately if they are still drafts.

The database regression test exercises draft import, authenticated review, the eligible pool, a Grade 9 learner requesting the newly approved complex negative-exponent item, and the hint RPC. The synthetic approvals and sessions are rolled back. The frontend evaluator test checks the notation, answer form and wrong answers for the new questions. The lesson activities and worked examples can be reviewed through the existing pathway preview independently of bank release.

For a rollback after publication, retire the affected question versions through the existing reviewer workflow. Existing attempts stay linked to the versions they used.
