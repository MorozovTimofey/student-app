import { supabase } from "@/lib/supabase";
import { AssignmentWithCourse } from "@/types";

const ASSIGNMENT_FIELDS = "*, courses(title)";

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
  available_from: string;
  due_at: string;
  close_at: string | null;
  late_penalty: number;
};

export async function createAssignment(input: NewAssignment) {
  const { data, error } = await supabase
    .from("assignments")
    .insert(input)
    .select("id")
    .single();
  if (error) throw error;
  return data.id as number;
}

export async function setAssignmentAttachment(
  id: number,
  path: string,
  name: string,
) {
  const { error } = await supabase
    .from("assignments")
    .update({ attachment_path: path, attachment_name: name })
    .eq("id", id);
  if (error) throw error;
}

// Изменить задание (RLS: только преподаватель своей дисциплины)
export async function updateAssignment(id: number, input: NewAssignment) {
  const { error } = await supabase.from("assignments").update(input).eq("id", id);
  if (error) throw error;
}
