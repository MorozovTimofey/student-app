-- =====================================================================
-- ДЕМО-ДАННЫЕ: «живой» университет для показа и тестирования
--
-- Что делает:
--   1. Удаляет ВСЕ прежние данные: дисциплины, пары, задания, оценки, отметки,
--      группы, чаты, объявления и всех пользователей, кроме пяти тестовых.
--   2. Создаёт 7 преподавателей и эдвайзеров, 3 группы и 32 студента,
--      7 дисциплин с расписанием на семестр (31.08–19.12.2026), темы занятий,
--      посещаемость, задания, сдачи и оценки, объявления и переписку,
--      ведомость (РК1, РК2, экзамен) за прошлый и текущий семестры.
--
-- Нужна миграция 037_semesters_grades.sql (семестры и ведомость).
--
-- Пароль у всех: Test12345!
-- Демо-вход в приложении: student1, student2, teacher, advisor, admin @test.kz
--
-- Как запустить: Supabase → SQL Editor → вставить файл целиком → Run.
-- Можно запускать повторно: каждый раз всё пересоздаётся заново.
-- =====================================================================

-- ---------------------------------------------------------------------
-- 0. Вспомогательная функция: создать пользователя (или обновить, если есть)
-- ---------------------------------------------------------------------
create function pg_temp.demo_user(p_email text, p_name text, p_role text)
returns uuid
language plpgsql
as $$
declare
  v_id uuid;
begin
  select id into v_id from auth.users where email = p_email;

  if v_id is null then
    v_id := gen_random_uuid();
    insert into auth.users (
      instance_id, id, aud, role, email, encrypted_password, email_confirmed_at,
      raw_app_meta_data, raw_user_meta_data, created_at, updated_at,
      confirmation_token, email_change, email_change_token_new, email_change_token_current,
      recovery_token, phone_change, phone_change_token, reauthentication_token
    ) values (
      '00000000-0000-0000-0000-000000000000', v_id, 'authenticated', 'authenticated', p_email,
      extensions.crypt('Test12345!', extensions.gen_salt('bf')), now(),
      '{"provider":"email","providers":["email"]}', '{}', now(), now(),
      '', '', '', '', '', '', '', ''
    );
    insert into auth.identities (
      id, user_id, provider_id, identity_data, provider, last_sign_in_at, created_at, updated_at
    ) values (
      gen_random_uuid(), v_id, v_id::text,
      jsonb_build_object('sub', v_id::text, 'email', p_email, 'email_verified', true),
      'email', now(), now(), now()
    );
  end if;

  -- профиль создал триггер handle_new_user; задаём имя и роль
  update public.profiles
  set full_name = p_name, role = p_role, email = p_email, group_id = null, group_name = null
  where id = v_id;

  return v_id;
end;
$$;

-- Детерминированное «случайное» число 0–99 по строке: данные одинаковы при каждом запуске
create function pg_temp.rnd(p text) returns int
language sql immutable as $$ select abs(hashtext(p)) % 100 $$;

-- Местные дата и время (Алматы, UTC+5) → момент времени
create function pg_temp.at_local(p_day date, p_time time) returns timestamptz
language sql immutable as $$ select ((p_day + p_time) - interval '5 hours') at time zone 'UTC' $$;

-- ---------------------------------------------------------------------
-- 1. Удаляем прежние данные
-- ---------------------------------------------------------------------
delete from public.announcements;
delete from public.conversations;          -- вместе с участниками и сообщениями
delete from public.courses;                -- вместе с парами, заданиями, сдачами, отметками
delete from public.groups;
delete from public.code_attempts;

delete from auth.users
where email not in ('student1@test.kz', 'student2@test.kz', 'teacher@test.kz',
                    'advisor@test.kz', 'admin@test.kz');

-- ---------------------------------------------------------------------
-- 2. Сотрудники
-- ---------------------------------------------------------------------
create temp table demo_staff (key text primary key, id uuid);

insert into demo_staff values
  ('admin',    pg_temp.demo_user('admin@test.kz',       'Офис регистратора',          'admin')),
  ('nurtaeva', pg_temp.demo_user('teacher@test.kz',     'Нуртаева Айгерим Болатовна', 'teacher')),
  ('zhumabaev',pg_temp.demo_user('zhumabaev@test.kz',   'Жумабаев Ерлан Сапарович',   'teacher')),
  ('kim',      pg_temp.demo_user('kim.v@test.kz',       'Ким Виктория Олеговна',      'teacher')),
  ('akhmetova',pg_temp.demo_user('akhmetova@test.kz',   'Ахметова Сауле Кайратовна',  'teacher')),
  ('petrov',   pg_temp.demo_user('petrov@test.kz',      'Петров Дмитрий Андреевич',   'teacher')),
  ('saparova', pg_temp.demo_user('advisor@test.kz',     'Сапарова Динара Маратовна',  'advisor')),
  ('ospanov',  pg_temp.demo_user('ospanov@test.kz',     'Оспанов Нурлан Ерикович',    'advisor'));

-- ---------------------------------------------------------------------
-- 3. Группы (чаты групп создаются триггером)
-- ---------------------------------------------------------------------
insert into public.groups (name, advisor_id) values
  ('ИС242(3)', (select id from demo_staff where key = 'saparova')),
  ('ИС242(4)', (select id from demo_staff where key = 'saparova')),
  ('ВТ241(1)', (select id from demo_staff where key = 'ospanov'));

-- ---------------------------------------------------------------------
-- 4. Студенты. risk = в «группе риска» (много пропусков и долгов)
-- ---------------------------------------------------------------------
create temp table demo_students (email text, full_name text, grp text, risk boolean, id uuid);

insert into demo_students (email, full_name, grp, risk) values
  ('student1@test.kz',        'Морозов Тимофей',          'ИС242(3)', false),
  ('student2@test.kz',        'Касымова Алия',            'ИС242(3)', false),
  ('abdrakhmanov@test.kz',    'Абдрахманов Арман',        'ИС242(3)', false),
  ('bekova@test.kz',          'Бекова Аружан',            'ИС242(3)', true),
  ('vetrov@test.kz',          'Ветров Даниил',            'ИС242(3)', false),
  ('zhaksylykova@test.kz',    'Жаксылыкова Дана',         'ИС242(3)', false),
  ('ibraev@test.kz',          'Ибраев Нурсултан',         'ИС242(3)', false),
  ('kim.a@test.kz',           'Ким Александр',            'ИС242(3)', false),
  ('seitkali@test.kz',        'Сейткали Мадина',          'ИС242(3)', false),
  ('tulegenov@test.kz',       'Тулегенов Алихан',         'ИС242(3)', true),
  ('utepova@test.kz',         'Утепова Камила',           'ИС242(3)', false),
  ('shevchenko@test.kz',      'Шевченко Полина',          'ИС242(3)', false),
  ('aitbaev@test.kz',         'Айтбаев Ерасыл',           'ИС242(4)', false),
  ('baizhanova@test.kz',      'Байжанова Асель',          'ИС242(4)', false),
  ('goncharov@test.kz',       'Гончаров Илья',            'ИС242(4)', false),
  ('erzhanova@test.kz',       'Ержанова Томирис',         'ИС242(4)', false),
  ('ismailov@test.kz',        'Исмаилов Тимур',           'ИС242(4)', true),
  ('kozhakhmetova@test.kz',   'Кожахметова Аяулым',       'ИС242(4)', false),
  ('lebedeva@test.kz',        'Лебедева Анастасия',       'ИС242(4)', false),
  ('mukhtarov@test.kz',       'Мухтаров Санжар',          'ИС242(4)', false),
  ('nurlanova@test.kz',       'Нурланова Жанель',         'ИС242(4)', false),
  ('ospanova@test.kz',        'Оспанова Диана',           'ИС242(4)', false),
  ('akhmetov.b@test.kz',      'Ахметов Бауыржан',         'ВТ241(1)', false),
  ('volkova@test.kz',         'Волкова Мария',            'ВТ241(1)', false),
  ('dyusenov@test.kz',        'Дюсенов Азамат',           'ВТ241(1)', true),
  ('esenova@test.kz',         'Есенова Айгерим',          'ВТ241(1)', false),
  ('zhunusov@test.kz',        'Жунусов Рауан',            'ВТ241(1)', false),
  ('li@test.kz',              'Ли Виктория',              'ВТ241(1)', false),
  ('omarov@test.kz',          'Омаров Адиль',             'ВТ241(1)', false),
  ('rakhimova@test.kz',       'Рахимова Сабина',          'ВТ241(1)', false),
  ('smagulov@test.kz',        'Смагулов Ернур',           'ВТ241(1)', false),
  ('ten@test.kz',             'Тен Валерия',              'ВТ241(1)', false);

update demo_students set id = pg_temp.demo_user(email, full_name, 'student');

-- В группу (триггеры добавят студента в чат группы)
update public.profiles p
set group_id = g.id, group_name = g.name
from demo_students s join public.groups g on g.name = s.grp
where p.id = s.id;

-- ---------------------------------------------------------------------
-- 5. Дисциплины (чаты дисциплин создаются триггером)
-- ---------------------------------------------------------------------
create temp table demo_courses (code text primary key, id bigint);

with ins as (
  insert into public.courses (title, code, credits, color, teacher_id, description)
  select v.title, v.code, v.credits, v.color, st.id, v.description
  from (values
    ('Разработка мобильных приложений', 'RMP B01', 6, '#1B7F6B', 'nurtaeva',
     'Курс посвящён созданию кроссплатформенных мобильных приложений на React Native и Expo: от вёрстки экранов до работы с сервером и публикации. Итоговая оценка: практические работы — 60 %, проект — 40 %. Работы после срока принимаются 3 дня со штрафом 2 балла за день.'),
    ('Проектирование и разработка API', 'PRA B01', 5, '#0277BD', 'zhumabaev',
     'REST и проектирование API: ресурсы, методы, коды ответов, авторизация по токенам, документирование в OpenAPI. Практика — сервер на Node.js и PostgreSQL. Оценка: лабораторные — 70 %, защита проекта — 30 %.'),
    ('Основы конфигурирования 1С', 'OKP B01', 5, '#3F4E3A', 'kim',
     'Платформа 1С:Предприятие 8.3: справочники, документы, регистры, отчёты на СКД. Курс готовит к сертификации «1С:Профессионал». Оценка по лабораторным и итоговому тесту.'),
    ('Основы управления проектами', 'OUP B01', 5, '#6A1B9A', 'akhmetova',
     'Жизненный цикл проекта, PMBOK и Scrum, планирование сроков и бюджета, управление рисками. Командный проект ведётся на доске Trello. Оценка: кейсы — 50 %, командный проект — 50 %.'),
    ('IT-бизнес', 'ITB B01', 4, '#D3281C', 'petrov',
     'Как IT-продукт становится бизнесом: модели монетизации, unit-экономика, MVP, питч инвестору. Лекции проходят онлайн в Google Meet, практики — очно.'),
    ('Основы компьютерного моделирования', 'OKM B01', 5, '#E07A1F', 'kim',
     'Математические и имитационные модели, численные методы, моделирование в Python (NumPy, SciPy, matplotlib). Оценка по лабораторным работам и курсовой модели.'),
    ('Базы данных', 'BD B02', 6, '#C2185B', 'nurtaeva',
     'Реляционная модель, нормализация, SQL, индексы и транзакции, безопасность на уровне строк в PostgreSQL. Оценка: лабораторные — 60 %, курсовая база данных — 40 %.')
  ) as v(title, code, credits, color, teacher, description)
  join demo_staff st on st.key = v.teacher
  returning id, code
)
insert into demo_courses select code, id from ins;

-- Семестры (если миграция 037 их ещё не создала) и текущий — осенний
insert into public.semesters (title, starts_on, ends_on) values
  ('2025–2026 учебный год, 2 семестр (2026, весна)', '2026-01-12', '2026-05-30'),
  ('2026–2027 учебный год, 1 семестр (2026, осень)', '2026-08-31', '2027-01-10'),
  ('2026–2027 учебный год, 2 семестр (2027, весна)', '2027-01-18', '2027-05-29')
on conflict (title) do nothing;

update public.courses
set semester_id = (select id from public.semesters where starts_on = '2026-08-31')
where id in (select id from demo_courses);

-- Какие группы на какой дисциплине (триггер запишет всех студентов и добавит их в чат дисциплины)
insert into public.course_groups (course_id, group_id)
select c.id, g.id
from (values
  ('RMP B01', 'ИС242(3)'), ('RMP B01', 'ИС242(4)'),
  ('PRA B01', 'ИС242(3)'), ('PRA B01', 'ИС242(4)'),
  ('OKP B01', 'ИС242(3)'),
  ('OUP B01', 'ИС242(3)'), ('OUP B01', 'ВТ241(1)'),
  ('ITB B01', 'ИС242(3)'), ('ITB B01', 'ИС242(4)'), ('ITB B01', 'ВТ241(1)'),
  ('OKM B01', 'ИС242(4)'), ('OKM B01', 'ВТ241(1)'),
  ('BD B02',  'ВТ241(1)')
) as v(code, grp)
join demo_courses c on c.code = v.code
join public.groups g on g.name = v.grp;

-- ---------------------------------------------------------------------
-- 6. Расписание на семестр: 16 недель с 31.08.2026, лекция и практика каждую неделю.
--    Сетка составлена так, что у групп, аудиторий и преподавателей нет накладок.
-- ---------------------------------------------------------------------
create temp table demo_slots (code text, kind text, dow int, t_start time, t_end time,
                              format text, room text);
insert into demo_slots values
  ('RMP B01', 'Лекция',       1, '08:30', '09:50', 'offline', 'ауд. 210'),
  ('RMP B01', 'Практика',     3, '10:00', '11:20', 'offline', 'ауд. 304'),
  ('PRA B01', 'Лекция',       1, '10:00', '11:20', 'offline', 'ауд. 210'),
  ('PRA B01', 'Лабораторная', 4, '08:30', '09:50', 'offline', 'ауд. 305'),
  ('OKP B01', 'Лекция',       2, '08:30', '09:50', 'offline', 'ауд. 118'),
  ('OKP B01', 'Лабораторная', 5, '10:00', '11:20', 'offline', 'ауд. 118'),
  ('OUP B01', 'Лекция',       2, '10:00', '11:20', 'offline', 'ауд. 401'),
  ('OUP B01', 'Практика',     4, '11:40', '13:00', 'offline', 'ауд. 401'),
  ('ITB B01', 'Лекция',       3, '13:10', '14:30', 'online',  null),
  ('ITB B01', 'Практика',     5, '08:30', '09:50', 'offline', 'ауд. 501'),
  ('OKM B01', 'Лекция',       2, '11:40', '13:00', 'offline', 'ауд. 118'),
  ('OKM B01', 'Лабораторная', 4, '10:00', '11:20', 'offline', 'ауд. 118'),
  ('BD B02',  'Лекция',       1, '11:40', '13:00', 'offline', 'ауд. 210'),
  ('BD B02',  'Лабораторная', 3, '11:40', '13:00', 'offline', 'ауд. 304');

-- Темы занятий: номер недели → тема
create temp table demo_topics (code text, week int, topic text);
insert into demo_topics
select 'RMP B01', n, t from unnest(array[
  'Введение в мобильную разработку и Expo', 'JSX и компоненты React Native', 'Стили и вёрстка: Flexbox, NativeWind',
  'Состояние и хуки: useState, useEffect', 'Навигация в Expo Router', 'Списки: FlatList и производительность',
  'Формы и проверка ввода', 'Работа с сервером: fetch и Supabase', 'Авторизация и сессии',
  'Камера и QR-коды', 'Файлы и хранилище', 'Realtime: живые обновления', 'Анимации и Reanimated',
  'Тёмная тема и доступность', 'Сборка APK в EAS', 'Защита проектов'
]) with ordinality as x(t, n)
union all
select 'PRA B01', n, t from unnest(array[
  'Что такое API. Клиент и сервер', 'HTTP: методы, заголовки, коды ответов', 'REST: ресурсы и URL',
  'Node.js и Express', 'Маршруты и контроллеры', 'PostgreSQL и SQL-запросы из API', 'Валидация данных',
  'Аутентификация: JWT', 'Авторизация и роли', 'Пагинация, фильтры, сортировка', 'Ошибки и логирование',
  'Документация OpenAPI / Swagger', 'Тестирование API', 'Безопасность: CORS, rate limit', 'Деплой API', 'Защита проектов'
]) with ordinality as x(t, n)
union all
select 'OKP B01', n, t from unnest(array[
  'Платформа 1С:Предприятие 8.3', 'Конфигуратор и объекты метаданных', 'Справочники', 'Документы и проведение',
  'Регистры сведений', 'Регистры накопления', 'Запросы на языке 1С', 'Отчёты и СКД', 'Формы: управляемый интерфейс',
  'Права и роли пользователей', 'Обмен данными', 'Печатные формы', 'Оптимизация запросов', 'Подготовка к сертификации',
  'Итоговая лабораторная', 'Итоговый тест'
]) with ordinality as x(t, n)
union all
select 'OUP B01', n, t from unnest(array[
  'Что такое проект. Жизненный цикл', 'Стандарты: PMBOK, PRINCE2', 'Инициация: устав проекта', 'Заинтересованные стороны',
  'Иерархическая структура работ (WBS)', 'Планирование сроков: диаграмма Ганта', 'Критический путь', 'Бюджет проекта',
  'Управление рисками', 'Agile и Scrum', 'Kanban и Trello', 'Управление командой', 'Коммуникации в проекте',
  'Контроль и отчётность', 'Закрытие проекта', 'Защита командных проектов'
]) with ordinality as x(t, n)
union all
select 'ITB B01', n, t from unnest(array[
  'IT-рынок Казахстана', 'Идея и проблема клиента', 'Customer Development', 'Ценностное предложение',
  'Бизнес-модель Canvas', 'MVP: минимальный продукт', 'Модели монетизации', 'Unit-экономика', 'Маркетинг IT-продукта',
  'Метрики: AARRR', 'Команда стартапа', 'Юридические основы: ТОО и ИП', 'Инвестиции и Astana Hub', 'Питч инвестору',
  'Демо-день', 'Итоги курса'
]) with ordinality as x(t, n)
union all
select 'OKM B01', n, t from unnest(array[
  'Модели и моделирование', 'Python для моделирования: NumPy', 'Визуализация: matplotlib', 'Погрешности вычислений',
  'Решение уравнений', 'Интерполяция', 'Численное интегрирование', 'Дифференциальные уравнения',
  'Модель роста популяции', 'Модель «хищник — жертва»', 'Метод Монте-Карло', 'Системы массового обслуживания',
  'Имитационное моделирование', 'Оптимизация', 'Курсовая модель', 'Защита курсовых'
]) with ordinality as x(t, n)
union all
select 'BD B02', n, t from unnest(array[
  'Базы данных и СУБД', 'Реляционная модель', 'ER-диаграммы', 'Нормализация: 1НФ–3НФ', 'SQL: SELECT',
  'Соединения таблиц (JOIN)', 'Группировка и агрегаты', 'Подзапросы и CTE', 'Изменение данных', 'Индексы',
  'Транзакции', 'Представления и функции', 'Триггеры', 'Безопасность: роли и RLS', 'Курсовая база данных', 'Защита курсовых'
]) with ordinality as x(t, n);

insert into public.lessons (course_id, starts_at, ends_at, lesson_type, format, room, meet_url, topic)
select c.id,
       pg_temp.at_local(d.day, s.t_start),
       pg_temp.at_local(d.day, s.t_end),
       s.kind, s.format, s.room,
       case when s.format = 'online' then 'https://meet.google.com/itb-turn-2026' end,
       'Занятие ' || w.n || ' — ' || t.topic
from demo_slots s
join demo_courses c on c.code = s.code
cross join generate_series(1, 16) as w(n)
cross join lateral (select date '2026-08-31' + (w.n - 1) * 7 + (s.dow - 1) as day) d
join demo_topics t on t.code = s.code and t.week = w.n;

-- ---------------------------------------------------------------------
-- 7. Посещаемость прошедших пар.
--    Обычный студент — около 90 %, Тимофей — около 95 %, «группа риска» — около 55 %.
-- ---------------------------------------------------------------------
insert into public.attendance (lesson_id, student_id, method, marked_at)
select l.id, m.student_id,
       case when l.format = 'online' then 'code'
            when pg_temp.rnd('m' || m.student_id || l.id) < 8 then 'manual'
            else 'qr' end,
       l.starts_at + make_interval(mins => 2 + pg_temp.rnd('t' || m.student_id || l.id) % 10)
from public.lessons l
join public.course_members m on m.course_id = l.course_id
join demo_students s on s.id = m.student_id
where l.starts_at < now()
  and pg_temp.rnd(m.student_id::text || l.id::text) <
      case when s.risk then 55 when s.email = 'student1@test.kz' then 95 else 90 end;

-- ---------------------------------------------------------------------
-- 8. Задания: по 6 на дисциплину. Сроки — относительно сегодняшнего дня,
--    чтобы всегда были и прошедшие (с оценками), и текущие.
-- ---------------------------------------------------------------------
create temp table demo_tasks (code text, n int, title text, description text, days int);
insert into demo_tasks values
  ('RMP B01', 1, 'Практика 1 — Экран входа', 'Сверстайте экран входа: поля почты и пароля, кнопка, проверка пустых полей. Прикрепите ссылку на репозиторий и скриншот.', -63),
  ('RMP B01', 2, 'Практика 2 — Навигация', 'Сделайте приложение из трёх вкладок на Expo Router с переходом на экран подробностей.', -42),
  ('RMP B01', 3, 'Практика 3 — Список с сервера', 'Загрузите список из Supabase в FlatList, добавьте обновление свайпом и состояние ошибки.', -21),
  ('RMP B01', 4, 'Практика 4 — Камера и QR', 'Отсканируйте QR-код камерой и покажите содержимое. Обработайте отказ в доступе к камере.', -4),
  ('RMP B01', 5, 'Практика 5 — Realtime-чат', 'Мини-чат на Supabase Realtime: отправка и получение сообщений без перезагрузки.', 4),
  ('RMP B01', 6, 'Итоговый проект — APK', 'Соберите APK своего приложения в EAS и приложите ссылку на сборку, README и видео 1–2 минуты.', 12),
  ('PRA B01', 1, 'Лабораторная 1 — HTTP-запросы', 'Выполните запросы GET, POST, PUT, DELETE к тестовому API в Postman, приложите коллекцию.', -60),
  ('PRA B01', 2, 'Лабораторная 2 — Express API', 'CRUD-API для сущности «Книга» на Express с хранением в памяти.', -39),
  ('PRA B01', 3, 'Лабораторная 3 — PostgreSQL', 'Переведите API на PostgreSQL, добавьте пагинацию и фильтр по автору.', -18),
  ('PRA B01', 4, 'Лабораторная 4 — JWT', 'Регистрация и вход с JWT, защищённые маршруты, роли user и admin.', -3),
  ('PRA B01', 5, 'Лабораторная 5 — Swagger', 'Опишите API в OpenAPI 3 и подключите Swagger UI.', 6),
  ('PRA B01', 6, 'Проект — API сервиса', 'Спроектируйте и реализуйте API своего сервиса: ER-диаграмма, документация, тесты.', 13),
  ('OKP B01', 1, 'Лабораторная 1 — Справочники', 'Создайте справочники «Номенклатура», «Контрагенты», «Склады» с иерархией.', -58),
  ('OKP B01', 2, 'Лабораторная 2 — Документы', 'Документы «Приход товаров» и «Реализация» с табличной частью и проведением.', -37),
  ('OKP B01', 3, 'Лабораторная 3 — Регистры', 'Регистр накопления остатков, движения при проведении, контроль отрицательных остатков.', -16),
  ('OKP B01', 4, 'Лабораторная 4 — Отчёт на СКД', 'Отчёт «Остатки и обороты» на системе компоновки данных с группировками.', -2),
  ('OKP B01', 5, 'Лабораторная 5 — Права', 'Роли «Кладовщик» и «Бухгалтер» с разными правами на объекты.', 5),
  ('OKP B01', 6, 'Итоговая конфигурация', 'Сдайте выгрузку конфигурации (.cf) и инструкцию пользователя.', 11),
  ('OUP B01', 1, 'Кейс 1 — Устав проекта', 'Составьте устав учебного проекта: цели, границы, заинтересованные стороны.', -61),
  ('OUP B01', 2, 'Кейс 2 — WBS', 'Иерархическая структура работ проекта не менее чем на 3 уровня.', -40),
  ('OUP B01', 3, 'Кейс 3 — Диаграмма Ганта', 'План работ с зависимостями и критическим путём (GanttProject или Excel).', -19),
  ('OUP B01', 4, 'Кейс 4 — Реестр рисков', 'Не менее 10 рисков: вероятность, влияние, план реагирования.', -5),
  ('OUP B01', 5, 'Спринт-ревью в Trello', 'Скриншот доски Trello после спринта и отчёт команды.', 3),
  ('OUP B01', 6, 'Командный проект', 'Итоговая презентация проекта и отчёт о его закрытии.', 10),
  ('ITB B01', 1, 'Эссе — Проблема клиента', 'Опишите проблему, которую решит ваш продукт, и 5 интервью с потенциальными клиентами.', -59),
  ('ITB B01', 2, 'Бизнес-модель Canvas', 'Заполните Business Model Canvas для своей идеи.', -38),
  ('ITB B01', 3, 'Расчёт unit-экономики', 'Таблица: CAC, LTV, маржинальность, точка безубыточности.', -17),
  ('ITB B01', 4, 'Прототип MVP', 'Кликабельный прототип в Figma и описание гипотез для проверки.', -1),
  ('ITB B01', 5, 'Питч-дек', 'Презентация на 10 слайдов для инвестора.', 7),
  ('ITB B01', 6, 'Демо-день', 'Видео питча 3 минуты и финальная версия презентации.', 14),
  ('OKM B01', 1, 'Лабораторная 1 — NumPy', 'Операции с массивами, векторизация, сравнение скорости с циклами.', -57),
  ('OKM B01', 2, 'Лабораторная 2 — Уравнения', 'Методы половинного деления и Ньютона, сравнение сходимости.', -36),
  ('OKM B01', 3, 'Лабораторная 3 — Интегрирование', 'Методы прямоугольников, трапеций и Симпсона, оценка погрешности.', -15),
  ('OKM B01', 4, 'Лабораторная 4 — Хищник и жертва', 'Модель Лотки — Вольтерры, графики и фазовый портрет.', -3),
  ('OKM B01', 5, 'Лабораторная 5 — Монте-Карло', 'Оценка числа π и площади фигуры методом Монте-Карло.', 5),
  ('OKM B01', 6, 'Курсовая модель', 'Собственная модель процесса: постановка, код, анализ результатов.', 13),
  ('BD B02', 1, 'Лабораторная 1 — ER-диаграмма', 'ER-диаграмма базы данных библиотеки: не менее 6 сущностей, связи и ключи.', -62),
  ('BD B02', 2, 'Лабораторная 2 — Нормализация', 'Приведите таблицы к 3НФ, обоснуйте каждый шаг.', -41),
  ('BD B02', 3, 'Лабораторная 3 — JOIN и агрегаты', '15 запросов к учебной базе с соединениями и группировкой.', -20),
  ('BD B02', 4, 'Лабораторная 4 — Транзакции', 'Покажите аномалии параллельного доступа и их устранение уровнями изоляции.', -4),
  ('BD B02', 5, 'Лабораторная 5 — RLS', 'Правила доступа на уровне строк для трёх ролей, тесты от имени каждой.', 4),
  ('BD B02', 6, 'Курсовая база данных', 'Схема, наполнение, 20 запросов, отчёт.', 12);

insert into public.assignments
  (course_id, title, description, due_at, available_from, close_at, late_penalty, max_score)
select c.id, t.title, t.description,
       pg_temp.at_local(current_date + t.days, '23:59'),
       pg_temp.at_local(current_date + t.days - 14, '08:00'),
       pg_temp.at_local(current_date + t.days + 3, '23:59'),
       2, 100
from demo_tasks t
join demo_courses c on c.code = t.code;

-- ---------------------------------------------------------------------
-- 9. Сдачи и оценки.
--    Прошедшие задания: обычные студенты сдали все (иногда с опозданием), «группа риска» — половину.
--    Оценены всё, что старше 3 дней; свежие — «на проверке».
--    Текущие задания: около трети уже сдали заранее.
-- ---------------------------------------------------------------------
insert into public.submissions
  (assignment_id, student_id, comment, submitted_at, score, penalty, final_score, feedback, graded_at)
select x.assignment_id, x.student_id, x.comment, x.submitted_at,
       x.score, x.penalty, null,
       x.feedback, x.graded_at
from (
  select a.id as assignment_id, m.student_id,
         'Работа выполнена, ссылка на репозиторий: https://github.com/student/' || a.id as comment,
         case when a.due_at >= now()                                    -- текущее: сдал заранее
              then now() - make_interval(hours => 1 + pg_temp.rnd('h' || a.id || m.student_id) % 48)
              when pg_temp.rnd('late' || a.id || m.student_id) < 12 and a.due_at < now() - interval '2 days'
              then a.due_at + interval '1 day 3 hours'                  -- опоздание на 1 день
              else a.due_at - make_interval(hours => 6 + pg_temp.rnd('h' || a.id || m.student_id) % 90)
         end as submitted_at,
         case when a.due_at < now() - interval '3 days'
              then 62 + pg_temp.rnd('score' || a.id || m.student_id) * 38 / 99
         end as score,
         case when pg_temp.rnd('late' || a.id || m.student_id) < 12 and a.due_at < now() - interval '2 days'
                   and a.due_at < now() - interval '3 days'
              then 4 else 0 end as penalty,   -- 2 дня опоздания (начатый день = полный) × 2 балла
         case when a.due_at < now() - interval '3 days'
              then (array['Хорошая работа', 'Отлично, всё по заданию', 'Есть замечания по оформлению',
                          'Не хватает проверки ошибок', 'Аккуратно и понятно', ''])
                   [1 + pg_temp.rnd('fb' || a.id || m.student_id) % 6]
              else '' end as feedback,
         case when a.due_at < now() - interval '3 days' then a.due_at + interval '2 days' end as graded_at
  from public.assignments a
  join public.course_members m on m.course_id = a.course_id
  join demo_students s on s.id = m.student_id
  where (a.due_at < now()
         -- обычные студенты сдают всё, «группа риска» — примерно половину
         and (not s.risk or pg_temp.rnd('sub' || a.id || m.student_id) < 50))
     or (a.due_at >= now() and a.available_from <= now()
         and pg_temp.rnd('early' || a.id || m.student_id) < 30)
) x
where x.submitted_at <= now();

-- итоговый балл считаем так же, как grade_submission
update public.submissions set final_score = greatest(score - penalty, 0) where score is not null;
update public.submissions set final_score = null, penalty = 0 where score is null;

-- ---------------------------------------------------------------------
-- 10. Объявления
-- ---------------------------------------------------------------------
insert into public.announcements (author_id, scope, title, body, created_at)
select (select id from demo_staff where key = 'admin'), 'all', v.title, v.body, now() - v.ago
from (values
  ('Зимняя сессия с 22 декабря',
   'Расписание экзаменов опубликовано в разделе «Расписание». Допуск — при отсутствии долгов по заданиям и посещаемости не ниже 70 %.',
   interval '1 day'),
  ('Регистрация на дисциплины весеннего семестра',
   'С 15 по 20 декабря выберите элективы через эдвайзера. Без регистрации дисциплины не появятся в расписании.',
   interval '6 days'),
  ('Добро пожаловать в Student App 2.0',
   'Теперь расписание, задания, оценки, объявления и чат с преподавателями и куратором — в одном приложении.',
   interval '30 days')
) as v(title, body, ago);

insert into public.announcements (author_id, scope, group_id, title, body, created_at)
select st.id, 'group', g.id, v.title, v.body, now() - v.ago
from (values
  ('saparova', 'ИС242(3)', 'Кураторский час в пятницу',
   'Собираемся в 13:10 в ауд. 210. Обсудим допуск к сессии и долги по заданиям — посмотрите свои оценки заранее.',
   interval '2 days'),
  ('saparova', 'ИС242(4)', 'Справки с места учёбы',
   'Кому нужна справка для военкомата или соцзащиты — напишите мне в чат до четверга.',
   interval '4 days'),
  ('ospanov', 'ВТ241(1)', 'Собрание группы',
   'В среду после третьей пары короткое собрание по выбору старосты на весенний семестр.',
   interval '3 days')
) as v(author, grp, title, body, ago)
join demo_staff st on st.key = v.author
join public.groups g on g.name = v.grp;

insert into public.announcements (author_id, scope, course_id, title, body, created_at)
select c.teacher_id, 'course', c.id, v.title, v.body, now() - v.ago
from (values
  ('RMP B01', 'Защита проектов — последняя неделя',
   'Защита итоговых проектов 14–18 декабря. На защиту: APK на телефоне, README и видео. Порядок выступлений — в чате дисциплины.',
   interval '20 hours'),
  ('PRA B01', 'Лабораторная 4 — продлил срок',
   'Многие спрашивали про JWT — принимаю лабораторную 4 без штрафа ещё 3 дня.',
   interval '1 day 4 hours'),
  ('ITB B01', 'Лекция в Google Meet',
   'Ссылка на лекцию постоянная, она есть в карточке пары. Камеры включаем на время питчей.',
   interval '5 days'),
  ('BD B02', 'Курсовая: требования',
   'Минимум 8 таблиц, 3НФ, 20 запросов, отчёт по шаблону. Шаблон — в задании «Курсовая база данных».',
   interval '9 days')
) as v(code, title, body, ago)
join demo_courses dc on dc.code = v.code
join public.courses c on c.id = dc.id;

-- ---------------------------------------------------------------------
-- 11. Переписка: чаты групп, чат дисциплины и личные диалоги
-- ---------------------------------------------------------------------
create function pg_temp.say(p_conv bigint, p_email text, p_body text, p_ago interval)
returns void language sql as $$
  insert into public.messages (conversation_id, author_id, body, created_at)
  select p_conv, u.id, p_body, now() - p_ago from auth.users u where u.email = p_email;
$$;

-- Чат группы ИС242(3)
select pg_temp.say(cv.id, v.email, v.body, v.ago)
from (values
  ('advisor@test.kz',      'Добрый день! Напоминаю: в пятницу кураторский час, 13:10, ауд. 210.', interval '2 days 3 hours'),
  ('student2@test.kz',     'Динара Маратовна, а онлайн можно подключиться?', interval '2 days 2 hours'),
  ('advisor@test.kz',      'Да, ссылку пришлю в пятницу утром.', interval '2 days 1 hour'),
  ('abdrakhmanov@test.kz', 'Кто сделал практику по камере? Не могу разобраться с разрешением', interval '1 day 5 hours'),
  ('student1@test.kz',     'Нужно добавить cameraPermission в app.json и пересобрать. Скину пример', interval '1 day 4 hours'),
  ('abdrakhmanov@test.kz', 'Спасибо, заработало 🙌', interval '1 day 3 hours'),
  ('advisor@test.kz',      'Бекова, Тулегенов — зайдите ко мне по поводу посещаемости.', interval '3 hours')
) as v(email, body, ago)
join public.groups g on g.name = 'ИС242(3)'
join public.conversations cv on cv.group_id = g.id
order by v.ago desc;

-- Чат группы ВТ241(1)
select pg_temp.say(cv.id, v.email, v.body, v.ago)
from (values
  ('ospanov@test.kz',  'Коллеги, собрание в среду после третьей пары.', interval '3 days'),
  ('volkova@test.kz',  'Хорошо, будем', interval '2 days 22 hours')
) as v(email, body, ago)
join public.groups g on g.name = 'ВТ241(1)'
join public.conversations cv on cv.group_id = g.id
order by v.ago desc;

-- Чат дисциплины «Разработка мобильных приложений»
select pg_temp.say(cv.id, v.email, v.body, v.ago)
from (values
  ('teacher@test.kz',  'Порядок защиты проектов: сначала ИС242(3), потом ИС242(4). По 7 минут на человека.', interval '20 hours'),
  ('ibraev@test.kz',   'Айгерим Болатовна, можно защищаться с эмулятора?', interval '19 hours'),
  ('teacher@test.kz',  'Лучше с телефона, эмулятор — только если телефона нет.', interval '18 hours')
) as v(email, body, ago)
join demo_courses dc on dc.code = 'RMP B01'
join public.conversations cv on cv.course_id = dc.id
order by v.ago desc;

-- Личные диалоги Тимофея: с преподавателем и с куратором
create function pg_temp.direct(p_a text, p_b text) returns bigint
language plpgsql as $$
declare v bigint;
begin
  insert into public.conversations (kind) values ('direct') returning id into v;
  insert into public.conversation_members (conversation_id, user_id)
  select v, id from auth.users where email in (p_a, p_b);
  return v;
end; $$;

create temp table demo_dm as
select pg_temp.direct('student1@test.kz', 'teacher@test.kz') as with_teacher,
       pg_temp.direct('student1@test.kz', 'advisor@test.kz') as with_advisor;

select pg_temp.say(d.with_teacher, v.email, v.body, v.ago)
from demo_dm d, (values
  ('student1@test.kz', 'Здравствуйте! Можно в итоговом проекте использовать Supabase вместо своего сервера?', interval '1 day 6 hours'),
  ('teacher@test.kz',  'Здравствуйте, Тимофей. Да, можно, но опишите в README правила RLS.', interval '1 day 5 hours'),
  ('student1@test.kz', 'Хорошо, спасибо!', interval '1 day 5 hours' - interval '10 minutes'),
  ('teacher@test.kz',  'И не забудьте видео к проекту 🙂', interval '2 hours')
) as v(email, body, ago)
order by v.ago desc;

select pg_temp.say(d.with_advisor, v.email, v.body, v.ago)
from demo_dm d, (values
  ('advisor@test.kz',  'Тимофей, у тебя всё хорошо по посещаемости. Поможешь Бековой с практиками по мобилке?', interval '1 day 2 hours'),
  ('student1@test.kz', 'Да, конечно, напишу ей.', interval '1 day 1 hour')
) as v(email, body, ago)
order by v.ago desc;

-- Все остальные сообщения прочитаны; у Тимофея оставим несколько непрочитанных —
-- чтобы на вкладке «Чат» был виден счётчик
update public.conversation_members set last_read_at = now();

update public.conversation_members cm
set last_read_at = now() - interval '4 hours'
from auth.users u, public.conversations cv
where cm.user_id = u.id and u.email = 'student1@test.kz'
  and cm.conversation_id = cv.id
  and (cv.group_id = (select id from public.groups where name = 'ИС242(3)')
       or cv.id = (select with_teacher from demo_dm));


-- ---------------------------------------------------------------------
-- 12. Ведомость и транскрипт (как в АСУ): РК1, РК2, экзамен
-- ---------------------------------------------------------------------

-- 12а. Текущий семестр: выставлен только РК1 (РК2 и экзамен — в конце семестра)
insert into public.course_results (course_id, student_id, rk1)
select m.course_id, m.student_id,
       case when s.risk then 45 + pg_temp.rnd('rk1' || m.course_id || m.student_id) % 25
            when s.email = 'student1@test.kz' then 85 + pg_temp.rnd('rk1' || m.course_id) % 14
            else 68 + pg_temp.rnd('rk1' || m.course_id || m.student_id) % 31 end
from public.course_members m
join demo_courses c on c.id = m.course_id
join demo_students s on s.id = m.student_id;

-- 12б. Прошлый семестр (весна 2026): дисциплины закрыты, все оценки выставлены
create temp table demo_past (code text primary key, id bigint);
with ins as (
  insert into public.courses (title, code, credits, color, teacher_id, semester_id, description)
  select v.title, v.code, v.credits, v.color, st.id,
         (select id from public.semesters where starts_on = '2026-01-12'),
         'Дисциплина весеннего семестра 2026 года. Завершена.'
  from (values
    ('Объектно-ориентированное программирование', 'OOP B01', 5, '#0277BD', 'zhumabaev'),
    ('Веб-технологии',                            'WT B01',  5, '#1B7F6B', 'nurtaeva'),
    ('Операционные системы',                      'OS B01',  4, '#3F4E3A', 'kim'),
    ('Профессиональный английский язык',          'PEN B02', 3, '#E07A1F', 'akhmetova')
  ) as v(title, code, credits, color, teacher)
  join demo_staff st on st.key = v.teacher
  returning id, code
)
insert into demo_past select code, id from ins;

insert into public.course_groups (course_id, group_id)
select p.id, g.id from demo_past p cross join public.groups g;

insert into public.course_results (course_id, student_id, rk1, rk2, exam)
select m.course_id, m.student_id,
       base + pg_temp.rnd('p1' || m.course_id || m.student_id) % spread,
       base + pg_temp.rnd('p2' || m.course_id || m.student_id) % spread,
       base + pg_temp.rnd('p3' || m.course_id || m.student_id) % spread
from public.course_members m
join demo_past p on p.id = m.course_id
join demo_students s on s.id = m.student_id
cross join lateral (
  select case when s.risk then 52 when s.email = 'student1@test.kz' then 86 else 66 end as base,
         case when s.risk then 22 when s.email = 'student1@test.kz' then 14 else 33 end as spread
) k;

-- 12в. Следующий семестр (весна 2027): дисциплины уже назначены, оценок нет
create temp table demo_next (code text primary key, id bigint);
with ins as (
  insert into public.courses (title, code, credits, color, teacher_id, semester_id, description)
  select v.title, v.code, v.credits, v.color, st.id,
         (select id from public.semesters where starts_on = '2027-01-18'),
         v.description
  from (values
    ('Анализ данных Data Mining', 'ADDM B01', 6, '#6A1B9A', 'zhumabaev',
     'Методы интеллектуального анализа данных: кластеризация, классификация, ассоциативные правила.'),
    ('Преддипломная практика',    'PPPP B01', 12, '#D3281C', 'akhmetova',
     'Практика на предприятии и подготовка материалов дипломного проекта.')
  ) as v(title, code, credits, color, teacher, description)
  join demo_staff st on st.key = v.teacher
  returning id, code
)
insert into demo_next select code, id from ins;

insert into public.course_groups (course_id, group_id)
select n.id, g.id from demo_next n
join public.groups g on g.name in ('ИС242(3)', 'ИС242(4)');

-- Чаты прошлых и будущих дисциплин не нужны — убираем, чтобы не засорять «Сообщения»
delete from public.conversations
where course_id in (select id from demo_past union select id from demo_next);

-- ---------------------------------------------------------------------
-- Итог
-- ---------------------------------------------------------------------
select 'Пользователей' as "Что", count(*)::text as "Сколько" from public.profiles
union all select 'Групп', count(*)::text from public.groups
union all select 'Дисциплин', count(*)::text from public.courses
union all select 'Пар', count(*)::text from public.lessons
union all select 'Отметок', count(*)::text from public.attendance
union all select 'Заданий', count(*)::text from public.assignments
union all select 'Сдач', count(*)::text from public.submissions
union all select 'Объявлений', count(*)::text from public.announcements
union all select 'Сообщений', count(*)::text from public.messages
union all select 'Оценок в ведомости', count(*)::text from public.course_results;
