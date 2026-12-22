# Moodle 3 • Grade 9 Level 1–4 Thinking Processes, Projected Marks & Diagrams

**Scope** — local review branch `feat/moodle-3-question-levels` on Moodle 2 (`5113879`). Extends the Grade 9 learning experience with behaviour-based South African CAPS Level 1–4 thinking guides, an honest CAPS paper-mark projection engine, mathematically accurate SVG diagrams for diagram-heavy topics, and a least-privilege Moodle sandbox extension for verified Level 1–4 prompts. No production database, hosted Moodle site, enrolment, published curriculum or grading authority was changed.

## What the learner sees

- **CAPS Level 1–4 Thinking Process (`CognitiveLevelGuide.tsx`, `grade9CognitiveLevels.ts`)** — Across all 16 unique Grade 9 ATP topic codes (covering all 17 teaching blocks in the 2026 year plan), learners can switch across:
  - **Level 1 · Knowledge (25% of exam paper)** — recall facts, definitions, formulas and direct readings
  - **Level 2 · Routine Procedures (45% of exam paper)** — reliable step-by-step standard methods
  - **Level 3 · Complex Procedures (20% of exam paper)** — multi-step connections and cross-representation reasoning
  - **Level 4 · Problem-Solving (10% of exam paper)** — unfamiliar contexts, testing claims, constraints and justification
- **Apply Stage Alignment (`WholeNumbersPathway.tsx`)** — The **Apply** stage (`step=application`) explicitly frames higher-order problems around **Level 3 (Complex · 20%) & Level 4 (Problem-Solving · 10%)** with an interactive thinking checklist (`ApplyLevelScaffold`) and an expandable full Level 1–4 guide & projected mark estimator, while **Guided** and **Independent Practise** cue Level 1–2 fluency into Level 3. Existing HCF inputs, model solutions, recorded practice routes and the draft review flag remain intact.
- **Honest Projected CAPS Paper Band (`projectCapsPaperMark`)** — Learners can check their readiness across Levels 1–4 (or view real recorded per-level scores when supplied through the typed `LevelEvidence` contract). With no evidence, the engine returns `no_evidence` and invents no score. Marking Level 1 & Level 2 ready shows `70%` of a standard CAPS paper covered (`56%–70%` projected band) and coaches the learner toward Level 3 (+20%) and Level 4 (+10%) in Apply. Formative self-checks are explicitly labelled as not replacing formal recorded marks.
- **Mathematically Accurate, Accessible SVG Diagrams (`Grade9TopicDiagrams.tsx`)** — Answer-critical diagrams for all diagram-heavy Grade 9 topics use exact, responsive, theme-aware inline SVG with `role="img"`, descriptive `aria-label`, `<figcaption>` and interactive keyboard controls (zero generative raster distortion or external runtime dependencies):
  - Numeric & geometric patterns (growing tile pattern $T_n = 3n + 1$, Steps 1–4)
  - Functions & relationships (forward & reverse input-output flow machine $y = 2x + 3$)
  - Graphs (Cartesian plane with intercepts and rise/run gradient triangle for $y = 2x - 2$)
  - Geometry of straight lines (parallel lines $AB \parallel CD$ + transversal with Corresponding / Alternate / Co-interior highlights)
  - Geometry of 2D shapes ($\triangle ABC$ with extended base $BCD$ interior/exterior angle proof)
  - Area & perimeter (labelled L-shaped composite polygon with dashed cut-out)
  - Geometry of 3D objects & Surface area and volume (interactive 3D rectangular prism + unfolded 6-face net toggle)
  - Transformation geometry (4-quadrant coordinate grid with Reflection, Translation and Enlargement $k=2$ toggles)

## Moodle 3 sandbox read boundary

Extends the isolated local Moodle 5.3.2 sandbox (`tests/integration/moodle/`) without widening privileges or changing portal authority:
- Keeps `{}` (Moodle 1 courses) and `{"outline":"grade9-maths-2026"}` (Moodle 2 study notes) unchanged.
- Adds fixed request `{"outline":"grade9-maths-2026","view":"question-levels"}` in [courses.mts](../../../tests/integration/moodle/supabase/functions/moodle-courses/courses.mts), reusing the same three read-only Moodle functions (`core_webservice_get_site_info`, `core_enrol_get_users_courses`, `core_course_get_contents` with `excludecontents=1`), the same pre/post Supabase JWT + RLS checks, and strict server-owned `(section, module)` + plain-text prompt verification.
- Seeds nine reviewed Level 1–4 prompts ([level-guides.json](../../../tests/integration/moodle/moodle/level-guides.json)) as real learner-visible Moodle `label` activities in [fixture.php](../../../tests/integration/moodle/moodle/fixture.php).
- Connects to React via `useGrade9MoodleLevelGuides()` in [useGrade9StudyNotes.ts](../../../src/features/learning/useGrade9StudyNotes.ts) strictly when `import.meta.env.DEV && VITE_MOODLE_ATP_SANDBOX === 'true'` against loopback Supabase; zero Moodle requests or sandbox strings ship in production builds.

## Verification evidence

| Check | Result |
| --- | --- |
| Focused unit & contract suite (`grade9-cognitive-levels`, `grade9-learning-subtopics`, `whole-numbers-pathway`, `whole-numbers-studio`, `grade9-term1-learning-journey`, `frontend-performance-budget`, `phase2-web-quality`, `student-learning-css-loading`, Moodle `courses.test.mjs`) | Passed (47/47 unit + budget + Moodle adapter tests; 100+ strict Temml MathML equations verified) |
| Portal security & auth regressions (`account-management`, `supabase-auth-authority`, `temporary-student-password`, `multi-org-rls-isolation`, `student-results-routes`, `student-query-cache`, `grade9-term1-assessment-engine`) | Passed (42/42) |
| `npm run typecheck:react` & `npm run lint:react` & Moodle ESLint | Passed (0 errors, 0 warnings) |
| `npm run build:react` & `npm run perf:budget` | Passed — `student-learning.css` 25,857/26,000 B (4,845 B gzip); deferred CSS 38,094/40,000 B; generated JS 3,430,739/3,500,000 B; `CognitiveLevelGuide` lazy chunk 74.87 kB (22.37 kB gzip); `useGrade9StudyNotes` 0.92 kB |
| Playwright E2E (`tests/e2e-react/grade9-thinking.spec.ts`) | Passed (2/2 Chromium cases across 320, 390, 768, 1440 px and dark mode, zero horizontal overflow) |

### Screenshots

- Before Apply: [390 px](screenshots/before-390.png) · [768 px](screenshots/before-768.png) · [1440 px](screenshots/before-1440.png)
- After Apply (Level 3–4 scaffold & projected CAPS mark): [320 px](screenshots/apply-levels-320.png) · [390 px](screenshots/apply-levels-390.png) · [768 px](screenshots/apply-levels-768.png) · [1440 px](screenshots/apply-levels-1440.png)
- Diagram-heavy topics (Patterns, 3D Prism/Net, Transformations): [390 px](screenshots/diagrams-390.png) · [768 px](screenshots/diagrams-768.png) · [1440 px](screenshots/diagrams-1440.png) · [Dark 390 px](screenshots/diagrams-dark-390.png)

## Review limits and rollback

- `php` and `deno` binaries were not installed locally on this Windows host, and the full 21-minute Docker Moodle 5.3.2 tarball runner (`run.mjs`) was not executed here; Moodle 3 adapter logic and fail-closed security paths were verified via `tests/integration/moodle/courses.test.mjs` and verified against `verify.mjs` contracts.
- Self-check readiness remains local to the browser session and never writes marks, mastery or Moodle completions. Persisting per-level performance from formal assessments/assignments requires server-side cognitive-level tagging in a separately reviewed migration.
- Roll back cleanly by reverting branch `feat/moodle-3-question-levels` relative to `5113879`.
