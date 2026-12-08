insert into courses (title) values
  ('Базы данных'),
  ('Мобильная разработка'),
  ('Веб-технологии');

insert into lessons (course_id, starts_at, ends_at, lesson_type, format, room, meet_url) values
  (1, '2026-11-30 08:30+05', '2026-11-30 09:50+05', 'Лекция',   'offline', 'ауд. 210', null),
  (1, '2026-12-02 11:40+05', '2026-12-02 13:00+05', 'Практика', 'offline', 'ауд. 304', null),
  (2, '2026-11-30 10:00+05', '2026-11-30 11:20+05', 'Лекция',   'online',  null, 'https://meet.google.com/abc-defg-hij'),
  (2, '2026-12-03 14:00+05', '2026-12-03 15:20+05', 'Практика', 'offline', 'ауд. 115', null),
  (3, '2026-12-01 08:30+05', '2026-12-01 09:50+05', 'Лекция',   'online',  null, 'https://meet.google.com/xyz-abcd-efg'),
  (3, '2026-12-04 11:40+05', '2026-12-04 13:00+05', 'Практика', 'offline', 'ауд. 304', null);

-- Имена и роли.
-- Тестовые пользователи (создать в Authentication → Users, пароль Test12345!):
-- teacher@test.kz, student1@test.kz, student2@test.kz, advisor@test.kz, admin@test.kz
update profiles set full_name = 'Нуртаева Айгерим', role = 'teacher'
  where id = (select id from auth.users where email = 'teacher@test.kz');
update profiles set full_name = 'Сапарова Динара', role = 'advisor'
  where id = (select id from auth.users where email = 'advisor@test.kz');
update profiles set full_name = 'Администратор', role = 'admin'
  where id = (select id from auth.users where email = 'admin@test.kz');

-- Группа и её куратор
insert into groups (name, advisor_id)
  select 'ИС242(3)', id from auth.users where email = 'advisor@test.kz';

update profiles set full_name = 'Морозов Тимофей', group_name = 'ИС242(3)',
  group_id = (select id from groups where name = 'ИС242(3)')
  where id = (select id from auth.users where email = 'student1@test.kz');
update profiles set full_name = 'Касымова Алия', group_name = 'ИС242(3)',
  group_id = (select id from groups where name = 'ИС242(3)')
  where id = (select id from auth.users where email = 'student2@test.kz');

-- Преподаватель ведёт все три дисциплины
update courses set teacher_id = (select id from auth.users where email = 'teacher@test.kz');

-- Группа ИС242(3) записана на все три дисциплины.
-- Триггер course_groups_added сам запишет всех студентов группы в course_members
insert into course_groups (course_id, group_id)
  select c.id, g.id from courses c, groups g
  where g.name = 'ИС242(3)';

  insert into public.assignments (course_id, title, description, due_at)
select id, 'ER-диаграмма базы данных',
  'Спроектируйте ER-диаграмму для системы учёта библиотеки: не менее 5 сущностей, связи и ключи.',
  now() + interval '2 days'
from public.courses where title = 'Базы данных';

insert into public.assignments (course_id, title, description, due_at)
select id, 'Экран входа на React Native',
  'Сверстайте экран входа с проверкой полей. Прикрепите ссылку на репозиторий.',
  now() + interval '7 days'
from public.courses where title = 'Мобильная разработка';

insert into public.assignments (course_id, title, description, due_at)
select id, 'Нормализация таблиц',
  'Приведите таблицы из лабораторной №2 к третьей нормальной форме.',
  now() - interval '1 day'
from public.courses where title = 'Базы данных';

insert into public.assignments (course_id, title, description, due_at)
select id, 'Адаптивная вёрстка лендинга',
  'Сверстайте лендинг, который корректно выглядит на телефоне и на компьютере.',
  now() + interval '10 days'
from public.courses where title = 'Веб-технологии';
-- ---------------------------------------------------------------------
-- Версия 2.0: объявления и сообщения
-- Чаты группы и дисциплин уже созданы триггерами вместе с группой и дисциплинами
-- ---------------------------------------------------------------------
insert into public.announcements (author_id, scope, title, body)
select id, 'all', 'Добро пожаловать в версию 2.0',
  'Теперь в приложении есть чат с преподавателями и куратором, объявления и тёмная тема.'
from auth.users where email = 'admin@test.kz';

insert into public.announcements (author_id, scope, group_id, title, body)
select u.id, 'group', g.id, 'Кураторский час в пятницу',
  'Собираемся в 13:10 в ауд. 210. Обсудим сессию и долги по заданиям.'
from auth.users u, public.groups g
where u.email = 'advisor@test.kz' and g.name = 'ИС242(3)';

insert into public.messages (conversation_id, author_id, body)
select cv.id, u.id, 'Всем привет! Кто уже сделал ER-диаграмму?'
from public.conversations cv
join public.groups g on g.id = cv.group_id
cross join auth.users u
where g.name = 'ИС242(3)' and u.email = 'student1@test.kz';

insert into public.messages (conversation_id, author_id, body)
select cv.id, u.id, 'Напоминаю: срок сдачи — послезавтра в 23:59.'
from public.conversations cv
join public.groups g on g.id = cv.group_id
cross join auth.users u
where g.name = 'ИС242(3)' and u.email = 'advisor@test.kz';
