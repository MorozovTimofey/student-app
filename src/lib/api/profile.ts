import { PickedFile } from "@/lib/api/files";
import { supabase } from "@/lib/supabase";

// Публичная ссылка на аватар по пути в бакете
export function avatarUrl(path: string | null | undefined) {
  if (!path) return null;
  return supabase.storage.from("avatars").getPublicUrl(path).data.publicUrl;
}

// Загрузить новый аватар в свою папку, вернуть путь
export async function uploadAvatar(userId: string, file: PickedFile) {
  const ext = file.name.split(".").pop()?.toLowerCase() ?? "jpg";
  const path = `${userId}/${Date.now()}.${ext}`;
  const body = await (await fetch(file.uri)).arrayBuffer();
  const { error } = await supabase.storage
    .from("avatars")
    .upload(path, body, { contentType: file.mimeType });
  if (error) throw error;
  return path;
}

// Сохранить имя и аватар (через функцию: роль и группу так поменять нельзя)
export async function updateMyProfile(fullName: string, avatarPath: string | null) {
  const { error } = await supabase.rpc("update_my_profile", {
    p_full_name: fullName,
    p_avatar_path: avatarPath,
  });
  if (error) throw error;
}

// Сменить пароль
export async function changePassword(password: string) {
  const { error } = await supabase.auth.updateUser({ password });
  if (error) throw error;
}
