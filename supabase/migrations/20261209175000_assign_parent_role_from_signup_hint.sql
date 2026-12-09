-- Parent signup must create a parent profile. Teacher signups intentionally remain
-- student-role accounts until their application is approved by an administrator.
create or replace function private.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path to ''
as $function$
declare
  meta jsonb := coalesce(new.raw_user_meta_data, '{}'::jsonb);
  parsed_grade uuid;
  parsed_university uuid;
  parsed_faculty uuid;
  parsed_year smallint;
begin
  if coalesce(meta ->> 'grade_id', '') ~* '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$' then
    parsed_grade := (meta ->> 'grade_id')::uuid;
  end if;
  if coalesce(meta ->> 'university_id', '') ~* '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$' then
    parsed_university := (meta ->> 'university_id')::uuid;
  end if;
  if coalesce(meta ->> 'faculty_id', '') ~* '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$' then
    parsed_faculty := (meta ->> 'faculty_id')::uuid;
  end if;
  if coalesce(meta ->> 'academic_year', '') ~ '^[1-4]$' then
    parsed_year := (meta ->> 'academic_year')::smallint;
  end if;

  insert into public.profiles (
    id, display_name, role, gender, education_track, university_id, faculty_id,
    academic_year, division, student_number, school_name, school_type,
    governorate, educational_directorate, grade_id
  )
  values (
    new.id,
    coalesce(meta ->> 'display_name', ''),
    case when meta ->> 'portal_hint' = 'parent'
      then 'parent'::public.account_role
      else 'student'::public.account_role
    end,
    case when meta ->> 'gender' in ('male','female') then meta ->> 'gender' else null end,
    case when meta ->> 'education_track' in ('school','university') then meta ->> 'education_track' else null end,
    parsed_university,
    parsed_faculty,
    parsed_year,
    nullif(btrim(meta ->> 'division'), ''),
    nullif(btrim(meta ->> 'student_number'), ''),
    nullif(btrim(meta ->> 'school_name'), ''),
    case when meta ->> 'school_type' in ('government','private','official_language','distinguished_language','international','al_azhar','technical','other') then meta ->> 'school_type' else null end,
    nullif(btrim(meta ->> 'governorate'), ''),
    nullif(btrim(meta ->> 'educational_directorate'), ''),
    parsed_grade
  )
  on conflict (id) do update set
    display_name=excluded.display_name,
    gender=excluded.gender,
    education_track=excluded.education_track,
    university_id=excluded.university_id,
    faculty_id=excluded.faculty_id,
    academic_year=excluded.academic_year,
    division=excluded.division,
    student_number=excluded.student_number,
    school_name=excluded.school_name,
    school_type=excluded.school_type,
    governorate=excluded.governorate,
    educational_directorate=excluded.educational_directorate,
    grade_id=excluded.grade_id;
  return new;
end;
$function$;

-- Repair any parent signups made before this trigger correction, using only
-- the original signup portal hint; never infer parent status from user input elsewhere.
update public.profiles p
set role = 'parent'::public.account_role
from auth.users u
where p.id = u.id
  and p.role = 'student'::public.account_role
  and u.raw_user_meta_data ->> 'portal_hint' = 'parent';
