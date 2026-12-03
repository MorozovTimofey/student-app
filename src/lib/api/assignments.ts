import { supabase } from "@/lib/supabase";
import { AssignmentWithCourse } from "@/types";

const ASSIGNMENT_FIELDS =
  "id, course_id, title, description, due_at, max_score, courses(title)";

// Все задания, которые я могу видеть, — по сроку
export async function getAssignments() {
  const { data, error } = await supabase
    .from("assignments")
    .select(ASSIGNMENT_FIELDS)
    .order("due_at");
  if (error) throw error;
  return data as unknown as AssignmentWithCourse[];
}

// Одно задание
export async function getAssignment(id: number) {
  const { data, error } = await supabase
    .from("assignments")
    .select(ASSIGNMENT_FIELDS)
    .eq("id", id)
    .single();
  if (error) throw error;
  return data as unknown as AssignmentWithCourse;
}

type NewAssignment = {
  course_id: number;
  title: string;
  description: string;
  due_at: string;
};

// Создать задание (только преподаватель — проверяет RLS)
export async function createAssignment(input: NewAssignment) {
  const { error } = await supabase.from("assignments").insert(input);
  if (error) throw error;
}
