# Grade 9 educational quality

Open **Progress Reports / Educational quality** at `/dashboard/admin/reports?view=educational-quality`. Grade 9 Mathematics is the initial curriculum scope. Set the term and a rolling 30-, 90- or 180-day evidence window, then filter by topic or skill. Coverage reflects the current content catalogue. The date filter applies to learner evidence.

This released report is the authoritative baseline for academic content analytics. The earlier local Content Analytics draft (`AcademicContentAnalytics.tsx` / `20261227130000_academic_content_analytics.sql`, never merged to `main`) was reconciled against this report under Packet 11B and **retired rather than recovered as a parallel system** (reserved timestamp `20261229131000` is retired). Any future extensions reuse this report and its Supabase aggregate rather than adding parallel RPCs.

## Packet 11B Reconciliation Decisions (Older Content Analytics Draft vs Packet 09)

Packet 09 already covers and improves on the draft's admin entry point, first-attempt and unassisted accuracy, inactive unanswered slots, hint-use rate, memo-configuration warnings, low-accuracy screening, question review deep-links, skill coverage/cognitive levels, and remediation rates, while enforcing fixed 30/90/180-day windows and `>= 10` distinct-learner suppression.

| Capability from older draft | Intended audience | Organisation scope | Privacy & security implications | Decision |
| --- | --- | --- | --- | --- |
| **Tutor access + class/group filter (`p_group`) + custom date ranges** | Tutors & admins | Draft scoped tutors by allocation/class (not `org_id`) and omitted `approval_status = 'approved'` + `account_status = 'active'` in `academic_content_staff()`. | **High:** Overlapping class filters + arbitrary date windows enable differencing attacks that bypass `>= 10` suppression, and open 4 new `SECURITY DEFINER` paths over attempt/mastery tables. Tutors already have learner-level `TutorLearningRoute`. | **DEFER AS SEPARATE PRIVACY DECISION** — do not expose tutor cohort analytics without formal org-scoping and anti-differencing review. |
| **Per-attempt drill-down (`observations` list)** | Content admins / tutors | Inherited caller scope. | **High:** Returns individual `learning_attempts` UUIDs, dates, attempt numbers, hint counts, response times, and outcomes without `>= 10` suppression, enabling single-learner identification. | **DROP** — violates aggregate-only privacy posture; manual review already lives in `TutorLearningRoute`. |
| **Short incorrect response text (`commonIncorrect` + `concentrated_incorrect_response`)** | Content admins / curriculum authors | Platform-wide (admin). | **Medium:** Even with regex (`A–D` or numeric/fraction `<= 40` chars) and `>= 10` distinct learners, exposes learner-entered response strings instead of curated misconception codes. | **DEFER AS SEPARATE PRIVACY DECISION** — evaluate whether structured `misconceptions` suffices before exposing any learner-entered text. |
| **Per-hint effectiveness (`hintOutcomes`, `incorrect_after_hints >= 65%`)** | Content admins | Platform-wide (admin). | **Low** if aggregated across `>= 10` distinct learners on fixed 30/90/180-day windows with no learner text or identity. | **ADD TO EXISTING REPORT LATER** (admin-only extension to `get_admin_grade9_educational_quality` if live volume warrants it). |
| **Additional aggregate question metrics** (`high_first_attempt_success >= 95%`, `frequent_responses_routed_for_review >= 25%`, `medianSeconds`, retry improvement, paginated full question list) | Content admins | Platform-wide (admin). | **Low** (purely aggregate with `>= 10` learner suppression on fixed windows). | **REUSE EXISTING / ADD LATER** as additive fields in `get_admin_grade9_educational_quality` when Grade 9 volume warrants them. **DROP** `skipped` metric (the learner runner has no skip control). |
| **Curriculum metadata extras** (difficulty `1..5` distribution, prerequisite learner weakness, topic mastery rate, multi-grade/subject filters) | Content admins | Platform-wide (admin). | **Low** (catalogue metadata or `>= 10` suppressed aggregates on fixed windows). | **REUSE EXISTING / ADD LATER** inside this report when non-Grade-9 curricula ship. |

## Coverage

| Measure | Definition |
| --- | --- |
| Theory and completeness | Active CAPS skill mapping and existing theory review status. The completeness checklist checks for an objective, worked example and misconception note. The Studio pathway inventory counts authored sections and examples and shows its existing delivery gate. A checklist measures the presence of material. Academic review determines whether it teaches the skill well. |
| Guided examples | Distinct approved worked, faded and guided question items inside deliverable activity templates. The report also shows guided examples from the authored Studio pathway where mapped. |
| Independent supply and variety | The canonical independent practice pool, using one eligible version per item and its primary skill. Bank format combines response type and representation. Normalised matching prompts are flagged for review. |
| Application and thinking levels | Application counts approved bank L4 items and additional L4 items in eligible independent, interleaved or exit activities. Unscored Apply activities appear in the Studio inventory. Bank L1 to L4 counts are item counts. Assessment management holds the formal distribution by marks. |
| Published assessments | Approved definitions with a live approved form containing questions. The skill count uses pinned primary-skill mappings. The topic count lists live baseline, endline and challenge forms, including published reassessment forms. Eligibility for any particular learner remains governed by the assessment runner. |
| Missing and unpublished content | Skills remain visible without theory, questions or forms. Draft or in-review item counts include learning items without any approved version. Unpublished forms include non-retired definitions that lack an approved release. Prerequisite gaps count active mapped foundations without approved theory. |

## Evidence and screening

Every displayed rate needs **at least 10 distinct learners in that metric's denominator**. Sufficient results show the number of learners and observations. A suppressed result shows that the cohort is below the threshold. Component observations are Grade 9 learner records with active curriculum skill mappings. The report returns no learner identities, raw responses, answer keys or tutor rankings.

| Metric | Numerator and denominator |
| --- | --- |
| Independent accuracy | Correct graded independent first encounters divided by graded independent first encounters. The first encounter is checked across versions of the bank item, including earlier attempts outside the window. A recorded hint excludes the attempt. |
| First-attempt accuracy | Correct graded first encounters divided by graded first encounters. The measure includes assisted first encounters. |
| Hint use | Graded formative attempts with a recorded hint divided by graded formative attempts. The report excludes formal, diagnostic, scheduled-retention and assignment-linked attempts from these practice metrics. |
| Change after guided work | Percentage-point change from paired fresh unassisted answers on the same skill within 14 days before starting and 14 days after completing a recorded guided activity. Use the closest prior answer and first subsequent answer with a different prompt, and the latest qualifying activity per learner and skill. Learner mix, item demands and other study can affect this measure. |
| Transfer | First unassisted L4 encounters answered correctly divided by first unassisted L4 encounters. |
| Topic assessment | Mean per-learner, skill-level marks from the latest saved baseline and, separately, the latest endline or challenge in the window. These are observed marks on their respective forms. The report makes no pre/post claim from different forms. |
| Retention | Completed retention checks with independent passes divided by completed checks with a recorded outcome. |
| Remediation | Emerging or developing learners divided by learners with an assessed state on their latest skill evaluation in the window. |
| Repeated misconception | A named, recorded misconception matched to at least two distinct first, unassisted incorrect prompts for a learner. The pattern appears once at least 10 learners meet that definition. |
| Inactive unanswered practice | Practice slots aged at least 24 hours that have no answer, no later slot and an open session, divided by all in-window slots aged at least 24 hours. A learner may resume later. |
| Unfinished learning activities | Recorded activities started at least seven days ago and still in progress divided by starts aged at least seven days. This measures completion of the activity runner. |

The report suggests reviewing low first-attempt accuracy (35% or below with at least 10 learners making errors), high hint use (60% or above) and inactive unanswered slots (35% or above). The term shortlist is limited to 12 approved question versions and prioritises structural memo/configuration flags. Evidence patterns can point to wording, prerequisites, marking, interface friction or learner needs. They are investigation leads. The version link opens the existing question review panel. Theory and bank links open existing content management with the skill selected or searched. The report has no publication or marking actions.

## Implementation and verification

The report extends the existing admin Progress Reports route and calls one server-side aggregate for the selected term and window. PostgreSQL reuses the existing active-admin check, bank eligibility, question versions, attempt evidence, formal form snapshots, learning activity progress, mastery and retention records. Bounded windows, materialised intermediate sets and indexes on practice/assessment dates and retention attempt links support the query. No analytics store or additional user permission is required.

Run the migration on a local fixture, then run the targeted database and browser tests.

```powershell
npx supabase test db supabase/tests/database/educational_quality.test.sql --local
npm run test:e2e -- educational-quality.spec.ts --workers=1
npm run typecheck
npm run build
```

The SQL fixture exercises permissions, small-cohort suppression, Grade 9 scoping, and an 8-second statement timeout with 5,000 additional retries. The browser test covers responsive display, filters, recommendations and version review navigation. Production-sized load and live data coverage require measurement after rollout. Rolling back the frontend entry leaves existing reports and learning records available.

Run `node scripts/generate-grade9-pathway-coverage.cjs` after changing the Grade 9 pathway content to refresh the dashboard coverage summary.
