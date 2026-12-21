Objective
Build a coherent, welcoming Grade 9 student experience for LJ's Tutoring / Project Odysseus. A student should know where they are, what to do next, why they are doing it, and how the maths connects to the problem. Use SPECS.md and the approved HCF lesson concept as product guidance. Inspect the actual codebase and adapt to its architecture; do not assume the prototype is the production implementation.
Before making changes
- Read the existing repository instructions, project documentation, package scripts and student-facing routes. Map the current portal, data contracts, learning content, assessment flows and permissions. Identify existing design tokens and reusable components.
- Inspect the current Whole Numbers content, the 19-section pathway, the five skill mappings, examples, question bank, baseline/endline assessments and assignment integration. Verify what is actually present; do not infer that every feature is production-ready.
- Locate the cause of the current cramped layout and broken LaTeX. Record the findings and preservation constraints before changing shared layouts or content schemas.
- Check available skills, plugins and tools at runtime. Apply relevant skills for frontend/UI design, accessibility, asset creation, browser testing and maths rendering when available. Read their instructions first. Never assume a particular skill name or tool exists, and never invent one. Use the best available equivalent if a specialist skill is unavailable. Existing repository and user instructions take precedence.
- Review the visual reference if accessible: https://odysseus-lesson-studio-hcf.workspace-949221.chatgpt.site . It may require access and is a concept only. If unavailable, use SPECS.md and continue without blocking.
Implementation principles
- Work within the existing application, routing, authentication, data models, build tools and design system. Preserve working behaviour, content, enrolment restrictions, assessment logic and persistence. Avoid duplicate portals, disconnected demo screens, destructive migrations and a wholesale rewrite unless genuinely necessary and justified.
- Deliver the actual portal surfaces described in SPECS.md, reusing shared components across screens. Replace the congested student experience rather than layering another competing interface on top of it. Use real student data and meaningful empty, loading, unavailable and error states. Do not present invented deadlines, completion, tutor messages or scores as real data.
- Maintain the four-stage lesson loop: Discover, Guided, Practise and Apply. Make the task, instructions, result and reason clear. Preserve the existing curriculum content and progress rather than silently dropping sections or questions. Use a reviewed, content-driven pattern for rollout across lessons; distinguish content needing authoring from finished material.
- Make maths reliably legible across the product. Support existing inline and display notation, fractions, powers and expressions using the project's existing renderer if suitable, or integrate a maintained renderer compatible with the stack. Audit actual content formats before migration; avoid unsafe HTML. Handle loading/errors, accessible reading and overflow, and ensure no raw delimiters appear in normal supported content. Do not claim the prototype already solves production rendering.
- Prefer real interaction tied to the concept: accessible sliders, step-by-step worked examples and responsive diagrams. Provide keyboard and text alternatives and reduced motion support. Keep examples mathematically correct and use plain language appropriate for Grade 9; preserve South African context without forcing slang.
- Be visually creative while keeping the lesson calm. Use deliberate typography, generous spacing, useful illustration and a consistent visual hierarchy. Avoid business-analytics clutter, excessive cards, decorative charts and competing sidebars. Limit secondary panels in the lesson workspace; progressively disclose hints and details.
- Create or adapt only purposeful visual assets. If an image or illustration tool is available and improves the experience, use it for nonessential decorative assets with appropriate rights. Use code/SVG/HTML for accurate maths diagrams, text and interactive controls; never rely on generative imagery for equations or answer-critical content. Optimise assets, provide alt text when meaningful, and support low bandwidth. Do not introduce runtime external asset dependencies without justification.
- Use accessible semantic controls, visible focus, adequate contrast, responsive layouts, readable mathematics, touch-friendly targets and reduced motion. Verify desktop and phone views. Use status information in text as well as colour.
- Keep user-facing flows free of internal implementation details or invented capability claims. Be truthful about what is functional. Do not remove existing user changes.
Delivery and validation
- Implement the actual requested changes, not merely a plan, screenshot or isolated prototype. Make sensible decisions autonomously; ask only when a genuine blocker or consequential product decision cannot be resolved from the repo and handoff.
- Run relevant repository checks and meaningful tests for changed behaviour, including math rendering, lesson stage navigation, practice feedback, HCF factor-tree correctness, assessment and assignment routes, saved progress and responsive overflow where applicable. Reuse existing infrastructure. If a check is blocked, state exactly why and what was not verified.
- Inspect the changed experience in a browser when available, including a narrow mobile viewport. Verify full expressions, examples, hints, valid/invalid answers and both successful and unavailable data states. Ensure the final SPECS.md reflects verified implementation and flags deferred items.
- In the final report describe what changed, routes/files affected, tests and browser checks run, limitations, content gaps, migration or release steps, and how to run it locally. Do not claim that unimplemented features, curriculum review, accessibility certification or production readiness are complete.

DEVELOPMENT RULES

- Implement directly in the repository.
- Inspect only relevant files and dependencies.
- Reuse existing architecture, components and Supabase infrastructure.
- Avoid unnecessary rewrites, dependencies and abstractions.
- Preserve existing functionality and production data.
- Use incremental, non-destructive database migrations.
- Maintain consistent branding and responsive interfaces.
- Fix issues discovered within the current scope.

TESTING RULES

- Run tests relevant to changed functionality first.
- Do not run the entire 500+ test suite for every change.
- Use targeted test files, test names and affected modules.
- Lint changed files where supported.
- Avoid repeated builds when no relevant code has changed.
- Use mocked external services for routine testing.
- Run broader regression tests when shared architecture, authentication, permissions or database changes warrant them.
- Reserve full regression testing for integration milestones and release readiness.
- Never disable existing tests or weaken CI checks to obtain passing results.

TOKEN EFFICIENCY

- Avoid lengthy explanations and repeated requirements.
- Do not print entire files, code diffs or successful test logs.
- Make routine implementation decisions independently.
- Work exclusively on the requested packet.
- Report only changes, verification results and outstanding blockers.
- Never claim unverified functionality is complete.

ENGINEERING GUIDANCE

- Identify the root cause and trace affected UI, state, APIs, data, authorization and tests before changing behaviour. Reuse established patterns and keep changes focused.
- Treat the application as production software: use strict types, validate trust boundaries, preserve data and enforce identity, roles, ownership and active-account rules server-side and through RLS. Prefer database constraints and transactional consistency.
- Use clear, accessible, responsive interfaces with useful loading, empty, error and success states. Do not fabricate data, weaken security or misrepresent unimplemented behaviour.
- Add meaningful regression coverage where practical; run focused tests, type checking, changed-file lint and a build where appropriate. Report unverified behaviour and failures honestly.
- Explain consequential design decisions briefly, including trade-offs, security concerns and follow-up risks. Preserve user changes and do not commit secrets or generated environment files.


# AGENTS.md — LJ Learning Studio implementation guidance

Scope: additive guidance for the student portal redesign. Merge with repository instructions after checking their scope and precedence. Follow the actual repository's documented commands, engineering conventions and contribution rules.

## Project Odysseus brand and review boundary
- Use the official Project Odysseus identity and “Understand. Apply. Empower.” The website palette in `tailwind.config.js` supersedes the prototype colours. Keep the prototype as a reference for hierarchy and guided learning.
- Extend the existing dashboard and UI components with the scoped semantic tokens in `assets/learning-studio/portal.css`. Use Odyssean Navy for navigation, Deep Blue for primary controls, Aegean Blue for links, Parchment for the canvas and Marble for dividers. Reserve Olympian Gold for accents with dark text. Pair Laurel Green success and Spartan Red errors with words. Verify contrast in both themes.
- Use Cormorant Garamond for editorial headings and Inter for controls and reading. Keep the local font licences, mathematical rendering and system fallbacks. Protect other roles from student styling.
- PRs 0–4 are accepted. Preserve the earlier [account](docs/audits/learning-studio-pr1/README.md), [learning](docs/audits/learning-studio-pr2/README.md) and [assessment](docs/audits/learning-studio-pr3/README.md) evidence. [PR 4](docs/audits/learning-studio-pr4/README.md) covers Careers, Settings, tutor support, notifications, Sessions, Reports and the restricted Community page. Use Progress as the single student destination for marks, skills and school records. Preserve the Results URLs and other roles' labels. Preserve [PR 5 accessibility and performance evidence](docs/audits/learning-studio-pr5/README.md) and rerun the relevant student studio checks after shell changes. The owner approved the PR 5 visual design and integration. Check the [candidate report](docs/audits/learning-studio-rc1/README.md) before release. Respect protected checks and deployment controls. Moodle work requires separate authorisation. Keep draft Whole Numbers content opt-in and distinguish unscored self-checks from recorded practice.
- Prefer a continuous reading surface. Use headings, spacing and thin dividers to group content. Avoid cards inside cards, stacked tinted backgrounds and ornamental containers around diagrams. Marks, skill evidence and school records share one navigation destination and retain their own data sources and release rules.

## Operating rules
- Work in the existing React/TypeScript application; don't create a competing frontend or remake the database/LMS. Discover routes, shared components, feature modules, typed hooks, repositories, contracts, tests, and role gates before editing. Inspect git status; preserve every unrelated working change. Do not stash/reset/clean user files, force-push, switch a dirty tree, or write into a real environment.
- Cut small reviewable feature branches/PRs from the owner's intended base, or provide diffs if remote actions are not authorized. Start with the requested phase only; stop after evidence and approval. No production deploy, merge, destructive migration, or schema/auth/RLS change. No credentials, live student data, service-role keys, or production token in fixtures, screenshots, commits or client code.
- Change presentation first: retain route URLs/deep links, role and tenant checks, onboarding/temporary-password guards, existing auth provider, session lifecycle, repositories, query keys, DTOs, mutations, validation and error handling. Don't fork functionality or add parallel data access. Use typed view models only where helpful; map presentation from existing contracts and keep calculation/scoring in the authoritative function.
- Preserve all student content and existing role functionality (tutor, parent, admin, NGO). Preserve existing Grade 9 pathways, all implemented examples/questions, baseline/endline definitions, completion and assessments. Do not substitute the HCF sample for the curriculum.
- Reuse existing component, Tailwind, motion, icons and tests. Don't install another UI framework or major design library. Check actual dependencies before proposing a narrowly scoped addition (e.g. a math renderer). Do not change production registry or lockfile without justification.
- Mock data only in explicit isolated visual fixtures or local demo mode already supported by the repo. Real pages have honest loading, empty, error, unauthorised, offline and success states; don't show fabricated stats or pretend a mutation completed. Don't enable public sign-up unless the owner separately approves registration policy and server-side provisions.
- Do not use unapproved AI features or surface a chatbot in every view. Keep existing optional Odie functionality, with its established access and privacy controls. Students should experience a calm human-designed app.
- Use professional English suited to South African learners, clear Grade 9 instructions, responsive/accessibility requirements in SPECS. Prefer clear action labels over decorative text. Validate small viewport and keyboard/reduced motion. Use original or appropriately licensed assets, locally optimised; decorative art must be nonessential to meaning.
- For Moodle, leave integration behind a later approved boundary. Document domain ownership, auth/identity mapping and typed contracts first; do not write to two systems or put Moodle admin/service credentials in React.

## Skills and work practices
Use installed skills when available and pertinent; do not assume a named skill exists or hallucinate its capabilities. Check available skill instructions. If absent, implement equivalent engineering practices:
- Design systems / frontend engineering: break each screen into a shell, page composition and reusable tested primitives. Match the supplied preview's rhythm, typography, spacing, hierarchy and restrained palette. Use real components, not screenshot overlays.
- UX and accessibility: map tasks and states; semantic elements and labels, focus management, keyboard, contrast, reduced motion, safe areas, 44px preferred targets; include responsive screenshots.
- Illustration / asset creation: use existing original reference imagery as a style guide; if image generation is available, produce original topical assets, no brand imitation or invented interfaces in images. Optimise to WebP/AVIF and document origin/alt text. No giant illustration on every view.
- Full-stack / API contract engineering: inventory existing data hooks and services; maintain typed inputs/outputs, permission boundaries, error/retry behavior and regression tests. No rearchitecture in a visual PR.
- QA: existing typecheck, build, lint, frontend unit tests and targeted Playwright tests. Capture before/after screenshots and a route/state checklist, review changes for cross-role effects. Record pre-existing failures separately; do not claim unrun tests passed.

## Every PR report
State task and boundaries, pages/files changed, reused components/contracts, screenshots (desktop/tablet/mobile), test commands and actual results, state/keyboard coverage, known limitations, regression risk and rollback path. List new dependencies/assets and any decisions made without explicit direction. Stop for owner review rather than silently continuing.
