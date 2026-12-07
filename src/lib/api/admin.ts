import { supabase } from "@/lib/supabase";
import { Group, Role, UserRow } from "@/types";

const USER_FIELDS =
  "id, full_name, email, role, group_id, groups!profiles_group_id_fkey(name)";

// Все пользователи (правило RLS «admin reads all profiles»)
export async function getUsers() {
  const { data, error } = await supabase
    .from("profiles")
    .select(USER_FIELDS)
    .order("full_name");
  if (error) throw error;
  return data as unknown as UserRow[];
}

// Один пользователь
export async function getUser(id: string) {
  const { data, error } = await supabase
    .from("profiles")
    .select(USER_FIELDS)
    .eq("id", id)
    .single();
  if (error) throw error;
  return data as unknown as UserRow;
}

// Все группы — для выбора в формах
export async function getGroups() {
  const { data, error } = await supabase
    .from("groups")
    .select("id, name")
    .order("name");
  if (error) throw error;
  return data as Group[];
}

type NewUser = {
  email: string;
  password: string;
  full_name: string;
  role: Role;
  group_id: number | null;
};

// Создать пользователя — через серверную функцию с секретным ключом
export async function createUser(input: NewUser) {
  const { data, error } = await supabase.functions.invoke("admin-create-user", {
    body: input,
  });
  if (error) {
    // Текст ошибки функция кладёт в тело ответа: { error: "…" }
    const body = await error.context?.json?.().catch(() => null);
    throw new Error(body?.error ?? error.message);
  }
  return data as { id: string };
}

// Сменить роль и группу
export async function updateUser(userId: string, role: Role, groupId: number | null) {
  const { error } = await supabase.rpc("admin_update_user", {
    p_user_id: userId,
    p_role: role,
    p_group_id: groupId,
  });
  if (error) throw error;
}
