# POPIA Data Map — Current Supabase Platform

**Status:** maintained implementation map, verified against
`docs/supabase/schema.sql` and the active React/Edge Function code on 2026-08-09.
The retired Fastify/Prisma stack holds no current platform data. This map still
requires review by a South African privacy professional before production
onboarding; it is technical evidence, not legal advice.

## Scope and purpose

The platform processes minors' identity, academic work, progress, guardian
relationships, and tutor information. This document records where that data is
held, who processes it, and which automated retention/erasure controls actually
exist. Historical Prisma-era compliance runbooks are not current controls.

## Supabase data inventory

Sensitivity: **High** means minor/guardian identity, academic records, private
communications, vetting documents, or financial records. **Medium** is
person-linked operational data. **Low** is reference/content data.

| Domain | Main tables or Storage | Data | Sensitivity and boundary |
|---|---|---|---|
| Identity and roles | Supabase Auth, `profiles`, `profile_identities` | Email, name, phone, role, auth identity | High; self/scoped admin, with Auth owned by Supabase |
| Learners and guardians | `students`, `guardians`, `student_guardians` | Grade, school, guardian contact and permissions | High; learner/guardian/allocation/admin and org-scoped policies |
| Organisations | `organizations`, `organization_members`, `ngo_partners` | Membership, role, partner identity | Medium–High; organisation-scoped RLS |
| Teaching operations | `tutors`, `classes`, `class_enrollments`, `tutor_student_allocations`, `sessions`, `session_history` | Tutor profile, enrolment, attendance, notes, allocations | High; role/allocation/org-scoped RLS and secured RPCs |
| Assignments | `assignments`, `assignment_submissions`, `student_progress`; private `assignment-files`, `assignment-submissions`, and `assignment-memos` buckets | Instructions, learner work, marks, feedback, papers, staff-only marking references, AI draft outputs | High for learner records; ownership/marker/admin policies and RPC-controlled mutations |
| Reports and outcomes | `weekly_reports`, `student_notifications`, score/career snapshots, assessments, goals, exam events | Progress payloads, notices, risk and career signals | High; owning learner, permitted guardian/tutor/admin policies as applicable |
| Learning and formal assessment evidence | `learning_assessment_sessions` and session children, reassessment authorisations, `topic_mastery_evaluations` and evidence, qualifying assignment evidence, practice attempts, skill mastery, misconceptions, interventions, activity progress and delayed reviews | Selected answers, answer revisions, results, recommendations, support notes and academic evidence | High; admin-only access export and service-only privacy erasure, with learner-scoped delivery RPCs |
| Careers | `student_career_profiles` | Interests, target careers, APS context | High; owning learner/admin boundary |
| Tutor onboarding | `tutor_applications`, `tutor_documents`, `tutor_availability_slots`; private `tutor-documents` bucket | Qualifications, application details, evidence files, availability | High; self/admin and private Storage policies |
| Finance | `payments`, `tutor_payments`, `pay_periods`, `adjustments`, `invoices`, `invoice_lines` | Billing and payout records | High; tightly scoped role/RPC access |
| Privacy and audit | `privacy_requests`, `audit_log` | Request details, actor/action metadata | High; platform-admin controls |
| Volunteering | `volunteer_events`, `volunteer_logs` | Event participation, hours, evidence reference | Medium–High; tutor-own/admin access |
| Rate limiting | `edge_function_rate_limit_events` | Hashed caller key, function name, time bucket/count | Medium; service-maintained operational security data |
| Community | `community_*` tables | Rooms, messages, questions, answers and submissions | High if enabled for minors; **not release-approved and explicitly deferred** |

The careers-chat Edge Function is stateless from the application's perspective:
there is no active Odie conversation/message table. The browser sends the
learner's current question, up to eight preceding chat messages, and the
careers-profile fields displayed in Odie: interests, preferred subjects, saved
careers, and APS target. The Edge Function forwards that payload to Groq.

## Operators and cross-border processing

| Operator | Data received | Current use and action |
|---|---|---|
| Supabase | Auth identities, database rows, private files, Edge Function requests | Primary platform. Confirm the actual project region and contractual transfer safeguards in the Supabase dashboard/contract; do not infer it from DigitalOcean's region. |
| Groq | Current careers-chat question, up to eight preceding messages, and Odie careers-profile context (interests, preferred subjects, saved careers, APS target) | Edge Function AI processor. Public notice names Groq and the actual fields sent; legal/vendor review must confirm retention, sub-processors, location, and POPIA section 72 transfer basis. Avoid including names/contact details in prompts. |
| Google Gemini | Assignment submission files or text answers and the marking reference; also the question paper for Mathematics, or rubric/context for other subjects | Default AI marking processor. Staff review and release final results. Confirm retention, region, sub-processors, and transfer basis before launch. |
| OpenAI (optional) | Mathematics question paper, private marking memorandum, learner files or typed answers, and grade level | Alternative maths marking processor, enabled only by server configuration. Confirm privacy notice, retention, region, sub-processors, and transfer basis before enabling. |
| DigitalOcean | Static site assets and public browser configuration | Static frontend only; no Fastify/API service and no platform database. Region is configured as `fra` in `.do/app.yaml`. |
| Sentry (optional) | Browser error events and deliberately limited pseudonymous context | Disabled without explicit public config; `sendDefaultPii: false` and application context scrubbing are implemented. Validate production sampling and captured breadcrumbs before enabling for learners. |
| Auth email/SMTP provider | Recipient address and authentication/invitation email content | Confirm the configured Supabase Auth SMTP provider and contract before launch. |
| Formspree | Website enquiry name, email address, learner grade, and message | Processes public website enquiries and forwards them to Project Odysseus. Confirm the selected plan's retention, sub-processors, region, and cross-border transfer basis before launch. |

Maintain processor agreements, security measures, retention terms, breach
contacts, and cross-border transfer bases outside this technical map.

## Minors and data minimisation

- Record competent-person/guardian authority before processing a minor's data or
  granting a guardian report link.
- `students.parent_name` and `parent_contact` duplicate structured guardian data;
  stop populating and remove these compatibility fields through a reviewed
  migration when all callers are repointed.
- NGO-partner output must remain aggregate-only with small-cohort suppression.
- Gemini grading drafts use the learner submission, rubric and configured
  marking reference captured at submission time. Staff review and release the
  result. Legacy memo files remain outside the grading workflow.
- Never expose one learner's work, marks, session notes, contact details, or
  guardian data through another learner/tutor/organisation context.
- Community remains an onboarding blocker while its safety/isolation work is
  deferred; hiding navigation alone is not an authorization control.

## Retention controls implemented today

`run_retention_cleanup(p_apply boolean default false)` is admin-only, requires
the authoritative platform-admin check, and defaults to a dry
run. Scheduled apply runs use `run_retention_cleanup_scheduled()`, which is
granted only to `service_role` and validates the signed JWT role claim. The
shared destructive worker is private and has no API-role `EXECUTE` grants. With
`p_apply => true` the cleanup currently covers:

| Data | Window | Behavior |
|---|---|---|
| Assignment submissions and corresponding private files | 3 years | Delete eligible rows; Storage privilege failure is reported for service-role follow-up |
| Student progress | 3 years | Delete eligible rows |
| Formal/practice learning evidence graph | 3 years since its latest activity | Delete subject-owned sessions, answer/event/result rows, mastery/evidence, support, activity progress and delayed reviews in FK order; hold linked source submissions until the graph expires |
| Audit log | 5 years | Delete eligible rows |
| Settled student/tutor payments | 7 years | Delete rows with old non-null `paid_at`; pending records are retained |

The repository does **not** yet contain evidence of a production scheduler for
this RPC. Sessions/history, weekly reports, notifications, onboarding documents,
volunteer records, rate-limit events, and other tables require explicit reviewed
retention decisions or separate cleanup mechanisms. Do not claim the dry-run RPC
alone is a complete retention programme.

## Access, correction, and erasure controls

Admin-gated RPCs implement the current workflow:

- `export_student_data(student_id)` returns the core learner/profile/guardian,
  careers, submission, progress, enrolment, allocation, payment and subject-scoped
  `learning_records` including formal responses, result details and mastery evidence.
- `process-privacy-deletion` coordinates Auth lock/ban, Storage API removal,
  service-only database erasure, Auth deletion and an immutable completion receipt.
  Learning evidence is erased before source submissions. Legacy
  `anonymize_student(student_id)` remains revoked from all API roles.
- `process_privacy_request(request_id)` handles access/correction and rejects
  browser deletion; deletion must use the trusted worker.

Important completion work remains:

1. Extend and regression-test the access export whenever the schema gains a new
   learner-linked table; the current export does not automatically discover new
   domains.
2. Monitor/retry trusted-worker Storage API failures rather than manually
  deleting `storage.objects` rows.
3. Verify the trusted worker completes Auth deletion and emits the
  `PRIV-02-learning-v1` receipt; incomplete requests remain pending.
4. Define handling for financial/session/audit records that are retained after
   anonymisation and document the lawful basis.
5. Keep evidence of requester/guardian authority, approval, execution, and any
   exception or legal hold.

## Release blockers and owners to assign

- Legal review of minors' consent, processor terms, and cross-border bases.
- Production scheduler plus dry-run/apply evidence for approved retention jobs.
- Vendor review for Google Gemini retention, transfer basis, and sub-processors
  before relying on AI grading in production.
- Named privacy request owner and service-role completion procedure.
- Removal of duplicate inline guardian fields.
- Explicit enable/disable enforcement and safety review for Community before any
  real-user access.

The pending remediation adds Independent Practice, progress-report PDFs,
communications and Moodle links to the explicit lifecycle. The retention and
deletion register records disposition and the remaining decisions for provider
records and tutor payslips. [Data retention and deletion](DATA_RETENTION_AND_DELETION.md)
