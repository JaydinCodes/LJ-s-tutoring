const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const root = path.resolve(__dirname, '..', '..');
const migration = fs.readFileSync(path.join(root, 'supabase/migrations/20261216410000_tutoring_scheduling_and_attendance.sql'), 'utf8');
const calendar = fs.readFileSync(path.join(root, 'src/features/scheduling/SchedulingCalendar.tsx'), 'utf8');
const worker = fs.readFileSync(path.join(root, 'supabase/functions/dispatch-communications/index.ts'), 'utf8');

test('scheduling supports individual, group and bounded recurring sessions', () => {
  assert.match(migration, /create table public\.tutoring_session_series/);
  assert.match(migration, /create table public\.session_participants/);
  assert.match(migration, /occurrence_count between 1 and 104/);
  assert.match(migration, /session_type.*group/s);
  assert.match(migration, /schedule_tutoring_sessions/);
  assert.match(migration, /hashtextextended\('schedule:'/);
});

test('availability and learner conflicts are checked transactionally', () => {
  assert.match(migration, /sessions_no_tutor_time_overlap/);
  assert.match(migration, /assert_session_students_available/);
  assert.match(migration, /is_tutor_session_available/);
  assert.match(migration, /schedule_conflict/);
  assert.match(migration, /overlapping_student_session/);
});

test('rescheduling, cancellation, completion and attendance have role-gated RPCs', () => {
  assert.match(migration, /reschedule_tutoring_session/);
  assert.match(migration, /cancel_tutoring_session/);
  assert.match(migration, /complete_tutoring_session/);
  assert.match(migration, /actual_duration_minutes = p_actual_minutes, duration_minutes = p_actual_minutes/);
  assert.match(migration, /session_participants/);
  assert.match(migration, /schedule_forbidden/);
});

test('approved evidence duration feeds invoicing and existing payroll generation', () => {
  assert.match(migration, /create or replace view public\.invoice_billable_sessions/);
  assert.match(migration, /coalesce\(s\.actual_duration_minutes, s\.duration_minutes\)/);
  assert.match(migration, /duration_minutes = p_actual_minutes/);
  assert.match(migration, /session approved_cannot_cancel|session_approved_cannot_cancel/);
});

test('upcoming session reminders are idempotent and dispatched through the communications worker', () => {
  assert.match(migration, /session-reminder\.email/);
  assert.match(migration, /enqueue_upcoming_session_reminders/);
  assert.match(migration, /20 hours/);
  assert.match(migration, /26 hours/);
  assert.match(migration, /session-reminder:' \|\| v_session\.id/);
  assert.match(worker, /enqueueSessionReminders/);
});

test('calendar exposes day, week and month views and SAST-labelled workflows', () => {
  assert.match(calendar, /'day', 'week', 'month'/);
  assert.match(calendar, /Africa\/Johannesburg/);
  assert.match(calendar, /New session/);
  assert.match(calendar, /Create series/);
  assert.match(calendar, /South African time/);
  assert.match(calendar, /Actual duration \(minutes\)/);
});
