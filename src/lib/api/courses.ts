import { supabase } from "@/lib/supabase";
import { Course, JournalRow } from "@/types";

export async function getTeacherCourses(teacherId: string) {
  const { data, error } = await supabase
    .from("courses")
    .select("id, title")
    .eq("teacher_id", teacherId)
    .order("title");
  if (error) throw error;
  return data as Course[];
}

export async function getCourseJournal(courseId: number) {
  const { data, error } = await supabase.rpc("get_course_journal", {
    p_course_id: courseId,
  });
  if (error) throw error;
  return data as JournalRow[];
}
