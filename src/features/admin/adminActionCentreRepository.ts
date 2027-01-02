import { requireSupabase } from '../../lib/supabase/client';
import { logTechnicalError } from '../../lib/utils/errors';
import { southAfricanDateKey, southAfricanSessionInstant, startOfCalendarWeek } from '../../lib/utils/format';
import { formatZar } from './adminFinanceRepository';

export const actionAreas = {
  learners: 'Learners',
  staffing: 'Tutors and classes',
  sessions: 'Sessions and attendance',
  billing: 'Student billing',
  payroll: 'Tutor payroll',
  communications: 'Communications',
  academics: 'Academic follow-up',
} as const;

export type ActionArea = keyof typeof actionAreas;
export type OperationalAction = {
  id: string;
  context: string;
  reason: string;
  status: string;
  date: string | null;
  dateLabel: string;
  urgent: boolean;
  to: string;
  label: string;
};

type ActionQueue = { area: ActionArea; items: OperationalAction[] | null };
type Client = ReturnType<typeof requireSupabase>;

const pageSize = 200;
const idBatchSize = 100;
const admin = '/dashboard/admin';

async function readRows<T>(
  fetchPage: (from: number, to: number) => PromiseLike<{ data: T[] | null; error: unknown }>,
): Promise<T[]> {
  const rows: T[] = [];
  for (let from = 0; ; from += pageSize) {
    const { data, error } = await fetchPage(from, from + pageSize - 1);
    if (error) throw error;
    if (!data) throw new Error('The source did not return records.');
    rows.push(...data);
    if (data.length < pageSize) return rows;
  }
}

function link(route: string, params: Record<string, string>) {
  return `${admin}/${route}?${new URLSearchParams(params)}`;
}

function readLearners(client: Client) {
  return readRows((from, to) => client.from('students')
    .select('id, profile_id, status, created_at, grade, profiles!students_profile_id_fkey(full_name, auth_user_id, account_status)')
    .is('archived_at', null).in('status', ['pending', 'active'])
    .order('id').range(from, to));
}

function readTutors(client: Client) {
  return readRows((from, to) => client.from('tutors')
    .select('id, profile_id, status, approval_status, created_at, profiles!tutors_profile_id_fkey(full_name, auth_user_id, account_status), tutor_vetting_records(status, expires_at)')
    .in('status', ['pending', 'active', 'approved']).order('id').range(from, to));
}

function tutorAvailable(tutor: Awaited<ReturnType<typeof readTutors>>[number], now: number) {
  const vetting = tutor.tutor_vetting_records;
  return tutor.status === 'active' && tutor.approval_status === 'approved'
    && tutor.profiles?.account_status === 'active' && Boolean(tutor.profiles.auth_user_id)
    && vetting?.status === 'approved' && vetting.expires_at != null && Date.parse(vetting.expires_at) > now;
}

function readClasses(client: Client) {
  return readRows((from, to) => client.from('classes').select('id, name, tutor_id, subject_id, updated_at')
    .eq('status', 'active').order('id').range(from, to));
}

async function learnerActions(
  client: Client, learners: ReturnType<typeof readLearners>, tutors: ReturnType<typeof readTutors>,
  classes: ReturnType<typeof readClasses>, today: string, now: number,
): Promise<OperationalAction[]> {
  const [students, staff, groups, allocations, enrolments] = await Promise.all([
    learners, tutors, classes,
    readRows((from, to) => client.from('tutor_student_allocations').select('student_id, tutor_id, subject_id')
      .eq('status', 'active').or(`start_date.is.null,start_date.lte.${today}`)
      .or(`end_date.is.null,end_date.gte.${today}`).order('id').range(from, to)),
    readRows((from, to) => client.from('class_enrollments').select('student_id, class_id')
      .eq('status', 'active').order('id').range(from, to)),
  ]);
  const availableTutors = new Set(staff.filter((tutor) => tutorAvailable(tutor, now)).map((tutor) => tutor.id));
  const activeClasses = new Map(groups.map((group) => [group.id, group]));
  const classesByLearner = new Map<string, typeof groups>();
  for (const enrolment of enrolments) {
    const group = activeClasses.get(enrolment.class_id);
    if (!group) continue;
    const membership = classesByLearner.get(enrolment.student_id) ?? [];
    membership.push(group);
    classesByLearner.set(enrolment.student_id, membership);
  }
  const activeAllocations = allocations.filter((row) => availableTutors.has(row.tutor_id));
  const allocated = new Set(activeAllocations.map((row) => row.student_id));
  const subjectAllocations = new Set(activeAllocations.map((row) => `${row.student_id}:${row.tutor_id}:${row.subject_id}`));

  return students.flatMap((student): OperationalAction[] => {
    const profile = student.profiles;
    if (profile?.account_status === 'suspended') return [];
    const row = {
      id: `learner-${student.id}`,
      context: [profile?.full_name ?? 'Learner', student.grade].filter(Boolean).join(' · '),
      date: student.created_at, dateLabel: 'Registered', urgent: false,
    };
    if (!profile?.auth_user_id) return [{
      ...row, reason: 'Link or invite this learner’s sign-in account.', status: 'Account unlinked',
      to: link('users', { profile: student.profile_id }), label: 'Manage account',
    }];
    if (student.status === 'pending') return [{
      ...row, reason: 'Review the learner record and activate tutoring when registration is complete.',
      status: 'Pending activation', to: link('students', { student: student.id }), label: 'Review learner',
    }];
    const memberships = classesByLearner.get(student.id);
    if (memberships) {
      // Calendar group bookings use tutor-learner allocations even when a class roster exists.
      return memberships.flatMap((group): OperationalAction[] => {
        if (!group.tutor_id || !group.subject_id || !availableTutors.has(group.tutor_id)
          || subjectAllocations.has(`${student.id}:${group.tutor_id}:${group.subject_id}`)) return [];
        return [{
          ...row, id: `${row.id}-${group.id}`, context: `${row.context} / ${group.name}`,
          reason: 'Assign this learner to the class tutor for the class subject before booking a group session.',
          status: 'Class allocation required', to: link('allocations', { student: student.id, tutor: group.tutor_id, subject: group.subject_id }),
          label: 'Allocate class tutor',
        }];
      });
    }
    if (allocated.has(student.id)) return [];
    return [{
      ...row, reason: 'No current allocation to an available tutor.',
      status: 'Awaiting allocation', to: link('allocations', { student: student.id }), label: 'Allocate tutor',
    }];
  });
}

async function staffingActions(
  tutors: ReturnType<typeof readTutors>, classes: ReturnType<typeof readClasses>, now: number,
): Promise<OperationalAction[]> {
  const [staff, groups] = await Promise.all([tutors, classes]);
  const available = new Set(staff.filter((tutor) => tutorAvailable(tutor, now)).map((tutor) => tutor.id));
  const tutorActions = staff.flatMap((tutor): OperationalAction[] => {
    if (tutor.profiles?.account_status === 'suspended' || available.has(tutor.id) || tutor.approval_status === 'rejected') return [];
    const row = {
      id: `tutor-${tutor.id}`, context: tutor.profiles?.full_name ?? 'Tutor',
      date: tutor.created_at, dateLabel: 'Registered', urgent: false,
    };
    if (tutor.approval_status !== 'approved') return [{
      ...row, reason: 'Review the tutor application and record an approval decision.',
      status: 'Awaiting approval', to: link('tutors', { tutor: tutor.id }), label: 'Review tutor',
    }];
    if (!tutor.profiles?.auth_user_id) return [{
      ...row, reason: 'The approved tutor still needs a linked sign-in account.',
      status: 'Account unlinked', to: link('users', { profile: tutor.profile_id }), label: 'Manage account',
    }];
    const expires = tutor.tutor_vetting_records?.expires_at;
    return [{
      ...row, reason: 'Check the tutor’s roster status and current vetting before allocating learners.',
      status: 'Onboarding or vetting incomplete',
      date: expires ?? row.date, dateLabel: expires ? 'Vetting expires' : row.dateLabel,
      urgent: Boolean(expires && Date.parse(expires) <= now),
      to: link('tutors', { tutor: tutor.id }), label: 'Review tutor',
    }];
  });
  const classActions = groups.flatMap((group): OperationalAction[] => {
    const staffed = group.tutor_id != null && available.has(group.tutor_id);
    if (staffed && group.subject_id) return [];
    return [{
      id: `class-${group.id}`, context: group.name, date: group.updated_at, dateLabel: 'Updated', urgent: false,
      status: staffed ? 'Subject missing' : 'Tutor assignment required',
      reason: staffed ? 'Assign a subject to this active class.'
        : group.tutor_id ? 'The assigned tutor is unavailable. Review the tutor assignment.' : 'Assign a tutor to this active class.',
      to: link('classes', { class: group.id }), label: 'Manage class',
    }];
  });
  return [...tutorActions, ...classActions];
}

async function sessionActions(client: Client, tutors: ReturnType<typeof readTutors>, today: string, now: number): Promise<OperationalAction[]> {
  const [staff, sessions] = await Promise.all([
    tutors,
    readRows((from, to) => client.from('tutoring_calendar_sessions')
      .select('id, date, end_time, student_names, tutor_id, tutor_name, status, scheduling_status, submitted_at')
      .neq('scheduling_status', 'cancelled').in('status', ['draft', 'submitted'])
      .order('id').range(from, to)),
  ]);
  const available = new Set(staff.filter((tutor) => tutorAvailable(tutor, now)).map((tutor) => tutor.id));
  return sessions.flatMap((session): OperationalAction[] => {
    if (!session.id || !session.date) return [];
    const submitted = session.status === 'submitted';
    const completed = session.scheduling_status === 'completed';
    const ended = session.end_time != null && southAfricanSessionInstant(session.date, session.end_time) <= now;
    const tutorUnavailable = !completed && !ended && session.date >= today && session.tutor_id != null && !available.has(session.tutor_id);
    if (!submitted && !completed && !ended && !tutorUnavailable) return [];
    // Legacy individual session reports can be submitted without a calendar completion record.
    const awaitingApproval = submitted;
    return [{
      id: `session-${session.id}`,
      context: [session.student_names || 'Tutoring session', session.tutor_name].filter(Boolean).join(' · '),
      date: awaitingApproval ? session.submitted_at ?? session.date : session.date, dateLabel: awaitingApproval && session.submitted_at ? 'Submitted' : 'Session date',
      urgent: !completed,
      status: awaitingApproval ? 'Awaiting approval' : completed ? 'Awaiting tutor submission'
        : tutorUnavailable ? 'Assigned tutor unavailable' : 'Attendance incomplete',
      reason: awaitingApproval ? 'Review the submitted session before it becomes eligible for finance.'
        : completed ? 'Ask the tutor to submit the completed attendance record for approval.'
        : tutorUnavailable ? 'Review the booking after a change to the tutor’s account, status or vetting.'
        : 'The scheduled end time has passed. Check attendance or cancel the session if it did not take place.',
      to: awaitingApproval ? link('approvals', { session: session.id }) : link('schedule', { date: session.date, session: session.id }),
      label: awaitingApproval ? 'Review attendance' : 'Open session',
    }];
  });
}

async function billingActions(client: Client, learners: ReturnType<typeof readLearners>, today: string): Promise<OperationalAction[]> {
  const [invoices, sessions, students] = await Promise.all([
    readRows((from, to) => client.from('student_invoice_register').select('id, student_id, student_name, invoice_number, due_on, balance, status, updated_at')
      .in('status', ['draft', 'issued', 'partially_paid', 'overdue']).order('id').range(from, to)),
    readRows((from, to) => client.from('invoice_billable_sessions').select('id, student_id, date, subject, billing_status, class_id, configured_rate')
      .or('reserved_by.is.null,billing_status.eq.legacy_review').order('id').order('student_id').range(from, to)),
    learners,
  ]);
  const studentNames = new Map(students.map((student) => [student.id, student.profiles?.full_name]));
  const ids = new Set(sessions.flatMap((row) => row.id ? [row.id] : []));
  const sessionContext = new Map<string, string>();
  const idsToRead = [...ids];
  for (let offset = 0; offset < idsToRead.length; offset += idBatchSize) {
    const { data, error } = await client.from('tutoring_calendar_sessions').select('id, student_names')
      .in('id', idsToRead.slice(offset, offset + idBatchSize));
    if (error) throw error;
    if (!data) throw new Error('Session context did not load.');
    for (const row of data) {
      if (row.id) sessionContext.set(row.id, row.student_names ?? 'Tutoring session');
    }
  }
  const invoiceActions = invoices.flatMap((row): OperationalAction[] => {
    if (!row.id) return [];
    const draft = row.status === 'draft';
    const balance = row.balance ?? 0;
    if (!draft && balance <= 0) return [];
    const overdue = !draft && (row.status === 'overdue' || Boolean(row.due_on && row.due_on < today));
    return [{
      id: `invoice-${row.id}`, context: [row.student_name ?? 'Learner', row.invoice_number].filter(Boolean).join(' · '),
      date: draft ? row.updated_at : row.due_on, dateLabel: draft ? 'Updated' : 'Due', urgent: overdue,
      status: draft ? 'Draft invoice' : overdue ? 'Overdue invoice' : 'Outstanding invoice',
      reason: draft ? 'Review the draft and issue it when the charges are confirmed.' : `${formatZar(balance)} remains outstanding.`,
      to: link('invoices', draft ? { draft: row.id } : { invoice: row.id }), label: draft ? 'Review draft' : 'Open invoice',
    }];
  });
  const groupedExceptions = new Set<string>();
  return [...invoiceActions, ...sessions.flatMap((row): OperationalAction[] => {
    if (!row.id || !row.student_id || !row.date) return [];
    const context = sessionContext.get(row.id);
    if (!context) throw new Error('A billable session is missing its session context.');
    if (row.billing_status === 'legacy_review') {
      if (groupedExceptions.has(row.id)) return [];
      groupedExceptions.add(row.id);
      return [{
        id: `legacy-group-invoice-${row.id}`, context, date: row.date, dateLabel: 'Session date', urgent: true,
        status: 'Earlier group invoice requires review',
        reason: 'An earlier invoice claim covered this occurrence. Review its attendance and billing history before charging another learner.',
        to: link('schedule', { date: row.date, session: row.id }), label: 'Review group attendance',
      }];
    }
    if (row.configured_rate === 0) return [];
    const missingRate = row.billing_status === 'missing_rate';
    const missingProgramme = row.billing_status === 'missing_programme';
    if (missingRate || missingProgramme) {
      if (groupedExceptions.has(row.id)) return [];
      groupedExceptions.add(row.id);
    }
    const status = missingProgramme ? 'Group programme missing'
      : missingRate ? 'Group fee missing' : 'Approved, awaiting invoice';
    return [{
      id: `invoice-session-${row.id}-${row.student_id}`, context,
      date: row.date, dateLabel: 'Session date', urgent: missingRate || missingProgramme,
      status,
      reason: missingProgramme ? 'Link this approved group booking to its class before invoicing.'
        : missingRate ? 'Set a programme fee effective on the session date.'
          : 'Create a learner invoice for this approved session.',
      to: missingProgramme && row.date ? link('schedule', { date: row.date, session: row.id })
        : missingRate && row.class_id ? link('classes', { class: row.class_id, programme: 'pricing' })
          : link('invoices', { student: row.student_id }),
      label: missingProgramme ? 'Review group booking' : missingRate ? 'Set group fee' : 'Prepare invoice',
    }];
  })];
}

async function payrollActions(client: Client): Promise<OperationalAction[]> {
  const [rows, missingLines] = await Promise.all([
    readRows((from, to) => client.from('tutor_payroll_statements')
      .select('id, tutor_name, invoice_number, invoice_status, payable, payout_status, period_start, period_status')
      .in('invoice_status', ['draft', 'approved', 'issued']).order('id').range(from, to)),
    // Same approved-session and missing-line conditions as get_pay_period_integrity.
    readRows((from, to) => client.from('sessions')
      .select('id, date, tutor_id, session_type, tutors(group_session_rate, profiles!tutors_profile_id_fkey(full_name)), session_lines:invoice_lines(id)')
      .eq('status', 'approved').eq('session_lines.line_type', 'session').is('session_lines', null)
      .order('date').order('id').range(from, to)),
  ]);
  const missingByTutorWeek = new Map<string, { name: string; week: string; count: number; tutorId: string; groupRateMissing: boolean }>();
  for (const session of missingLines) {
    const week = startOfCalendarWeek(session.date);
    const key = `${session.tutor_id}-${week}`;
    const groupRateMissing = session.session_type === 'group' && session.tutors?.group_session_rate == null;
    const current = missingByTutorWeek.get(key);
    if (current) {
      current.count += 1;
      current.groupRateMissing ||= groupRateMissing;
    } else missingByTutorWeek.set(key, { name: session.tutors?.profiles?.full_name ?? 'Tutor', week, count: 1, tutorId: session.tutor_id, groupRateMissing });
  }
  const missingActions = Array.from(missingByTutorWeek, ([key, row]): OperationalAction => ({
    id: `payroll-missing-${key}`, context: row.name, date: row.week, dateLabel: 'Week of', urgent: row.groupRateMissing,
    reason: `${row.count} approved ${row.count === 1 ? 'session has' : 'sessions have'} no payroll statement line. ${row.groupRateMissing
      ? 'Set the tutor’s rate per group occurrence before generating this week’s payroll.'
      : 'Review the week’s integrity checks before generating payroll.'}`,
    status: row.groupRateMissing ? 'Group tutoring rate missing' : 'Payroll generation required',
    to: row.groupRateMissing ? link('tutors', { tutor: row.tutorId }) : link('payroll', { week: row.week }),
    label: row.groupRateMissing ? 'Set group tutoring rate' : 'Review payroll week',
  }));
  const statementActions = rows.flatMap((row): OperationalAction[] => {
    if (!row.id || !row.period_start || row.payout_status === 'paid') return [];
    const settle = row.payout_status === 'pending' || row.payout_status === 'overdue';
    const review = row.invoice_status === 'draft' || row.period_status === 'open';
    if (!settle && !row.payable && !review) return [];
    return [{
      id: `payroll-${row.id}`, context: [row.tutor_name ?? 'Tutor', row.invoice_number].filter(Boolean).join(' · '),
      date: row.period_start, dateLabel: 'Week of', urgent: settle,
      reason: settle ? 'Record settlement of the queued tutor payout.' : review ? 'Review the tutor’s statement and pay-period checks.'
        : 'The approved statement is ready to queue for payout.',
      status: settle ? 'Awaiting settlement' : review ? 'Payroll review' : 'Ready for payout',
      to: link('payroll', { week: row.period_start, statement: row.id }), label: 'Open payroll',
    }];
  });
  return [...missingActions, ...statementActions];
}

async function communicationActions(client: Client): Promise<OperationalAction[]> {
  type ActionMessageRow = {
    id: string;
    recipient_name: string | null;
    channel: string;
    status: string;
    trigger_event?: string | null;
    failure_category?: string | null;
    last_error?: string | null;
    failed_at: string | null;
    unknown_at?: string | null;
    updated_at: string | null;
  };
  type DeadOutboxRow = {
    id: string;
    event_key: string;
    last_error: string | null;
    updated_at: string;
  };
  const [messages, outboxFailures] = await Promise.all([
    readRows<ActionMessageRow>((from, to) => client.from('communication_messages')
      .select('id, recipient_name, channel, status, failed_at, updated_at, last_error, trigger_event, failure_category, unknown_at')
      .in('status', ['failed', 'dead_lettered', 'blocked', 'unknown'])
      .order('id')
      .range(from, to) as PromiseLike<{ data: ActionMessageRow[] | null; error: unknown }>),
    readRows<DeadOutboxRow>((from, to) => client.from('notification_outbox_events')
      .select('id, event_key, last_error, updated_at')
      .eq('status', 'dead_lettered')
      .order('id')
      .range(from, to) as PromiseLike<{ data: DeadOutboxRow[] | null; error: unknown }>),
  ]);

  const messageItems = messages.map((row): OperationalAction => {
    const channelLabel = row.channel === 'whatsapp' ? 'WhatsApp' : 'email';
    const triggerLabel = row.trigger_event && row.trigger_event !== 'manual'
      ? ` (${row.trigger_event.replace(/[._]/g, ' ')})`
      : '';
    const categoryLabel = row.failure_category
      ? ` Failure category: ${row.failure_category.replace(/_/g, ' ')}.`
      : '';
    const isUnknown = row.status === 'unknown';
    const isBlocked = row.status === 'blocked';
    const isExhausted = row.status === 'dead_lettered';
    return {
      id: `message-${row.id}`,
      context: row.recipient_name ?? 'Client communication',
      date: isUnknown ? (row.unknown_at ?? row.updated_at) : (row.failed_at ?? row.updated_at),
      dateLabel: isUnknown ? 'Outcome unknown since' : row.failed_at ? 'Failed' : 'Updated',
      urgent: isExhausted || isBlocked || isUnknown || row.status === 'failed',
      status: isUnknown
        ? 'Delivery outcome unknown'
        : isBlocked
          ? 'Delivery blocked'
          : isExhausted
            ? 'Retries exhausted'
            : 'Delivery failed',
      reason: isUnknown
        ? `The ${channelLabel} provider response${triggerLabel} was ambiguous or timed out. Verify delivery status before confirming a manual retry.${categoryLabel}`
        : isBlocked
          ? `The ${channelLabel} message${triggerLabel} was blocked by recipient preferences or permissions.${categoryLabel}`
          : `Review the ${channelLabel} delivery${triggerLabel} and retry once the underlying issue is resolved.${categoryLabel}`,
      to: link('communications', { message: row.id }),
      label: 'Review delivery',
    };
  });

  const outboxItems = outboxFailures.map((row): OperationalAction => ({
    id: `outbox-${row.id}`,
    context: 'In-app learner notification',
    date: row.updated_at,
    dateLabel: 'Updated',
    urgent: true,
    status: 'In-app notification failed',
    reason: `Notification event ${row.event_key.split(':')[0]?.replace(/_/g, ' ') || 'update'} exhausted retries (${row.last_error || 'worker_failed'}). Review and retry in Communications.`,
    to: link('communications', { tab: 'in-app', outbox: row.id }),
    label: 'Review outbox',
  }));

  return [...messageItems, ...outboxItems];
}

async function academicActions(
  client: Client, learners: ReturnType<typeof readLearners>, today: string,
): Promise<OperationalAction[]> {
  const [students, goals, submissions, retention] = await Promise.all([
    learners,
    readRows((from, to) => client.from('learning_goals').select('id, student_id, title, due_date')
      .eq('status', 'active').lte('due_date', today).order('id').range(from, to)),
    readRows((from, to) => client.from('assignment_submissions')
      .select('id, student_id, submitted_at, assignments!assignment_submissions_assignment_id_fkey(title)')
      .eq('status', 'submitted').or('is_latest.is.null,is_latest.eq.true').order('id').range(from, to)),
    readRows((from, to) => client.from('learning_retention_checks').select('id, student_id, due_at')
      .eq('status', 'due').lt('due_at', `${today}T00:00:00+02:00`).order('due_at').order('id').range(from, to)),
  ]);
  const active = new Map(students.filter((student) => student.status === 'active').map((student) => [student.id, student]));
  const goalActions = goals.flatMap((goal): OperationalAction[] => {
    const student = active.get(goal.student_id);
    if (!student) return [];
    return [{
      id: `goal-${goal.id}`, context: student.profiles?.full_name ?? 'Learner',
      date: goal.due_date, dateLabel: 'Due', urgent: false, status: 'Learning goal due for review',
      reason: `“${goal.title}” is still open. Review the available evidence with the tutor before updating the goal.`,
      to: link('reports', { student: goal.student_id }), label: 'Review progress',
    }];
  });
  const markingActions = submissions.flatMap((submission): OperationalAction[] => {
    const student = active.get(submission.student_id);
    if (!student) return [];
    return [{
      id: `submission-${submission.id}`, context: student.profiles?.full_name ?? 'Learner',
      date: submission.submitted_at, dateLabel: 'Submitted', urgent: false, status: 'Assignment needs review',
      reason: `Review the latest submission for ${submission.assignments?.title ?? 'this assignment'} before releasing results.`,
      to: link('results', { submission: submission.id }), label: 'Review submission',
    }];
  });
  const dueByLearner = new Map<string, { oldest: string; count: number }>();
  for (const check of retention) {
    const existing = dueByLearner.get(check.student_id);
    if (existing) existing.count += 1;
    else dueByLearner.set(check.student_id, { oldest: check.due_at, count: 1 });
  }
  const retentionActions = Array.from(dueByLearner).flatMap(([studentId, due]): OperationalAction[] => {
    const student = active.get(studentId);
    if (!student) return [];
    return [{
      id: `retention-${studentId}`, context: student.profiles?.full_name ?? 'Learner',
      date: due.oldest, dateLabel: 'First due', urgent: false, status: 'Retention evidence pending',
      reason: `${due.count} scheduled revision ${due.count === 1 ? 'check is' : 'checks are'} still due. Check in with the learner about completing the activity.`,
      to: link('reports', { student: studentId }), label: 'Review progress',
    }];
  });
  return [...goalActions, ...markingActions, ...retentionActions];
}

export async function loadAdminActionQueues(): Promise<ActionQueue[]> {
  const client = requireSupabase();
  const now = new Date();
  const today = southAfricanDateKey(now);
  const learners = readLearners(client);
  const tutors = readTutors(client);
  const classes = readClasses(client);
  const sources: Record<ActionArea, Promise<OperationalAction[]>> = {
    learners: learnerActions(client, learners, tutors, classes, today, now.getTime()),
    staffing: staffingActions(tutors, classes, now.getTime()),
    sessions: sessionActions(client, tutors, today, now.getTime()),
    billing: billingActions(client, learners, today),
    payroll: payrollActions(client),
    communications: communicationActions(client),
    academics: academicActions(client, learners, today),
  };
  const areas = Object.keys(sources) as ActionArea[];
  const result = await Promise.allSettled(areas.map((area) => sources[area]));
  return areas.map((area, index) => {
    const queue = result[index];
    if (queue.status === 'fulfilled') return { area, items: queue.value };
    logTechnicalError(`Admin action queue unavailable (${area})`, queue.reason);
    return { area, items: null };
  });
}
