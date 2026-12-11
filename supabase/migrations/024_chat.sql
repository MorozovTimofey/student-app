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

-- 8. Чаты для уже существующих групп и дисциплин
insert into public.conversations (kind, group_id)
select 'group', g.id from public.groups g;

insert into public.conversations (kind, course_id)
select 'course', c.id from public.courses c;

insert into public.conversation_members (conversation_id, user_id)
select cv.id, g.advisor_id
from public.groups g join public.conversations cv on cv.group_id = g.id
where g.advisor_id is not null
union
select cv.id, p.id
from public.profiles p join public.conversations cv on cv.group_id = p.group_id
where p.role = 'student'
union
select cv.id, c.teacher_id
from public.courses c join public.conversations cv on cv.course_id = c.id
where c.teacher_id is not null
union
select cv.id, m.student_id
from public.course_members m join public.conversations cv on cv.course_id = m.course_id
on conflict do nothing;

-- 9. Живые обновления: новые сообщения и отметки о прочтении
alter publication supabase_realtime add table public.messages;
alter publication supabase_realtime add table public.conversation_members;
