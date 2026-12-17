import { Link } from 'react-router-dom';
import { StatusBadge } from '../../components/ui/StatusBadge';
import { financeDate, formatZar } from './adminFinanceRepository';
import type { AdminStudentDetailView } from './adminStudentDetailRepository';

const panel = 'rounded-xl border border-slate-200 bg-white p-4 shadow-sm dark:border-white/10 dark:bg-slate-900/75';
const th = 'px-3 py-2 text-left text-xs font-semibold uppercase tracking-wide text-slate-600 dark:text-slate-300';
const td = 'px-3 py-2.5 text-sm align-top';

export function StudentFinanceHistoryPanel({ detail }: { detail: AdminStudentDetailView }) {
  const { finance } = detail;

  return (
    <div className="space-y-4">
      <div className="grid gap-3 sm:grid-cols-4">
        <div className={panel}>
          <p className="text-xs font-semibold uppercase tracking-wide text-academy-muted">Total billed</p>
          <p className="mt-1 font-display text-2xl font-semibold text-academy-navy dark:text-white">{formatZar(finance.totalBilled)}</p>
        </div>
        <div className={panel}>
          <p className="text-xs font-semibold uppercase tracking-wide text-academy-muted">Total received</p>
          <p className="mt-1 font-display text-2xl font-semibold text-emerald-700 dark:text-emerald-300">{formatZar(finance.totalReceived)}</p>
        </div>
        <div className={panel}>
          <p className="text-xs font-semibold uppercase tracking-wide text-academy-muted">Outstanding</p>
          <p className="mt-1 font-display text-2xl font-semibold text-academy-navy dark:text-white">{formatZar(finance.outstandingBalance)}</p>
        </div>
        <div className={panel}>
          <p className="text-xs font-semibold uppercase tracking-wide text-academy-muted">Overdue</p>
          <p className={`mt-1 font-display text-2xl font-semibold ${finance.overdueBalance > 0 ? 'text-red-700 dark:text-red-300' : 'text-academy-navy dark:text-white'}`}>
            {formatZar(finance.overdueBalance)}
          </p>
        </div>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-2">
        <h3 className="text-sm font-semibold text-academy-navy dark:text-white">Invoices ({finance.invoices.length})</h3>
        <div className="flex flex-wrap gap-2">
          <Link to="/dashboard/admin/invoices" className="text-xs font-semibold text-academy-aegean hover:underline dark:text-academy-gold">
            Open invoicing &rarr;
          </Link>
          <Link to="/dashboard/admin/payments?view=billing" className="text-xs font-semibold text-academy-aegean hover:underline dark:text-academy-gold">
            Open finance ledger &rarr;
          </Link>
        </div>
      </div>

      {finance.invoices.length > 0 ? (
        <div className="overflow-x-auto rounded-lg border border-slate-200 dark:border-white/10">
          <table className="min-w-full divide-y divide-slate-200 dark:divide-white/10">
            <thead className="bg-slate-50 dark:bg-white/5">
              <tr>
                <th className={th}>Invoice</th>
                <th className={th}>Issued</th>
                <th className={th}>Due</th>
                <th className={th}>Total</th>
                <th className={th}>Balance</th>
                <th className={th}>Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200 dark:divide-white/10">
              {finance.invoices.map((invoice) => (
                <tr key={invoice.id}>
                  <td className={`${td} font-medium text-academy-navy dark:text-white`}>{invoice.invoice_number || 'Draft'}</td>
                  <td className={`${td} text-academy-muted`}>{invoice.issued_on ? financeDate(invoice.issued_on) : 'Not issued'}</td>
                  <td className={`${td} text-academy-muted`}>{financeDate(invoice.due_on)}</td>
                  <td className={`${td} tabular-nums`}>{formatZar(invoice.total)}</td>
                  <td className={`${td} tabular-nums`}>{formatZar(invoice.balance)}</td>
                  <td className={td}><StatusBadge value={invoice.status} /></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : (
        <p className="rounded-lg border border-dashed border-slate-300 px-4 py-3 text-sm text-academy-muted dark:border-white/15">
          No invoices generated for this student yet.
        </p>
      )}

      <div>
        <h3 className="mb-2 text-sm font-semibold text-academy-navy dark:text-white">Billing charges ({finance.charges.length})</h3>
        {finance.charges.length > 0 ? (
          <div className="overflow-x-auto rounded-lg border border-slate-200 dark:border-white/10">
            <table className="min-w-full divide-y divide-slate-200 dark:divide-white/10">
              <thead className="bg-slate-50 dark:bg-white/5">
                <tr>
                  <th className={th}>Description</th>
                  <th className={th}>Billed</th>
                  <th className={th}>Due</th>
                  <th className={th}>Amount</th>
                  <th className={th}>Received</th>
                  <th className={th}>Balance</th>
                  <th className={th}>Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200 dark:divide-white/10">
                {finance.charges.map((charge) => (
                  <tr key={charge.id}>
                    <td className={`${td} font-medium text-academy-navy dark:text-white`}>
                      {charge.payment_type}
                      {charge.notes ? <p className="text-xs font-normal text-academy-muted">{charge.notes}</p> : null}
                    </td>
                    <td className={`${td} text-academy-muted`}>{financeDate(charge.billed_on)}</td>
                    <td className={`${td} text-academy-muted`}>{charge.due_date ? financeDate(charge.due_date) : '—'}</td>
                    <td className={`${td} tabular-nums`}>{formatZar(charge.amount)}</td>
                    <td className={`${td} tabular-nums text-emerald-700 dark:text-emerald-300`}>{formatZar(charge.received)}</td>
                    <td className={`${td} tabular-nums`}>{formatZar(charge.balance)}</td>
                    <td className={td}><StatusBadge value={charge.status} /></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <p className="rounded-lg border border-dashed border-slate-300 px-4 py-3 text-sm text-academy-muted dark:border-white/15">
            No student billing charges recorded yet.
          </p>
        )}
      </div>
    </div>
  );
}

export function StudentAttendanceAcademicPanel({ detail }: { detail: AdminStudentDetailView }) {
  const { attendance, sessions, submissions } = detail;
  const gradedSubmissions = submissions.filter((s) => s.marks_awarded != null);
  const averageMark = gradedSubmissions.length
    ? Math.round((gradedSubmissions.reduce((sum, s) => sum + Number(s.marks_awarded ?? 0), 0) / gradedSubmissions.length) * 10) / 10
    : null;

  return (
    <div className="space-y-5">
      <div className="grid gap-3 sm:grid-cols-4">
        <div className={panel}>
          <p className="text-xs font-semibold uppercase tracking-wide text-academy-muted">Attendance rate</p>
          <p className="mt-1 font-display text-2xl font-semibold text-academy-navy dark:text-white">
            {attendance.attendanceRate != null ? `${attendance.attendanceRate}%` : '—'}
          </p>
          <p className="mt-0.5 text-xs text-academy-muted">
            {attendance.presentCount} present · {attendance.lateCount} late · {attendance.absentCount + attendance.excusedCount} missed
          </p>
        </div>
        <div className={panel}>
          <p className="text-xs font-semibold uppercase tracking-wide text-academy-muted">Approved hours</p>
          <p className="mt-1 font-display text-2xl font-semibold text-academy-navy dark:text-white">{attendance.approvedHours.toFixed(1)} h</p>
          <p className="mt-0.5 text-xs text-academy-muted">{attendance.totalApproved} approved sessions</p>
        </div>
        <div className={panel}>
          <p className="text-xs font-semibold uppercase tracking-wide text-academy-muted">Submissions</p>
          <p className="mt-1 font-display text-2xl font-semibold text-academy-navy dark:text-white">{submissions.length}</p>
          <p className="mt-0.5 text-xs text-academy-muted">{gradedSubmissions.length} marked</p>
        </div>
        <div className={panel}>
          <p className="text-xs font-semibold uppercase tracking-wide text-academy-muted">Average mark</p>
          <p className="mt-1 font-display text-2xl font-semibold text-academy-navy dark:text-white">
            {averageMark != null ? `${averageMark}%` : '—'}
          </p>
          <Link to="/dashboard/admin/results" className="mt-0.5 inline-block text-xs font-semibold text-academy-aegean hover:underline dark:text-academy-gold">
            Open markbook &rarr;
          </Link>
        </div>
      </div>

      <div>
        <h3 className="mb-2 text-sm font-semibold text-academy-navy dark:text-white">Attendance &amp; tutoring sessions ({sessions.length})</h3>
        {sessions.length > 0 ? (
          <div className="overflow-x-auto rounded-lg border border-slate-200 dark:border-white/10">
            <table className="min-w-full divide-y divide-slate-200 dark:divide-white/10">
              <thead className="bg-slate-50 dark:bg-white/5">
                <tr>
                  <th className={th}>Date</th>
                  <th className={th}>Subject &amp; tutor</th>
                  <th className={th}>Duration</th>
                  <th className={th}>Attendance</th>
                  <th className={th}>Status</th>
                  <th className={th}>Topics</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200 dark:divide-white/10">
                {sessions.map((session) => (
                  <tr key={session.id}>
                    <td className={`${td} whitespace-nowrap text-academy-navy dark:text-white`}>
                      {financeDate(session.date)}
                      <p className="text-xs text-academy-muted">{session.start_time.slice(0, 5)}–{session.end_time.slice(0, 5)}</p>
                    </td>
                    <td className={td}>
                      <span className="font-medium text-academy-navy dark:text-white">{session.subject_name}</span>
                      <p className="text-xs text-academy-muted">{session.tutor_name}</p>
                    </td>
                    <td className={`${td} tabular-nums text-academy-muted`}>{session.duration_minutes} min</td>
                    <td className={td}><StatusBadge value={session.attendance_status || 'present'} /></td>
                    <td className={td}><StatusBadge value={session.status} /></td>
                    <td className={`${td} max-w-xs text-xs text-academy-muted`}>{session.topics_covered || '—'}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <p className="rounded-lg border border-dashed border-slate-300 px-4 py-3 text-sm text-academy-muted dark:border-white/15">
            No tutoring sessions logged for this student yet.
          </p>
        )}
      </div>

      <div>
        <h3 className="mb-2 text-sm font-semibold text-academy-navy dark:text-white">Academic submissions ({submissions.length})</h3>
        {submissions.length > 0 ? (
          <div className="overflow-x-auto rounded-lg border border-slate-200 dark:border-white/10">
            <table className="min-w-full divide-y divide-slate-200 dark:divide-white/10">
              <thead className="bg-slate-50 dark:bg-white/5">
                <tr>
                  <th className={th}>Assignment</th>
                  <th className={th}>Subject</th>
                  <th className={th}>Status</th>
                  <th className={th}>Mark</th>
                  <th className={th}>Submitted</th>
                  <th className={th}>File</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200 dark:divide-white/10">
                {submissions.map((submission) => (
                  <tr key={submission.id}>
                    <td className={`${td} font-medium text-academy-navy dark:text-white`}>
                      {submission.assignment_title}
                      {submission.feedback ? <p className="text-xs font-normal text-academy-muted">{submission.feedback}</p> : null}
                    </td>
                    <td className={`${td} text-academy-muted`}>{submission.subject_name}</td>
                    <td className={td}><StatusBadge value={submission.status} /></td>
                    <td className={`${td} tabular-nums font-medium`}>{submission.marks_awarded ?? '—'}</td>
                    <td className={`${td} text-academy-muted`}>
                      {submission.submitted_at ? new Date(submission.submitted_at).toLocaleDateString('en-ZA') : '—'}
                    </td>
                    <td className={td}>
                      {submission.file_url ? (
                        <a href={submission.file_url} target="_blank" rel="noreferrer" className="text-xs font-semibold text-academy-aegean hover:underline dark:text-academy-gold">
                          Open file
                        </a>
                      ) : (
                        <span className="text-xs text-academy-muted">—</span>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <p className="rounded-lg border border-dashed border-slate-300 px-4 py-3 text-sm text-academy-muted dark:border-white/15">
            No academic submissions recorded for this student yet.
          </p>
        )}
      </div>
    </div>
  );
}
