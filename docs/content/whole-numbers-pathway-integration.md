# Grade 9 Whole Numbers pathway

The student portal has a 19-section review preview at `/dashboard/student/learning/topic/WHOLE-NUMBERS`. The default production build excludes the draft teaching and practice bundle. Drafts require an explicit flag in local development or a private staging build. The existing server still determines which lessons, practice activities and assessments a learner can open.

## Student journey

The topic overview keeps the server-derived recommended action, baseline and endline checkpoints, and recorded five-skill progress. The preview adds a section roadmap and a six-stage lesson within each section. Learners start with a relatable problem, investigate an interactive model, read the concept and a misconception, reveal worked-example steps, and then attempt guided, independent and application problems. They can review the original lesson and resources and open the existing recorded activity for the skill. The six original studio scenes remain available through the reviewed lessons.

The preview includes 62 worked examples and 95 unscored self-checks. Sections 1–5 have four worked examples each, and sections 6–19 have three each. Every section has one guided question with an optional hint, three independent questions and one application problem with a revealable explanation. The drafts do not write attempts, completions or mastery. Financial rates and scenario assumptions are supplied within the exercises.

The pathway uses the existing five skill codes. CAPS topic 1.1 covers the three strands below, and the DBE's Grade 9 Term 1 plan places Whole Numbers in Weeks 1–2 with seven hours across the topic. Circular S19 of 2026 lists revised Mathematics plans for Grades 6–8 for 2027. The DBE Senior Phase index still lists its 2026 Grade 9 Mathematics plan. The section ordering is the portal's teaching sequence within that scope.

[CAPS Mathematics Grades 7–9, Grade 9 topic 1.1](https://www.education.gov.za/Portals/0/CD/National%20Curriculum%20Statements%20and%20Vocational/CAPS%20SP%20%20MATHEMATICS%20GR%207-9.pdf?ver=2015-01-27-160141-373#page=123) · [DBE Grade 9 Mathematics ATP, Term 1](https://www.education.gov.za/Portals/0/Documents/Recovery%20plan%20page/2026%20ATPs/2026_ATP_Mathematics_Grade%209.pdf?ver=2026-01-20-202040-123#page=1) · [DBE Circular S19 of 2026](https://www.education.gov.za/Portals/0/Documents/curriculum%20docs/2027%20ATPs/S19%20OF%202026.pdf?ver=2026-11-25-104800-000) · [DBE Senior Phase ATP index](https://www.education.gov.za/Curriculum/NationalCurriculumStatementsGradesR-12/2023ATPsSP.aspx)

## Section coverage and question-bank audit

This audit uses approved activity-stage links and published assessment snapshot prompts in the existing local Supabase fixture. It reports the lead concept of each item. A scenario can draw on another section without assessing it directly. Guided and independent columns count recorded practice; the reasoning count is the subset of independent items requiring an explanation or choice between strategies. Application-style routine calculations do not count as higher-order evidence here. Assessment counts show baseline A and **each** endline form A/B. The mastery challenge has the same section allocation as the endlines in the authoring source, but it is outside the baseline/endline columns.

| Section and draft discovery model | Existing curriculum skill | Guided | Independent | Reasoning | Baseline | Endline per form |
| --- | --- | ---: | ---: | ---: | ---: | ---: |
| 01 Number families · Nested family explorer | `G9-NUM-REAL-IRRATIONAL` | 1 | 0 | 0 | 2 | 2 |
| 02 Rational and irrational numbers · Decimal explorer | `G9-NUM-REAL-IRRATIONAL` | 1 | 2 | 2 | 2 | 2 |
| 03 Prime factorisation · Factor branches | `G9-NUM-WHOLE-HCF-LCM` | 1 | 0 | 0 | 1 | 1 |
| 04 Highest common factor · Shared grouping | `G9-NUM-WHOLE-HCF-LCM` | 1 | 1 | 1 | 1 | 2 |
| 05 Lowest common multiple · Synchronized timelines | `G9-NUM-WHOLE-HCF-LCM` | 0 | 1 | 0 | 1 | 1 |
| 06 Ratios and equivalent ratios · Scaled recipe | `G9-NUM-RATIO-RATE` | 1 | 2 | 1 | 2 | 3 |
| 07 Unit rates · Pack-price comparison | `G9-NUM-RATIO-RATE` | 1 | 0 | 0 | 1 | 1 |
| 08 Direct proportion · Movable point on a graph | `G9-NUM-DIRECT-INVERSE-PROPORTION` | 1 | 0 | 0 | 1 | 1 |
| 09 Inverse proportion · Workforce and time comparison | `G9-NUM-DIRECT-INVERSE-PROPORTION` | 1 | 2 | 2 | 0 | 1 |
| 10 Percentages and decimal fractions · Hundred grid | `G9-NUM-FINANCIAL-APPLICATIONS` | 0 | 0 | 0 | 0 | 0 |
| 11 Discounts and VAT · Changing sale receipt | `G9-NUM-FINANCIAL-APPLICATIONS` | 0 | 0 | 0 | 0 | 0 |
| 12 Profit and loss · Cost and income comparison | `G9-NUM-FINANCIAL-APPLICATIONS` | 0 | 0 | 0 | 0 | 0 |
| 13 Budgets and accounts · Variable expense ledger | `G9-NUM-FINANCIAL-APPLICATIONS` | 0 | 0 | 0 | 0 | 0 |
| 14 Simple interest · Year-by-year balances | `G9-NUM-FINANCIAL-APPLICATIONS` | 0 | 0 | 0 | 0 | 0 |
| 15 Compound interest · Simple and compound balance comparison | `G9-NUM-FINANCIAL-APPLICATIONS` | 0 | 2 | 1 | 1 | 2 |
| 16 Loans and hire purchase · Instalment receipt | `G9-NUM-FINANCIAL-APPLICATIONS` | 0 | 0 | 0 | 0 | 0 |
| 17 Exchange rates · Conversion receipt | `G9-NUM-FINANCIAL-APPLICATIONS` | 0 | 0 | 0 | 0 | 0 |
| 18 Commission and rentals · Changing rental receipt | `G9-NUM-FINANCIAL-APPLICATIONS` | 2 | 0 | 0 | 0 | 2 |
| 19 Mixed financial problems · Full-price comparison | `G9-NUM-FINANCIAL-APPLICATIONS` | 0 | 0 | 0 | 0 | 0 |
| **Total** | **Five skills** | **10** | **10** | **7** | **12** | **18** |

Number-family assessment focuses on classifying perfect-square roots. It has little direct evidence for zero, negative integers and nested-family reasoning. Ratio assessment covers equivalent comparisons and scale, with no dedicated sharing-in-a-ratio item in these forms. Inverse proportion has no topic-baseline item. The financial baseline only samples compound growth. Endlines sample compound interest, commission and rental, with no direct coverage of sections 10–14, 16–17 or 19. Section 14 is mentioned when contrasting simple and compound interest. All recorded practice inspected uses guided or independent stages. The five activities have no dedicated higher-order stage. Existing assessment options sample reasoning through selected responses. Extended written justification remains a gap.

The local fixture also holds an 18-item mastery challenge. All four local Whole Numbers definitions have an approved version. Availability for an individual learner still comes from the existing authorization and journey RPCs. The code and database test suite retain the versioned assessments, attempt timing, scoring, mastery decisions and release policy. The authoring migrations start in review state on a clean database. Local approval state is specific to the audited fixture.

## Mathematical notation

`LearnerMath.tsx` recognizes explicit \\(…\\) inline and \\[…\\] display delimiters. Explicit delimiters let plain text and currency such as US$20 pass through as authored. `RenderedEquation.tsx` loads Temml when an equation is encountered and emits native MathML with strict parsing, trusted commands disabled and bounded macro expansion. Invalid expressions get a readable fallback. The original assessment payload and selected answer values remain owned by the existing API. Rendering applies to learner-facing prompts, choices, hints and feedback already delivered by that API. Worked examples support stacked fractions, roots, exponents, inequalities, ratios and aligned equations. Long display working can scroll within its container.

## Files

| Files | Purpose |
| --- | --- |
| `.env.example`, `wholeNumbersPreview.ts`, `StudentLearningRoute.tsx`, `StudentLearningTopicRoute.tsx` | Preview flag, Learning-page shortcut, lesson availability guard and lazy-loaded roadmap |
| `WholeNumbersPathway.tsx`, `whole-numbers-pathway.css` | Stage navigation, models, worked examples, self-checks and responsive layout |
| `wholeNumbersPathwayContent.ts`, `wholeNumbersPathwayPractice.ts` | Draft explanations, examples, practice and existing skill mapping |
| `LearnerMath.tsx`, `RenderedEquation.tsx` | Shared math rendering |
| `QuestionResponseInput.tsx`, `StudentActivityRoute.tsx`, `StudentDiagnosticRoute.tsx`, `StudentAssessmentRoutes.tsx` | Notation in existing learner views |
| `package.json`, `package-lock.json`, `vite.app.config.ts`, `scripts/check-frontend-performance-budget.cjs` | Pinned renderer, production bundle integration and deferred asset budget |
| `tests/frontend/whole-numbers-pathway.test.cjs`, `tests/e2e-react/whole-numbers-pathway.spec.ts`, `tests/e2e-react/whole-numbers-studio.spec.ts` | Mapping, content, rendering, route, assessment handoff and responsive regressions |
| `playwright.react.config.ts`, `playwright.supabase.config.ts` | Explicit preview opt-in for test servers |

Learning files in this table are under `src/features/learning/`. No migration, RLS policy, grading or mastery function was needed for this update.

## Run locally

Use Node 24 and npm 11. From the repository root:

```powershell
npm ci
npm run supabase:start
export ODYSSEUS_LOCAL_TEST_PASSWORD="$(openssl rand -hex 24)Aa1!"
npm run supabase:seed:auth
if (-not (Test-Path .env.local)) { Copy-Item .env.example .env.local }
```

Set `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY` in `.env.local` using the local values from `npm run supabase:status`. Use a Grade 9 student account with approved learning content in the local or private staging fixture.

```powershell
$env:VITE_WHOLE_NUMBERS_PATHWAY = 'true'
npm run dev:react
```

When the Learning page recommends a Whole Numbers activity, select **Explore Whole Numbers** underneath **Continue learning** to open the roadmap. You can also select **Whole Numbers** under **Your learning path** or go directly to `http://localhost:5173/dashboard/student/learning/topic/WHOLE-NUMBERS`. To keep the preview enabled across local restarts, add `VITE_WHOLE_NUMBERS_PATHWAY=true` to `.env.local`. Use `npm run build:react -- --mode staging` with the same flag for a private review build. A normal production-mode build excludes the pathway even if the flag is set.

## Verification

- TypeScript and ESLint for the changed learner source passed. Running ESLint separately on the root Vite config with the TypeScript parser reports 64 existing formatting warnings, down from 68 on the repository baseline.
- 23 focused frontend tests passed across the pathway, studio, assessment engine and frontend performance contracts. The pathway tests parse every authored equation in strict MathML mode.
- 67 PostgreSQL assertions passed in a separate Supabase database built from the current migrations. The first run against the existing fixture encountered already-approved forms and a duplicate approved topic policy. The new database verified the draft and runtime assertions with its own data.
- The desktop teaching sequence, all 19 section discoveries and worked examples at mobile width, unpublished-parent guard, desktop baseline and mobile endline sessions, and preview-off routing passed in Playwright with mock RPCs. The assessment browser tests exercised saving and resuming a response and submitting a session. The existing six-scene studio passed at five viewport widths from 320 to 1,440 pixels.
- A real signed-in local Supabase fixture learner opened the roadmap, rendered a fraction in the rational-number lesson and reached the recorded activity at a mobile viewport. This smoke check did not submit an attempt.
- The production build and asset budgets passed. The renderer transfers about 51 KB gzip when equations are first requested. The draft bundle was absent from production-mode output with the preview flag set, and present in the explicitly flagged staging build.

The whole-topic journey with a real signed-in staging learner and mobile assistive technology is still pending. The local database audit is a snapshot of the approved fixture, and the self-checks remain in review.

## Release work

1. Have a Grade 9 mathematics reviewer sign off the 19 sections and self-checks, with an independent arithmetic and terminology pass of financial questions. Then publish the approved teaching through the existing release process.
2. Author separate recorded-practice versions for the empty section/stage cells, and moderate parallel baseline and endline forms that sample inverse proportion and the missing financial contexts. Maintain the four critical-skill evidence minimum and use the existing publication and solution-release workflow.
3. Rehearse with authenticated staging students through baseline, practice, endline and resumed sessions. Pilot the lessons on representative low-bandwidth phones and check assistive-technology pronunciation and focus.

## Implementation update (18 December 2026)

The review-only Whole Numbers route groups its existing substeps into Discover, Guided, Practise and Apply. Section T1-WN-04 adds a 24/36 snack-pack slider, student-controlled factor-tree steps, a checked 18/30 practice question and an unmarked 24/40 written application. Existing worked examples and self-checks remain available; these additional interactions do not save progress or submit an attempt. Recorded practice and baseline/endline sessions continue through the existing routes and server eligibility rules. PR 2 keeps the pack count, numeric answer and written explanation in memory across steps in the same section. Leaving the section or refreshing clears these inputs. A worked example link retains the selected example, but its reveal sequence restarts.

The [PR 2 review](../audits/learning-studio-pr2/README.md) includes the example with five, six and eight packs and the shared prime factors of 24 and 36. The review flag, five parent skills, assessment definitions and curriculum review requirements are unchanged.

The existing desktop student shell still retains its collapsible navigation; a full home, assignments and progress redesign has not been completed in this update. The pathway remains a development/staging-only opt-in while content review is outstanding. Do not deploy it as approved curriculum. Maths uses local Temml MathML; invalid expressions now show their original source instead of silently removing it. Support for every historical content format and assistive-technology pronunciation remains to be audited.

To exercise the reference lesson locally, follow the setup above, enable `VITE_WHOLE_NUMBERS_PATHWAY=true`, and open `/dashboard/student/learning/topic/WHOLE-NUMBERS?lesson=G9-NUM-WHOLE-HCF-LCM&section=T1-WN-04`. The topic requires the existing authenticated and eligible student fixture. For the mocked browser check run `npx playwright test --config playwright.react.config.ts tests/e2e-react/whole-numbers-pathway.spec.ts --grep "HCF snack packs"` with the same environment variable.

Verification for the 18 December update: five focused content and strict MathML tests passed; TypeScript, changed-file ESLint and the React production build passed. Playwright passed the mobile HCF interaction and mocked baseline/endline assessment save, reload and submit tests. These checks do not constitute authenticated production verification, complete responsive or accessibility review, or approval of draft content.
