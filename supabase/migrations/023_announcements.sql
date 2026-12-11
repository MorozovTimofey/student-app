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
