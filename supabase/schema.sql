-- Пользователи: студенты и преподаватели
create table profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  full_name text not null,
  role text not null check (role in ('student', 'teacher', 'advisor', 'admin')),
  group_name text,  -- устарело с версии 2.0, группа — через group_id
  email text
);

-- Дисциплины
create table courses (
  id bigint generated always as identity primary key,
  title text not null,
  teacher_id uuid references profiles(id)
);

-- Какие студенты записаны на какую дисциплину
create table course_members (
  course_id bigint not null references courses(id) on delete cascade,
  student_id uuid not null references profiles(id) on delete cascade,
  primary key (course_id, student_id)
);

-- Пары
create table lessons (
  id bigint generated always as identity primary key,
  course_id bigint not null references courses(id) on delete cascade,
  starts_at timestamptz not null,
  ends_at timestamptz not null,
  lesson_type text not null,
  format text not null check (format in ('offline', 'online')),
  room text,
  meet_url text
);

-- Включаем защиту строк на всех таблицах
alter table profiles enable row level security;
alter table courses enable row level security;
alter table course_members enable row level security;
alter table lessons enable row level security;

-- ВРЕМЕННО: читать дисциплины и пары может любой. Ужесточим, когда сделаем вход.
grant select on courses, lessons to anon, authenticated;
create policy "temp read courses" on courses for select to anon, authenticated using (true);
create policy "temp read lessons" on lessons for select to anon, authenticated using (true);

-- Функция: создать профиль для нового пользователя
create function public.handle_new_user()
returns trigger
language plpgsql
security definer set search_path = ''
as $$
begin
  insert into public.profiles (id, full_name, role, email)
  values (new.id, new.email, 'student', new.email);
  return new;
end;
$$;

-- Триггер: запускать функцию после добавления пользователя
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute procedure public.handle_new_user();

-- Убираем временные правила и доступ без входа
drop policy "temp read courses" on courses;
drop policy "temp read lessons" on lessons;
revoke select on courses, lessons from anon;

grant select on profiles, courses, course_members, lessons to authenticated;

-- Профиль: каждый видит только свой
create policy "read own profile" on profiles
  for select to authenticated
  using (id = auth.uid());

-- Запись на курс: студент видит только свои записи
create policy "read own memberships" on course_members
  for select to authenticated
  using (student_id = auth.uid());

-- Дисциплина: видит преподаватель, который её ведёт, или записанный студент
create policy "read my courses" on courses
  for select to authenticated
  using (
    teacher_id = auth.uid()
    or exists (
      select 1 from course_members m
      where m.course_id = courses.id and m.student_id = auth.uid()
    )
  );

-- Пара: видна, если видна её дисциплина
create policy "read lessons of my courses" on lessons
  for select to authenticated
  using (exists (select 1 from courses c where c.id = lessons.course_id));

-- Сессия отметки: преподаватель открыл отметку на паре
create table attendance_sessions (
  id bigint generated always as identity primary key,
  lesson_id bigint not null references lessons(id) on delete cascade,
  code text not null,
  code_expires_at timestamptz not null,
  is_open boolean not null default true,
  created_at timestamptz not null default now()
);

-- Отметки студентов
create table attendance (
  lesson_id bigint not null references lessons(id) on delete cascade,
  student_id uuid not null references profiles(id) on delete cascade,
  method text not null check (method in ('qr', 'code', 'manual')),
  marked_at timestamptz not null default now(),
  primary key (lesson_id, student_id)
);

alter table attendance_sessions enable row level security;
alter table attendance enable row level security;
grant select on attendance_sessions, attendance to authenticated;

-- Сессии отметки видит только преподаватель своей пары
create policy "teacher reads own sessions" on attendance_sessions
  for select to authenticated
  using (exists (
    select 1 from lessons l join courses c on c.id = l.course_id
    where l.id = attendance_sessions.lesson_id and c.teacher_id = auth.uid()
  ));

-- Студент видит свои отметки
create policy "student reads own attendance" on attendance
  for select to authenticated
  using (student_id = auth.uid());

-- Преподаватель видит отметки на своих парах
create policy "teacher reads attendance of own lessons" on attendance
  for select to authenticated
  using (exists (
    select 1 from lessons l join courses c on c.id = l.course_id
    where l.id = attendance.lesson_id and c.teacher_id = auth.uid()
  ));

-- Начать отметку
create function public.start_attendance(p_lesson_id bigint)
returns public.attendance_sessions
language plpgsql security definer set search_path = ''
as $$
declare
  result public.attendance_sessions;
begin
  if not exists (
    select 1 from public.lessons l join public.courses c on c.id = l.course_id
    where l.id = p_lesson_id and c.teacher_id = auth.uid()
  ) then
    raise exception 'Начать отметку может только преподаватель этой пары';
  end if;

  -- закрываем прошлые открытые отметки этой пары
  update public.attendance_sessions set is_open = false
  where lesson_id = p_lesson_id and is_open;

  insert into public.attendance_sessions (lesson_id, code, code_expires_at)
  values (p_lesson_id, gen_random_uuid()::text, now() + interval '35 seconds')
  returning * into result;

  return result;
end;
$$;

-- Обновить код
create function public.refresh_attendance_code(p_session_id bigint)
returns public.attendance_sessions
language plpgsql security definer set search_path = ''
as $$
declare
  result public.attendance_sessions;
begin
  update public.attendance_sessions s
  set code = gen_random_uuid()::text,
      code_expires_at = now() + interval '35 seconds'
  where s.id = p_session_id
    and s.is_open
    and exists (
      select 1 from public.lessons l join public.courses c on c.id = l.course_id
      where l.id = s.lesson_id and c.teacher_id = auth.uid()
    )
  returning * into result;

  if not found then
    raise exception 'Отметка не найдена или уже завершена';
  end if;

  return result;
end;
$$;

-- Завершить отметку
create function public.close_attendance(p_session_id bigint)
returns void
language plpgsql security definer set search_path = ''
as $$
begin
  update public.attendance_sessions s
  set is_open = false
  where s.id = p_session_id
    and exists (
      select 1 from public.lessons l join public.courses c on c.id = l.course_id
      where l.id = s.lesson_id and c.teacher_id = auth.uid()
    );
end;
$$;

alter table public.attendance_sessions add column short_code text;

-- Генерирует 4-значный код каждый раз, когда создаётся сессия или меняется QR-код
create function public.set_short_code()
returns trigger
language plpgsql
as $$
begin
  new.short_code := lpad(floor(random() * 10000)::text, 4, '0');
  return new;
end;
$$;

create trigger attendance_sessions_short_code
before insert or update of code on public.attendance_sessions
for each row execute function public.set_short_code();

create function public.get_lesson_roster(p_lesson_id bigint)
returns table (student_id uuid, full_name text, marked_at timestamptz, method text)
language plpgsql security definer set search_path = ''
as $$
begin
  if not exists (
    select 1 from public.lessons l
    join public.courses c on c.id = l.course_id
    where l.id = p_lesson_id and c.teacher_id = auth.uid()
  ) then
    raise exception 'Это не ваша пара';
  end if;

  return query
    select p.id, p.full_name, a.marked_at, a.method
    from public.lessons l
    join public.course_members m on m.course_id = l.course_id
    join public.profiles p on p.id = m.student_id
    left join public.attendance a
      on a.lesson_id = l.id and a.student_id = p.id
    where l.id = p_lesson_id
    order by p.full_name;
end;
$$;

create function public.mark_manually(p_lesson_id bigint, p_student_id uuid)
returns void
language plpgsql security definer set search_path = ''
as $$
begin
  if not exists (
    select 1 from public.lessons l
    join public.courses c on c.id = l.course_id
    where l.id = p_lesson_id and c.teacher_id = auth.uid()
  ) then
    raise exception 'Это не ваша пара';
  end if;

  if not exists (
    select 1 from public.lessons l
    join public.course_members m on m.course_id = l.course_id
    where l.id = p_lesson_id and m.student_id = p_student_id
  ) then
    raise exception 'Студент не записан на эту дисциплину';
  end if;

  insert into public.attendance (lesson_id, student_id, method)
  values (p_lesson_id, p_student_id, 'manual')
  on conflict (lesson_id, student_id) do nothing;
end;
$$;

alter publication supabase_realtime add table public.attendance;

create function public.unmark_attendance(p_lesson_id bigint, p_student_id uuid)
returns void
language plpgsql security definer set search_path = ''
as $$
begin
  if not exists (
    select 1 from public.lessons l
    join public.courses c on c.id = l.course_id
    where l.id = p_lesson_id and c.teacher_id = auth.uid()
  ) then
    raise exception 'Это не ваша пара';
  end if;

  delete from public.attendance
  where lesson_id = p_lesson_id and student_id = p_student_id;
end;
$$;

create table public.assignments (
  id bigint generated always as identity primary key,
  course_id bigint not null references public.courses(id) on delete cascade,
  title text not null,
  description text not null default '',
  due_at timestamptz not null,
  max_score int not null default 100 check (max_score > 0),
  created_at timestamptz not null default now()
);

alter table public.assignments enable row level security;
grant select, insert, update, delete on public.assignments to authenticated;

-- Читать: задания тех дисциплин, которые я вижу
create policy "read assignments of my courses"
on public.assignments for select to authenticated
using (
  exists (select 1 from public.courses c where c.id = assignments.course_id)
);

-- Создавать, менять, удалять: только преподаватель своей дисциплины
create policy "teacher manages own assignments"
on public.assignments for all to authenticated
using (
  exists (
    select 1 from public.courses c
    where c.id = assignments.course_id and c.teacher_id = auth.uid()
  )
)
with check (
  exists (
    select 1 from public.courses c
    where c.id = assignments.course_id and c.teacher_id = auth.uid()
  )
);

alter table public.assignments
  add column available_from timestamptz not null default now(),
  add column close_at timestamptz,
  add column late_penalty int not null default 0 check (late_penalty >= 0),
  add column attachment_path text,
  add column attachment_name text,
  add constraint assignments_close_after_due
    check (close_at is null or close_at >= due_at);

drop policy "read assignments of my courses" on public.assignments;

create policy "read open assignments of my courses"
on public.assignments for select to authenticated
using (
  available_from <= now()
  and exists (select 1 from public.courses c where c.id = assignments.course_id)
);

create function public.is_assignment_teacher(p_assignment_id bigint)
returns boolean
language sql stable security definer set search_path = ''
as $$
  select exists (
    select 1 from public.assignments a
    join public.courses c on c.id = a.course_id
    where a.id = p_assignment_id and c.teacher_id = auth.uid()
  );
$$;

create table public.submissions (
  id bigint generated always as identity primary key,
  assignment_id bigint not null references public.assignments(id) on delete cascade,
  student_id uuid not null references public.profiles(id) on delete cascade,
  comment text not null default '',
  file_path text,
  file_name text,
  submitted_at timestamptz not null default now(),
  unique (assignment_id, student_id)
);

alter table public.submissions enable row level security;
grant select on public.submissions to authenticated;

create policy "student reads own submissions"
on public.submissions for select to authenticated
using (student_id = auth.uid());

create policy "teacher reads submissions of own assignments"
on public.submissions for select to authenticated
using (public.is_assignment_teacher(assignment_id));

create or replace function public.submit_assignment(
  p_assignment_id bigint,
  p_comment text,
  p_file_path text,
  p_file_name text
)
returns void
language plpgsql security definer set search_path = ''
as $$
declare
  v_assignment public.assignments%rowtype;
begin
  -- 1. Задание есть и студент записан на дисциплину
  select a.* into v_assignment
  from public.assignments a
  join public.course_members m
    on m.course_id = a.course_id and m.student_id = auth.uid()
  where a.id = p_assignment_id;

  if not found then
    raise exception 'Задание не найдено';
  end if;

  -- 2. Задание уже открыто
  if v_assignment.available_from > now() then
    raise exception 'Задание ещё не открыто';
  end if;

  -- 3. Приём ещё не закрыт
  if now() > coalesce(v_assignment.close_at, v_assignment.due_at) then
    raise exception 'Приём работ по заданию закрыт';
  end if;

    -- 3б. Работа ещё не оценена
  if exists (
    select 1 from public.submissions s
    where s.assignment_id = p_assignment_id
      and s.student_id = auth.uid()
      and s.score is not null
  ) then
    raise exception 'Работа уже оценена, пересдать нельзя';
  end if;

  -- 4. Есть хоть что-то: текст или файл
  if coalesce(trim(p_comment), '') = '' and p_file_path is null then
    raise exception 'Напишите ответ или прикрепите файл';
  end if;

  -- 5. Файл лежит в СВОЕЙ папке
  if p_file_path is not null
     and p_file_path not like ('submissions/' || p_assignment_id || '/' || auth.uid() || '/%') then
    raise exception 'Неверный путь к файлу';
  end if;

  -- Сохраняем или заменяем прошлую сдачу
  insert into public.submissions
    (assignment_id, student_id, comment, file_path, file_name, submitted_at)
  values
    (p_assignment_id, auth.uid(), coalesce(trim(p_comment), ''), p_file_path, p_file_name, now())
  on conflict (assignment_id, student_id) do update set
    comment = excluded.comment,
    file_path = excluded.file_path,
    file_name = excluded.file_name,
    submitted_at = now();
end;
$$;

create function public.get_assignment_submissions(p_assignment_id bigint)
returns table (
  student_id uuid, full_name text, submitted_at timestamptz,
  comment text, file_path text, file_name text
)
language plpgsql security definer set search_path = ''
as $$
begin
  if not public.is_assignment_teacher(p_assignment_id) then
    raise exception 'Это не ваше задание';
  end if;

  return query
    select p.id, p.full_name, s.submitted_at, s.comment, s.file_path, s.file_name
    from public.assignments a
    join public.course_members m on m.course_id = a.course_id
    join public.profiles p on p.id = m.student_id
    left join public.submissions s
      on s.assignment_id = a.id and s.student_id = p.id
    where a.id = p_assignment_id
    order by p.full_name;
end;
$$;

insert into storage.buckets (id, name, public, file_size_limit)
values ('files', 'files', false, 10485760);

-- Читать
create policy "read files" on storage.objects
for select to authenticated
using (
  bucket_id = 'files' and
  case (storage.foldername(name))[1]
    when 'assignments' then exists (
      select 1 from public.assignments a
      where a.id = ((storage.foldername(name))[2])::bigint
    )
    when 'submissions' then
      (storage.foldername(name))[3] = auth.uid()::text
      or public.is_assignment_teacher(((storage.foldername(name))[2])::bigint)
    else false
  end
);

-- Загружать
create policy "upload files" on storage.objects
for insert to authenticated
with check (
  bucket_id = 'files' and
  case (storage.foldername(name))[1]
    when 'assignments' then
      public.is_assignment_teacher(((storage.foldername(name))[2])::bigint)
    when 'submissions' then
      (storage.foldername(name))[3] = auth.uid()::text
    else false
  end
);

-- Приём с опозданием: ещё 3 дня после срока, −2 балла за день
update public.assignments
set close_at = due_at + interval '3 days', late_penalty = 2
where title = 'Экран входа на React Native';

-- Задание, которое откроется только через 2 дня
insert into public.assignments (course_id, title, description, available_from, due_at)
select id, 'Курсовая: схема базы данных',
  'Задание откроется позже.',
  now() + interval '2 days', now() + interval '9 days'
from public.courses where title = 'Базы данных';

alter table public.submissions
  add column score int,
  add column penalty int not null default 0,
  add column final_score int,
  add column feedback text not null default '',
  add column graded_at timestamptz;

create function public.grade_submission(
  p_assignment_id bigint,
  p_student_id uuid,
  p_score int,
  p_feedback text
)
returns void
language plpgsql security definer set search_path = ''
as $$
declare
  v_max int;
  v_due timestamptz;
  v_penalty_per_day int;
  v_submitted timestamptz;
  v_late_days int;
begin
  if not public.is_assignment_teacher(p_assignment_id) then
    raise exception 'Это не ваше задание';
  end if;

  select a.max_score, a.due_at, a.late_penalty
  into v_max, v_due, v_penalty_per_day
  from public.assignments a
  where a.id = p_assignment_id;

  if p_score is null or p_score < 0 or p_score > v_max then
    raise exception 'Балл должен быть от 0 до %', v_max;
  end if;

  select s.submitted_at into v_submitted
  from public.submissions s
  where s.assignment_id = p_assignment_id and s.student_id = p_student_id;

  if v_submitted is null then
    raise exception 'Студент не сдал работу';
  end if;

  -- Дни опоздания: начатый день считается полным
  v_late_days := greatest(0, ceil(extract(epoch from (v_submitted - v_due)) / 86400))::int;

  update public.submissions set
    score = p_score,
    penalty = v_late_days * v_penalty_per_day,
    final_score = greatest(p_score - v_late_days * v_penalty_per_day, 0),
    feedback = coalesce(trim(p_feedback), ''),
    graded_at = now()
  where assignment_id = p_assignment_id and student_id = p_student_id;
end;
$$;

drop function public.get_assignment_submissions(bigint);

create function public.get_assignment_submissions(p_assignment_id bigint)
returns table (
  student_id uuid, full_name text, submitted_at timestamptz,
  comment text, file_path text, file_name text,
  score int, penalty int, final_score int, feedback text
)
language plpgsql security definer set search_path = ''
as $$
begin
  if not public.is_assignment_teacher(p_assignment_id) then
    raise exception 'Это не ваше задание';
  end if;

  return query
    select p.id, p.full_name, s.submitted_at, s.comment, s.file_path, s.file_name,
           s.score, s.penalty, s.final_score, s.feedback
    from public.assignments a
    join public.course_members m on m.course_id = a.course_id
    join public.profiles p on p.id = m.student_id
    left join public.submissions s
      on s.assignment_id = a.id and s.student_id = p.id
    where a.id = p_assignment_id
    order by p.full_name;
end;
$$;

create function public.get_my_attendance_stats()
returns table (course_id bigint, course_title text, total bigint, attended bigint)
language sql stable set search_path = ''
as $$
  select
    c.id,
    c.title,
    count(l.id) filter (where l.starts_at <= now()),
    count(a.lesson_id)
  from public.courses c
  join public.course_members m
    on m.course_id = c.id and m.student_id = auth.uid()
  left join public.lessons l on l.course_id = c.id
  left join public.attendance a
    on a.lesson_id = l.id and a.student_id = auth.uid()
  group by c.id, c.title
  order by c.title;
$$;

create function public.get_course_journal(p_course_id bigint)
returns table (
  student_id uuid, full_name text,
  lesson_id bigint, starts_at timestamptz, marked boolean
)
language plpgsql security definer set search_path = ''
as $$
begin
  if not exists (
    select 1 from public.courses c
    where c.id = p_course_id and c.teacher_id = auth.uid()
  ) then
    raise exception 'Это не ваша дисциплина';
  end if;

  return query
    select p.id, p.full_name, l.id, l.starts_at, (a.lesson_id is not null)
    from public.course_members m
    join public.profiles p on p.id = m.student_id
    join public.lessons l on l.course_id = m.course_id and l.starts_at <= now()
    left join public.attendance a
      on a.lesson_id = l.id and a.student_id = p.id
    where m.course_id = p_course_id
    order by p.full_name, l.starts_at;
end;
$$;

create table public.code_attempts (
  id bigint generated always as identity primary key,
  student_id uuid not null references public.profiles(id) on delete cascade,
  attempted_at timestamptz not null default now()
);

alter table public.code_attempts enable row level security;

create index code_attempts_student_time
on public.code_attempts (student_id, attempted_at);

create or replace function public.mark_attendance(p_code text)
returns bigint
language plpgsql security definer set search_path = ''
as $$
declare
  v_lesson_id bigint;
  v_method text := 'qr';
begin
  -- 0. Не слишком ли много неверных попыток
  if (
    select count(*) from public.code_attempts
    where student_id = auth.uid()
      and attempted_at > now() - interval '5 minutes'
  ) >= 5 then
    raise exception 'Слишком много неверных попыток. Подождите 5 минут';
  end if;

  -- 1а. Код из QR
  select s.lesson_id into v_lesson_id
  from public.attendance_sessions s
  where s.code = p_code and s.is_open and s.code_expires_at > now();

  -- 1б. 4-значный код: только онлайн-пары дисциплин этого студента
  if v_lesson_id is null then
    select s.lesson_id into v_lesson_id
    from public.attendance_sessions s
    join public.lessons l on l.id = s.lesson_id
    join public.course_members m on m.course_id = l.course_id
    where s.short_code = p_code
      and s.is_open and s.code_expires_at > now()
      and l.format = 'online'
      and m.student_id = auth.uid()
    limit 1;
    v_method := 'code';
  end if;

  -- Код не подошёл: запоминаем попытку и возвращаем null (не raise — иначе запись откатится)
  if v_lesson_id is null then
    insert into public.code_attempts (student_id) values (auth.uid());
    return null;
  end if;

  -- 2. Записан ли студент на эту дисциплину
  if not exists (
    select 1 from public.lessons l
    join public.course_members m on m.course_id = l.course_id
    where l.id = v_lesson_id and m.student_id = auth.uid()
  ) then
    raise exception 'Вы не записаны на эту дисциплину';
  end if;

  -- 3. Не отмечался ли уже
  if exists (
    select 1 from public.attendance a
    where a.lesson_id = v_lesson_id and a.student_id = auth.uid()
  ) then
    raise exception 'Вы уже отметились на этой паре';
  end if;

  -- 4. Сохраняем
  insert into public.attendance (lesson_id, student_id, method)
  values (v_lesson_id, auth.uid(), v_method);

  return v_lesson_id;
end;
$$;

alter function public.set_short_code() set search_path = '';

-- =====================================================================
-- ВЕРСИЯ 2.0. Группы и роли эдвайзера и администратора (день 15)
-- =====================================================================

-- 2. Группы — отдельная таблица с куратором (эдвайзером)
create table public.groups (
  id bigint generated always as identity primary key,
  name text not null unique,
  advisor_id uuid references public.profiles(id) on delete set null
);

alter table public.groups enable row level security;
grant select, insert, update, delete on public.groups to authenticated;

-- 3. У профиля — ссылка на группу
alter table public.profiles
  add column group_id bigint references public.groups(id) on delete set null;

-- 5. Функции-помощники для правил доступа.
--    security definer — проверяют в обход RLS, поэтому правила не ссылаются
--    друг на друга по кругу (infinite recursion).
create function public.is_admin()
returns boolean
language sql stable security definer set search_path = ''
as $$
  select exists (
    select 1 from public.profiles
    where id = auth.uid() and role = 'admin'
  );
$$;

create function public.is_group_advisor(p_group_id bigint)
returns boolean
language sql stable security definer set search_path = ''
as $$
  select exists (
    select 1 from public.groups
    where id = p_group_id and advisor_id = auth.uid()
  );
$$;

create function public.my_group_id()
returns bigint
language sql stable security definer set search_path = ''
as $$
  select group_id from public.profiles where id = auth.uid();
$$;

-- 6. Правила для групп
-- Читать: администратор — все; эдвайзер — свои; студент — свою
create policy "read groups" on public.groups
  for select to authenticated
  using (
    public.is_admin()
    or advisor_id = auth.uid()
    or id = public.my_group_id()
  );

-- Создавать, менять, удалять — только администратор
create policy "admin manages groups" on public.groups
  for all to authenticated
  using (public.is_admin())
  with check (public.is_admin());

-- 7. Новые правила чтения профилей (старое «только свой» остаётся)
create policy "admin reads all profiles" on public.profiles
  for select to authenticated
  using (public.is_admin());

create policy "advisor reads students of own groups" on public.profiles
  for select to authenticated
  using (public.is_group_advisor(group_id));

-- 8. Администратор видит все дисциплины, записи и пары (понадобится в днях 17–19)
create policy "admin reads all courses" on public.courses
  for select to authenticated
  using (public.is_admin());

create policy "admin reads all memberships" on public.course_members
  for select to authenticated
  using (public.is_admin());

create policy "admin reads all lessons" on public.lessons
  for select to authenticated
  using (public.is_admin());

-- ---------------------------------------------------------------------
-- Управление пользователями (день 16)
-- ---------------------------------------------------------------------

-- 3. Смена роли и группы — только администратор
create function public.admin_update_user(
  p_user_id uuid,
  p_role text,
  p_group_id bigint
)
returns void
language plpgsql security definer set search_path = ''
as $$
begin
  if not public.is_admin() then
    raise exception 'Только администратор может менять роли';
  end if;

  if p_role not in ('student', 'teacher', 'advisor', 'admin') then
    raise exception 'Неизвестная роль';
  end if;

  -- Защита от «запереть самого себя»: последний админ не может стать студентом
  if p_user_id = auth.uid() and p_role <> 'admin' then
    raise exception 'Нельзя снять роль администратора с самого себя';
  end if;

  update public.profiles
  set role = p_role,
      group_id = case when p_role = 'student' then p_group_id else null end
  where id = p_user_id;

  if not found then
    raise exception 'Пользователь не найден';
  end if;

  -- Перестал быть эдвайзером — снимаем его с кураторства групп
  if p_role <> 'advisor' then
    update public.groups set advisor_id = null where advisor_id = p_user_id;
  end if;
end;
$$;

-- Права для серверной функции admin-create-user (service_role обходит RLS, но не GRANT)
grant select, update on public.profiles to service_role;

-- ---------------------------------------------------------------------
-- Управление группами (день 17)
-- ---------------------------------------------------------------------

-- 1. Куратором может быть только эдвайзер.
--    Это триггер: проверка срабатывает при ЛЮБОЙ записи в groups,
--    кто бы и откуда её ни делал — из приложения, из SQL Editor, из функции.
create function public.check_group_advisor()
returns trigger
language plpgsql set search_path = ''
as $$
begin
  if new.advisor_id is not null and not exists (
    select 1 from public.profiles
    where id = new.advisor_id and role = 'advisor'
  ) then
    raise exception 'Куратором можно назначить только эдвайзера';
  end if;
  return new;
end;
$$;

create trigger groups_check_advisor
before insert or update of advisor_id on public.groups
for each row execute function public.check_group_advisor();

-- 2. Перевести студента в группу (или убрать из группы: p_group_id = null)
create function public.admin_set_group(p_student_id uuid, p_group_id bigint)
returns void
language plpgsql security definer set search_path = ''
as $$
begin
  if not public.is_admin() then
    raise exception 'Только администратор может менять состав групп';
  end if;

  if not exists (
    select 1 from public.profiles where id = p_student_id and role = 'student'
  ) then
    raise exception 'В группу можно добавить только студента';
  end if;

  update public.profiles
  set group_id = p_group_id,
      -- старое текстовое поле — для совместимости с версией 1.0
      group_name = (select name from public.groups where id = p_group_id)
  where id = p_student_id;
end;
$$;

-- =====================================================================
-- День 18. Дисциплины: создание, преподаватель, запись групп
-- =====================================================================

-- 1. Какие группы записаны на какую дисциплину.
--    Запись делается для всей группы сразу, а course_members
--    (на ней работает вся версия 1.0) заполняется автоматически триггерами.
create table public.course_groups (
  course_id bigint not null references public.courses(id) on delete cascade,
  group_id bigint not null references public.groups(id) on delete cascade,
  primary key (course_id, group_id)
);

alter table public.course_groups enable row level security;
grant select, insert, delete on public.course_groups to authenticated;

-- 2. Администратор управляет дисциплинами
grant insert, update, delete on public.courses to authenticated;

create policy "admin manages courses" on public.courses
  for all to authenticated
  using (public.is_admin())
  with check (public.is_admin());

-- 3. Правила для записей групп
-- Читать: администратор; преподаватель дисциплины; куратор группы; студент своей группы
create policy "read course groups" on public.course_groups
  for select to authenticated
  using (
    public.is_admin()
    or public.is_group_advisor(group_id)
    or group_id = public.my_group_id()
    or exists (
      select 1 from public.courses c
      where c.id = course_groups.course_id and c.teacher_id = auth.uid()
    )
  );

-- Записывать и отписывать — только администратор
create policy "admin manages course groups" on public.course_groups
  for all to authenticated
  using (public.is_admin())
  with check (public.is_admin());

-- 4. Преподавателем дисциплины может быть только преподаватель
create function public.check_course_teacher()
returns trigger
language plpgsql set search_path = ''
as $$
begin
  if new.teacher_id is not null and not exists (
    select 1 from public.profiles
    where id = new.teacher_id and role = 'teacher'
  ) then
    raise exception 'Вести дисциплину может только преподаватель';
  end if;
  return new;
end;
$$;

create trigger courses_check_teacher
before insert or update of teacher_id on public.courses
for each row execute function public.check_course_teacher();

-- 5. Синхронизация course_members.
--    security definer — триггер пишет в course_members, куда у пользователей нет прав.

-- 5а. Группу записали → все её студенты записаны на дисциплину
create function public.course_group_added()
returns trigger
language plpgsql security definer set search_path = ''
as $$
begin
  insert into public.course_members (course_id, student_id)
  select new.course_id, p.id
  from public.profiles p
  where p.group_id = new.group_id and p.role = 'student'
  on conflict do nothing;
  return new;
end;
$$;

create trigger course_groups_added
after insert on public.course_groups
for each row execute function public.course_group_added();

-- 5б. Группу отписали → её студенты отписаны
create function public.course_group_removed()
returns trigger
language plpgsql security definer set search_path = ''
as $$
begin
  delete from public.course_members m
  using public.profiles p
  where m.course_id = old.course_id
    and m.student_id = p.id
    and p.group_id = old.group_id;
  return old;
end;
$$;

create trigger course_groups_removed
after delete on public.course_groups
for each row execute function public.course_group_removed();

-- 5в. Студента перевели в другую группу → дисциплины старой группы убираются,
--     дисциплины новой группы добавляются
create function public.student_group_changed()
returns trigger
language plpgsql security definer set search_path = ''
as $$
begin
  if old.group_id is not null then
    delete from public.course_members m
    using public.course_groups cg
    where cg.group_id = old.group_id
      and m.course_id = cg.course_id
      and m.student_id = new.id;
  end if;

  if new.group_id is not null and new.role = 'student' then
    insert into public.course_members (course_id, student_id)
    select cg.course_id, new.id
    from public.course_groups cg
    where cg.group_id = new.group_id
    on conflict do nothing;
  end if;

  return new;
end;
$$;

create trigger profiles_group_changed
after update of group_id on public.profiles
for each row
when (old.group_id is distinct from new.group_id)
execute function public.student_group_changed();


-- 7. Закрываем «известное ограничение» дня 16:
--    перестал быть преподавателем — дисциплины остаются без преподавателя
create or replace function public.admin_update_user(
  p_user_id uuid,
  p_role text,
  p_group_id bigint
)
returns void
language plpgsql security definer set search_path = ''
as $$
begin
  if not public.is_admin() then
    raise exception 'Только администратор может менять роли';
  end if;

  if p_role not in ('student', 'teacher', 'advisor', 'admin') then
    raise exception 'Неизвестная роль';
  end if;

  if p_user_id = auth.uid() and p_role <> 'admin' then
    raise exception 'Нельзя снять роль администратора с самого себя';
  end if;

  update public.profiles
  set role = p_role,
      group_id = case when p_role = 'student' then p_group_id else null end,
      group_name = case when p_role = 'student'
        then (select name from public.groups where id = p_group_id) else null end
  where id = p_user_id;

  if not found then
    raise exception 'Пользователь не найден';
  end if;

  if p_role <> 'advisor' then
    update public.groups set advisor_id = null where advisor_id = p_user_id;
  end if;

  if p_role <> 'teacher' then
    update public.courses set teacher_id = null where teacher_id = p_user_id;
  end if;
end;
$$;

-- =====================================================================
-- День 19. Расписание: создание пар с повтором по неделям
-- =====================================================================

-- 1. Администратор может удалять и менять отдельные пары
grant update, delete on public.lessons to authenticated;

create policy "admin manages lessons" on public.lessons
  for all to authenticated
  using (public.is_admin())
  with check (public.is_admin());

-- 2. Создать серию пар: первая пара + та же пара каждую неделю, p_weeks раз.
--    Всё в одной функции = в одной транзакции: либо создаются все пары, либо ни одной.
create function public.admin_create_lessons(
  p_course_id bigint,
  p_first_start timestamptz,
  p_duration_minutes int,
  p_weeks int,
  p_lesson_type text,
  p_format text,
  p_room text,
  p_meet_url text
)
returns int
language plpgsql security definer set search_path = ''
as $$
declare
  v_start timestamptz;
  v_end timestamptz;
  v_room text := nullif(trim(p_room), '');
  v_url text := nullif(trim(p_meet_url), '');
  v_busy timestamptz;
  v_teacher uuid;
begin
  if not public.is_admin() then
    raise exception 'Только администратор может составлять расписание';
  end if;

  if not exists (select 1 from public.courses where id = p_course_id) then
    raise exception 'Дисциплина не найдена';
  end if;

  select teacher_id into v_teacher from public.courses where id = p_course_id;

  if p_weeks is null or p_weeks < 1 or p_weeks > 20 then
    raise exception 'Количество недель — от 1 до 20';
  end if;

  if p_duration_minutes is null or p_duration_minutes < 30 or p_duration_minutes > 240 then
    raise exception 'Длительность пары — от 30 до 240 минут';
  end if;

  if coalesce(trim(p_lesson_type), '') = '' then
    raise exception 'Укажите тип занятия';
  end if;

  if p_format = 'offline' and v_room is null then
    raise exception 'Для офлайн-пары укажите аудиторию';
  end if;

  if p_format = 'online' and (v_url is null or v_url not like 'https://%') then
    raise exception 'Для онлайн-пары укажите ссылку, начинающуюся с https://';
  end if;

  if p_format not in ('offline', 'online') then
    raise exception 'Формат — офлайн или онлайн';
  end if;

  for i in 0 .. p_weeks - 1 loop
    v_start := p_first_start + make_interval(weeks => i);
    v_end := v_start + make_interval(mins => p_duration_minutes);

    -- Аудитория не должна быть занята другой парой в это же время
    if p_format = 'offline' then
      select l.starts_at into v_busy
      from public.lessons l
      where l.room = v_room
        and l.starts_at < v_end
        and l.ends_at > v_start
      limit 1;

      if found then
        raise exception 'Аудитория % занята %', v_room,
          to_char(v_busy at time zone interval '+05:00', 'DD.MM в HH24:MI');
      end if;
    end if;

    -- Преподаватель не должен вести другую пару в это же время
    if v_teacher is not null then
      select l.starts_at into v_busy
      from public.lessons l
      join public.courses c on c.id = l.course_id
      where c.teacher_id = v_teacher
        and l.starts_at < v_end
        and l.ends_at > v_start
      limit 1;

      if found then
        raise exception 'У преподавателя уже есть пара %',
          to_char(v_busy at time zone interval '+05:00', 'DD.MM в HH24:MI');
      end if;
    end if;

    insert into public.lessons
      (course_id, starts_at, ends_at, lesson_type, format, room, meet_url)
    values
      (p_course_id, v_start, v_end, trim(p_lesson_type), p_format,
       case when p_format = 'offline' then v_room end,
       case when p_format = 'online' then v_url end);
  end loop;

  return p_weeks;
end;
$$;

-- =====================================================================
-- День 20. Доводка прав для четырёх ролей
-- =====================================================================

-- Преподаватель видит группы, записанные на его дисциплины
-- (без этого в списках у преподавателя вместо названия группы был бы null)
create function public.is_group_of_my_courses(p_group_id bigint)
returns boolean
language sql stable security definer set search_path = ''
as $$
  select exists (
    select 1 from public.course_groups cg
    join public.courses c on c.id = cg.course_id
    where cg.group_id = p_group_id and c.teacher_id = auth.uid()
  );
$$;

create policy "teacher reads groups of own courses" on public.groups
  for select to authenticated
  using (public.is_group_of_my_courses(id));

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

-- =====================================================================
-- День 23. Объявления: преподаватель — дисциплине, эдвайзер — группе,
-- администратор — всем
-- =====================================================================

create table public.announcements (
  id bigint generated always as identity primary key,
  author_id uuid not null references public.profiles(id) on delete cascade,
  scope text not null check (scope in ('all', 'group', 'course')),
  group_id bigint references public.groups(id) on delete cascade,
  course_id bigint references public.courses(id) on delete cascade,
  title text not null check (length(trim(title)) > 0),
  body text not null default '',
  created_at timestamptz not null default now(),
  -- адресат указан ровно один и соответствует типу
  constraint announcements_target check (
    (scope = 'all' and group_id is null and course_id is null) or
    (scope = 'group' and group_id is not null and course_id is null) or
    (scope = 'course' and course_id is not null and group_id is null)
  )
);

create index announcements_created on public.announcements (created_at desc);

alter table public.announcements enable row level security;
grant select, delete on public.announcements to authenticated;

-- Читать: всем — общие; группе — её студентам и куратору;
-- дисциплине — тем, кто видит дисциплину (RLS courses: преподаватель и записанные);
-- автор и администратор — всё
create policy "read announcements" on public.announcements
  for select to authenticated
  using (
    scope = 'all'
    or author_id = auth.uid()
    or public.is_admin()
    or (scope = 'group' and (group_id = public.my_group_id()
                             or public.is_group_advisor(group_id)))
    or (scope = 'course' and exists (
          select 1 from public.courses c where c.id = announcements.course_id))
  );

-- Удалять: автор или администратор
create policy "delete own announcements" on public.announcements
  for delete to authenticated
  using (author_id = auth.uid() or public.is_admin());

-- Опубликовать. Кому можно писать — решает функция, а не приложение
create function public.create_announcement(
  p_scope text,
  p_target_id bigint,
  p_title text,
  p_body text
)
returns bigint
language plpgsql security definer set search_path = ''
as $$
declare
  v_id bigint;
begin
  if coalesce(trim(p_title), '') = '' then
    raise exception 'Введите заголовок';
  end if;

  if p_scope = 'all' then
    if not public.is_admin() then
      raise exception 'Объявление для всех публикует только администратор';
    end if;
  elsif p_scope = 'group' then
    if not (public.is_group_advisor(p_target_id) or public.is_admin()) then
      raise exception 'Писать группе может только её куратор';
    end if;
  elsif p_scope = 'course' then
    if not (public.is_admin() or exists (
      select 1 from public.courses where id = p_target_id and teacher_id = auth.uid()
    )) then
      raise exception 'Писать дисциплине может только её преподаватель';
    end if;
  else
    raise exception 'Неизвестный адресат';
  end if;

  insert into public.announcements (author_id, scope, group_id, course_id, title, body)
  values (
    auth.uid(), p_scope,
    case when p_scope = 'group' then p_target_id end,
    case when p_scope = 'course' then p_target_id end,
    trim(p_title), coalesce(trim(p_body), '')
  )
  returning id into v_id;

  return v_id;
end;
$$;

-- Лента: объявления с именем автора и адресатом.
-- Функция нужна, потому что студент по RLS не видит профиль преподавателя.
-- security invoker (по умолчанию) — сами объявления фильтрует RLS выше,
-- а имена авторов и названия берёт вспомогательная definer-функция.
create function public.announcement_meta(p_id bigint)
returns table (author_name text, target_name text)
language sql stable security definer set search_path = ''
as $$
  select p.full_name,
         case a.scope
           when 'all' then 'Всем'
           when 'group' then (select g.name from public.groups g where g.id = a.group_id)
           else (select c.title from public.courses c where c.id = a.course_id)
         end
  from public.announcements a
  join public.profiles p on p.id = a.author_id
  where a.id = p_id;
$$;

create function public.get_announcements(p_limit int default 30)
returns table (
  id bigint,
  scope text,
  title text,
  body text,
  created_at timestamptz,
  author_id uuid,
  author_name text,
  target_name text
)
language sql stable set search_path = ''
as $$
  select a.id, a.scope, a.title, a.body, a.created_at, a.author_id,
         m.author_name, m.target_name
  from public.announcements a
  cross join lateral public.announcement_meta(a.id) m
  order by a.created_at desc
  limit p_limit;
$$;

alter publication supabase_realtime add table public.announcements;

-- =====================================================================
-- День 24. Чат: таблицы, правила, автоматические чаты групп и дисциплин
-- =====================================================================

-- 1. Диалог: личный, группы или дисциплины
create table public.conversations (
  id bigint generated always as identity primary key,
  kind text not null check (kind in ('direct', 'group', 'course')),
  group_id bigint unique references public.groups(id) on delete cascade,
  course_id bigint unique references public.courses(id) on delete cascade,
  created_at timestamptz not null default now(),
  last_message_at timestamptz,
  constraint conversations_target check (
    (kind = 'direct' and group_id is null and course_id is null) or
    (kind = 'group' and group_id is not null and course_id is null) or
    (kind = 'course' and course_id is not null and group_id is null)
  )
);

-- 2. Участники и до какого момента каждый прочитал диалог
create table public.conversation_members (
  conversation_id bigint not null references public.conversations(id) on delete cascade,
  user_id uuid not null references public.profiles(id) on delete cascade,
  last_read_at timestamptz not null default now(),
  primary key (conversation_id, user_id)
);

create index conversation_members_user on public.conversation_members (user_id);

-- 3. Сообщения
create table public.messages (
  id bigint generated always as identity primary key,
  conversation_id bigint not null references public.conversations(id) on delete cascade,
  author_id uuid not null references public.profiles(id) on delete cascade,
  body text not null default '',
  file_path text,
  file_name text,
  created_at timestamptz not null default now(),
  constraint messages_not_empty check (length(trim(body)) > 0 or file_path is not null),
  constraint messages_length check (length(body) <= 4000)
);

create index messages_conversation_time on public.messages (conversation_id, created_at desc);

-- 4. Помощник: состою ли я в диалоге (definer — чтобы правила не зациклились)
create function public.is_conversation_member(p_conversation_id bigint)
returns boolean
language sql stable security definer set search_path = ''
as $$
  select exists (
    select 1 from public.conversation_members
    where conversation_id = p_conversation_id and user_id = auth.uid()
  );
$$;

-- 5. Правила. Администратор чужие переписки НЕ читает — исключения для него нет.
alter table public.conversations enable row level security;
alter table public.conversation_members enable row level security;
alter table public.messages enable row level security;

grant select on public.conversations, public.conversation_members to authenticated;
grant select, insert on public.messages to authenticated;

create policy "members read conversations" on public.conversations
  for select to authenticated
  using (public.is_conversation_member(id));

create policy "members read members" on public.conversation_members
  for select to authenticated
  using (public.is_conversation_member(conversation_id));

create policy "members read messages" on public.messages
  for select to authenticated
  using (public.is_conversation_member(conversation_id));

-- Писать: только от своего имени и только в свой диалог
create policy "members send messages" on public.messages
  for insert to authenticated
  with check (author_id = auth.uid() and public.is_conversation_member(conversation_id));

-- 6. Время последнего сообщения — для сортировки списка диалогов
create function public.touch_conversation()
returns trigger
language plpgsql security definer set search_path = ''
as $$
begin
  update public.conversations set last_message_at = new.created_at
  where id = new.conversation_id;
  -- автор своё сообщение прочитал
  update public.conversation_members set last_read_at = new.created_at
  where conversation_id = new.conversation_id and user_id = new.author_id;
  return new;
end;
$$;

create trigger messages_touch_conversation
after insert on public.messages
for each row execute function public.touch_conversation();

-- 7. Автоматический состав чатов групп и дисциплин.
--    Чат группы: студенты группы + куратор. Чат дисциплины: записанные студенты + преподаватель.

-- Добавить / убрать участника (on conflict — если уже есть)
create function public.chat_add(p_conversation_id bigint, p_user_id uuid)
returns void
language sql security definer set search_path = ''
as $$
  insert into public.conversation_members (conversation_id, user_id)
  select p_conversation_id, p_user_id
  where p_conversation_id is not null and p_user_id is not null
  on conflict do nothing;
$$;

create function public.chat_remove(p_conversation_id bigint, p_user_id uuid)
returns void
language sql security definer set search_path = ''
as $$
  delete from public.conversation_members
  where conversation_id = p_conversation_id and user_id = p_user_id;
$$;

revoke execute on function public.chat_add(bigint, uuid) from public, anon, authenticated;
revoke execute on function public.chat_remove(bigint, uuid) from public, anon, authenticated;

-- 7а. Новая группа → чат группы с куратором
create function public.group_chat_sync()
returns trigger
language plpgsql security definer set search_path = ''
as $$
declare
  v_conv bigint;
begin
  if tg_op = 'INSERT' then
    insert into public.conversations (kind, group_id) values ('group', new.id)
    returning id into v_conv;
  else
    select id into v_conv from public.conversations where group_id = new.id;
    perform public.chat_remove(v_conv, old.advisor_id);
  end if;
  perform public.chat_add(v_conv, new.advisor_id);
  return new;
end;
$$;

create trigger groups_chat_insert
after insert on public.groups
for each row execute function public.group_chat_sync();

create trigger groups_chat_advisor
after update of advisor_id on public.groups
for each row when (old.advisor_id is distinct from new.advisor_id)
execute function public.group_chat_sync();

-- 7б. Студента перевели в другую группу → меняется чат группы
create function public.student_group_chat_sync()
returns trigger
language plpgsql security definer set search_path = ''
as $$
begin
  perform public.chat_remove(
    (select id from public.conversations where group_id = old.group_id), new.id);
  if new.role = 'student' then
    perform public.chat_add(
      (select id from public.conversations where group_id = new.group_id), new.id);
  end if;
  return new;
end;
$$;

create trigger profiles_group_chat
after update of group_id on public.profiles
for each row when (old.group_id is distinct from new.group_id)
execute function public.student_group_chat_sync();

-- 7в. Новая дисциплина → чат дисциплины с преподавателем; смена преподавателя
create function public.course_chat_sync()
returns trigger
language plpgsql security definer set search_path = ''
as $$
declare
  v_conv bigint;
begin
  if tg_op = 'INSERT' then
    insert into public.conversations (kind, course_id) values ('course', new.id)
    returning id into v_conv;
  else
    select id into v_conv from public.conversations where course_id = new.id;
    perform public.chat_remove(v_conv, old.teacher_id);
  end if;
  perform public.chat_add(v_conv, new.teacher_id);
  return new;
end;
$$;

create trigger courses_chat_insert
after insert on public.courses
for each row execute function public.course_chat_sync();

create trigger courses_chat_teacher
after update of teacher_id on public.courses
for each row when (old.teacher_id is distinct from new.teacher_id)
execute function public.course_chat_sync();

-- 7г. Студента записали на дисциплину / отписали → чат дисциплины
create function public.course_member_chat_sync()
returns trigger
language plpgsql security definer set search_path = ''
as $$
begin
  if tg_op = 'INSERT' then
    perform public.chat_add(
      (select id from public.conversations where course_id = new.course_id), new.student_id);
    return new;
  else
    perform public.chat_remove(
      (select id from public.conversations where course_id = old.course_id), old.student_id);
    return old;
  end if;
end;
$$;

create trigger course_members_chat
after insert or delete on public.course_members
for each row execute function public.course_member_chat_sync();


-- 9. Живые обновления: новые сообщения и отметки о прочтении
alter publication supabase_realtime add table public.messages;
alter publication supabase_realtime add table public.conversation_members;

-- =====================================================================
-- Дни 25–28. Чат: список диалогов, личные диалоги, прочтение
-- =====================================================================

-- 0. Аватар пользователя (загружается в настройках, день 29): путь в бакете avatars
alter table public.profiles add column avatar_path text;

-- 1. С кем мне можно начать личный диалог (правила ролей в одном месте)
--    студент   → преподаватели своих дисциплин, куратор своей группы
--    преподав. → студенты своих дисциплин, кураторы групп на своих дисциплинах
--    эдвайзер  → студенты своих групп, преподаватели дисциплин своих групп
--    админ     → никто (для него — объявления)
create function public.get_chat_contacts()
returns table (user_id uuid, full_name text, role text, note text)
language sql stable security definer set search_path = ''
as $$
  with me as (
    select id, role, group_id from public.profiles where id = auth.uid()
  ),
  pairs as (
    -- студент → преподаватели
    select c.teacher_id as uid, c.title as note
    from me
    join public.course_members m on m.student_id = me.id
    join public.courses c on c.id = m.course_id
    where me.role = 'student' and c.teacher_id is not null
    union all
    -- студент → куратор
    select g.advisor_id, 'Куратор группы ' || g.name
    from me join public.groups g on g.id = me.group_id
    where me.role = 'student' and g.advisor_id is not null
    union all
    -- преподаватель → студенты
    select m.student_id, coalesce(g.name, c.title)
    from me
    join public.courses c on c.teacher_id = me.id
    join public.course_members m on m.course_id = c.id
    join public.profiles s on s.id = m.student_id
    left join public.groups g on g.id = s.group_id
    where me.role = 'teacher'
    union all
    -- преподаватель → кураторы
    select g.advisor_id, 'Куратор группы ' || g.name
    from me
    join public.courses c on c.teacher_id = me.id
    join public.course_groups cg on cg.course_id = c.id
    join public.groups g on g.id = cg.group_id
    where me.role = 'teacher' and g.advisor_id is not null
    union all
    -- эдвайзер → студенты
    select s.id, g.name
    from me
    join public.groups g on g.advisor_id = me.id
    join public.profiles s on s.group_id = g.id and s.role = 'student'
    where me.role = 'advisor'
    union all
    -- эдвайзер → преподаватели
    select c.teacher_id, c.title
    from me
    join public.groups g on g.advisor_id = me.id
    join public.course_groups cg on cg.group_id = g.id
    join public.courses c on c.id = cg.course_id
    where me.role = 'advisor' and c.teacher_id is not null
  )
  select p.id, p.full_name, p.role, string_agg(distinct pairs.note, ', ')
  from pairs
  join public.profiles p on p.id = pairs.uid
  where p.id <> auth.uid()
  group by p.id, p.full_name, p.role
  order by p.full_name;
$$;

-- 2. Открыть личный диалог: найти существующий или создать новый
create function public.start_direct_chat(p_user_id uuid)
returns bigint
language plpgsql security definer set search_path = ''
as $$
declare
  v_conv bigint;
begin
  if not exists (select 1 from public.get_chat_contacts() c where c.user_id = p_user_id) then
    raise exception 'Этому пользователю писать нельзя';
  end if;

  -- уже есть личный диалог ровно с этими двумя?
  select cv.id into v_conv
  from public.conversations cv
  join public.conversation_members a on a.conversation_id = cv.id and a.user_id = auth.uid()
  join public.conversation_members b on b.conversation_id = cv.id and b.user_id = p_user_id
  where cv.kind = 'direct'
  limit 1;

  if v_conv is null then
    insert into public.conversations (kind) values ('direct') returning id into v_conv;
    insert into public.conversation_members (conversation_id, user_id)
    values (v_conv, auth.uid()), (v_conv, p_user_id);
  end if;

  return v_conv;
end;
$$;

-- 3. Мои диалоги: название, последнее сообщение, сколько непрочитанных
create function public.get_my_conversations()
returns table (
  id bigint,
  kind text,
  title text,
  subtitle text,
  last_body text,
  last_at timestamptz,
  last_author_name text,
  last_is_mine boolean,
  unread int
)
language sql stable security definer set search_path = ''
as $$
  select cv.id,
         cv.kind,
         case cv.kind
           when 'group' then 'Группа ' || g.name
           when 'course' then c.title
           else other.full_name
         end,
         case cv.kind
           when 'group' then 'Чат группы'
           when 'course' then 'Чат дисциплины'
           else case other.role
             when 'teacher' then 'Преподаватель'
             when 'advisor' then 'Эдвайзер'
             when 'student' then 'Студент'
             else 'Администратор' end
         end,
         last.body_or_file,
         last.created_at,
         last.author_name,
         last.author_id = auth.uid(),
         (select count(*)::int from public.messages msg
          where msg.conversation_id = cv.id
            and msg.created_at > me.last_read_at
            and msg.author_id <> auth.uid())
  from public.conversation_members me
  join public.conversations cv on cv.id = me.conversation_id
  left join public.groups g on g.id = cv.group_id
  left join public.courses c on c.id = cv.course_id
  left join lateral (
    select p.full_name, p.role
    from public.conversation_members om
    join public.profiles p on p.id = om.user_id
    where om.conversation_id = cv.id and om.user_id <> auth.uid()
    limit 1
  ) other on cv.kind = 'direct'
  left join lateral (
    select case when trim(msg.body) <> '' then msg.body else '📎 ' || msg.file_name end
             as body_or_file,
           msg.created_at, msg.author_id, ap.full_name as author_name
    from public.messages msg
    join public.profiles ap on ap.id = msg.author_id
    where msg.conversation_id = cv.id
    order by msg.created_at desc
    limit 1
  ) last on true
  where me.user_id = auth.uid()
    -- пустые личные диалоги не показываем, а чаты групп и дисциплин — всегда
    and (cv.kind <> 'direct' or cv.last_message_at is not null)
  order by coalesce(cv.last_message_at, cv.created_at) desc;
$$;

-- 4. Участники диалога: имена для подписей и время прочтения для «✓✓»
create function public.get_conversation_members(p_conversation_id bigint)
returns table (user_id uuid, full_name text, role text, avatar_path text, last_read_at timestamptz)
language plpgsql stable security definer set search_path = ''
as $$
#variable_conflict use_column
begin
  if not public.is_conversation_member(p_conversation_id) then
    raise exception 'Вы не участник этого диалога';
  end if;

  return query
  select p.id, p.full_name, p.role, p.avatar_path, m.last_read_at
  from public.conversation_members m
  join public.profiles p on p.id = m.user_id
  where m.conversation_id = p_conversation_id
  order by p.full_name;
end;
$$;

-- 5. Я прочитал диалог
create function public.mark_conversation_read(p_conversation_id bigint)
returns void
language sql security definer set search_path = ''
as $$
  update public.conversation_members
  set last_read_at = now()
  where conversation_id = p_conversation_id and user_id = auth.uid();
$$;

-- 6. Всего непрочитанных — для значка на вкладке «Чат»
create function public.get_unread_total()
returns int
language sql stable security definer set search_path = ''
as $$
  select count(*)::int
  from public.conversation_members me
  join public.messages msg
    on msg.conversation_id = me.conversation_id
   and msg.created_at > me.last_read_at
   and msg.author_id <> auth.uid()
  where me.user_id = auth.uid();
$$;

-- =====================================================================
-- Дни 29–30. Настройки: имя и аватар
-- =====================================================================

-- 1. Бакет для аватаров. Публичный: аватар — не секрет, а ссылка без срока
--    нужна, чтобы картинка кешировалась и не перезапрашивалась
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('avatars', 'avatars', true, 2097152, array['image/jpeg', 'image/png', 'image/webp']);

-- Загружать и заменять — только в свою папку avatars/<мой id>/
create policy "upload own avatar" on storage.objects
for insert to authenticated
with check (
  bucket_id = 'avatars' and (storage.foldername(name))[1] = auth.uid()::text
);

create policy "update own avatar" on storage.objects
for update to authenticated
using (bucket_id = 'avatars' and (storage.foldername(name))[1] = auth.uid()::text);

create policy "delete own avatar" on storage.objects
for delete to authenticated
using (bucket_id = 'avatars' and (storage.foldername(name))[1] = auth.uid()::text);

-- 2. Изменить своё имя и аватар.
--    Прямого update на profiles у пользователя нет — иначе он мог бы сменить себе роль.
create function public.update_my_profile(p_full_name text, p_avatar_path text)
returns void
language plpgsql security definer set search_path = ''
as $$
begin
  if length(trim(coalesce(p_full_name, ''))) < 2 then
    raise exception 'Введите имя';
  end if;

  if p_avatar_path is not null and p_avatar_path not like (auth.uid()::text || '/%') then
    raise exception 'Неверный путь к аватару';
  end if;

  update public.profiles
  set full_name = trim(p_full_name),
      avatar_path = p_avatar_path
  where id = auth.uid();
end;
$$;

-- =====================================================================
-- День 34. Вложения в чате
-- Файлы лежат в бакете files: chat/<id диалога>/<id автора>/<время>.<расширение>
-- =====================================================================

-- 1. Хранилище: читать — участники диалога; загружать — участник в свою папку.
--    Правила бакета files пересоздаются с новой веткой 'chat'.
drop policy "read files" on storage.objects;
drop policy "upload files" on storage.objects;

create policy "read files" on storage.objects
for select to authenticated
using (
  bucket_id = 'files' and
  case (storage.foldername(name))[1]
    when 'assignments' then exists (
      select 1 from public.assignments a
      where a.id = ((storage.foldername(name))[2])::bigint
    )
    when 'submissions' then
      (storage.foldername(name))[3] = auth.uid()::text
      or public.is_assignment_teacher(((storage.foldername(name))[2])::bigint)
    when 'chat' then
      public.is_conversation_member(((storage.foldername(name))[2])::bigint)
    else false
  end
);

create policy "upload files" on storage.objects
for insert to authenticated
with check (
  bucket_id = 'files' and
  case (storage.foldername(name))[1]
    when 'assignments' then
      public.is_assignment_teacher(((storage.foldername(name))[2])::bigint)
    when 'submissions' then
      (storage.foldername(name))[3] = auth.uid()::text
    when 'chat' then
      (storage.foldername(name))[3] = auth.uid()::text
      and public.is_conversation_member(((storage.foldername(name))[2])::bigint)
    else false
  end
);

-- 2. Сообщение может ссылаться только на файл из своей папки этого диалога
drop policy "members send messages" on public.messages;

create policy "members send messages" on public.messages
  for insert to authenticated
  with check (
    author_id = auth.uid()
    and public.is_conversation_member(conversation_id)
    and (file_path is null
         or file_path like ('chat/' || conversation_id || '/' || auth.uid() || '/%'))
  );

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

-- =====================================================================
-- Расписание: несколько дней недели сразу и любое время пары
-- Пример: вторник и четверг, 10:00–10:45, 15 недель, начиная с 1 сентября
-- =====================================================================

create function public.admin_create_schedule(
  p_course_id bigint,
  p_start_date date,        -- с какого дня начинать
  p_weekdays int[],         -- дни недели: 1 — пн … 7 — вс
  p_start_time time,        -- начало пары, например 10:00
  p_end_time time,          -- конец пары, например 10:45
  p_weeks int,              -- сколько недель
  p_tz_offset_minutes int,  -- часовой пояс телефона (как getTimezoneOffset в JS: Алматы = -300)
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
  v_monday date := p_start_date - (extract(isodow from p_start_date)::int - 1);
  v_day date;
  v_start timestamptz;
  v_end timestamptz;
  v_busy timestamptz;
  v_count int := 0;
  w int;
  d int;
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
  if p_weeks is null or p_weeks < 1 or p_weeks > 20 then
    raise exception 'Количество недель — от 1 до 20';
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

  for w in 0 .. p_weeks - 1 loop
    foreach d in array p_weekdays loop
      v_day := v_monday + w * 7 + (d - 1);
      continue when v_day < p_start_date;  -- дни первой недели до даты начала пропускаем

      -- «местные» дата и время → момент времени в UTC
      v_start := ((v_day + p_start_time) + make_interval(mins => p_tz_offset_minutes)) at time zone 'UTC';
      v_end := ((v_day + p_end_time) + make_interval(mins => p_tz_offset_minutes)) at time zone 'UTC';

      if p_format = 'offline' then
        select l.starts_at into v_busy from public.lessons l
        where l.room = v_room and l.starts_at < v_end and l.ends_at > v_start
        limit 1;
        if found then
          raise exception 'Аудитория % занята %', v_room,
            to_char((v_busy at time zone 'UTC') - make_interval(mins => p_tz_offset_minutes),
                    'DD.MM в HH24:MI');
        end if;
      end if;

      if v_teacher is not null then
        select l.starts_at into v_busy from public.lessons l
        join public.courses c on c.id = l.course_id
        where c.teacher_id = v_teacher and l.starts_at < v_end and l.ends_at > v_start
        limit 1;
        if found then
          raise exception 'У преподавателя уже есть пара %',
            to_char((v_busy at time zone 'UTC') - make_interval(mins => p_tz_offset_minutes),
                    'DD.MM в HH24:MI');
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
  end loop;

  if v_count = 0 then
    raise exception 'Ни одной пары не получилось — проверьте даты';
  end if;

  return v_count;
end;
$$;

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
