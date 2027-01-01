# Packet 14R | Admin operational integration

The executive dashboard is the starting point for daily exception handling. Its Action centre reads existing Supabase records with the signed-in administrator’s session. Each action opens the existing record or workflow. Refreshing or returning to the dashboard re-reads source records, so completing an action does not require updating a second queue.

## Workflow audit

| Workflow | Classification on the starting revision | Source and handoff |
| --- | --- | --- |
| Executive dashboard | Existing, with duplicated invoice and payroll watchlists | The Executive RPC still supplies the financial and academic metrics. The Action centre replaces the notifications and watchlists with prioritised, record-level links. Historical metric dates do not filter current open work. |
| Accounts, learners and guardians | Existing, with a manual handoff | Account Management uses the privileged invitation/link/suspend flow in `admin-invite-user`. Learner onboarding and roster edits update the existing profile and student. Guardian links and enrolment metadata stay in Students & Guardians. Pending and unlinked learners now route to the relevant record. |
| Tutor vetting and allocation | Existing, with a manual handoff | Tutor roster approval, account linkage and dated vetting feed the staffing queue. `admin_save_tutor_allocation` and `admin_remove_tutor_allocation` enforce eligibility and preserve old rows on reassignment or removal. The centre identifies active learners without an available tutor, including missing allocation between a class member and the assigned tutor. The class handoff preselects the learner, tutor and subject in the existing allocation form. |
| Pause, withdrawal and tutor offboarding | Existing, with manual coordination | Learner archive uses `archive_student_profile`. Roster suspension and access suspension are separate decisions. Tutor reassignment preserves historical sessions. Suspending the account through Account Management bans sign-in and invalidates active application privileges through the profile status checks. An operator still needs to reassign classes and allocations, review future bookings and settle outstanding financial evidence before offboarding. Privacy deletion is a separate audited workflow. |
| Class management | Existing, incomplete scheduling handoff | Classes have a subject, optional tutor and individual active enrolments. Updating the class tutor or roster changes current class records. The calendar takes explicit tutor-learner allocations and snapshots participants into each occurrence. Existing scheduled occurrences must be reviewed separately when a tutor or learner changes. |
| Scheduling, attendance and approval | Existing, with incomplete handoff | The scheduling RPC validates the allocation windows and checks tutor and learner conflicts when a booking is created or moved. Recurrence and participant rows are written transactionally. Completion writes the actual duration and individual attendance, and tutor submission opens the admin approval workflow. Late unfinished sessions and bookings with unavailable tutors now link to the calendar. Submitted sessions link to the exact approval row. The calendar exposes recorded group participant attendance to review the evidence before approval. |
| Student invoices and receipts | Existing workflow, extended for group participants | `invoice_billable_sessions` supplies eligibility and approved minutes for each present or late learner. The existing invoice transaction reserves each learner and occurrence, uses that learner’s configured hourly rate, and validates it again on issue. A draft claim clears that learner’s unclaimed task. The register and existing receipt, reversal and void workflows still own financial status and audit history. |
| Tutor payroll | Existing workflow, extended for flat group compensation | Each approved group occurrence generates one line at the tutor’s configured per-occurrence rate. The existing weekly generation, lock, settlement and adjustment workflows apply. The Action centre and payroll integrity checks link administrators to tutor rate configuration when needed. |
| Communications | Existing, with a missing record-level handoff | Failed, exhausted and blocked deliveries link to their row. Retries and cancellations use the existing outbox RPCs and retain delivery history. |
| Progress, assessments, mastery, retention and assignments | Existing, with limited operational triage | The queue uses explicit due goals, latest submissions waiting for review and overdue retention activities. These are workflow states with dates. An overdue check means retention evidence is pending. Formal reassessment and mastery decisions stay with the existing learning policies and assessment workflow. Assignment distribution and marking stay in their existing modules. |

## Group operating boundary

The class roster and session participants represent two distinct records. The roster describes current membership. Attendance describes the people on a particular historical occurrence. The current group scheduler supports several participants and a recurring series. When membership or tutor changes, review affected future occurrences in the calendar. Cancel and recreate future occurrences when replacement is needed. Retain completed occurrences and their original attendance.

### Approved group billing policy

- Invoice each learner recorded as present or late for the full approved session at that learner's configured rate. Use the learner's existing billing account. Absent and excused learners do not incur a session charge.
- Pay the tutor once per approved group occurrence at the configured group-session rate. Handle founder compensation separately from tutor payroll for the session.

Configure the learner’s hourly rate under Learners & guardians and the tutor’s flat group-session rate under Tutors. A missing learner rate prevents that learner’s group charge. A missing tutor rate blocks payroll generation and lock for the affected week. Group invoices and payouts still use the existing administrator approval steps.

The forward migration preserves earlier session-wide group claims and routes those occurrences to review. Voiding an earlier claim through the existing workflow releases it. Existing issued invoices, locked payslips and payment history are preserved. Corrections continue through Finance.

Notice, cancellation and effective dates for changes to a recurring class remain operating decisions separate from the billing policy.

## Access and operations

The existing admin route guards, authenticated PostgREST reads, database policies, mutation RPCs and Edge Functions enforce access. The dashboard adds no service credentials, status table or write path. It exposes names and operational context without copying contact details, delivery payloads or private lesson notes. A required source error marks its workflow unavailable and preserves the available workflows. Pagination reads each source in stable order to avoid the single-response row cap.

Use `npx vite --config vite.app.config.ts` with the repository’s local Supabase configuration and an administrator fixture, then open `/dashboard/admin`. Apply `20261231193000_packet14r_group_finance.sql` before the updated portal and Edge Functions. The migration backfills learner IDs on existing claims without recreating invoices or payslips. Once participant claims exist, reverting to a session-only claim constraint would discard valid finance records. Use a forward correction for any financial rollback.
