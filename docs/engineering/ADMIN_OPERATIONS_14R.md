# Packet 14R | Admin operational integration

The executive dashboard is the starting point for daily exception handling. Its Action centre reads existing Supabase records with the signed-in administrator’s session. Each action opens the existing record or workflow. Refreshing or returning to the dashboard re-reads source records, so completing an action does not require updating a second queue.

## Workflow audit

| Workflow | Classification on the starting revision | Source and handoff |
| --- | --- | --- |
| Executive dashboard | Existing, with duplicated invoice and payroll watchlists | The Executive RPC still supplies the financial and academic metrics. The Action centre replaces the notifications and watchlists with prioritised, record-level links. Historical metric dates do not filter current open work. |
| Accounts, learners and guardians | Existing, with a manual handoff | Account Management uses the privileged invitation/link/suspend flow in `admin-invite-user`. Learner onboarding and roster edits update the existing profile and student. Guardian links and enrolment metadata stay in Students & Guardians. Pending and unlinked learners now route to the relevant record. |
| Tutor vetting and allocation | Existing, with a manual handoff | Tutor roster approval, account linkage and dated vetting feed the staffing queue. `admin_save_tutor_allocation` and `admin_remove_tutor_allocation` enforce eligibility and preserve old rows on reassignment or removal. The centre identifies active learners without an available tutor, including missing allocation for the class subject. The class handoff preselects the learner, tutor and subject in
the existing allocation form. |
| Pause, withdrawal and tutor offboarding | Existing, with manual coordination | Learner archive uses `archive_student_profile`. Roster suspension and access suspension are separate decisions. Tutor reassignment preserves historical sessions. Suspending the account through Account Management bans sign-in and invalidates active application privileges through the profile status checks. An operator still needs to reassign classes and allocations, review future bookings and settle outstanding financial evidence before offboarding. Privacy deletion is a separate audited workflow. |
| Class management | Extended scheduling handoff | Classes have a subject, tutor and individual enrolments.
Administrators can explicitly select a class when booking its group lessons. Each occurrence retains that class
reference and its booking roster. The class card compares upcoming draft bookings with the current roster and tutor. |
| Scheduling, attendance and approval | Existing, with incomplete handoff | The scheduling RPC validates the allocation windows and checks tutor and learner conflicts when a booking is created or moved. Recurrence and participant rows are written transactionally. Completion writes the actual duration and individual attendance, and tutor submission opens the admin approval workflow. Late unfinished sessions and bookings with unavailable tutors now link to the calendar. Submitted sessions link to the exact approval row. The calendar exposes recorded group participant attendance to review the evidence before approval. |
| Student invoices and receipts | Existing workflow, extended for group participants | `invoice_billable_sessions` supplies eligibility and approved minutes for each present or late learner. The existing invoice transaction reserves each learner and occurrence, uses that learner’s configured hourly rate, and validates it again on issue. A draft claim clears that learner’s unclaimed task. The register and existing receipt, reversal and void workflows still own financial status and audit history. |
| Tutor payroll | Existing workflow, extended for flat group compensation | Each approved group occurrence generates one line at the tutor’s configured per-occurrence rate. The existing weekly generation, lock, settlement and adjustment workflows apply. The Action centre and payroll integrity checks link administrators to tutor rate configuration when needed. |
| Communications | Existing, with a missing record-level handoff | Failed, exhausted and blocked deliveries link to their row. Retries and cancellations use the existing outbox RPCs and retain delivery history. |
| Progress, assessments, mastery, retention and assignments | Existing, with limited operational triage | The queue uses explicit due goals, latest submissions waiting for review and overdue retention activities. These are workflow states with dates. An overdue check means retention evidence is pending. Formal reassessment and mastery decisions stay with the existing learning policies and assessment workflow. Assignment distribution and marking stay in their existing modules. |

## Group operating boundary

Class bookings require an active allocation matching the learner, assigned tutor and class subject. One tutor and
learner can have separate active allocations for different subjects. General allocations remain available for
individual tutoring. Every learner's permitted allocation window is checked for every recurring occurrence.

Use **Review future bookings** in the class card to see proposed roster and tutor changes and open each affected
booking. The review covers class-linked, future draft occurrences. Cancel and recreate the affected booking when
its participant list or tutor must change. The comparison leaves historical attendance intact. An administrator can
link an earlier group booking to the class from its calendar details when its saved tutor, participant subjects
and enrolment records match the selected class. Bookings in locked payroll periods require Finance review.

Group completion requires one status for each participant and explicit confirmation. Absent and excused learners
have zero attended minutes. Administrators can review recorded attendance from the existing Approvals workflow.

### Approved group billing policy

- Invoice each present or late learner one flat fee for the approved occurrence. Scheduled or attended minutes
  remain on the evidence. Individual tutoring continues through its hourly billing workflow.
- Set the fee and effective date under **Classes & enrolments ? Group pricing**. A learner-specific fee takes
  precedence until a later entry restores programme pricing. The session date selects the applicable fee.
- The Action Centre flags an approved, unlinked booking or a missing fee. Both conditions block new group invoice
  lines. A draft must be re-saved if its applied price changes. Issued invoices retain their saved price.
- Configure tutor compensation under **Tutors**. Pay the tutor once per approved group occurrence at the configured
  group-session rate. Founder compensation stays separate. The Saturday learner and tutor amounts remain unset.

The forward migration preserves earlier session-wide group claims and routes those occurrences to review. Voiding an earlier claim through the existing workflow releases it. Existing issued invoices, locked payslips and payment history are preserved. Corrections continue through Finance.

Notice, cancellation and effective dates for changes to a recurring class remain operating decisions separate from the billing policy.

## Access and operations

The existing admin route guards, authenticated PostgREST reads, database policies, mutation RPCs and Edge Functions enforce access. The dashboard adds no service credentials, status table or write path. It exposes names and operational context without copying contact details, delivery payloads or private lesson notes. A required source error marks its workflow unavailable and preserves the available workflows. Pagination reads each source in stable order to avoid the single-response row cap.

Use `npx vite --config vite.app.config.ts` with the repository’s local Supabase configuration and an administrator fixture, then open `/dashboard/admin`. Apply `20261231193000_packet14r_group_finance.sql` before the updated portal and Edge Functions. The migration backfills learner IDs on existing claims without recreating invoices or payslips. Once participant claims exist, reverting to a session-only claim constraint would discard valid finance records. Use a forward correction for any financial rollback.
