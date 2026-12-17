-- Production readiness audit: composite indexes for hot finance, invoicing,
-- scheduling, payroll, and executive dashboard query paths.

create index if not exists idx_payments_status_due_date
  on public.payments (status, due_date);

create index if not exists idx_payments_billed_on
  on public.payments (billed_on);

create index if not exists idx_student_invoices_state_due_on
  on public.student_invoices (state, due_on);

create index if not exists idx_sessions_date_start_time
  on public.sessions (date, start_time);

create index if not exists idx_sessions_status_date
  on public.sessions (status, date);

create index if not exists idx_invoices_status_period_start
  on public.invoices (status, period_start desc);

create index if not exists idx_tutor_payments_tutor_status
  on public.tutor_payments (tutor_id, status);

create index if not exists idx_tutor_payments_status_recorded_on
  on public.tutor_payments (status, recorded_on);
