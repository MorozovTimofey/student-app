import { supabase } from "@/lib/supabase";
import { GroupRow, StudentRow } from "@/types";

// advisor — куратор по связи groups.advisor_id,
// students — сколько профилей ссылаются на группу по profiles.group_id
const GROUP_FIELDS =
  "id, name, advisor_id, advisor:profiles!groups_advisor_id_fkey(full_name), students:profiles!profiles_group_id_fkey(count)";

const STUDENT_FIELDS =
  "id, full_name, email, group_id, groups!profiles_group_id_fkey(name)";

// Все группы с куратором и числом студентов
export async function getGroupList() {
  const { data, error } = await supabase
    .from("groups")
    .select(GROUP_FIELDS)
    .order("name");
  if (error) throw error;
  return data as unknown as GroupRow[];
}

// Одна группа
export async function getGroupDetails(id: number) {
  const { data, error } = await supabase
    .from("groups")
    .select(GROUP_FIELDS)
    .eq("id", id)
    .single();
  if (error) throw error;
  return data as unknown as GroupRow;
}

// Все студенты — для состава группы и добавления
export async function getAllStudents() {
  const { data, error } = await supabase
    .from("profiles")
    .select(STUDENT_FIELDS)
    .eq("role", "student")
    .order("full_name");
  if (error) throw error;
  return data as unknown as StudentRow[];
}

// Все эдвайзеры — кандидаты в кураторы
export async function getAdvisors() {
  const { data, error } = await supabase
    .from("profiles")
    .select("id, full_name")
    .eq("role", "advisor")
    .order("full_name");
  if (error) throw error;
  return data as { id: string; full_name: string }[];
}

// Создать группу, вернуть её id
export async function createGroup(name: string, advisorId: string | null) {
  const { data, error } = await supabase
    .from("groups")
    .insert({ name, advisor_id: advisorId })
    .select("id")
    .single();
  if (error) throw error;
  return data.id as number;
}

// Переименовать группу или сменить куратора
export async function updateGroup(id: number, name: string, advisorId: string | null) {
  const { error } = await supabase
    .from("groups")
    .update({ name, advisor_id: advisorId })
    .eq("id", id);
  if (error) throw error;
}

// Удалить группу. Студенты останутся, просто без группы (on delete set null)
export async function deleteGroup(id: number) {
  const { error } = await supabase.from("groups").delete().eq("id", id);
  if (error) throw error;
}

// Перевести студента в группу или убрать из неё (groupId = null)
export async function setStudentGroup(studentId: string, groupId: number | null) {
  const { error } = await supabase.rpc("admin_set_group", {
    p_student_id: studentId,
    p_group_id: groupId,
  });
  if (error) throw error;
}
