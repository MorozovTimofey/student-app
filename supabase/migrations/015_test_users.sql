-- =====================================================================
-- День 15. Тестовые эдвайзер и администратор.
-- Сначала создай пользователей в Authentication → Users:
--   advisor@test.kz и admin@test.kz, пароль Test12345!
-- Потом выполни этот файл.
-- =====================================================================

update public.profiles
set full_name = 'Сапарова Динара', role = 'advisor'
where id = (select id from auth.users where email = 'advisor@test.kz');

update public.profiles
set full_name = 'Администратор', role = 'admin'
where id = (select id from auth.users where email = 'admin@test.kz');

-- Сапарова — куратор группы ИС242(3)
update public.groups
set advisor_id = (select id from auth.users where email = 'advisor@test.kz')
where name = 'ИС242(3)';
