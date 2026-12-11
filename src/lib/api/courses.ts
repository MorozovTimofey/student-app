import { supabase } from "@/lib/supabase";
import {
  AssignmentStats,
  AssignmentWithCourse,
  Course,
  CourseCardRow,
  CourseOverview,
  JournalRow,
  LessonWithCourse,
  MyLessonAttendance,
} from "@/types";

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

// Карточки моих дисциплин (студент или преподаватель)
export async function getMyCourses() {
  const { data, error } = await supabase.rpc("get_my_courses");
  if (error) throw error;
  return data as CourseCardRow[];
}

// Всё о дисциплине для «Главной»
export async function getCourseOverview(courseId: number) {
  const { data, error } = await supabase
    .rpc("get_course_overview", { p_course_id: courseId })
    .single();
  if (error) throw error;
  return data as CourseOverview;
}

// Моя посещаемость по каждой прошедшей паре дисциплины
export async function getMyCourseAttendance(courseId: number) {
  const { data, error } = await supabase.rpc("get_my_course_attendance", {
    p_course_id: courseId,
  });
  if (error) throw error;
  return data as MyLessonAttendance[];
}

// Описание дисциплины меняет её преподаватель
export async function updateCourseDescription(courseId: number, description: string) {
  const { error } = await supabase.rpc("update_course_description", {
    p_course_id: courseId,
    p_description: description,
  });
  if (error) throw error;
}

// Задания дисциплины (RLS: студенту — только открытые)
export async function getCourseAssignments(courseId: number) {
  const { data, error } = await supabase
    .from("assignments")
    .select("*, courses(title)")
    .eq("course_id", courseId)
    .order("due_at");
  if (error) throw error;
  return data as unknown as AssignmentWithCourse[];
}

// Пары дисциплины с сегодняшнего дня
export async function getUpcomingCourseLessons(courseId: number, limit = 10) {
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const { data, error } = await supabase
    .from("lessons")
    .select("id, course_id, starts_at, ends_at, lesson_type, format, room, meet_url, topic, courses(title)")
    .eq("course_id", courseId)
    .gte("starts_at", today.toISOString())
    .order("starts_at")
    .limit(limit);
  if (error) throw error;
  return data as unknown as LessonWithCourse[];
}

// Сколько сдали и проверено по каждому заданию дисциплины (преподавателю)
export async function getCourseAssignmentStats(courseId: number) {
  const { data, error } = await supabase.rpc("get_course_assignment_stats", {
    p_course_id: courseId,
  });
  if (error) throw error;
  return data as AssignmentStats[];
}
