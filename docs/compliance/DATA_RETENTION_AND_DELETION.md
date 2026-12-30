# Data Retention And Deletion

This is the current Supabase control summary. The former Fastify retention job,
`RETENTION_*` API variables, and Prisma backup scripts are retired and must not
be used. See [POPIA_DATA_MAP.md](POPIA_DATA_MAP.md) for the complete inventory,
processors, and open compliance actions.

## Implemented retention RPC

`public.run_retention_cleanup(p_apply boolean default false)` is an
admin-only `SECURITY DEFINER` RPC protected by the authoritative platform-admin
check and defaults to a non-destructive dry run. The current platform-admin
helper does not require AAL2; this remains a separate security decision. Scheduled
apply runs use `public.run_retention_cleanup_scheduled()`, which is executable
only by `service_role` and also validates the signed JWT role claim. The shared
destructive worker lives in the non-exposed `private` schema and has no API-role
`EXECUTE` grants. The cleanup currently covers:

- assignment submissions and associated private files after 3 years;
- student progress after 3 years;
- formal assessment sessions, answers/events/results, extensions, reassessment
  authorisations, topic mastery/evidence, practice attempts, skill mastery,
  misconceptions, interventions, activity progress and delayed-review records
  after 3 years without activity anywhere in the learner's learning-evidence graph;
- audit events after 5 years; and
- settled student/tutor payments after 7 years.

Pending payments are not purged. A Storage permission failure returns a follow-up
signal rather than pretending the corresponding object was removed.
An assignment submission referenced by live qualifying mastery evidence is held
until that learning graph expires. Published questions, policies and immutable
assessment forms are shared reference content and are not learner erasure targets.
Dry-run results include per-table `eligible.learning_records` counts. Learning
records use the shared ordered `private.student_learning_privacy_manifest` for
export, erasure and retention; extend it and its regression tests for new tables.

There is no committed production scheduler evidence for this RPC. Sessions,
history, reports, notifications, invoices/pay periods, onboarding documents,
volunteer records, and other domains still need reviewed retention decisions.
Before enabling a production apply run, obtain privacy/finance approval, review
the dry-run counts, confirm backup/restore evidence, assign an operator and
rollback/incident owner, and retain the execution evidence.

## Privacy requests

- `export_student_data` includes `learning_records`, with subject-scoped formal
  answers, results, mastery evidence and practice history in addition to the
  legacy learner dataset. Its authorization remains platform-admin-only.
- `process-privacy-deletion` is the trusted resumable Auth/Storage/database saga.
  The service-only `erase_student_privacy_data` removes learning evidence before
  source submissions, clears session text and identity, and preserves required
  financial/audit history. `anonymize_student` remains revoked from all API roles.
- `process_privacy_request` handles access/correction but refuses browser deletion.
- The immutable completion receipt records `PRIV-02-learning-v1` and per-table
  deletion counts only after Auth hard deletion completes.
- Corrections use reviewed admin updates and must be recorded in the request.

The trusted worker uses the Storage and Auth APIs, preserves its lease across
retries, and does not report completion before the external stages finish.
Every new learner-linked table must be added deliberately to export, erasure, and
retention tests; the functions do not discover schema additions automatically.

## Tutor account deletion

`request_tutor_deletion(tutor_id, reason)` requires an active platform admin.
The candidate requires AAL2 when the `enforce_admin_aal2` flag is enabled.
The resumable `process-tutor-deletion` worker locks the tutor, bans Auth access,
removes their private `tutor-documents` and cached draft payslips, erases covered
onboarding, availability, volunteer and community data, removes their Auth
account, and writes an immutable completion receipt. Tutor payments, historical
classes, allocations, sessions, and audit events remain as inactive,
de-identified records so finance and operational retention is not broken by a
foreign-key cascade.

The Storage receipt counts paths the worker cleared. A path already absent
when the worker resumes counts as cleared.

### Finance-owner release disposition for `tutor-payslip-documents`

Cached draft payslips are removed during tutor deletion and new drafts are
rendered on demand without persisting to Storage. Approved and paid payslip
PDFs stored in the private `tutor-payslip-documents` bucket remain under
financial retention controls and are **not** deleted during tutor erasure or by
`run_retention_cleanup` today. Before enabling automated end-of-life cleanup
for approved and paid payslip PDFs, the finance owner must record a signed
decision covering:

The finance owner approved the interim Packet 20R release disposition on 2026-12-30. Retain all approved and paid payslip PDFs and historical financial records. Keep automated archive and purge disabled until the owner signs the policy below.

1. **Statutory retention period:** confirm the required retention window for
   approved and paid tutor payslip PDFs (e.g. aligning with South African
   statutory tax/payroll retention requirements and the 7-year financial window
   applied to `payments` and `tutor_payments`).
2. **End-of-retention disposition:** decide whether expired approved/paid
   payslip PDFs in `tutor-payslip-documents` are permanently purged once the
   statutory period elapses or transferred to a separate finance archive, while
   preserving any required de-identified payroll ledger entries.
3. **Storage API purge procedure:** approve the operational procedure for
   removing expired PDF objects via the Supabase Storage API (manifest
   generation from retained `invoices` metadata, service-role Storage API
   removal with fail-closed retry on partial failure, and immutable audit
   logging — never direct SQL `DELETE FROM storage.objects`).

## Minimum evidence per request

- requester identity and guardian authority where the learner is a minor;
- request scope, decision, legal/financial hold, and approver;
- dry-run or export result stored in a protected location;
- SQL, Storage, and Auth completion status;
- audit reference, completion date, and exception/incident notes; and
- secure deletion of temporary export files after delivery.

Legal review is required before these technical controls are treated as a full
POPIA retention and data-subject-rights programme.

## Remediation release status

PR #169 merged these forward migrations and workers. The Packet 20R candidate is held pending review and live verification. The finance owner approved release with all approved and paid payslip PDFs and financial history preserved and automated disposal disabled. The privacy owner approved synthetic Moodle verification and continuation of the existing treatment of Moodle profiles, grades, submissions and logs pending the final retention policy. The candidate still requires confirmed Moodle suspension before erasure can complete. See the [Packet 20R release decision](../../releases/evidence/PACKET_20R_RELEASE_CLOSURE.md).

| Records | Disposition | Verification or policy still required |
| --- | --- | --- |
| Independent Practice questions, sessions and learning attempts | Export subject records. Erase practice questions and sessions before their referenced attempts. | Replay against populated synthetic data and verify another learner's records survive. |
| Progress-report records and PDFs, submission staging attempts, notification outbox | Remove subject Storage objects through the Storage API before database erasure. Remove subject records and pending notification payloads. | Exercise partial Storage failures and retry. |
| Communication preferences and messages | Delete preferences and non-financial messages. Redact financial message snapshots, cancel pending sends, and retain transaction references. Export allowlisted communications fields and delivery events. | Confirm the financial retention basis and provider-side disposition. |
| Moodle learner links and tokens | Keep each local link until remote suspension is confirmed. Export link metadata without credentials. Delete local links and tokens after suspension. | Verify Moodle plugin and worker compatibility. Decide how Moodle profiles, grades, submissions, logs and non-manual enrolments are retained or erased. |
| Tutor data, payslips and financial history | The worker erases tutor identity and operational records covered by its manifest. The candidate also removes previously cached draft payslips under the subject's invoice paths and renders new drafts without storing them. Approved and paid PDFs in `tutor-payslip-documents` and payroll records stay under the existing financial retention controls. | The interim preservation disposition is approved. The full policy for statutory duration, archive or purge, and the Storage API procedure remains pending. |
| Expired private objects in scheduled retention | The draft apply path rejects cleanup while a qualifying Storage object remains. A dry run preserves the object references for Storage API cleanup. | Supply and verify the approved Storage cleanup procedure before enabling scheduled apply. |

Claim-bound worker stage writes prevent an expired worker from advancing a
request or releasing a new worker's lease. An external Moodle failure leaves
the request pending and eligible for a retry. For the release sequence, see
[Production release guardrails](../deployment/PRODUCTION_RELEASE_GUARDRAILS.md).
