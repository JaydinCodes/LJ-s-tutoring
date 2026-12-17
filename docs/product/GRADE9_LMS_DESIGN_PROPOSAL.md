# Grade 9 Mathematics LMS design proposal

Status: discovery and design only. No portal, database, content approval, or release changes are made by this proposal. Example learner data and lesson content are illustrative, not published material.

**Owner direction:** the owner is the educator and approves the design direction; no separate educator review is required. Existing authorised administrative publication controls, content accuracy checks and technical safeguards still apply. The expanded [module, subtopic and lesson plan](GRADE9_TERMS_1_2_MODULE_AND_LESSON_PLAN.md) supersedes this document where the detail or review language differs.

## Curriculum source warning

The repository's [Term 1 foundation](GRADE9_TERM1_LEARNING_FOUNDATION.md) and [Term 2 foundation](GRADE9_TERM2_LEARNING_FOUNDATION.md) describe an incomplete learning slice, not the complete 2026 ATP. The official DBE document places functions and relationships and introductory algebraic language in Term 1; the repository places functions in Term 2. Its Term 2 table includes graphs and geometry of straight lines, missing from the Term 2 foundation. Reconcile these discrepancies with the locally adopted plan before publishing or changing taxonomy.

Primary source: [DBE 2026 Grade 9 Mathematics ATP](https://www.education.gov.za/Portals/0/Documents/Recovery%20plan%20page/2026%20ATPs/2026_ATP_Mathematics_Grade%209.pdf), directly examined, PDF pages 1-5. The [DBE ATP page](https://www.education.gov.za/Curriculum/NationalCurriculumStatementsGradesR-12/2023ATPs.aspx) also lists Circular S19 of 2025 on retention with exclusions. Check the circular, local school plan, applicable year, skill-level coverage and exclusions; examination of topic headings does not by itself establish the accuracy of every lesson.

## Decision brief

- Scope the first release to **Grade 9 Mathematics, Terms 1 and 2**. The design supports future subjects without implying that they are already available. Grade 9 has Mathematics; do not show Grade 12 Mathematical Literacy or Physical Sciences as live Grade 9 courses.
- Preserve the existing Learn journey, protected routes, activity runner, formal assessment engine, skill identity, access controls and review workflow. Evolve the learning experience around them rather than stand up a parallel LMS.
- Treat a course and module as learner-facing organisational concepts first. For the pilot, a module can project an existing curriculum topic; do not create new database tables just to reproduce the navigation labels.
- An action such as reading a page can save location, but it does not demonstrate mastery. Practice completion, skill evidence and formally assessed topic mastery are three different facts.
- The visual study is [a standalone, connected eight-part prototype](../../artifacts/grade9-lms-design/index.html). It uses synthetic data and original example content; sample timing and completion figures are not curriculum claims.

## Phase 1: discovery and audit

### Existing learner experience

| Surface | What exists | Opportunity / constraint |
| --- | --- | --- |
| Learn overview | [StudentLearningRoute](../../src/features/learning/StudentLearningRoute.tsx) shows a term switcher when available, a server-selected next action, topic map, published catalogue, assessments, optional foundation support and a progress disclosure. | Keep one coherent next action and accessible alternatives. A course overview is an additional projection, not a replacement for the existing journey. |
| Topic | [StudentLearningTopicRoute](../../src/features/learning/StudentLearningTopicRoute.tsx) uses topic and journey maps, can save topic focus, and shows baseline, lesson/practice and assessment checkpoints. | A module overview can build on this route. Unknown prerequisite evidence must not become a compulsory failed gate. |
| Lesson | The topic route renders concept and worked-example steps; [StudentLearningLessonRoute](../../src/features/learning/StudentLearningLessonRoute.tsx) also renders a single-skill lesson. Content includes objective, explanation, example, misconception and optional resources. | Two lesson entry paths need an explicit migration/redirect decision. Current explanation/example strings are not a full structured, accessible activity sequence; worked-example sentences are split at render time in the topic route. |
| Practice | The existing activity runner and question/evaluation contracts handle supported response types, hints and attempt evidence; topic maps distinguish practice status. | Preserve server evaluation, attempt history and assisted/independent evidence. Illustrative instant feedback is not a new marking engine. |
| Assessment | Separate introduction, session and result flows use controlled RPCs. Topic decisions use independent formal evidence under versioned policies. | Never expose answer keys or reveal formal answers during a live session. Resume and expiry remain server-authoritative. |
| Progress and support | Skill mastery summaries, optional retention, bridge lessons, approved videos and tutor learning routes exist. | Make the provenance and freshness of evidence clearer; do not infer weakness from an unassessed skill. |

The student learning routes are protected by student role in [App.tsx](../../src/app/App.tsx). The [repository](../../src/features/learning/studentLearningRepository.ts) retrieves catalogue, topic maps, journeys and assessment operations through Supabase RPCs. It currently uses some `unknown`/cast RPC adapters: integration should update generated types and preserve runtime payload validation where needed. [LearningMap](../../src/features/learning/LearningMap.tsx) and [the learning design system](../../src/features/learning/LearningExperienceDesignSystem.tsx) provide reusable presentation patterns, and [student-learning.css](../../src/features/learning/student-learning.css) defines the established neutral surfaces, teal accent, focus states and responsive layout.

The [evidence architecture](../architecture/GRADE9_EVIDENCE_LEARNING_SYSTEM.md) documents `subjects`, `students`, `profiles`, `tutors`, `tutor_student_allocations`, curriculum skills, prerequisite links, immutable question versions, attempts and mastery evaluations. Student ownership and tutor allocation are authorization boundaries, not information to infer in the browser. The existing tutor and content-admin workflows should be integrated rather than recreated. This audit is of repository code and documentation, not a live database or authenticated production session; deployment, publication and user-specific availability must be checked through the existing readiness tools before release.

### Curriculum reconciliation register

| Area | Repository's current working map | Source finding / decision |
| --- | --- | --- |
| Term 1 | Whole numbers, integers, exponents, numeric and geometric patterns. | DBE page 1 additionally lists functions and relationships and introductory algebraic expressions. The latter covers algebraic language, like/unlike terms, coefficients, exponents and polynomial vocabulary. Map the corresponding skills; do not assume every seeded lesson is ready. |
| Term 2 | Algebraic expressions, algebraic equations, functions and relationships. | DBE pages 4-5 list algebraic expressions, equations, graphs and geometry of straight lines, followed by revision and a test. Graphs and straight lines are absent from this foundation's three-topic list. |
| Functions | `G9.FUNC.*` is currently seeded into the Term 2 foundation. | The DBE places input/output and equivalent representations in Term 1. Do not delete or rename canonical skills or historical evidence; version a source-backed placement. |
| Assessments | Internal topic baseline, endline and mastery challenge are platform mechanisms. | DBE page 1 specifies a Term 1 assignment on whole numbers, integers and exponents, plus a test on all topics. Page 4 specifies a Term 2 investigation before teaching one selected Term 2 topic and a test covering Terms 1 and 2. Reconcile with the school programme; platform mastery assessments are not automatically these school tasks. |
| Scientific notation | The Term 1 foundation calls it supplementary pending scope review. | DBE pages 1-2 include scientific notation and its extension to negative exponents in Term 1. Review exact skill/content scope and local adoption before changing the existing supplementary classification. |
| Hours and weeks | ATP teaching hours describe a classroom plan. | Do not relabel those hours as self-paced lesson durations. Estimate digital study time only from reviewed content and actual learner testing. |

The [repository curriculum map](MATHS_CURRICULUM_MAP.md) claims 2026 alignment, but its term distribution differs from the primary source. A secondary article that mirrors the repository's term division links a 2023/24 PDF, so agreement with it is not proof of 2026 sequence. Create a review register recording the source title, issue/version, URL, page and column, specific outcome, local variation, current skill code, content/form coverage, reviewer, decision and date. Obtain permission and quality review before using worksheets or videos from the source inventory; a file's presence is not publication permission.

## Phase 2: instructional architecture

### Hierarchy and intent

| Level | Learner question | Pilot representation |
| --- | --- | --- |
| Subject | What am I studying? | Existing Mathematics subject identity. |
| Course | Which grade and curriculum journey? | Grade 9 Mathematics, identified by subject, grade and curriculum version; Terms 1 and 2 are views. |
| Module | What major idea am I working on? | Existing curriculum topic plus term/version placement and topic mastery policy. |
| Lesson | What can I learn in this sitting? | Reviewed, objective-led content connected to one or more canonical skills. |
| Activity | What do I do with the idea? | Existing composable activity/stages and linked approved question versions, supplemented by reviewed explanation/media blocks if needed. |
| Assessment | Can I demonstrate understanding independently? | Existing baseline, endline and challenge sessions; school formal tasks remain a separate workflow. |
| Feedback | Why was my response effective or mistaken? | Specific formative explanation and targeted next action; formal feedback subject to release policy. |
| Progress | What evidence exists and what now? | Saved location, practice status, skill state and formal topic decision, each with a distinct source. |

**Do not hard-code a universal lesson template.** Each lesson has a purpose, objectives, estimated time, prerequisites, introduction, explanation, practice, feedback, summary and declared completion criteria. Its author chooses an appropriate sequence of blocks: activation, context, worked/faded example, representation, investigation, error analysis, guided practice, independent application, retrieval or reflection. A number-properties lesson may use counterexamples; a pattern lesson may use tables or visual growth; algebra may use area models and substitution. Worked examples need structured mathematical steps and an accessible textual equivalent, not sentences guessed from punctuation.

### Example lesson: expanding brackets

- **Objective:** expand a monomial across a sum and explain why both terms are multiplied.
- **Before starting:** check multiplication and like/unlike terms. An unknown prerequisite offers a diagnostic or short review; it is not a failure.
- **Teach:** represent `3(x + 2)` as three groups or an area split into `3x` and `6`.
- **Model:** expand `4(x + 3)` step by step and check equality by substituting `x = 2`.
- **Guided practice:** ask `3(x + 4)` with an optional hint. For `3x + 4`, explain that 4 also needs multiplication; let the learner retry.
- **Independent check:** use a different approved item, without a hint, and include explanation or reasoning when appropriate. Supported practice is not independent evidence.
- **Reflect:** summarise that multiplication applies to every term and warn against adding unlike terms. Offer a review or next lesson, preserving context.
- **Completion:** a lesson can be marked *practised* after its required activities are completed, with an explicit policy and evidence reference. Reading, requesting a hint or checking the box alone does not award topic mastery. The topic policy, not the lesson UI, determines mastery.

The example is original design material, not a claim of current production availability. The owner is the educator; verify accuracy, scope, accessibility and suitability as part of the existing publication workflow.

### Progression and assessment

1. Resume an unfinished eligible assessment or activity; otherwise present the server's best available action with a reason and allow exploration of unrelated published topics.
2. Offer a baseline where approved. Strong independent baseline evidence may make a challenge eligible; a gap suggests targeted instruction. Unknown evidence remains `unassessed` or `evidence_incomplete`, not `failed`.
3. Use guided practice with hints and misconception-specific feedback; record assistance separately from unassisted responses. Provide a different independent check before inferring understanding.
4. An eligible endline or challenge is an independent, server-timed formal session. Its approved versioned policy evaluates overall achievement, critical-skill coverage and reasoning. Existing pilot thresholds are configuration for educator review, not universal scientific mastery thresholds.
5. On a shortfall, show the skill-level reason and a reviewed, focused revision route. Offer an eligible independent reassessment form rather than repeatedly presenting answer-revealed items. On mastery, show the next dependent topic as ready while leaving unrelated published topics accessible.
6. Offer later retrieval; distinguish `secure` from `retained`. A tutor can review learner evidence and exercise professional judgement within allocated access. Practice scores or ordinary assignment marks do not automatically become topic mastery; the existing explicit qualifying-assignment bridge must be enabled and reviewed if ever used.

The four platform assessment types are **entry baseline**, **topic baseline**, **endline**, and **mastery challenge**. Practice permits configured retries with feedback; a formal question has one scored final answer subject to server session rules. A school investigation or prescribed examination is a different assessment type and should not be misrepresented as one of these. Formal release timing, accessibility accommodations, retry permissions and suitable parallel forms require academic and operational review.

### Learning journey and states

```mermaid
flowchart TD
	A[Learn: resume or choose topic] --> B[Course and module overview]
	B --> C{Evidence available?}
	C -->|Unknown| D[Optional baseline or foundation diagnostic]
	C -->|Known gap| E[Targeted bridge and instruction]
	C -->|Strong baseline| H[Eligible independent challenge]
	D --> F[Lesson: concept and representation]
	E --> F
	F --> G[Worked example, guided and independent practice]
	G --> I{Enough eligible evidence?}
	I -->|Not yet| E
	I -->|Ready| J[Independent endline or challenge]
	H --> J
	J --> K{Policy decision}
	K -->|Evidence incomplete| E
	K -->|Not yet mastered| E
	K -->|Mastered| L[Next dependent topic or optional retrieval]
	L --> B
```

At every stage expose location, objective, why it matters, saved work, the next action and the distinction between practice and formal evidence. Render loading, network-error/retry, empty, not-yet-published, unassessed and inaccessible states. Do not equate inaccessible, unavailable, unassessed and not mastered.

## Phase 3: visual design exploration

Open the [eight connected visuals](../../artifacts/grade9-lms-design/index.html): information architecture; student journey; Learn dashboard; course overview; module overview; lesson; interactive formative practice; and progress. The navigation moves between sections. In practice, select an answer, check it, then retry. All names, counts, states, timings and content are examples; complete the curriculum crosswalk and existing publication workflow before release.

Individual visual exports: [information architecture](../../artifacts/grade9-lms-design/architecture.png), [learning journey](../../artifacts/grade9-lms-design/journey.png), [Learn dashboard](../../artifacts/grade9-lms-design/dashboard.png), [course](../../artifacts/grade9-lms-design/course.png), [module](../../artifacts/grade9-lms-design/module.png), [lesson](../../artifacts/grade9-lms-design/lesson.png), [practice and feedback](../../artifacts/grade9-lms-design/assessment.png), and [progress](../../artifacts/grade9-lms-design/progress.png).

The design follows the portal's existing teal, light neutral surfaces, visible focus states and restrained borders. Course and module screens use lists and a single contextual rail instead of nested cards; lesson reading is separated from controls. The diagram is an original accessible area model, not an external image. Progress labels accompany colour and quantities show a real stated denominator in the synthetic example. Mobile rearranges the rail and lesson navigation without hiding learning content. The design study is a static artefact, not a production-ready UI, live personalised dashboard, or replacement for accessibility testing with learners.

## Phase 4: technical architecture

### Proposed integration, not a migration

| Concern | Existing source of truth | Proposed change / decision |
| --- | --- | --- |
| Identity and access | `profiles`, `students`, `subjects`, allocations and existing authenticated RPCs/RLS. | Continue resolving the learner and allocations server-side; never trust a client-supplied student ID. Test unallocated tutors, cross-student access and revoked sessions. |
| Course and module | `curriculum_versions`, areas/topics, `curriculum_skills`, `grade9_skill_metadata`, topic policies. | Initially project course from subject/grade/version and module from topic. Add a versioned placement relation only if a verified ATP requires one topic/skill in multiple terms; retain skill IDs and evidence. |
| Instructional content | Existing lesson content returned with topic skills plus reviewed resources. | Design a versioned lesson and ordered block contract only after auditing actual schema and authoring flow. Blocks reference objectives, accessible rich text/math, examples, diagrams/media and existing activities. Preserve legacy text as a compatible block during transition. |
| Activities and questions | `learning_activities`, stage composition, `question_items` and immutable `question_versions`; `learning_attempts` and hint events. | Reference existing IDs, never copy or duplicate answer keys. Approved question display and scoring remain server-authoritative. Rich interactions need reviewed evaluation contracts. |
| Assessments and mastery | `learning_assessment_definitions`, versioned form/session machinery, `topic_mastery_policies` and append-only `topic_mastery_evaluations`. | Reuse existing eligibility, session and decision RPCs. Do not calculate mastery or disclose keys in the frontend. |
| Resume and completion | Existing activity progress and learning context. | First reuse persisted context. If block-level resume is needed, propose a minimal owner-scoped location record keyed by student and immutable lesson version; completion events should reference the qualifying activity evidence and rules version. Separate bookmarks are future scope. |
| Progress and analytics | Existing skill mastery summaries, topic decisions, recommendations and tutor routes. | Build a sanitized projection explaining evidence type, timestamp and next action. Do not expose tutor-only notes, internal answer configs, other learners or safeguarding data. |
| School assessment | Existing Assignments workflow and controlled qualifying-evidence bridge. | Keep school investigation and teacher marking distinct from platform mastery assessments; design any transfer only with school policy and explicit authorized mapping. |
| Content governance | Existing draft/review/approval and immutable question/form revisions. | Extend review to each new block, source and media permission. Approved lessons should be versioned and immutable; changes create reviewed revisions. Historical evidence retains original references. |

Conceptual relationships: `subject -> curriculum version -> course projection -> topic/module -> lesson version -> ordered blocks -> activity/stage -> question version`. Skills may link many-to-many with lessons, activities and questions; prerequisites form a directed graph. A student has many attempts, hint events, formal sessions, skill evaluations and topic decisions. A progress projection cites these records; it does not become an independent mastery authority. Formal session snapshots point to approved form, policy and question versions. Exact table names, foreign keys, deletion policies and RPC signatures for new structures are deliberately **proposals**, not claims about the deployed database.

### Security, accessibility and operations

- Continue owner-checked, redacted RPCs and RLS; formal answer keys, draft material, internal policy notes and tutor-private data never go to learner clients. No service credentials in the browser. Preserve audit history and existing retention/privacy rules.
- Validate lesson block schema, allowed media origins, link permissions, sanitisation and content review on the server. Provide captions/transcripts, diagram text alternatives, readable math and keyboard-accessible inputs. Native MathML or a vetted accessible math renderer should be evaluated before adding a dependency.
- Preserve URLs and deep links with a compatibility adapter/redirect; map existing lesson fields into new blocks before removing old rendering. Keep the current formal and activity runners working during migration.
- Plan for low-bandwidth mobile use: text-first lessons, optional video, small media, clear connection errors and resumable server writes. Offline write synchronisation is future scope, not implied by this concept.
- Learner analytics must show why a state exists and when evidence was recorded; staff access follows current allocations. Monitor only necessary events, avoid ranking and attendance/time-as-mastery, document retention, and avoid collecting notes or sensitive personal information by default.

## Phase 5: implementation plan

| Milestone | Work and acceptance gate | Dependencies |
| --- | --- | --- |
| 0. Curriculum and release audit | Obtain the adopted ATP and circular, complete a page-referenced Term 1/2 crosswalk and verify topic placement and the assessment programme; query current publication/readiness in the intended environment. | Owner, school policy, database access. No content should be represented as published based on mockups. |
| 1. Design validation | Test the eight concepts with Grade 9 learners, a tutor and accessibility reviewer on desktop and low-end mobile. Resolve navigation, terminology and evidence meaning. | Prototype, representative participants. |
| 2. Existing-flow improvement | Add course/module projections around existing routes; preserve term context, next-action precedence, empty/error states and deep links. | Approved curriculum crosswalk; current RPCs and published content. |
| 3. One lesson vertical | Design compatible versioned blocks and author one algebra lesson with a diagram, example, guided and independent activity; integrate existing runner and server-owned progress. | Owner-led content approval, existing publication permissions, privacy/security design. |
| 4. Evidence and assessment | Reuse formal session eligibility, scoring, feedback release and topic decisions; connect revision and independent reassessment. Verify no answer-key leakage and no confusion with school formal assessments. | Approved policy and separate reviewed forms; real Supabase RLS/runtime tests. |
| 5. Expand Term 1/2 | Fill source-backed gaps, resource permissions and term placements; quality-check content and assessment coverage by skill. Release only after readiness, review and owner authorization. | Curriculum approval, authored material, operational readiness. |

**MVP:** learner overview and term/course navigation, topic/module sequence, objectives, one rich reviewed lesson pattern, accessible guided and independent practice, accurate progress/resume, existing independent assessment and feedback, targeted revision, tutor access and graceful unavailable states.

**Later, subject to evidence and permission:** personal notes/bookmarks with privacy/retention design, downloaded resources and offline mode, richer interactive graphs, validated learning analytics, tutor annotation and intervention workflows, accessibility accommodations, broader subjects/grades, certificates and milestones. A certificate would require a separately defined course completion standard and authorization; none is proposed as an MVP promise.

### Risks and validation gates

- **Curriculum drift:** ATP year, province and school plan may differ. Version placements and review every specific claim; do not silently relabel existing evidence.
- **Content status:** Term 1 records have a documented owner-authorized release history, but independent academic sign-off was not established; Term 2 documents describe review-gated draft material. Documents can be stale. Check actual target readiness and records before asserting current availability.
- **Misleading mastery:** activity completion, hint-assisted answers and raw scores are not independently sufficient. Test unknown evidence, partial critical coverage, reassessment and delayed retrieval separately.
- **Content fidelity:** mathematical notation, diagrams, alternate responses and distractor explanations need accuracy and accessibility checks. Automated structural QA cannot establish correctness or CAPS alignment; the owner is the educator.
- **Security and continuity:** run existing focused frontend tests, real Supabase RLS/runtime checks and end-to-end sessions, including resume, expiration, tenant/owner isolation and key redaction. Avoid changing publication flags as a side effect of design work.
- **Product definition:** decide whether term-level course completion means topic mastery, completion of all available lessons, or an educator-defined assessment set. Do not issue certificates until that definition and authority are explicit.