-- Packet 11A (C-01): Close direct Data API access to unprotected curriculum tables.
begin;

alter table public.grade9_skill_metadata enable row level security;
revoke all on table public.grade9_skill_metadata from public, anon, authenticated;
grant select on table public.grade9_skill_metadata to authenticated;
grant select, insert, update, delete on table public.grade9_skill_metadata to service_role;

create policy "grade9_skill_metadata_read_authenticated"
on public.grade9_skill_metadata
for select
to authenticated
using ((select public.current_profile_role()) is not null);

alter table public.learning_skill_content_revisions enable row level security;
revoke all on table public.learning_skill_content_revisions from public, anon, authenticated;
grant select on table public.learning_skill_content_revisions to authenticated;
grant select, insert, update, delete on table public.learning_skill_content_revisions to service_role;

create policy "learning_skill_content_revisions_admin_read"
on public.learning_skill_content_revisions
for select
to authenticated
using ((select public.is_platform_admin()));

commit;
