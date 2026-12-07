-- =====================================================================
-- День 15. Группы и новые роли: эдвайзер (advisor) и администратор (admin)
-- Выполнить ОДИН раз в SQL Editor Supabase, целиком.
-- =====================================================================

-- 1. Четыре роли вместо двух
alter table public.profiles drop constraint profiles_role_check;
alter table public.profiles add constraint profiles_role_check
  check (role in ('student', 'teacher', 'advisor', 'admin'));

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

-- 4. Переносим старые текстовые группы в новую таблицу.
--    Столбец group_name пока НЕ удаляем: на нём работает версия 1.0 из ветки main.
insert into public.groups (name)
select distinct group_name from public.profiles where group_name is not null;

update public.profiles p
set group_id = g.id
from public.groups g
where g.name = p.group_name;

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
