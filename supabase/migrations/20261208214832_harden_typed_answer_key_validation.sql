create or replace function private.set_question_answer_spec(p_question_id uuid,p_answer_spec jsonb)
returns void language plpgsql security definer set search_path=''
as $$
declare v_type text;
begin
 if (select auth.uid()) is null or not (select private.is_teacher_or_admin()) then raise exception 'Teacher access required'; end if;
 select q.question_type into v_type from public.questions q join public.question_banks qb on qb.id=q.bank_id
 where q.id=p_question_id and (qb.teacher_id=(select auth.uid()) or (select private.is_admin()));
 if not found then raise exception 'Question not found or not owned by this teacher'; end if;
 if exists(select 1 from public.exam_questions eq join public.attempts a on a.exam_id=eq.exam_id where eq.question_id=p_question_id) then raise exception 'Answer key is locked after students start an exam'; end if;
 if p_answer_spec is null or jsonb_typeof(p_answer_spec)<>'object' then raise exception 'Answer specification must be a JSON object'; end if;
 if v_type='true_false' and coalesce(p_answer_spec->>'correct','') not in ('true','false') then raise exception 'True/false answer must be true or false';
 elsif v_type='short_answer' and (coalesce(jsonb_typeof(p_answer_spec->'accepted'),'')<>'array'
  or jsonb_array_length(coalesce(p_answer_spec->'accepted','[]'::jsonb))=0
  or not exists(select 1 from jsonb_array_elements_text(coalesce(p_answer_spec->'accepted','[]'::jsonb)) x where length(trim(x))>0)) then raise exception 'Short answer requires at least one accepted answer';
 elsif v_type='matching' and (coalesce(jsonb_typeof(p_answer_spec->'pairs'),'')<>'object'
  or p_answer_spec->'pairs'='{}'::jsonb
  or not exists(select 1 from jsonb_each_text(coalesce(p_answer_spec->'pairs','{}'::jsonb)) x where length(trim(x.key))>0 and length(trim(x.value))>0)) then raise exception 'Matching requires at least one non-empty pair';
 elsif v_type='essay' and length(coalesce(p_answer_spec->>'rubric',''))>10000 then raise exception 'Rubric is too long';
 end if;
 insert into private.question_answer_specs(question_id,answer_spec,updated_at) values(p_question_id,p_answer_spec,now())
 on conflict(question_id) do update set answer_spec=excluded.answer_spec,updated_at=now();
end;
$$;
revoke all on function private.set_question_answer_spec(uuid,jsonb) from public,anon;
grant execute on function private.set_question_answer_spec(uuid,jsonb) to authenticated;