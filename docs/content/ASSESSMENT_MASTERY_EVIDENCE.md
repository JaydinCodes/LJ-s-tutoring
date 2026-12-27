# Packet 07 assessment and mastery evidence

## Purpose and evidence

| Purpose | Existing surface | Evidence recorded |
| --- | --- | --- |
| Diagnostic | Grade 9 prerequisite diagnostics, entry baselines and topic baselines | Starting knowledge and where a learner needs support. A strong topic baseline can offer the existing challenge. |
| Formative | Discover, Guided and practice feedback | Graded answers, hint events and likely misconceptions. Guided work helps recommend support. |
| Independent | Learning Studio question-bank practice and approved independent activities | Fresh, unassisted evidence for an existing primary skill. |
| Topic | Endline and mastery challenge | Scored per-skill responses from a pinned form, judged with the existing topic policy snapshot and its skill coverage and reasoning requirements. Baselines and endlines remain separate. |
| Transfer | Apply and fresh independently answered L4 bank problems | Apply activities give learners a way to explain their reasoning. Approved L4 bank evidence supplies a recorded transfer signal where available. |
| Retention | Existing scheduled quick reviews | The scheduled check opens the delayed section and pins one new answer, separately from ordinary activity progress. Hint-assisted completion is recorded as assisted. |

Skill evidence, formal topic outcomes and tutor assignments keep their existing records and routes. The formal topic assessment engine retains its existing eligibility, answer snapshots, scoring, reassessment and release controls. Lesson reading, attendance and completion supply no independent accuracy evidence. Topic endline and challenge panels display sampled skill results without elevating a one-item result into a strongest or weakest skill label. Multiple-choice forms measure the selected answer. Written reasoning in a learner's exercise book is outside these form marks.

## Versioned skill decision

The active v2 rule rows are `GRADE9-EVIDENCE-MASTERY-V2` and `GRADE9-EVIDENCE-RECOMMENDATIONS-V2`. The pilot rows remain available for historical results. A new eligible attempt or completed retention check recalculates the affected skill. Historical assessments, attempt events, question versions and skill evaluations are retained.

| Check | Initial configuration |
| --- | --- |
| Which responses count | Evaluated, target-skill work with independent delivery or a completed retention check and no recorded hints. Diagnostic, scaffolded, formal and assignment-linked work is excluded from skill scoring. |
| Distinct work | The first exposure is keyed by bank item and whitespace-normalised prompt. Versions and exact prompt duplicates cannot add votes. Only the latest 12 distinct eligible responses enter the skill calculation. |
| Sufficient evidence | Secure requires at least four distinct independent questions, at least 80% correct, and responses on at least two UTC dates. These are initial platform policy thresholds. |
| Breadth and reasoning | Correct responses must cover at least two question formats, defined by response type and representation, and at least one CAPS L3 or L4 item. |
| Conflicts | Two errors among the latest three eligible responses hold back a secure decision. A recent confirmed misconception or repeated separate independent error can also hold it back. The misconception window is initially 30 days. |
| Early evidence | One fresh correct response is insufficient. Two correct independent responses can demonstrate developing understanding. A weak sample with recorded errors can be emerging. |
| Retention | Retained requires current secure criteria and an independent correct response linked to the latest eligible completed check. A failed check calls for corrective work. Two fresh successes after failure can restore secure status, and a later passed check can establish retention again. |

The evidence feed is restricted to the service role. The evaluator records the rule IDs, reason codes, exact scored evidence links and relevant misconception links. The audit event captures contextual inputs for the decision. Writes for the same learner and skill are serialised, and a stale snapshot is skipped when newer source evidence is already present. Retries with the same decision inputs reuse the existing evaluation.

Recommendations can suggest a prerequisite, a conceptual contrast, guided practice, independent questions, or applying the skill. Learning shows these alongside the normal journey. Due retention checks use the existing quick-review route and schedule. New suggestions use available lessons or eligible practice questions. A missing recommendation leaves the learner free to choose a topic.

## Formal assessment coverage

DBE's Senior Phase Mathematics guidance gives approximate **mark** shares of **25% Knowledge**, **45% Routine Procedures**, **20% Complex Procedures**, and **10% Problem-solving** for formal papers. The assessment editor shows the actual cognitive profile by marks on saved endline and challenge forms. A topic form can justify deviations according to what it samples. Diagnostic checks and short lesson practice have no fixed per-level quota. [DBE Senior Phase CAPS amendments, Table 4.2](https://www.education.gov.za/Portals/0/Documents/Publications/Senior%20Phase-CAPS%20Amendments.pdf?ver=2019-11-08-130134-697#page=55)

The audit below reflects the local migrated fixture. It groups approved published forms separately from draft form definitions. Four inactive legacy graph mappings are excluded from the active-skill counts.

| Term | Active mapped skills | Skills sampled in authored endlines or challenges | Authored forms | Approved release in fixture |
| --- | ---: | ---: | ---: | ---: |
| 1 | 13 | 12 | 17 | 0 |
| 2 | 20 | 15 | 13 | 0 |
| 3 | 12 | 0 | 0 | 0 |
| 4 | 6 | 0 | 0 | 0 |

All 30 authored forms in this snapshot have **0% L1 and 0% L4 by marks**. Endlines and challenges range from **50–75% L2** and **25–50% L3**. The priority authoring work is genuine knowledge and unfamiliar problem-solving items for new formal forms, endline coverage for the six unsampled Term 1–2 skills, and complete formal forms for Terms 3–4. Draft labels cannot establish that an item behaves at a different cognitive level. Approved retention activities and constructed-response transfer items also remain limited. The existing single-choice scoring contract stays authoritative.

Run the read-only query `scripts/grade9-assessment-evidence-audit.sql` in psql against a migrated local database for the current per-skill and per-form matrix. Run the database test `supabase/tests/database/assessment_mastery_intelligence.test.sql` and the focused frontend `learning-decision-engine` and `sprint5-retention-reporting` tests for the evidence rules.

Deploy the forward migration and existing `evaluate-learning-attempt` Edge Function together with the web build. Existing retention materialisation continues through the scheduled worker. The v2 rules apply when new evidence is processed. There is no historical regrade or data backfill.
