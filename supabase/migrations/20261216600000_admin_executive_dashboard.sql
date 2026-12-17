-- Packet 08: Executive Admin Dashboard & Global Search
-- Consolidates Packets 01-07 into two fast, admin-only, database-aggregated RPCs:
--   1) public.get_admin_executive_dashboard(p_from date, p_to date)
--   2) public.admin_global_search(p_query text, p_limit integer)

begin;

create or replace function public.get_admin_executive_dashboard(
  p_from date default null,
  p_to date default null
)
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_today date := (now() at time zone 'Africa/Johannesburg')::date;
  v_from date := coalesce(p_from, date_trunc('month', v_today)::date);
  v_to date := coalesce(p_to, v_today);
  v_chart_from date;
  v_finance jsonb;
  v_enrolment jsonb;
  v_schedule jsonb;
  v_attention jsonb;
  v_academics jsonb;
  v_activity jsonb;
begin
  if not public.is_platform_admin() then
    raise exception 'admin_required' using errcode = '42501';
  end if;
  if v_to < v_from then
    raise exception 'invalid_date_range' using errcode = '22023';
  end if;

  -- Ensure trend charts always have at least 6 monthly buckets ending at v_to.
  v_chart_from := least(
    date_trunc('month', v_from)::date,
    (date_trunc('month', v_to) - interval '5 months')::date
  );

  -- 1) Finance (Packet 01 & 02): exact period totals + monthly chart series
  with period_report as (
    select
      coalesce(sum(r.revenue), 0)::numeric(12,2) as revenue,
      coalesce(sum(r.payroll), 0)::numeric(12,2) as payouts,
      coalesce(sum(r.operating_expenses), 0)::numeric(12,2) as direct_expenses,
      coalesce(sum(r.expenses), 0)::numeric(12,2) as total_expenses,
      coalesce(sum(r.profit), 0)::numeric(12,2) as profit
    from public.finance_monthly_report(v_from, v_to) r
  ),
  period_billed as (
    select coalesce(sum(p.amount), 0)::numeric(12,2) as billed
    from public.payments p
    where p.status <> 'voided'::public.payment_status
      and p.billed_on between v_from and v_to
  ),
  current_receivables as (
    select
      coalesce(sum(c.balance) filter (where c.status <> 'voided' and c.balance > 0), 0)::numeric(12,2) as outstanding_balance,
      coalesce(sum(c.balance) filter (where c.status = 'overdue'), 0)::numeric(12,2) as overdue_balance,
      count(*) filter (where c.status = 'overdue')::integer as overdue_count
    from public.finance_charges c
  ),
  monthly_billed as (
    select
      date_trunc('month', p.billed_on)::date as month_start,
      coalesce(sum(p.amount), 0)::numeric(12,2) as billed
    from public.payments p
    where p.status <> 'voided'::public.payment_status
      and p.billed_on between v_chart_from and v_to
    group by 1
  ),
  monthly as (
    select coalesce(
      jsonb_agg(
        jsonb_build_object(
          'month_key', to_char(r.month, 'YYYY-MM'),
          'label', to_char(r.month, 'Mon YY'),
          'revenue', round(r.revenue, 2),
          'expenses', round(r.expenses, 2),
          'payouts', round(r.payroll, 2),
          'operating_expenses', round(r.operating_expenses, 2),
          'profit', round(r.profit, 2),
          'billed', round(coalesce(mb.billed, 0), 2)
        ) order by r.month asc
      ),
      '[]'::jsonb
    ) as series
    from public.finance_monthly_report(v_chart_from, v_to) r
    left join monthly_billed mb on mb.month_start = r.month
  )
  select jsonb_build_object(
    'revenue', pr.revenue,
    'expenses', pr.total_expenses,
    'payouts', pr.payouts,
    'operating_expenses', pr.direct_expenses,
    'profit', pr.profit,
    'billed', pb.billed,
    'outstanding_balance', cr.outstanding_balance,
    'overdue_balance', cr.overdue_balance,
    'overdue_count', cr.overdue_count,
    'profit_margin', case when pr.revenue > 0 then round((pr.profit / pr.revenue) * 100, 1) else null end,
    'monthly_series', m.series
  )
  into v_finance
  from period_report pr, period_billed pb, current_receivables cr, monthly m;

  -- 2) Enrolment & roster stats (Packets 04 & 05)
  with student_counts as (
    select
      count(*) filter (where archived_at is null and status = 'active'::public.record_status)::integer as active_students,
      count(*) filter (where archived_at is null and status = 'pending'::public.record_status)::integer as pending_students,
      count(*) filter (where archived_at is not null)::integer as archived_students,
      count(*) filter (where archived_at is null)::integer as total_students,
      count(*) filter (where archived_at is null and created_at::date between v_from and v_to)::integer as new_students_in_period
    from public.students
  ),
  tutor_counts as (
    select
      count(*) filter (where status = 'active'::public.record_status)::integer as active_tutors,
      count(*) filter (where status = 'pending'::public.record_status or coalesce(approval_status, '') in ('pending', 'under_review'))::integer as pending_tutors,
      count(*) filter (where approval_status = 'approved')::integer as approved_tutors,
      count(*)::integer as total_tutors
    from public.tutors
  ),
  guardian_counts as (
    select count(*) filter (where archived_at is null and status = 'active'::public.record_status)::integer as active_guardians
    from public.guardians
  ),
  alloc_counts as (
    select count(*) filter (where status = 'active'::public.record_status)::integer as active_allocations
    from public.tutor_student_allocations
  ),
  grades as (
    select coalesce(
      jsonb_agg(
        jsonb_build_object('grade', g.grade_label, 'count', g.cnt)
        order by g.cnt desc, g.grade_label asc
      ),
      '[]'::jsonb
    ) as breakdown
    from (
      select coalesce(nullif(btrim(grade), ''), 'Unassigned') as grade_label, count(*)::integer as cnt
      from public.students
      where archived_at is null and status <> 'inactive'::public.record_status
      group by 1
    ) g
  )
  select jsonb_build_object(
    'active_students', sc.active_students,
    'pending_students', sc.pending_students,
    'archived_students', sc.archived_students,
    'total_students', sc.total_students,
    'new_students_in_period', sc.new_students_in_period,
    'active_tutors', tc.active_tutors,
    'pending_tutors', tc.pending_tutors,
    'approved_tutors', tc.approved_tutors,
    'total_tutors', tc.total_tutors,
    'active_guardians', gc.active_guardians,
    'active_allocations', ac.active_allocations,
    'grade_breakdown', gr.breakdown
  )
  into v_enrolment
  from student_counts sc, tutor_counts tc, guardian_counts gc, alloc_counts ac, grades gr;

  -- 3) Schedule & attendance (Packet 06)
  with sched_stats as (
    select
      count(*) filter (where date = v_today and coalesce(scheduling_status, 'scheduled') <> 'cancelled')::integer as today_count,
      count(*) filter (where date > v_today and date <= v_today + 7 and coalesce(scheduling_status, 'scheduled') <> 'cancelled')::integer as upcoming_count,
      count(*) filter (where status = 'submitted'::public.session_status)::integer as pending_approvals_count,
      round(
        coalesce(
          sum(duration_minutes) filter (
            where date between v_from and v_to
              and status = 'approved'::public.session_status
              and coalesce(attendance_status, 'present') in ('present', 'late')
          ),
          0
        ) / 60.0,
        1
      ) as completed_hours_in_period,
      count(*) filter (where date between v_from and v_to and status = 'approved'::public.session_status)::integer as approved_in_period,
      count(*) filter (
        where date between v_from and v_to
          and status = 'approved'::public.session_status
          and coalesce(attendance_status, 'present') in ('present', 'late')
      )::integer as attended_in_period
    from public.sessions
  ),
  today_list as (
    select coalesce(
      jsonb_agg(
        jsonb_build_object(
          'id', s.id,
          'date', s.date,
          'start_time', s.start_time,
          'end_time', s.end_time,
          'duration_minutes', s.duration_minutes,
          'student_name', coalesce(s.student_names, 'Learner'),
          'tutor_name', coalesce(s.tutor_name, 'Tutor'),
          'mode', coalesce(s.mode, 'online'),
          'status', s.status::text,
          'scheduling_status', coalesce(s.scheduling_status, 'scheduled'),
          'attendance_status', s.attendance_status,
          'topics_covered', s.topics_covered
        ) order by s.start_time asc, s.id
      ),
      '[]'::jsonb
    ) as items
    from (
      select *
      from public.tutoring_calendar_sessions
      where date = v_today
        and coalesce(scheduling_status, 'scheduled') <> 'cancelled'
      order by start_time asc, id
      limit 8
    ) s
  ),
  upcoming_list as (
    select coalesce(
      jsonb_agg(
        jsonb_build_object(
          'id', s.id,
          'date', s.date,
          'start_time', s.start_time,
          'end_time', s.end_time,
          'duration_minutes', s.duration_minutes,
          'student_name', coalesce(s.student_names, 'Learner'),
          'tutor_name', coalesce(s.tutor_name, 'Tutor'),
          'mode', coalesce(s.mode, 'online'),
          'status', s.status::text,
          'scheduling_status', coalesce(s.scheduling_status, 'scheduled'),
          'attendance_status', s.attendance_status,
          'topics_covered', s.topics_covered
        ) order by s.date asc, s.start_time asc, s.id
      ),
      '[]'::jsonb
    ) as items
    from (
      select *
      from public.tutoring_calendar_sessions
      where date > v_today
        and date <= v_today + 7
        and coalesce(scheduling_status, 'scheduled') <> 'cancelled'
      order by date asc, start_time asc, id
      limit 8
    ) s
  )
  select jsonb_build_object(
    'today_count', ss.today_count,
    'upcoming_count', ss.upcoming_count,
    'pending_approvals_count', ss.pending_approvals_count,
    'completed_hours_in_period', ss.completed_hours_in_period,
    'attendance_rate_in_period', case
      when ss.approved_in_period > 0 then round((ss.attended_in_period::numeric / ss.approved_in_period::numeric) * 100, 1)
      else null
    end,
    'today_sessions', tl.items,
    'upcoming_sessions', ul.items
  )
  into v_schedule
  from sched_stats ss, today_list tl, upcoming_list ul;

  -- 4) Overdue invoices, pending payroll approvals & actionable notifications (Packets 02, 03, 04, 06, 07)
  with overdue_inv as (
    select
      coalesce(
        jsonb_agg(
          jsonb_build_object(
            'id', i.id,
            'invoice_number', coalesce(i.invoice_number, 'Draft'),
            'student_name', coalesce(i.student_name, 'Learner'),
            'due_on', i.due_on,
            'balance', round(coalesce(i.balance, 0), 2),
            'total', round(coalesce(i.total, 0), 2),
            'status', i.status
          ) order by i.due_on asc, i.id
        ),
        '[]'::jsonb
      ) as items,
      count(*)::integer as cnt,
      coalesce(sum(i.balance), 0)::numeric(12,2) as total_overdue
    from (
      select *
      from public.student_invoice_register
      where status = 'overdue'
      order by due_on asc, id
      limit 6
    ) i
  ),
  overdue_inv_totals as (
    select count(*)::integer as total_cnt, coalesce(sum(balance), 0)::numeric(12,2) as total_amt
    from public.student_invoice_register
    where status = 'overdue'
  ),
  pending_pay as (
    select
      coalesce(
        jsonb_agg(
          jsonb_build_object(
            'id', p.id,
            'invoice_number', coalesce(p.invoice_number, 'Draft'),
            'tutor_name', coalesce(p.tutor_name, 'Tutor'),
            'period_start', p.period_start,
            'period_end', p.period_end,
            'amount', round(coalesce(p.total_amount, 0), 2),
            'status', coalesce(p.invoice_status, 'draft'),
            'payout_status', p.payout_status
          ) order by p.period_end desc, p.id
        ),
        '[]'::jsonb
      ) as items
    from (
      select *
      from public.tutor_payroll_statements
      where coalesce(invoice_status, 'draft') in ('draft', 'approved')
        and coalesce(payout_status, 'pending') <> 'paid'
      order by period_end desc, id
      limit 6
    ) p
  ),
  pending_pay_totals as (
    select
      count(*)::integer as cnt,
      coalesce(sum(total_amount), 0)::numeric(12,2) as total_amt
    from public.tutor_payroll_statements
    where coalesce(invoice_status, 'draft') in ('draft', 'approved')
      and coalesce(payout_status, 'pending') <> 'paid'
  ),
  ops_counts as (
    select
      (select count(*)::integer from public.assignment_submissions where coalesce(is_latest, true) = true and (status = 'submitted'::public.submission_status or marks_awarded is null)) as pending_submissions_count,
      (select count(*)::integer from public.tutors where status = 'pending'::public.record_status or coalesce(approval_status, '') in ('pending', 'under_review')) as pending_tutors_count,
      (select count(*)::integer from public.sessions where status = 'submitted'::public.session_status) as pending_sessions_count,
      (select count(*)::integer from public.communication_messages where status in ('failed', 'dead_lettered')) as failed_comms_count,
      (select count(*)::integer from public.privacy_requests where status::text = 'pending') as open_privacy_requests_count
  ),
  notif_rows as (
    select * from (
      select
        1 as sort_ord,
        'overdue-invoices' as id,
        'high' as severity,
        'Overdue student invoices' as title,
        oit.total_cnt || ' overdue invoice' || case when oit.total_cnt = 1 then '' else 's' end || ' totalling R ' || to_char(oit.total_amt, 'FM999,999,990.00') as detail,
        oit.total_cnt as count,
        '/dashboard/admin/invoices' as to_path,
        'Review invoices' as action_label
      from overdue_inv_totals oit
      where oit.total_cnt > 0

      union all

      select
        2,
        'pending-payroll',
        'high',
        'Payroll statements awaiting approval or settlement',
        ppt.cnt || ' tutor statement' || case when ppt.cnt = 1 then '' else 's' end || ' totalling R ' || to_char(ppt.total_amt, 'FM999,999,990.00'),
        ppt.cnt,
        '/dashboard/admin/payroll',
        'Open payroll'
      from pending_pay_totals ppt
      where ppt.cnt > 0

      union all

      select
        3,
        'pending-sessions',
        'medium',
        'Submitted sessions awaiting approval',
        oc.pending_sessions_count || ' session log' || case when oc.pending_sessions_count = 1 then '' else 's' end || ' ready for billing & payroll approval',
        oc.pending_sessions_count,
        '/dashboard/admin/approvals',
        'Approve sessions'
      from ops_counts oc
      where oc.pending_sessions_count > 0

      union all

      select
        4,
        'pending-grading',
        'medium',
        'Submissions awaiting marking',
        oc.pending_submissions_count || ' learner submission' || case when oc.pending_submissions_count = 1 then '' else 's' end || ' waiting for marks or feedback',
        oc.pending_submissions_count,
        '/dashboard/admin/results',
        'Open markbook'
      from ops_counts oc
      where oc.pending_submissions_count > 0

      union all

      select
        5,
        'failed-comms',
        'high',
        'Failed client communications',
        oc.failed_comms_count || ' message' || case when oc.failed_comms_count = 1 then '' else 's' end || ' need retry or contact update',
        oc.failed_comms_count,
        '/dashboard/admin/communications',
        'Check delivery'
      from ops_counts oc
      where oc.failed_comms_count > 0

      union all

      select
        6,
        'pending-tutors',
        'medium',
        'Tutor applications pending review',
        oc.pending_tutors_count || ' tutor profile' || case when oc.pending_tutors_count = 1 then '' else 's' end || ' awaiting onboarding review',
        oc.pending_tutors_count,
        '/dashboard/admin/tutors',
        'Review tutors'
      from ops_counts oc
      where oc.pending_tutors_count > 0

      union all

      select
        7,
        'privacy-requests',
        'high',
        'Open POPIA privacy requests',
        oc.open_privacy_requests_count || ' data request' || case when oc.open_privacy_requests_count = 1 then '' else 's' end || ' require compliance action',
        oc.open_privacy_requests_count,
        '/dashboard/admin/privacy-requests',
        'Review requests'
      from ops_counts oc
      where oc.open_privacy_requests_count > 0
    ) n
    order by n.sort_ord asc
  )
  select jsonb_build_object(
    'overdue_invoices', oi.items,
    'overdue_invoices_count', oit.total_cnt,
    'overdue_invoices_total', oit.total_amt,
    'pending_payroll', pp.items,
    'pending_payroll_count', ppt.cnt,
    'pending_payroll_total', ppt.total_amt,
    'pending_submissions_count', oc.pending_submissions_count,
    'pending_tutors_count', oc.pending_tutors_count,
    'pending_sessions_count', oc.pending_sessions_count,
    'failed_comms_count', oc.failed_comms_count,
    'open_privacy_requests_count', oc.open_privacy_requests_count,
    'notifications', coalesce(
      (
        select jsonb_agg(
          jsonb_build_object(
            'id', nr.id,
            'severity', nr.severity,
            'title', nr.title,
            'detail', nr.detail,
            'count', nr.count,
            'to', nr.to_path,
            'action_label', nr.action_label
          ) order by nr.sort_ord asc
        )
        from notif_rows nr
      ),
      '[]'::jsonb
    )
  )
  into v_attention
  from overdue_inv oi, overdue_inv_totals oit, pending_pay pp, pending_pay_totals ppt, ops_counts oc;

  -- 5) Academic performance summary (Packet 07)
  with latest_mark_per_student as (
    select distinct on (sub.student_id)
      sub.student_id,
      sub.marks_awarded
    from public.assignment_submissions sub
    where coalesce(sub.is_latest, true) = true
      and sub.marks_awarded is not null
      and coalesce(sub.marks_released, false) = true
    order by sub.student_id, coalesce(sub.released_at, sub.submitted_at) desc, sub.id desc
  ),
  health as (
    select
      count(*) filter (where lm.marks_awarded >= 65)::integer as on_track,
      count(*) filter (where lm.marks_awarded is null or (lm.marks_awarded >= 50 and lm.marks_awarded < 65))::integer as watch,
      count(*) filter (where lm.marks_awarded < 50)::integer as at_risk
    from public.students s
    left join latest_mark_per_student lm on lm.student_id = s.id
    where s.archived_at is null and s.status = 'active'::public.record_status
  ),
  period_marks as (
    select
      round(avg(sub.marks_awarded), 1) as average_mark,
      count(*)::integer as released_results_count
    from public.assignment_submissions sub
    where coalesce(sub.is_latest, true) = true
      and sub.marks_awarded is not null
      and coalesce(sub.marks_released, false) = true
      and coalesce(sub.released_at, sub.submitted_at)::date between v_from and v_to
  ),
  subject_avgs as (
    select coalesce(
      jsonb_agg(
        jsonb_build_object(
          'subject_name', sa.subject_name,
          'average_mark', sa.avg_mark,
          'count', sa.cnt
        ) order by sa.cnt desc, sa.avg_mark desc
      ),
      '[]'::jsonb
    ) as items
    from (
      select
        coalesce(subj.name, 'General') as subject_name,
        round(avg(sub.marks_awarded), 1) as avg_mark,
        count(*)::integer as cnt
      from public.assignment_submissions sub
      join public.assignments a on a.id = sub.assignment_id
      left join public.subjects subj on subj.id = a.subject_id
      where coalesce(sub.is_latest, true) = true
        and sub.marks_awarded is not null
        and coalesce(sub.marks_released, false) = true
      group by 1
      order by count(*) desc, avg(sub.marks_awarded) desc
      limit 6
    ) sa
  ),
  extra_acad as (
    select
      (select count(*)::integer from public.student_progress_reports where status = 'published' and created_at::date between v_from and v_to) as published_reports_count,
      (select count(*)::integer from public.learning_goals where status = 'active'::public.learning_goal_status) as active_goals_count,
      (select count(*)::integer from public.learning_goals where status = 'completed'::public.learning_goal_status) as completed_goals_count,
      (select count(*)::integer from public.assignment_submissions where coalesce(is_latest, true) = true and (status = 'submitted'::public.submission_status or marks_awarded is null)) as pending_grading_count
  )
  select jsonb_build_object(
    'average_mark', pm.average_mark,
    'released_results_count', pm.released_results_count,
    'pending_grading_count', ea.pending_grading_count,
    'published_reports_count', ea.published_reports_count,
    'active_goals_count', ea.active_goals_count,
    'completed_goals_count', ea.completed_goals_count,
    'learner_health', jsonb_build_object(
      'on_track', h.on_track,
      'watch', h.watch,
      'at_risk', h.at_risk
    ),
    'subject_averages', sa.items
  )
  into v_academics
  from health h, period_marks pm, subject_avgs sa, extra_acad ea;

  -- 6) Recent activity feed from audit_log (bounded to 10 most recent events)
  select coalesce(
    jsonb_agg(
      jsonb_build_object(
        'id', al.id,
        'action', al.action,
        'entity_type', al.entity_type,
        'actor_name', coalesce(p.full_name, 'System'),
        'created_at', al.created_at,
        'to', case
          when al.entity_type in ('student', 'guardian', 'student_guardian') then '/dashboard/admin/students'
          when al.entity_type in ('tutor', 'tutor_student_allocation') then '/dashboard/admin/tutors'
          when al.entity_type in ('student_invoice', 'invoice') then '/dashboard/admin/invoices'
          when al.entity_type in ('payroll_period', 'tutor_payment', 'payroll_invoice') then '/dashboard/admin/payroll'
          when al.entity_type in ('payment', 'payment_receipt', 'finance_expense') then '/dashboard/admin/payments'
          when al.entity_type in ('student_progress_report') then '/dashboard/admin/reports'
          when al.entity_type in ('assignment', 'assignment_submission') then '/dashboard/admin/results'
          when al.entity_type in ('session') then '/dashboard/admin/schedule'
          else '/dashboard/admin/audit'
        end
      ) order by al.created_at desc, al.id desc
    ),
    '[]'::jsonb
  )
  into v_activity
  from (
    select id, action, entity_type, actor_user_id, created_at
    from public.audit_log
    order by created_at desc, id desc
    limit 10
  ) al
  left join public.profiles p on p.auth_user_id = al.actor_user_id;

  return jsonb_build_object(
    'period', jsonb_build_object('from', v_from, 'to', v_to, 'today', v_today),
    'finance', v_finance,
    'enrolment', v_enrolment,
    'schedule', v_schedule,
    'attention', v_attention,
    'academics', v_academics,
    'activity', v_activity
  );
end;
$$;

revoke all on function public.get_admin_executive_dashboard(date, date) from public, anon;
grant execute on function public.get_admin_executive_dashboard(date, date) to authenticated;

-- Global admin search across students, guardians, tutors, invoices, reports, and assignments
create or replace function public.admin_global_search(
  p_query text,
  p_limit integer default 6
)
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_clean text := btrim(coalesce(p_query, ''));
  v_pattern text;
  v_limit integer := least(greatest(coalesce(p_limit, 6), 1), 15);
  v_students jsonb;
  v_guardians jsonb;
  v_tutors jsonb;
  v_invoices jsonb;
  v_reports jsonb;
  v_assignments jsonb;
begin
  if not public.is_platform_admin() then
    raise exception 'admin_required' using errcode = '42501';
  end if;

  if char_length(v_clean) < 2 then
    return jsonb_build_object(
      'students', '[]'::jsonb,
      'guardians', '[]'::jsonb,
      'tutors', '[]'::jsonb,
      'invoices', '[]'::jsonb,
      'reports', '[]'::jsonb,
      'assignments', '[]'::jsonb
    );
  end if;

  v_pattern := '%' || replace(replace(replace(v_clean, '\', '\\'), '%', '\%'), '_', '\_') || '%';

  select coalesce(jsonb_agg(jsonb_build_object(
    'id', r.id,
    'title', r.full_name,
    'subtitle', coalesce(r.grade, 'Learner') || coalesce(' · ' || r.school, '') || ' · ' || r.email,
    'status', case when r.archived_at is not null then 'archived' else r.status::text end,
    'to', '/dashboard/admin/students'
  )), '[]'::jsonb)
  into v_students
  from (
    select s.id, p.full_name, p.email, s.grade, s.school, s.status, s.archived_at
    from public.students s
    join public.profiles p on p.id = s.profile_id
    where p.full_name ilike v_pattern escape '\'
       or p.email ilike v_pattern escape '\'
       or coalesce(s.school, '') ilike v_pattern escape '\'
       or coalesce(s.grade, '') ilike v_pattern escape '\'
    order by s.archived_at nulls first, p.full_name asc
    limit v_limit
  ) r;

  select coalesce(jsonb_agg(jsonb_build_object(
    'id', r.id,
    'title', r.full_name,
    'subtitle', coalesce(r.household_name || ' · ', '') || coalesce(r.email, r.phone, 'Guardian contact'),
    'status', case when r.archived_at is not null then 'archived' else r.status::text end,
    'to', '/dashboard/admin/students'
  )), '[]'::jsonb)
  into v_guardians
  from (
    select g.id, g.full_name, g.household_name, g.email, g.phone, g.status, g.archived_at
    from public.guardians g
    where g.full_name ilike v_pattern escape '\'
       or coalesce(g.household_name, '') ilike v_pattern escape '\'
       or coalesce(g.email, '') ilike v_pattern escape '\'
       or coalesce(g.phone, '') ilike v_pattern escape '\'
    order by g.archived_at nulls first, g.full_name asc
    limit v_limit
  ) r;

  select coalesce(jsonb_agg(jsonb_build_object(
    'id', r.id,
    'title', r.full_name,
    'subtitle', r.email || coalesce(' · ' || array_to_string(r.subjects, ', '), ''),
    'status', r.status::text,
    'to', '/dashboard/admin/tutors'
  )), '[]'::jsonb)
  into v_tutors
  from (
    select t.id, p.full_name, p.email, t.subjects, t.status
    from public.tutors t
    join public.profiles p on p.id = t.profile_id
    where p.full_name ilike v_pattern escape '\'
       or p.email ilike v_pattern escape '\'
       or array_to_string(t.subjects, ' ') ilike v_pattern escape '\'
    order by p.full_name asc
    limit v_limit
  ) r;

  select coalesce(jsonb_agg(jsonb_build_object(
    'id', r.id,
    'title', coalesce(r.invoice_number, 'Draft invoice') || ' · ' || coalesce(r.student_name, 'Learner'),
    'subtitle', 'Due ' || r.due_on::text || ' · Total R ' || to_char(coalesce(r.total, 0), 'FM999,999,990.00'),
    'status', r.status,
    'to', '/dashboard/admin/invoices'
  )), '[]'::jsonb)
  into v_invoices
  from (
    select id, invoice_number, student_name, due_on, total, status
    from public.student_invoice_register
    where coalesce(invoice_number, '') ilike v_pattern escape '\'
       or coalesce(student_name, '') ilike v_pattern escape '\'
    order by updated_at desc
    limit v_limit
  ) r;

  select coalesce(jsonb_agg(jsonb_build_object(
    'id', r.id,
    'title', r.report_number || ' · ' || r.student_name,
    'subtitle', r.period_label,
    'status', r.status,
    'to', '/dashboard/admin/reports'
  )), '[]'::jsonb)
  into v_reports
  from (
    select rpt.id, rpt.report_number, rpt.period_label, rpt.status, p.full_name as student_name
    from public.student_progress_reports rpt
    join public.students s on s.id = rpt.student_id
    join public.profiles p on p.id = s.profile_id
    where rpt.report_number ilike v_pattern escape '\'
       or rpt.period_label ilike v_pattern escape '\'
       or p.full_name ilike v_pattern escape '\'
    order by rpt.created_at desc
    limit v_limit
  ) r;

  select coalesce(jsonb_agg(jsonb_build_object(
    'id', r.id,
    'title', r.title,
    'subtitle', coalesce(r.subject_name, 'General') || coalesce(' · ' || r.grade, ''),
    'status', r.status::text,
    'to', '/dashboard/admin/results'
  )), '[]'::jsonb)
  into v_assignments
  from (
    select a.id, a.title, a.grade, a.status, subj.name as subject_name
    from public.assignments a
    left join public.subjects subj on subj.id = a.subject_id
    where a.title ilike v_pattern escape '\'
       or coalesce(subj.name, '') ilike v_pattern escape '\'
    order by a.created_at desc
    limit v_limit
  ) r;

  return jsonb_build_object(
    'students', v_students,
    'guardians', v_guardians,
    'tutors', v_tutors,
    'invoices', v_invoices,
    'reports', v_reports,
    'assignments', v_assignments
  );
end;
$$;

revoke all on function public.admin_global_search(text, integer) from public, anon;
grant execute on function public.admin_global_search(text, integer) to authenticated;

commit;
