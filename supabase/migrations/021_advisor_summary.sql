-- =====================================================================
-- День 21. Эдвайзер: сводка по группе
-- =====================================================================

-- По каждому студенту группы: посещаемость, средний балл, долги и «в группе риска».
--
-- Почему функция, а не обычный запрос из приложения:
-- эдвайзер НЕ видит напрямую отметки и оценки (их видят только студент и преподаватель).
-- Функция с security definer читает их в обход RLS, но сначала сама проверяет,
-- что вызвал куратор этой группы или администратор, и отдаёт только итоговые цифры.
--
-- Группа риска: посещаемость ниже 70 % или есть хотя бы одно просроченное задание.
create function public.get_group_summary(p_group_id bigint)
returns table (
  student_id uuid,
  full_name text,
  email text,
  lessons_total bigint,
  lessons_attended bigint,
  attendance_pct int,
  avg_score_pct int,
  graded_count bigint,
  overdue_count bigint,
  at_risk boolean
)
language plpgsql stable security definer set search_path = ''
as $$
#variable_conflict use_column
begin
  if not (public.is_group_advisor(p_group_id) or public.is_admin()) then
    raise exception 'Это не ваша группа';
  end if;

  return query
  with st as (
    -- студенты группы
    select p.id, p.full_name, p.email
    from public.profiles p
    where p.group_id = p_group_id and p.role = 'student'
  ),
  att as (
    -- прошедшие пары всех дисциплин студента и сколько из них он посетил
    select st.id,
           count(l.id) as total,
           count(a.lesson_id) as attended
    from st
    join public.course_members m on m.student_id = st.id
    join public.lessons l on l.course_id = m.course_id and l.starts_at <= now()
    left join public.attendance a on a.lesson_id = l.id and a.student_id = st.id
    group by st.id
  ),
  gr as (
    -- средний балл в процентах от максимума (с учётом штрафа за опоздание)
    select s.student_id as id,
           round(avg(s.final_score * 100.0 / a.max_score))::int as avg_pct,
           count(*) as graded
    from public.submissions s
    join public.assignments a on a.id = s.assignment_id
    where s.final_score is not null
      and s.student_id in (select st.id from st)
    group by s.student_id
  ),
  od as (
    -- долги: срок прошёл, а работа не сдана
    select st.id, count(a.id) as overdue
    from st
    join public.course_members m on m.student_id = st.id
    join public.assignments a on a.course_id = m.course_id
      and a.available_from <= now() and a.due_at < now()
    where not exists (
      select 1 from public.submissions s
      where s.assignment_id = a.id and s.student_id = st.id
    )
    group by st.id
  )
  select st.id,
         st.full_name,
         st.email,
         coalesce(att.total, 0),
         coalesce(att.attended, 0),
         round(att.attended * 100.0 / nullif(att.total, 0))::int,
         gr.avg_pct,
         coalesce(gr.graded, 0),
         coalesce(od.overdue, 0),
         coalesce(att.attended * 100.0 / nullif(att.total, 0) < 70, false)
           or coalesce(od.overdue, 0) > 0
  from st
  left join att on att.id = st.id
  left join gr on gr.id = st.id
  left join od on od.id = st.id
  order by st.full_name;
end;
$$;
