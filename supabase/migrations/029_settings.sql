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
