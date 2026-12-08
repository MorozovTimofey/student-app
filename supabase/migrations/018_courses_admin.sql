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

-- 6. Перенос старых данных: группа записана на те дисциплины,
--    на которые записаны её студенты
insert into public.course_groups (course_id, group_id)
select distinct m.course_id, p.group_id
from public.course_members m
join public.profiles p on p.id = m.student_id
where p.group_id is not null
on conflict do nothing;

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
