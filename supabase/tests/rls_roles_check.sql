-- =====================================================================
-- Проверка прав всех четырёх ролей на сервере (дни 20, 36, 2.0.2)
--
-- Как запустить: SQL Editor → вставить весь файл → Run.
-- Скрипт по очереди «входит» под каждым тестовым пользователем
-- (как это делает Supabase при запросе из приложения: роль authenticated +
-- id пользователя в request.jwt.claims) и считает, сколько строк ему видно.
-- Ожидаемое число считается тем же запросом, но от имени владельца базы.
-- В последней колонке ✅ — права работают как задумано, ❌ — есть дыра.
-- Скрипт ничего не меняет: попытки записи — «пустые» (set x = x).
-- =====================================================================

create temp table rls_report (
  n serial,
  who text,
  what text,
  expected bigint,
  visible bigint,
  note text
);

-- p_email   — под кем входим
-- p_what    — что проверяем (для отчёта)
-- p_visible — запрос, который выполняется ОТ ИМЕНИ пользователя
-- p_expected — сколько строк он должен увидеть (выполняется от имени владельца);
--              в обоих запросах :uid заменяется на id пользователя
create function pg_temp.check_as(
  p_email text, p_what text, p_visible text, p_expected text
)
returns void
language plpgsql
as $$
declare
  v_uid uuid;
  v_expected bigint;
  v_visible bigint;
  v_note text := '';
begin
  select id into v_uid from auth.users where email = p_email;
  if v_uid is null then
    insert into rls_report (who, what, note)
    values (p_email, p_what, 'нет такого пользователя');
    return;
  end if;

  execute replace(p_expected, ':uid', quote_literal(v_uid)) into v_expected;

  begin
    perform set_config('request.jwt.claims',
      json_build_object('sub', v_uid, 'role', 'authenticated')::text, true);
    execute 'set local role authenticated';
    execute replace(p_visible, ':uid', quote_literal(v_uid)) into v_visible;
    execute 'reset role';
  exception when others then
    execute 'reset role';
    v_visible := 0;            -- запрос запрещён целиком — тоже «ничего не видно»
    v_note := 'запрещено: ' || sqlerrm;
  end;

  insert into rls_report (who, what, expected, visible, note)
  values (p_email, p_what, v_expected, v_visible, v_note);
end;
$$;

-- ---------- Студент ----------
select pg_temp.check_as('student1@test.kz', 'профили: только свой',
  'select count(*) from public.profiles', 'select 1');
select pg_temp.check_as('student1@test.kz', 'группы: только своя',
  'select count(*) from public.groups',
  'select count(*) from public.profiles where id = :uid and group_id is not null');
select pg_temp.check_as('student1@test.kz', 'дисциплины: только свои',
  'select count(*) from public.courses',
  'select count(*) from public.course_members where student_id = :uid');
select pg_temp.check_as('student1@test.kz', 'отметки: только свои',
  'select count(*) from public.attendance',
  'select count(*) from public.attendance where student_id = :uid');
select pg_temp.check_as('student1@test.kz', 'сдачи: только свои',
  'select count(*) from public.submissions',
  'select count(*) from public.submissions where student_id = :uid');
select pg_temp.check_as('student1@test.kz', 'не может переименовать группу',
  'with u as (update public.groups set name = name returning 1) select count(*) from u',
  'select 0');
select pg_temp.check_as('student1@test.kz', 'не может менять дисциплины',
  'with u as (update public.courses set title = title returning 1) select count(*) from u',
  'select 0');

-- ---------- Преподаватель ----------
select pg_temp.check_as('teacher@test.kz', 'профили: только свой',
  'select count(*) from public.profiles', 'select 1');
select pg_temp.check_as('teacher@test.kz', 'дисциплины: только свои',
  'select count(*) from public.courses',
  'select count(*) from public.courses where teacher_id = :uid');
select pg_temp.check_as('teacher@test.kz', 'группы: записанные на его дисциплины',
  'select count(*) from public.groups',
  'select count(distinct cg.group_id) from public.course_groups cg
     join public.courses c on c.id = cg.course_id where c.teacher_id = :uid');
select pg_temp.check_as('teacher@test.kz', 'не может менять состав групп',
  'with u as (update public.groups set name = name returning 1) select count(*) from u',
  'select 0');
select pg_temp.check_as('teacher@test.kz', 'не может переназначить дисциплину',
  'with u as (update public.courses set teacher_id = teacher_id returning 1) select count(*) from u',
  'select 0');

-- ---------- Эдвайзер ----------
select pg_temp.check_as('advisor@test.kz', 'профили: свой + студенты своих групп',
  'select count(*) from public.profiles',
  'select 1 + count(*) from public.profiles p
     join public.groups g on g.id = p.group_id where g.advisor_id = :uid');
select pg_temp.check_as('advisor@test.kz', 'группы: только свои',
  'select count(*) from public.groups',
  'select count(*) from public.groups where advisor_id = :uid');
select pg_temp.check_as('advisor@test.kz', 'оценки напрямую не видит',
  'select count(*) from public.submissions', 'select 0');
select pg_temp.check_as('advisor@test.kz', 'не может переименовать группу',
  'with u as (update public.groups set name = name returning 1) select count(*) from u',
  'select 0');
-- id чужой группы вычисляется заранее, от имени владельца (format выполняется до входа)
select pg_temp.check_as('advisor@test.kz', 'сводка по чужой группе запрещена',
  format('select count(*) from public.get_group_summary(%s)',
    (select coalesce(min(g.id), -1) from public.groups g
     where g.advisor_id is distinct from
       (select id from auth.users where email = 'advisor@test.kz'))),
  'select 0');
select pg_temp.check_as('advisor@test.kz', 'карточка чужого студента запрещена',
  format('select count(*) from public.get_student_courses(%L)',
    (select p.id from public.profiles p
     where p.role = 'student' and p.group_id is null limit 1)),
  'select 0');

-- ---------- Администратор ----------
select pg_temp.check_as('admin@test.kz', 'профили: все',
  'select count(*) from public.profiles', 'select count(*) from public.profiles');
select pg_temp.check_as('admin@test.kz', 'группы: все',
  'select count(*) from public.groups', 'select count(*) from public.groups');
select pg_temp.check_as('admin@test.kz', 'дисциплины: все',
  'select count(*) from public.courses', 'select count(*) from public.courses');
select pg_temp.check_as('admin@test.kz', 'оценки не видит',
  'select count(*) from public.submissions', 'select 0');

-- ---------- Чат и объявления (версия 2.0) ----------
select pg_temp.check_as('student1@test.kz', 'чат: сообщения только своих диалогов',
  'select count(*) from public.messages',
  'select count(*) from public.messages m
     join public.conversation_members cm on cm.conversation_id = m.conversation_id
    where cm.user_id = :uid');
select pg_temp.check_as('student1@test.kz', 'чат: нельзя писать в чужой диалог',
  format('with i as (insert into public.messages (conversation_id, author_id, body)
          values (%s, :uid, ''тест'') returning 1) select count(*) from i',
    (select coalesce(min(cv.id), -1) from public.conversations cv
     where not exists (select 1 from public.conversation_members cm
                       join auth.users u on u.id = cm.user_id
                       where cm.conversation_id = cv.id and u.email = 'student1@test.kz'))),
  'select 0');
select pg_temp.check_as('student1@test.kz', 'чат: нельзя писать от чужого имени',
  format('with i as (insert into public.messages (conversation_id, author_id, body)
          select cm.conversation_id, %L, ''тест'' from public.conversation_members cm
          where cm.user_id = :uid limit 1 returning 1) select count(*) from i',
    (select id from auth.users where email = 'student2@test.kz')),
  'select 0');
select pg_temp.check_as('student1@test.kz', 'объявление всем — запрещено',
  'select count(*) from public.create_announcement(''all'', null, ''тест'', '''')',
  'select 0');
select pg_temp.check_as('student1@test.kz', 'личный чат с другим студентом — запрещён',
  format('select count(*) from public.start_direct_chat(%L)',
    (select id from auth.users where email = 'student2@test.kz')),
  'select 0');
select pg_temp.check_as('admin@test.kz', 'чужие переписки не читает',
  'select count(*) from public.messages', 'select 0');
select pg_temp.check_as('teacher@test.kz', 'чат: только свои диалоги',
  'select count(*) from public.conversations',
  'select count(*) from public.conversation_members where user_id = :uid');

-- ---------- Ведомость (РК, экзамен) ----------
select pg_temp.check_as('student1@test.kz', 'ведомость: только свои оценки',
  'select count(*) from public.course_results',
  'select count(*) from public.course_results where student_id = :uid');
select pg_temp.check_as('student1@test.kz', 'ведомость: студент не выставляет оценки',
  format('select count(*) from public.save_course_results(%s, ''[]'')',
    (select coalesce(min(c.id), -1) from public.courses c
     join public.course_members m on m.course_id = c.id
     join auth.users u on u.id = m.student_id where u.email = 'student1@test.kz')),
  'select 0');
select pg_temp.check_as('teacher@test.kz', 'ведомость: только своих дисциплин',
  'select count(*) from public.course_results',
  'select count(*) from public.course_results r join public.courses c on c.id = r.course_id
    where c.teacher_id = :uid');
select pg_temp.check_as('teacher@test.kz', 'ведомость чужой дисциплины — запрещена',
  format('select count(*) from public.get_course_results(%s)',
    (select coalesce(min(c.id), -1) from public.courses c
     where c.teacher_id is distinct from (select id from auth.users where email = 'teacher@test.kz'))),
  'select 0');
select pg_temp.check_as('advisor@test.kz', 'транскрипт чужого студента — запрещён',
  format('select count(*) from public.get_transcript(%L)',
    (select p.id from public.profiles p join public.groups g on g.id = p.group_id
     where p.role = 'student' and g.advisor_id is distinct from
       (select id from auth.users where email = 'advisor@test.kz') limit 1)),
  'select 0');

-- ---------- Отчёт ----------
select
  n as "№",
  who as "Кто",
  what as "Что проверяем",
  expected as "Ожидалось",
  visible as "Видно",
  case when expected = visible then '✅' else '❌' end as "Итог",
  note as "Примечание"
from rls_report
order by n;
