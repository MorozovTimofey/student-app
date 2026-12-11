import { makeFilePath, PickedFile, uploadFile } from "@/lib/api/files";
import { supabase } from "@/lib/supabase";
import { ChatContact, ChatMember, ConversationRow, Message } from "@/types";

const PAGE_SIZE = 50;

// Мои диалоги с последним сообщением и числом непрочитанных
export async function getConversations() {
  const { data, error } = await supabase.rpc("get_my_conversations");
  if (error) throw error;
  return data as ConversationRow[];
}

// Всего непрочитанных — для значка на вкладке
export async function getUnreadTotal() {
  const { data, error } = await supabase.rpc("get_unread_total");
  if (error) throw error;
  return (data as number) ?? 0;
}

// Участники диалога (имена, аватары, кто до какого момента прочитал)
export async function getMembers(conversationId: number) {
  const { data, error } = await supabase.rpc("get_conversation_members", {
    p_conversation_id: conversationId,
  });
  if (error) throw error;
  return data as ChatMember[];
}

// Последние сообщения (RLS отдаёт только диалоги, где я участник).
// before — для подгрузки более старых
export async function getMessages(conversationId: number, before?: string) {
  let query = supabase
    .from("messages")
    .select("*")
    .eq("conversation_id", conversationId)
    .order("created_at", { ascending: false })
    .limit(PAGE_SIZE);
  if (before) query = query.lt("created_at", before);
  const { data, error } = await query;
  if (error) throw error;
  return { messages: (data as Message[]).reverse(), hasMore: data.length === PAGE_SIZE };
}

// Отправить сообщение, при необходимости с файлом
export async function sendMessage(
  conversationId: number,
  authorId: string,
  body: string,
  file?: PickedFile | null,
) {
  let filePath: string | null = null;
  if (file) {
    // своя папка внутри диалога — так требует правило хранилища
    filePath = makeFilePath(`chat/${conversationId}/${authorId}`, file.name);
    await uploadFile(filePath, file);
  }
  const { error } = await supabase.from("messages").insert({
    conversation_id: conversationId,
    author_id: authorId,
    body: body.trim(),
    file_path: filePath,
    file_name: file?.name ?? null,
  });
  if (error) throw error;
}

// Я прочитал диалог
export async function markRead(conversationId: number) {
  const { error } = await supabase.rpc("mark_conversation_read", {
    p_conversation_id: conversationId,
  });
  if (error) throw error;
}

// С кем можно начать диалог — по правилам ролей на сервере
export async function getContacts() {
  const { data, error } = await supabase.rpc("get_chat_contacts");
  if (error) throw error;
  return data as ChatContact[];
}

// Открыть личный диалог (найдёт существующий или создаст)
export async function startDirectChat(userId: string) {
  const { data, error } = await supabase.rpc("start_direct_chat", { p_user_id: userId });
  if (error) throw error;
  return data as number;
}
