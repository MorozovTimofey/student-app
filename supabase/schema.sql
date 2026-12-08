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
