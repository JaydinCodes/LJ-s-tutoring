# Packet 08 spaced revision

Open **Learning → Spaced revision**. The recommended set contains up to three due skills and alternates topics as the learner advances. Each skill offers a fresh retrieval attempt, then results and a worked comparison. A learner can start with one skill, stop after any question, or return to the same saved question on refresh. The revision area shows recent outcomes and relevant corrective practice or explanations. Everything is optional and recorded through the existing Learning Studio.

## Schedule

| Situation | Schedule |
| --- | --- |
| First answered Grade 9 baseline | First check after 4 days. A baseline anchor records the reason for a later check and carries an unassessed state. If a skill already has an evaluation, that evaluation supplies the check's existing reference. |
| Independent learning evidence when a baseline is unavailable | A developing, secure or retained skill can start the same 4-day schedule. |
| Strong first recall | Second check 14 days after completing the first. |
| Strong second recall | Next check 28 days later. Consecutive strong long-delay results extend the interval to 56 days under the default rule. |
| Partial recall, including one incorrect answer | Suggest a short correction and check again after four days. One miss is contextual evidence for a refresher and cannot by itself reverse established retention. |
| Two successive incorrect answers on distinct items and prompts | Suggest a concept refresher, with a prerequisite link where approved support exists and the prerequisite has relevant weak evidence. Check again after four days. |

Rule version 2 uses the existing retention rule table. Pending version 1 checks keep their dates and follow their existing 7/21/60 cadence. Every check retains its rule and source evaluation IDs. The scheduled worker continues to materialise reviews. Due checks appear by date even ahead of the next worker tick. One pending check per learner and skill is enforced by the scheduler and completion transaction. Scheduler retries reuse the existing source and stage keys.

## Question delivery and evidence

New checks select from the approved Grade 9 bank. The picker prefers unseen items and then older exposures, varies representations and answer types, and avoids the last revision prompt when an alternative exists. A short session may reuse an older question once the distinct eligible supply is exhausted. A pinned version survives refresh and submission retries. If a pinned version becomes ineligible before submission, the next retrieval opens another approved candidate.

The revision check records the response through the existing formative attempt and marking pipeline. Worked answers appear in the completed review history when released. Retention outcomes remain distinct from initial and topic mastery. Only eligible unassisted retrieval feeds the existing mastery calculation as independent evidence. Partial recall remains available for recommendations and evidence audit. Short review sessions create learning attempts, not homework.

## Coverage and release

The packet adds 51 original revision variants, one for each active mapped Grade 9 skill. They sit in the existing question bank alongside the 102 starter items and 31 follow-through items. A local release rehearsal attributed all 51 approvals and confirmed 3 to 6 eligible variants per active skill after the applicable batches were released. The first-party batch uses the existing approval validator and attributed deployment release under the owner's authorisation. An installation without an active platform administrator retains the versions as drafts until the content release migration runs with an eligible release account. Some skills still lack deep unfamiliar application or constructed-response coverage. This packet adds revision supply and leaves formal assessment authoring to its own release.

The scheduler and learner area reuse existing Supabase tables and policies. Deploy the two forward migrations, the existing evaluator Edge Function and the web build through the standard release workflow. Older pending reviews continue under their original policy. The local verification command for the schedule and attempt flow is `npx supabase test db supabase/tests/database/spaced_revision.test.sql --local`. The frontend evaluator and browser tests cover answer form, formula rendering, the short queue and delayed solution disclosure.
