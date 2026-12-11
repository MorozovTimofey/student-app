import { supabase } from "@/lib/supabase";
import {
  Group,
  GroupSummaryRow,
  StudentAssignmentRow,
  StudentCourseStat,
  StudentRow,
} from "@/types";

// Группы, где я куратор
export async function getMyGroups(advisorId: string) {
  const { data, error } = await supabase
    .from("groups")
    .select("id, name")
    .eq("advisor_id", advisorId)
    .order("name");
  if (error) throw error;
  return data as Group[];
}

// Сводка по группе: по строке на студента (SQL-функция проверяет, что группа моя)
export async function getGroupSummary(groupId: number) {
  const { data, error } = await supabase.rpc("get_group_summary", {
    p_group_id: groupId,
  });
  if (error) throw error;
  return data as GroupSummaryRow[];
}

// Профиль студента (правило RLS «advisor reads students of own groups»)
export async function getStudentProfile(studentId: string) {
  const { data, error } = await supabase
    .from("profiles")
    .select("id, full_name, email, group_id, groups!profiles_group_id_fkey(name)")
    .eq("id", studentId)
    .single();
  if (error) throw error;
  return data as unknown as StudentRow;
}

// Дисциплины студента с посещаемостью, баллом и долгами
export async function getStudentCourses(studentId: string) {
  const { data, error } = await supabase.rpc("get_student_courses", {
    p_student_id: studentId,
  });
  if (error) throw error;
  return data as StudentCourseStat[];
}

// Долги и оценённые работы студента
export async function getStudentAssignments(studentId: string) {
  const { data, error } = await supabase.rpc("get_student_assignments", {
    p_student_id: studentId,
  });
  if (error) throw error;
  return data as StudentAssignmentRow[];
}
