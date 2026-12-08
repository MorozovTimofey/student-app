-- =====================================================================
-- День 22. Эдвайзер: карточка студента
-- =====================================================================

-- Может ли текущий пользователь смотреть карточку студента:
-- администратор — любого, эдвайзер — только студента своей группы
create function public.can_view_student(p_student_id uuid)
returns boolean
language sql stable security definer set search_path = ''
as $$
  select public.is_admin() or exists (
    select 1 from public.profiles p
    where p.id = p_student_id
      and p.role = 'student'
      and public.is_group_advisor(p.group_id)
  );
$$;

-- Дисциплины студента: преподаватель, посещаемость, средний балл, долги
create function public.get_student_courses(p_student_id uuid)
returns table (
  course_id bigint,
  course_title text,
  teacher_name text,
  lessons_total bigint,
  lessons_attended bigint,
  attendance_pct int,
  avg_score_pct int,
  overdue_count bigint
)
language plpgsql stable security definer set search_path = ''
as $$
#variable_conflict use_column
begin
  if not public.can_view_student(p_student_id) then
    raise exception 'Это не студент вашей группы';
  end if;

  return query
  select c.id,
         c.title,
         t.full_name,
         att.total,
         att.attended,
         round(att.attended * 100.0 / nullif(att.total, 0))::int,
         gr.avg_pct,
         od.overdue
  from public.course_members m
  join public.courses c on c.id = m.course_id
  left join public.profiles t on t.id = c.teacher_id
  cross join lateral (
    select count(l.id) as total, count(a.lesson_id) as attended
    from public.lessons l
    left join public.attendance a on a.lesson_id = l.id and a.student_id = p_student_id
    where l.course_id = c.id and l.starts_at <= now()
  ) att
  cross join lateral (
    select round(avg(s.final_score * 100.0 / a.max_score))::int as avg_pct
    from public.submissions s
    join public.assignments a on a.id = s.assignment_id
    where a.course_id = c.id and s.student_id = p_student_id and s.final_score is not null
  ) gr
  cross join lateral (
    select count(*) as overdue
    from public.assignments a
    where a.course_id = c.id
      and a.available_from <= now() and a.due_at < now()
      and not exists (
        select 1 from public.submissions s
        where s.assignment_id = a.id and s.student_id = p_student_id
      )
  ) od
  where m.student_id = p_student_id
  order by c.title;
end;
$$;

-- Задания студента: долги (не сдано, срок прошёл) и оценённые работы.
-- Что из них что — понятно по полям: submitted_at null → долг, final_score → оценка.
create function public.get_student_assignments(p_student_id uuid)
returns table (
  assignment_id bigint,
  title text,
  course_title text,
  due_at timestamptz,
  submitted_at timestamptz,
  final_score int,
  max_score int
)
language plpgsql stable security definer set search_path = ''
as $$
#variable_conflict use_column
begin
  if not public.can_view_student(p_student_id) then
    raise exception 'Это не студент вашей группы';
  end if;

  return query
  select a.id, a.title, c.title, a.due_at, s.submitted_at, s.final_score, a.max_score
  from public.course_members m
  join public.courses c on c.id = m.course_id
  join public.assignments a on a.course_id = c.id and a.available_from <= now()
  left join public.submissions s
    on s.assignment_id = a.id and s.student_id = p_student_id
  where m.student_id = p_student_id
    and (
      (s.submitted_at is null and a.due_at < now())  -- долг
      or s.final_score is not null                   -- оценка
    )
  order by a.due_at desc;
end;
$$;
