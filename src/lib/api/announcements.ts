import { supabase } from "@/lib/supabase";
import { Announcement } from "@/types";

// Лента: сервер сам отбирает те объявления, которые мне положено видеть (RLS)
export async function getAnnouncements(limit = 30) {
  const { data, error } = await supabase.rpc("get_announcements", { p_limit: limit });
  if (error) throw error;
  return data as Announcement[];
}

// Опубликовать. scope: "all" — всем, "group" — группе, "course" — дисциплине
export async function createAnnouncement(
  scope: Announcement["scope"],
  targetId: number | null,
  title: string,
  body: string,
) {
  const { error } = await supabase.rpc("create_announcement", {
    p_scope: scope,
    p_target_id: targetId,
    p_title: title,
    p_body: body,
  });
  if (error) throw error;
}

export async function deleteAnnouncement(id: number) {
  const { error } = await supabase.from("announcements").delete().eq("id", id);
  if (error) throw error;
}
