import { supabase } from "@/lib/supabase";
import { Course } from "@/types";

export async function getTeacherCourses(teacherId: string) {
  const { data, error } = await supabase
    .from("courses")
    .select("id, title")
    .eq("teacher_id", teacherId)
    .order("title");
  if (error) throw error;
  return data as Course[];
}
