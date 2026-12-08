-- =====================================================================
-- Дни 25–28. Чат: список диалогов, личные диалоги, прочтение
-- =====================================================================

-- 0. Аватар пользователя (загружается в настройках, день 29): путь в бакете avatars
alter table public.profiles add column avatar_path text;

-- 1. С кем мне можно начать личный диалог (правила ролей в одном месте)
--    студент   → преподаватели своих дисциплин, куратор своей группы
--    преподав. → студенты своих дисциплин, кураторы групп на своих дисциплинах
--    эдвайзер  → студенты своих групп, преподаватели дисциплин своих групп
--    админ     → никто (для него — объявления)
create function public.get_chat_contacts()
returns table (user_id uuid, full_name text, role text, note text)
language sql stable security definer set search_path = ''
as $$
  with me as (
    select id, role, group_id from public.profiles where id = auth.uid()
  ),
  pairs as (
    -- студент → преподаватели
    select c.teacher_id as uid, c.title as note
    from me
    join public.course_members m on m.student_id = me.id
    join public.courses c on c.id = m.course_id
    where me.role = 'student' and c.teacher_id is not null
    union all
    -- студент → куратор
    select g.advisor_id, 'Куратор группы ' || g.name
    from me join public.groups g on g.id = me.group_id
    where me.role = 'student' and g.advisor_id is not null
    union all
    -- преподаватель → студенты
    select m.student_id, coalesce(g.name, c.title)
    from me
    join public.courses c on c.teacher_id = me.id
    join public.course_members m on m.course_id = c.id
    join public.profiles s on s.id = m.student_id
    left join public.groups g on g.id = s.group_id
    where me.role = 'teacher'
    union all
    -- преподаватель → кураторы
    select g.advisor_id, 'Куратор группы ' || g.name
    from me
    join public.courses c on c.teacher_id = me.id
    join public.course_groups cg on cg.course_id = c.id
    join public.groups g on g.id = cg.group_id
    where me.role = 'teacher' and g.advisor_id is not null
    union all
    -- эдвайзер → студенты
    select s.id, g.name
    from me
    join public.groups g on g.advisor_id = me.id
    join public.profiles s on s.group_id = g.id and s.role = 'student'
    where me.role = 'advisor'
    union all
    -- эдвайзер → преподаватели
    select c.teacher_id, c.title
    from me
    join public.groups g on g.advisor_id = me.id
    join public.course_groups cg on cg.group_id = g.id
    join public.courses c on c.id = cg.course_id
    where me.role = 'advisor' and c.teacher_id is not null
  )
  select p.id, p.full_name, p.role, string_agg(distinct pairs.note, ', ')
  from pairs
  join public.profiles p on p.id = pairs.uid
  where p.id <> auth.uid()
  group by p.id, p.full_name, p.role
  order by p.full_name;
$$;

-- 2. Открыть личный диалог: найти существующий или создать новый
create function public.start_direct_chat(p_user_id uuid)
returns bigint
language plpgsql security definer set search_path = ''
as $$
declare
  v_conv bigint;
begin
  if not exists (select 1 from public.get_chat_contacts() c where c.user_id = p_user_id) then
    raise exception 'Этому пользователю писать нельзя';
  end if;

  -- уже есть личный диалог ровно с этими двумя?
  select cv.id into v_conv
  from public.conversations cv
  join public.conversation_members a on a.conversation_id = cv.id and a.user_id = auth.uid()
  join public.conversation_members b on b.conversation_id = cv.id and b.user_id = p_user_id
  where cv.kind = 'direct'
  limit 1;

  if v_conv is null then
    insert into public.conversations (kind) values ('direct') returning id into v_conv;
    insert into public.conversation_members (conversation_id, user_id)
    values (v_conv, auth.uid()), (v_conv, p_user_id);
  end if;

  return v_conv;
end;
$$;

-- 3. Мои диалоги: название, последнее сообщение, сколько непрочитанных
create function public.get_my_conversations()
returns table (
  id bigint,
  kind text,
  title text,
  subtitle text,
  last_body text,
  last_at timestamptz,
  last_author_name text,
  last_is_mine boolean,
  unread int
)
language sql stable security definer set search_path = ''
as $$
  select cv.id,
         cv.kind,
         case cv.kind
           when 'group' then 'Группа ' || g.name
           when 'course' then c.title
           else other.full_name
         end,
         case cv.kind
           when 'group' then 'Чат группы'
           when 'course' then 'Чат дисциплины'
           else case other.role
             when 'teacher' then 'Преподаватель'
             when 'advisor' then 'Эдвайзер'
             when 'student' then 'Студент'
             else 'Администратор' end
         end,
         last.body_or_file,
         last.created_at,
         last.author_name,
         last.author_id = auth.uid(),
         (select count(*)::int from public.messages msg
          where msg.conversation_id = cv.id
            and msg.created_at > me.last_read_at
            and msg.author_id <> auth.uid())
  from public.conversation_members me
  join public.conversations cv on cv.id = me.conversation_id
  left join public.groups g on g.id = cv.group_id
  left join public.courses c on c.id = cv.course_id
  left join lateral (
    select p.full_name, p.role
    from public.conversation_members om
    join public.profiles p on p.id = om.user_id
    where om.conversation_id = cv.id and om.user_id <> auth.uid()
    limit 1
  ) other on cv.kind = 'direct'
  left join lateral (
    select case when trim(msg.body) <> '' then msg.body else '📎 ' || msg.file_name end
             as body_or_file,
           msg.created_at, msg.author_id, ap.full_name as author_name
    from public.messages msg
    join public.profiles ap on ap.id = msg.author_id
    where msg.conversation_id = cv.id
    order by msg.created_at desc
    limit 1
  ) last on true
  where me.user_id = auth.uid()
    -- пустые личные диалоги не показываем, а чаты групп и дисциплин — всегда
    and (cv.kind <> 'direct' or cv.last_message_at is not null)
  order by coalesce(cv.last_message_at, cv.created_at) desc;
$$;

-- 4. Участники диалога: имена для подписей и время прочтения для «✓✓»
create function public.get_conversation_members(p_conversation_id bigint)
returns table (user_id uuid, full_name text, role text, avatar_path text, last_read_at timestamptz)
language plpgsql stable security definer set search_path = ''
as $$
#variable_conflict use_column
begin
  if not public.is_conversation_member(p_conversation_id) then
    raise exception 'Вы не участник этого диалога';
  end if;

  return query
  select p.id, p.full_name, p.role, p.avatar_path, m.last_read_at
  from public.conversation_members m
  join public.profiles p on p.id = m.user_id
  where m.conversation_id = p_conversation_id
  order by p.full_name;
end;
$$;

-- 5. Я прочитал диалог
create function public.mark_conversation_read(p_conversation_id bigint)
returns void
language sql security definer set search_path = ''
as $$
  update public.conversation_members
  set last_read_at = now()
  where conversation_id = p_conversation_id and user_id = auth.uid();
$$;

-- 6. Всего непрочитанных — для значка на вкладке «Чат»
create function public.get_unread_total()
returns int
language sql stable security definer set search_path = ''
as $$
  select count(*)::int
  from public.conversation_members me
  join public.messages msg
    on msg.conversation_id = me.conversation_id
   and msg.created_at > me.last_read_at
   and msg.author_id <> auth.uid()
  where me.user_id = auth.uid();
$$;
