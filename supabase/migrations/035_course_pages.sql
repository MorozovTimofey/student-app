-- =====================================================================
-- Страница дисциплины (как в Canvas): карточки курсов, обзор, темы занятий
-- =====================================================================

-- 1. Сведения о дисциплине для карточки и вкладки «Главная»
alter table public.courses
  add column code text,                                  -- «RMP B01»
  add column description text not null default '',      -- о чём курс, правила
  add column credits int check (credits between 1 and 20),
  add column color text not null default '#4B3BF0'       -- цвет шапки карточки
    check (color ~ '^#[0-9A-Fa-f]{6}$');

-- 2. Тема занятия: «Занятие 5 — Навигация в Expo Router»
alter table public.lessons add column topic text;

-- 3. Мои дисциплины-карточки.
--    Студент: сколько заданий ещё ждут сдачи, средний балл, посещаемость.
--    Преподаватель: сколько работ ждут проверки, сколько студентов.
create function public.get_my_courses()
returns table (
  id bigint,
  title text,
  code text,
  color text,
  teacher_name text,
  next_lesson_at timestamptz,
  pending_count int,       -- студент: не сдано; преподаватель: не проверено
  students_count int,
  avg_score_pct int,       -- только студенту
  attendance_pct int       -- только студенту
)
language sql stable security definer set search_path = ''
as $$
  with mine as (
    select c.*, (c.teacher_id = auth.uid()) as i_teach
    from public.courses c
    where c.teacher_id = auth.uid()
       or exists (select 1 from public.course_members m
                  where m.course_id = c.id and m.student_id = auth.uid())
  )
  select
    c.id, c.title, c.code, c.color,
    t.full_name,
    (select min(l.starts_at) from public.lessons l
      where l.course_id = c.id and l.ends_at > now()),
    case when c.i_teach then
      (select count(*)::int from public.submissions s
       join public.assignments a on a.id = s.assignment_id
       where a.course_id = c.id and s.score is null)
    else
      (select count(*)::int from public.assignments a
       where a.course_id = c.id
         and a.available_from <= now()
         and coalesce(a.close_at, a.due_at) >= now()
         and not exists (select 1 from public.submissions s
                         where s.assignment_id = a.id and s.student_id = auth.uid()))
    end,
    (select count(*)::int from public.course_members m where m.course_id = c.id),
    case when not c.i_teach then
      (select round(avg(s.final_score * 100.0 / a.max_score))::int
       from public.submissions s join public.assignments a on a.id = s.assignment_id
       where a.course_id = c.id and s.student_id = auth.uid() and s.final_score is not null)
    end,
    case when not c.i_teach then
      (select round(count(a.lesson_id) * 100.0 / nullif(count(l.id), 0))::int
       from public.lessons l
       left join public.attendance a on a.lesson_id = l.id and a.student_id = auth.uid()
       where l.course_id = c.id and l.starts_at <= now())
    end
  from mine c
  left join public.profiles t on t.id = c.teacher_id
  order by c.title;
$$;

-- 4. «Главная» дисциплины: всё о курсе одним запросом
create function public.get_course_overview(p_course_id bigint)
returns table (
  id bigint,
  title text,
  code text,
  color text,
  description text,
  credits int,
  teacher_id uuid,
  teacher_name text,
  teacher_email text,
  groups text,
  students_count int
)
language plpgsql stable security definer set search_path = ''
as $$
#variable_conflict use_column
begin
  -- видят: преподаватель, записанный студент, куратор записанной группы, админ
  if not (
    public.is_admin()
    or exists (select 1 from public.courses c where c.id = p_course_id and c.teacher_id = auth.uid())
    or exists (select 1 from public.course_members m
               where m.course_id = p_course_id and m.student_id = auth.uid())
    or exists (select 1 from public.course_groups cg
               where cg.course_id = p_course_id and public.is_group_advisor(cg.group_id))
  ) then
    raise exception 'Нет доступа к дисциплине';
  end if;

  return query
  select c.id, c.title, c.code, c.color, c.description, c.credits,
         c.teacher_id, t.full_name, t.email,
         (select string_agg(g.name, ', ' order by g.name)
          from public.course_groups cg join public.groups g on g.id = cg.group_id
          where cg.course_id = c.id),
         (select count(*)::int from public.course_members m where m.course_id = c.id)
  from public.courses c
  left join public.profiles t on t.id = c.teacher_id
  where c.id = p_course_id;
end;
$$;

-- 5. Посещаемость студента по каждой прошедшей паре дисциплины
create function public.get_my_course_attendance(p_course_id bigint)
returns table (lesson_id bigint, starts_at timestamptz, lesson_type text, topic text,
               marked_at timestamptz)
language sql stable security definer set search_path = ''
as $$
  select l.id, l.starts_at, l.lesson_type, l.topic, a.marked_at
  from public.lessons l
  join public.course_members m on m.course_id = l.course_id and m.student_id = auth.uid()
  left join public.attendance a on a.lesson_id = l.id and a.student_id = auth.uid()
  where l.course_id = p_course_id and l.starts_at <= now()
  order by l.starts_at desc;
$$;

-- 6. Лента объявлений: добавляем, к какой группе / дисциплине относится объявление,
--    чтобы показывать объявления на странице дисциплины
drop function public.get_announcements(int);

create function public.get_announcements(p_limit int default 30)
returns table (
  id bigint,
  scope text,
  group_id bigint,
  course_id bigint,
  title text,
  body text,
  created_at timestamptz,
  author_id uuid,
  author_name text,
  target_name text
)
language sql stable set search_path = ''
as $$
  select a.id, a.scope, a.group_id, a.course_id, a.title, a.body, a.created_at, a.author_id,
         m.author_name, m.target_name
  from public.announcements a
  cross join lateral public.announcement_meta(a.id) m
  order by a.created_at desc
  limit p_limit;
$$;

-- 7. Преподаватель меняет описание своей дисциплины (название и преподавателя — только админ)
create function public.update_course_description(p_course_id bigint, p_description text)
returns void
language plpgsql security definer set search_path = ''
as $$
begin
  update public.courses set description = coalesce(trim(p_description), '')
  where id = p_course_id and (teacher_id = auth.uid() or public.is_admin());
  if not found then
    raise exception 'Менять описание может только преподаватель дисциплины';
  end if;
end;
$$;
