-- =====================================================================
-- День 17. Управление группами администратором
-- Выполнить ОДИН раз в SQL Editor Supabase, целиком.
-- Создавать, переименовывать и удалять группы администратор может уже
-- с Дня 15 (правило "admin manages groups"). Здесь — две защиты данных.
-- =====================================================================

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
