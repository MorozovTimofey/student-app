-- =====================================================================
-- День 19. Расписание: создание пар с повтором по неделям
-- =====================================================================

-- 1. Администратор может удалять и менять отдельные пары
grant update, delete on public.lessons to authenticated;

create policy "admin manages lessons" on public.lessons
  for all to authenticated
  using (public.is_admin())
  with check (public.is_admin());

-- 2. Создать серию пар: первая пара + та же пара каждую неделю, p_weeks раз.
--    Всё в одной функции = в одной транзакции: либо создаются все пары, либо ни одной.
create function public.admin_create_lessons(
  p_course_id bigint,
  p_first_start timestamptz,
  p_duration_minutes int,
  p_weeks int,
  p_lesson_type text,
  p_format text,
  p_room text,
  p_meet_url text
)
returns int
language plpgsql security definer set search_path = ''
as $$
declare
  v_start timestamptz;
  v_end timestamptz;
  v_room text := nullif(trim(p_room), '');
  v_url text := nullif(trim(p_meet_url), '');
  v_busy timestamptz;
  v_teacher uuid;
begin
  if not public.is_admin() then
    raise exception 'Только администратор может составлять расписание';
  end if;

  if not exists (select 1 from public.courses where id = p_course_id) then
    raise exception 'Дисциплина не найдена';
  end if;

  select teacher_id into v_teacher from public.courses where id = p_course_id;

  if p_weeks is null or p_weeks < 1 or p_weeks > 20 then
    raise exception 'Количество недель — от 1 до 20';
  end if;

  if p_duration_minutes is null or p_duration_minutes < 30 or p_duration_minutes > 240 then
    raise exception 'Длительность пары — от 30 до 240 минут';
  end if;

  if coalesce(trim(p_lesson_type), '') = '' then
    raise exception 'Укажите тип занятия';
  end if;

  if p_format = 'offline' and v_room is null then
    raise exception 'Для офлайн-пары укажите аудиторию';
  end if;

  if p_format = 'online' and (v_url is null or v_url not like 'https://%') then
    raise exception 'Для онлайн-пары укажите ссылку, начинающуюся с https://';
  end if;

  if p_format not in ('offline', 'online') then
    raise exception 'Формат — офлайн или онлайн';
  end if;

  for i in 0 .. p_weeks - 1 loop
    v_start := p_first_start + make_interval(weeks => i);
    v_end := v_start + make_interval(mins => p_duration_minutes);

    -- Аудитория не должна быть занята другой парой в это же время
    if p_format = 'offline' then
      select l.starts_at into v_busy
      from public.lessons l
      where l.room = v_room
        and l.starts_at < v_end
        and l.ends_at > v_start
      limit 1;

      if found then
        raise exception 'Аудитория % занята %', v_room,
          to_char(v_busy at time zone interval '+05:00', 'DD.MM в HH24:MI');
      end if;
    end if;

    -- Преподаватель не должен вести другую пару в это же время
    if v_teacher is not null then
      select l.starts_at into v_busy
      from public.lessons l
      join public.courses c on c.id = l.course_id
      where c.teacher_id = v_teacher
        and l.starts_at < v_end
        and l.ends_at > v_start
      limit 1;

      if found then
        raise exception 'У преподавателя уже есть пара %',
          to_char(v_busy at time zone interval '+05:00', 'DD.MM в HH24:MI');
      end if;
    end if;

    insert into public.lessons
      (course_id, starts_at, ends_at, lesson_type, format, room, meet_url)
    values
      (p_course_id, v_start, v_end, trim(p_lesson_type), p_format,
       case when p_format = 'offline' then v_room end,
       case when p_format = 'online' then v_url end);
  end loop;

  return p_weeks;
end;
$$;
