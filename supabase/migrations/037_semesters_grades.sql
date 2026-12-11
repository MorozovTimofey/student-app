-- =====================================================================
-- Семестры, рубежный контроль (РК1, РК2), экзамен и транскрипт (как в АСУ «Туран»).
-- Плюс доработки: правка объявлений, статусы заданий для преподавателя,
-- расписание «до даты», удаление неиспользуемой функции.
-- =====================================================================

-- ---------------------------------------------------------------------
-- 1. Семестры
-- ---------------------------------------------------------------------
create table public.semesters (
  id bigint generated always as identity primary key,
  title text not null unique,          -- «2026–2027 учебный год, 1 семестр (2026, осень)»
  starts_on date not null,
  ends_on date not null,
  check (ends_on > starts_on)
);

alter table public.semesters enable row level security;
grant select on public.semesters to authenticated;
grant insert, update, delete on public.semesters to authenticated;

create policy "everyone reads semesters" on public.semesters
  for select to authenticated using (true);

create policy "admin manages semesters" on public.semesters
  for all to authenticated
  using (public.is_admin()) with check (public.is_admin());

-- Дисциплина относится к семестру
alter table public.courses
  add column semester_id bigint references public.semesters(id) on delete set null;

-- Текущий семестр: тот, в который попадает сегодняшний день,
-- а между семестрами (каникулы) — последний начавшийся
create function public.current_semester_id()
returns bigint
language sql stable set search_path = ''
as $$
  select id from public.semesters
  where starts_on <= current_date
  order by (current_date <= ends_on) desc, starts_on desc
  limit 1;
$$;

-- ---------------------------------------------------------------------
-- 2. Ведомость: РК1, РК2, экзамен (каждое — от 0 до 100)
-- ---------------------------------------------------------------------
create table public.course_results (
  course_id bigint not null references public.courses(id) on delete cascade,
  student_id uuid not null references public.profiles(id) on delete cascade,
  rk1 numeric(5, 2) check (rk1 between 0 and 100),
  rk2 numeric(5, 2) check (rk2 between 0 and 100),
  exam numeric(5, 2) check (exam between 0 and 100),
  updated_at timestamptz not null default now(),
  primary key (course_id, student_id)
);

alter table public.course_results enable row level security;
grant select on public.course_results to authenticated;

-- Читать: студент — свои; преподаватель — по своей дисциплине. Писать — только функцией ниже
create policy "student reads own results" on public.course_results
  for select to authenticated using (student_id = auth.uid());

create policy "teacher reads results of own courses" on public.course_results
  for select to authenticated
  using (exists (select 1 from public.courses c
                 where c.id = course_results.course_id and c.teacher_id = auth.uid()));

-- Итоговая оценка: рейтинг допуска (среднее РК1 и РК2) — 60 %, экзамен — 40 %.
-- Пока чего-то нет — итога нет
create function public.final_score(p_rk1 numeric, p_rk2 numeric, p_exam numeric)
returns numeric
language sql immutable set search_path = ''
as $$
  select case when p_rk1 is not null and p_rk2 is not null and p_exam is not null
              then round((p_rk1 + p_rk2) / 2 * 0.6 + p_exam * 0.4)
         end;
$$;

-- Буквенная оценка и баллы GPA по шкале, принятой в вузах Казахстана
create function public.letter_grade(p_score numeric)
returns table (letter text, points numeric)
language sql immutable set search_path = ''
as $$
  select scale.letter, scale.points::numeric from (values
    (95, 'A', 4.00), (90, 'A-', 3.67), (85, 'B+', 3.33), (80, 'B', 3.00),
    (75, 'B-', 2.67), (70, 'C+', 2.33), (65, 'C', 2.00), (60, 'C-', 1.67),
    (55, 'D+', 1.33), (50, 'D', 1.00), (0, 'F', 0.00)
  ) as scale(min_score, letter, points)
  where p_score is not null and p_score >= scale.min_score
  order by scale.min_score desc
  limit 1;
$$;

-- Ведомость дисциплины для преподавателя: все записанные студенты и их оценки
create function public.get_course_results(p_course_id bigint)
returns table (
  student_id uuid, full_name text, group_name text,
  rk1 numeric, rk2 numeric, exam numeric, total numeric, letter text
)
language plpgsql stable security definer set search_path = ''
as $$
#variable_conflict use_column
begin
  if not (public.is_admin() or exists (
    select 1 from public.courses c where c.id = p_course_id and c.teacher_id = auth.uid()
  )) then
    raise exception 'Ведомость ведёт преподаватель дисциплины';
  end if;

  return query
  select p.id, p.full_name, g.name, r.rk1, r.rk2, r.exam,
         public.final_score(r.rk1, r.rk2, r.exam),
         (select lg.letter from public.letter_grade(public.final_score(r.rk1, r.rk2, r.exam)) lg)
  from public.course_members m
  join public.profiles p on p.id = m.student_id
  left join public.groups g on g.id = p.group_id
  left join public.course_results r on r.course_id = m.course_id and r.student_id = m.student_id
  where m.course_id = p_course_id
  order by g.name, p.full_name;
end;
$$;

-- Сохранить ведомость целиком: [{"student_id": "...", "rk1": 85, "rk2": null, "exam": null}, …]
create function public.save_course_results(p_course_id bigint, p_rows jsonb)
returns void
language plpgsql security definer set search_path = ''
as $$
declare
  r jsonb;
  v_student uuid;
begin
  if not (public.is_admin() or exists (
    select 1 from public.courses c where c.id = p_course_id and c.teacher_id = auth.uid()
  )) then
    raise exception 'Ведомость ведёт преподаватель дисциплины';
  end if;

  for r in select * from jsonb_array_elements(p_rows) loop
    v_student := (r ->> 'student_id')::uuid;

    if not exists (select 1 from public.course_members
                   where course_id = p_course_id and student_id = v_student) then
      raise exception 'Студент не записан на дисциплину';
    end if;

    if exists (select 1 from (values (r ->> 'rk1'), (r ->> 'rk2'), (r ->> 'exam')) v(x)
               where x is not null and (x::numeric < 0 or x::numeric > 100)) then
      raise exception 'Оценка должна быть от 0 до 100';
    end if;

    insert into public.course_results (course_id, student_id, rk1, rk2, exam, updated_at)
    values (p_course_id, v_student,
            (r ->> 'rk1')::numeric, (r ->> 'rk2')::numeric, (r ->> 'exam')::numeric, now())
    on conflict (course_id, student_id) do update set
      rk1 = excluded.rk1, rk2 = excluded.rk2, exam = excluded.exam, updated_at = now();
  end loop;
end;
$$;

-- Транскрипт студента по всем семестрам.
-- Свой — сам студент; чужой — куратор его группы или администратор
create function public.get_transcript(p_student_id uuid default null)
returns table (
  semester_id bigint, semester_title text, semester_starts date,
  course_id bigint, title text, code text, credits int, teacher_name text,
  rk1 numeric, rk2 numeric, exam numeric, total numeric, letter text, points numeric
)
language plpgsql stable security definer set search_path = ''
as $$
#variable_conflict use_column
declare
  v_student uuid := coalesce(p_student_id, auth.uid());
begin
  if v_student <> auth.uid() and not public.can_view_student(v_student) then
    raise exception 'Нет доступа к транскрипту';
  end if;

  return query
  select s.id, s.title, s.starts_on,
         c.id, c.title, c.code, c.credits, t.full_name,
         r.rk1, r.rk2, r.exam,
         public.final_score(r.rk1, r.rk2, r.exam),
         lg.letter, lg.points
  from public.course_members m
  join public.courses c on c.id = m.course_id
  left join public.semesters s on s.id = c.semester_id
  left join public.profiles t on t.id = c.teacher_id
  left join public.course_results r on r.course_id = c.id and r.student_id = m.student_id
  left join lateral public.letter_grade(public.final_score(r.rk1, r.rk2, r.exam)) lg on true
  where m.student_id = v_student
  order by s.starts_on desc nulls last, c.title;
end;
$$;

-- ---------------------------------------------------------------------
-- 3. Карточки «Курсы» — только дисциплины текущего семестра
--    (прошлые и будущие видны в транскрипте)
-- ---------------------------------------------------------------------
create or replace function public.get_my_courses()
returns table (
  id bigint, title text, code text, color text, teacher_name text,
  next_lesson_at timestamptz, pending_count int, students_count int,
  avg_score_pct int, attendance_pct int
)
language sql stable security definer set search_path = ''
as $$
  with mine as (
    select c.*, (c.teacher_id = auth.uid()) as i_teach
    from public.courses c
    where (c.teacher_id = auth.uid()
           or exists (select 1 from public.course_members m
                      where m.course_id = c.id and m.student_id = auth.uid()))
      and (c.semester_id is null or c.semester_id = public.current_semester_id())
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

-- ---------------------------------------------------------------------
-- 4. Преподавателю на карточке задания — не «Просрочено», а сколько сдали и проверено
-- ---------------------------------------------------------------------
create function public.get_course_assignment_stats(p_course_id bigint)
returns table (assignment_id bigint, submitted int, graded int, students int)
language plpgsql stable security definer set search_path = ''
as $$
#variable_conflict use_column
begin
  if not (public.is_admin() or exists (
    select 1 from public.courses c where c.id = p_course_id and c.teacher_id = auth.uid()
  )) then
    raise exception 'Это не ваша дисциплина';
  end if;

  return query
  select a.id,
         (select count(*)::int from public.submissions s where s.assignment_id = a.id),
         (select count(*)::int from public.submissions s
          where s.assignment_id = a.id and s.score is not null),
         (select count(*)::int from public.course_members m where m.course_id = a.course_id)
  from public.assignments a
  where a.course_id = p_course_id;
end;
$$;

-- ---------------------------------------------------------------------
-- 5. Изменить объявление: автор или администратор. Адресата не меняем
-- ---------------------------------------------------------------------
create function public.update_announcement(p_id bigint, p_title text, p_body text)
returns void
language plpgsql security definer set search_path = ''
as $$
begin
  if coalesce(trim(p_title), '') = '' then
    raise exception 'Введите заголовок';
  end if;

  update public.announcements
  set title = trim(p_title), body = coalesce(trim(p_body), '')
  where id = p_id and (author_id = auth.uid() or public.is_admin());

  if not found then
    raise exception 'Изменить объявление может только его автор';
  end if;
end;
$$;

-- ---------------------------------------------------------------------
-- 6. Расписание: «до какого числа» вместо количества недель
-- ---------------------------------------------------------------------
drop function public.admin_create_schedule(
  bigint, date, int[], time, time, int, int, text, text, text, text);

create function public.admin_create_schedule(
  p_course_id bigint,
  p_start_date date,        -- с какого дня
  p_end_date date,          -- по какой день включительно
  p_weekdays int[],         -- дни недели: 1 — пн … 7 — вс
  p_start_time time,
  p_end_time time,
  p_tz_offset_minutes int,  -- часовой пояс телефона (getTimezoneOffset: Алматы = -300)
  p_lesson_type text,
  p_format text,
  p_room text,
  p_meet_url text
)
returns int
language plpgsql security definer set search_path = ''
as $$
declare
  v_room text := nullif(trim(p_room), '');
  v_url text := nullif(trim(p_meet_url), '');
  v_teacher uuid;
  v_day date;
  v_start timestamptz;
  v_end timestamptz;
  v_busy timestamptz;
  v_count int := 0;
begin
  if not public.is_admin() then
    raise exception 'Только администратор может составлять расписание';
  end if;

  select teacher_id into v_teacher from public.courses where id = p_course_id;
  if not found then
    raise exception 'Дисциплина не найдена';
  end if;

  if p_weekdays is null or cardinality(p_weekdays) = 0 then
    raise exception 'Выберите хотя бы один день недели';
  end if;
  if exists (select 1 from unnest(p_weekdays) x where x not between 1 and 7) then
    raise exception 'Неверный день недели';
  end if;
  if p_end_date < p_start_date then
    raise exception 'Дата окончания раньше даты начала';
  end if;
  if p_end_date > p_start_date + 200 then
    raise exception 'Не больше 200 дней за раз — это примерно семестр';
  end if;
  if p_end_time <= p_start_time then
    raise exception 'Конец пары должен быть позже начала';
  end if;
  if p_end_time - p_start_time > interval '4 hours' then
    raise exception 'Пара не может длиться дольше 4 часов';
  end if;
  if coalesce(trim(p_lesson_type), '') = '' then
    raise exception 'Укажите тип занятия';
  end if;
  if p_format not in ('offline', 'online') then
    raise exception 'Формат — офлайн или онлайн';
  end if;
  if p_format = 'offline' and v_room is null then
    raise exception 'Для офлайн-пары укажите аудиторию';
  end if;
  if p_format = 'online' and (v_url is null or v_url not like 'https://%') then
    raise exception 'Для онлайн-пары укажите ссылку, начинающуюся с https://';
  end if;

  -- каждый день периода, если его день недели выбран
  for v_day in
    select d::date from generate_series(p_start_date, p_end_date, interval '1 day') d
    where extract(isodow from d)::int = any (p_weekdays)
  loop
    v_start := ((v_day + p_start_time) + make_interval(mins => p_tz_offset_minutes)) at time zone 'UTC';
    v_end := ((v_day + p_end_time) + make_interval(mins => p_tz_offset_minutes)) at time zone 'UTC';

    if p_format = 'offline' then
      select l.starts_at into v_busy from public.lessons l
      where l.room = v_room and l.starts_at < v_end and l.ends_at > v_start
      limit 1;
      if found then
        raise exception 'Аудитория % занята %', v_room,
          to_char((v_busy at time zone 'UTC') - make_interval(mins => p_tz_offset_minutes), 'DD.MM в HH24:MI');
      end if;
    end if;

    if v_teacher is not null then
      select l.starts_at into v_busy from public.lessons l
      join public.courses c on c.id = l.course_id
      where c.teacher_id = v_teacher and l.starts_at < v_end and l.ends_at > v_start
      limit 1;
      if found then
        raise exception 'У преподавателя уже есть пара %',
          to_char((v_busy at time zone 'UTC') - make_interval(mins => p_tz_offset_minutes), 'DD.MM в HH24:MI');
      end if;
    end if;

    insert into public.lessons
      (course_id, starts_at, ends_at, lesson_type, format, room, meet_url)
    values
      (p_course_id, v_start, v_end, trim(p_lesson_type), p_format,
       case when p_format = 'offline' then v_room end,
       case when p_format = 'online' then v_url end);
    v_count := v_count + 1;
  end loop;

  if v_count = 0 then
    raise exception 'В выбранный период нет ни одного выбранного дня недели';
  end if;

  return v_count;
end;
$$;

-- ---------------------------------------------------------------------
-- 7. Уборка: старая функция расписания (день 19) больше не используется
-- ---------------------------------------------------------------------
drop function public.admin_create_lessons(bigint, timestamptz, int, int, text, text, text, text);

-- Начальные семестры
insert into public.semesters (title, starts_on, ends_on) values
  ('2025–2026 учебный год, 2 семестр (2026, весна)', '2026-01-12', '2026-05-30'),
  ('2026–2027 учебный год, 1 семестр (2026, осень)', '2026-08-31', '2027-01-10'),
  ('2026–2027 учебный год, 2 семестр (2027, весна)', '2027-01-18', '2027-05-29');

-- Все существующие дисциплины — в текущий осенний семестр
update public.courses
set semester_id = (select id from public.semesters where starts_on = '2026-08-31')
where semester_id is null;
