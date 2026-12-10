-- =====================================================================
-- Расписание: несколько дней недели сразу и любое время пары
-- Пример: вторник и четверг, 10:00–10:45, 15 недель, начиная с 1 сентября
-- =====================================================================

create function public.admin_create_schedule(
  p_course_id bigint,
  p_start_date date,        -- с какого дня начинать
  p_weekdays int[],         -- дни недели: 1 — пн … 7 — вс
  p_start_time time,        -- начало пары, например 10:00
  p_end_time time,          -- конец пары, например 10:45
  p_weeks int,              -- сколько недель
  p_tz_offset_minutes int,  -- часовой пояс телефона (как getTimezoneOffset в JS: Алматы = -300)
  p_lesson_type text,
  p_format text,
  p_room text,
  p_meet_url text
)
returns int
language plpgsql security definer set search_path = ''
as $$
declare
  v_room text := nullif(trim(p_room), '');
  v_url text := nullif(trim(p_meet_url), '');
  v_teacher uuid;
  v_monday date := p_start_date - (extract(isodow from p_start_date)::int - 1);
  v_day date;
  v_start timestamptz;
  v_end timestamptz;
  v_busy timestamptz;
  v_count int := 0;
  w int;
  d int;
begin
  if not public.is_admin() then
    raise exception 'Только администратор может составлять расписание';
  end if;

  select teacher_id into v_teacher from public.courses where id = p_course_id;
  if not found then
    raise exception 'Дисциплина не найдена';
  end if;

  if p_weekdays is null or cardinality(p_weekdays) = 0 then
    raise exception 'Выберите хотя бы один день недели';
  end if;
  if exists (select 1 from unnest(p_weekdays) x where x not between 1 and 7) then
    raise exception 'Неверный день недели';
  end if;
  if p_weeks is null or p_weeks < 1 or p_weeks > 20 then
    raise exception 'Количество недель — от 1 до 20';
  end if;
  if p_end_time <= p_start_time then
    raise exception 'Конец пары должен быть позже начала';
  end if;
  if p_end_time - p_start_time > interval '4 hours' then
    raise exception 'Пара не может длиться дольше 4 часов';
  end if;
  if coalesce(trim(p_lesson_type), '') = '' then
    raise exception 'Укажите тип занятия';
  end if;
  if p_format not in ('offline', 'online') then
    raise exception 'Формат — офлайн или онлайн';
  end if;
  if p_format = 'offline' and v_room is null then
    raise exception 'Для офлайн-пары укажите аудиторию';
  end if;
  if p_format = 'online' and (v_url is null or v_url not like 'https://%') then
    raise exception 'Для онлайн-пары укажите ссылку, начинающуюся с https://';
  end if;

  for w in 0 .. p_weeks - 1 loop
    foreach d in array p_weekdays loop
      v_day := v_monday + w * 7 + (d - 1);
      continue when v_day < p_start_date;  -- дни первой недели до даты начала пропускаем

      -- «местные» дата и время → момент времени в UTC
      v_start := ((v_day + p_start_time) + make_interval(mins => p_tz_offset_minutes)) at time zone 'UTC';
      v_end := ((v_day + p_end_time) + make_interval(mins => p_tz_offset_minutes)) at time zone 'UTC';

      if p_format = 'offline' then
        select l.starts_at into v_busy from public.lessons l
        where l.room = v_room and l.starts_at < v_end and l.ends_at > v_start
        limit 1;
        if found then
          raise exception 'Аудитория % занята %', v_room,
            to_char((v_busy at time zone 'UTC') - make_interval(mins => p_tz_offset_minutes),
                    'DD.MM в HH24:MI');
        end if;
      end if;

      if v_teacher is not null then
        select l.starts_at into v_busy from public.lessons l
        join public.courses c on c.id = l.course_id
        where c.teacher_id = v_teacher and l.starts_at < v_end and l.ends_at > v_start
        limit 1;
        if found then
          raise exception 'У преподавателя уже есть пара %',
            to_char((v_busy at time zone 'UTC') - make_interval(mins => p_tz_offset_minutes),
                    'DD.MM в HH24:MI');
        end if;
      end if;

      insert into public.lessons
        (course_id, starts_at, ends_at, lesson_type, format, room, meet_url)
      values
        (p_course_id, v_start, v_end, trim(p_lesson_type), p_format,
         case when p_format = 'offline' then v_room end,
         case when p_format = 'online' then v_url end);
      v_count := v_count + 1;
    end loop;
  end loop;

  if v_count = 0 then
    raise exception 'Ни одной пары не получилось — проверьте даты';
  end if;

  return v_count;
end;
$$;
