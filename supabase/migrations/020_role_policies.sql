-- =====================================================================
-- День 20. Доводка прав для четырёх ролей
-- =====================================================================

-- Преподаватель видит группы, записанные на его дисциплины
-- (без этого в списках у преподавателя вместо названия группы был бы null)
create function public.is_group_of_my_courses(p_group_id bigint)
returns boolean
language sql stable security definer set search_path = ''
as $$
  select exists (
    select 1 from public.course_groups cg
    join public.courses c on c.id = cg.course_id
    where cg.group_id = p_group_id and c.teacher_id = auth.uid()
  );
$$;

create policy "teacher reads groups of own courses" on public.groups
  for select to authenticated
  using (public.is_group_of_my_courses(id));
