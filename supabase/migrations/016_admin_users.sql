-- =====================================================================
-- День 16. Управление пользователями администратором
-- Выполнить ОДИН раз в SQL Editor Supabase, целиком.
-- =====================================================================

-- 1. Почта в профиле. Почта хранится в auth.users, а туда приложение не смотрит.
--    Администратору в списке нужна почта, поэтому копируем её в профиль.
alter table public.profiles add column email text;

update public.profiles p
set email = u.email
from auth.users u
where u.id = p.id;

-- 2. Новый пользователь — сразу с почтой
create or replace function public.handle_new_user()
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

-- 4. Права для серверной функции admin-create-user.
--    Секретный ключ (роль service_role) обходит RLS, но НЕ обходит GRANT.
--    Выдаём ровно то, что нужно функции: прочитать и дописать профиль.
grant select, update on public.profiles to service_role;
