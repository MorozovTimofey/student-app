-- =====================================================================
-- День 34. Вложения в чате
-- Файлы лежат в бакете files: chat/<id диалога>/<id автора>/<время>.<расширение>
-- =====================================================================

-- 1. Хранилище: читать — участники диалога; загружать — участник в свою папку.
--    Правила бакета files пересоздаются с новой веткой 'chat'.
drop policy "read files" on storage.objects;
drop policy "upload files" on storage.objects;

create policy "read files" on storage.objects
for select to authenticated
using (
  bucket_id = 'files' and
  case (storage.foldername(name))[1]
    when 'assignments' then exists (
      select 1 from public.assignments a
      where a.id = ((storage.foldername(name))[2])::bigint
    )
    when 'submissions' then
      (storage.foldername(name))[3] = auth.uid()::text
      or public.is_assignment_teacher(((storage.foldername(name))[2])::bigint)
    when 'chat' then
      public.is_conversation_member(((storage.foldername(name))[2])::bigint)
    else false
  end
);

create policy "upload files" on storage.objects
for insert to authenticated
with check (
  bucket_id = 'files' and
  case (storage.foldername(name))[1]
    when 'assignments' then
      public.is_assignment_teacher(((storage.foldername(name))[2])::bigint)
    when 'submissions' then
      (storage.foldername(name))[3] = auth.uid()::text
    when 'chat' then
      (storage.foldername(name))[3] = auth.uid()::text
      and public.is_conversation_member(((storage.foldername(name))[2])::bigint)
    else false
  end
);

-- 2. Сообщение может ссылаться только на файл из своей папки этого диалога
drop policy "members send messages" on public.messages;

create policy "members send messages" on public.messages
  for insert to authenticated
  with check (
    author_id = auth.uid()
    and public.is_conversation_member(conversation_id)
    and (file_path is null
         or file_path like ('chat/' || conversation_id || '/' || auth.uid() || '/%'))
  );
