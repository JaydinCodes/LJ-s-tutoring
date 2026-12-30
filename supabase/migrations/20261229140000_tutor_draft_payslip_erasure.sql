begin;

create function public.get_tutor_deletion_draft_payslip_paths(p_request_id uuid, p_claim_token uuid)
returns text[]
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_request public.tutor_deletion_requests%rowtype;
begin
  select * into v_request
  from public.tutor_deletion_requests where id = p_request_id;

  if not found then
    raise exception 'tutor_deletion_request_not_found' using errcode = 'P0002';
  end if;
  if p_claim_token is null
     or v_request.processing_claim_token is distinct from p_claim_token
     or v_request.processing_lease_expires_at is null
     or v_request.processing_lease_expires_at <= now() then
    raise exception 'tutor_deletion_lease_lost' using errcode = '55P03';
  end if;
  if v_request.processing_state <> 'auth_banned' then
    raise exception 'invalid_tutor_deletion_stage' using errcode = '23514';
  end if;

  -- Derive stable paths from retained invoice records so interrupted deletions
  -- produce the same manifest even after some objects are already absent.
  return coalesce((
    select array_agg(
      invoice.tutor_id::text || '/' || invoice.invoice_number || '/payslip_' || invoice.id::text || '-draft.pdf'
      order by invoice.id
    )
    from public.invoices invoice
    where invoice.tutor_id = v_request.tutor_id
      and invoice.invoice_number is not null
  ), '{}'::text[]);
end;
$$;

revoke all on function public.get_tutor_deletion_draft_payslip_paths(uuid, uuid)
  from public, anon, authenticated, service_role;
grant execute on function public.get_tutor_deletion_draft_payslip_paths(uuid, uuid) to service_role;

commit;
