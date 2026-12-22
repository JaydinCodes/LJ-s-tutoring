-- Some existing databases store learning_goals.status as text, while newer
-- schemas use the learning_goal_status enum. Compare text in both cases.
do $$
declare
  function_id regprocedure;
  definition text;
  corrected text;
begin
  foreach function_id in array array[
    'public.get_admin_executive_dashboard(date,date)'::regprocedure,
    'public.get_student_academic_analytics(uuid,date,date,boolean)'::regprocedure
  ]
  loop
    definition := pg_get_functiondef(function_id);
    corrected := replace(definition, $old$status = 'active'::public.learning_goal_status$old$, $new$status::text = 'active'$new$);
    corrected := replace(corrected, $old$status = 'completed'::public.learning_goal_status$old$, $new$status::text = 'completed'$new$);
    if corrected = definition then
      if definition like '%::public.learning_goal_status%' then
        raise exception 'Unrecognized learning goal status comparison in %', function_id;
      end if;
      continue;
    end if;
    execute corrected;
  end loop;
end;
$$;