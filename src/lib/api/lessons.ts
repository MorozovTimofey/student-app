import { supabase } from "@/lib/supabase";
import { LessonWithCourse } from "@/types";

const LESSON_FIELDS =
  "id, course_id, starts_at, ends_at, lesson_type, format, room, meet_url, topic, courses(title, color)";

// Пары за период: from включительно, to не включительно
export async function getLessons(from: Date, to: Date) {
  const { data, error } = await supabase
    .from("lessons")
    .select(LESSON_FIELDS)
    .gte("starts_at", from.toISOString())
    .lt("starts_at", to.toISOString())
    .order("starts_at");
  if (error) throw error;
  return data as unknown as LessonWithCourse[];
}

// Ближайшие пары, начиная с текущего момента
export async function getUpcomingLessons(limit = 3) {
  const { data, error } = await supabase
    .from("lessons")
    .select(LESSON_FIELDS)
    .gte("starts_at", new Date().toISOString())
    .order("starts_at")
    .limit(limit);
  if (error) throw error;
  return data as unknown as LessonWithCourse[];
}

// Одна пара по номеру
export async function getLesson(id: number) {
  const { data, error } = await supabase
    .from("lessons")
    .select(LESSON_FIELDS)
    .eq("id", id)
    .single();
  if (error) throw error;
  return data as unknown as LessonWithCourse;
}

// Пары одной группы за период (для календаря администратора).
// !inner — оставить только пары, у дисциплины которых есть запись этой группы
export async function getGroupLessons(groupId: number | null, from: Date, to: Date) {
  if (groupId === null) return getLessons(from, to);
  const { data, error } = await supabase
    .from("lessons")
    .select(
      "id, course_id, starts_at, ends_at, lesson_type, format, room, meet_url, topic, courses!inner(title, color, course_groups!inner(group_id))",
    )
    .eq("courses.course_groups.group_id", groupId)
    .gte("starts_at", from.toISOString())
    .lt("starts_at", to.toISOString())
    .order("starts_at");
  if (error) throw error;
  return data as unknown as LessonWithCourse[];
}
