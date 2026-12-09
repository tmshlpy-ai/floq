create or replace function private.join_class_by_code_impl(p_code text)
returns uuid
language plpgsql
security definer
set search_path = ''
as $function$
declare
  v_class public.classes%rowtype;
  v_grade uuid;
  v_university uuid;
  v_class_grade_name text;
  v_student_grade_name text;
begin
  if (select auth.uid()) is null
     or (select private.current_role()) <> 'student'::public.account_role then
    raise exception 'Student access required';
  end if;

  select grade_id, university_id
    into v_grade, v_university
  from public.profiles
  where id = (select auth.uid());

  if v_grade is null and v_university is null then
    raise exception 'أكمل بيانات الصف الدراسي أو الجامعة في ملفك قبل الانضمام إلى فصل';
  end if;

  select *
    into v_class
  from public.classes
  where upper(join_code) = upper(trim(p_code))
  for update;

  if not found then
    raise exception 'كود الفصل غير صحيح أو انتهت صلاحيته';
  end if;

  if v_class.grade_id is distinct from v_grade then
    select name into v_class_grade_name
    from public.grades
    where id = v_class.grade_id;

    select name into v_student_grade_name
    from public.grades
    where id = v_grade;

    raise exception 'هذا الفصل مخصص لصف مختلف. صف الفصل: %، وصف حسابك: %',
      coalesce(v_class_grade_name, 'غير محدد'),
      coalesce(v_student_grade_name, 'غير محدد');
  end if;

  if v_class.university_id is not null
     and v_class.university_id is distinct from v_university then
    raise exception 'هذا الفصل تابع لجامعة مختلفة عن الجامعة المسجلة في حسابك';
  end if;

  insert into public.class_members(class_id, student_id)
  values (v_class.id, (select auth.uid()))
  on conflict do nothing;

  return v_class.id;
end;
$function$;
