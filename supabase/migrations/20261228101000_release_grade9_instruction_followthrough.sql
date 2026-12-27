-- Owner-authorised release of the original Grade 9 follow-through batch.
-- Use the same platform release attribution as the first-party starter bank.
with release_authority as (
  select profile.id
  from public.profiles profile
  left join lateral (
    select max(content.reviewed_at) as last_release
    from public.learning_skill_content content
    join public.grade9_skill_metadata metadata on metadata.curriculum_skill_id = content.curriculum_skill_id
    join public.curriculum_versions curriculum on curriculum.id = metadata.curriculum_version_id
    where curriculum.code = 'CAPS-MATH-G9-2026'
      and content.reviewed_by = profile.id and content.review_status = 'approved'
  ) authored on true
  where profile.role = 'admin' and profile.account_status = 'active' and profile.auth_user_id is not null
  order by authored.last_release desc nulls last, profile.created_at, profile.id
  limit 1
), released as (
  update public.question_versions version
  set review_status = 'approved',
      reviewed_by = authority.id,
      reviewed_at = now(),
      review_notes = 'Owner-authorised automated release of the original Grade 9 follow-through practice.'
  from public.question_items item
  join public.curriculum_versions curriculum on curriculum.id = item.curriculum_version_id
  cross join release_authority authority
  where item.id = version.question_item_id
    and curriculum.code = 'CAPS-MATH-G9-2026'
    and item.item_code like 'Q.G9.FOLLOWUP.%'
    and item.source_tier = 'Odysseus_authored'
    and item.retired_at is null
    and version.version_number = 1
    and version.review_status = 'draft'
    and version.created_by is null
    and version.material_change_note = 'Original first version for Grade 9 instructional follow-through.'
    and not exists (
      select 1 from public.question_versions newer
      where newer.question_item_id = item.id and newer.version_number > version.version_number
    )
    and cardinality(public.validate_question_version_for_approval(version.id)) = 0
  returning version.id, version.reviewed_by, version.review_notes
)
insert into public.question_review_events(question_version_id, action, from_status, to_status, reviewer_id, review_notes)
select id, 'approved', 'draft', 'approved', reviewed_by, review_notes from released;
