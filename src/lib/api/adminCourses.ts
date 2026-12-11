import { supabase } from "@/lib/supabase";
import { CourseRow, LessonWithCourse, Person, Semester } from "@/types";

// teacher — преподаватель по courses.teacher_id (связь указана явно: courses и profiles
// связаны ещё и через course_members),
// course_groups — записанные группы, students — сколько студентов записано
const COURSE_FIELDS =
  "id, title, code, credits, color, semester_id, teacher_id, teacher:profiles!courses_teacher_id_fkey(full_name), course_groups(group_id, groups(name)), students:course_members(count)";

// Все дисциплины (правило «admin reads all courses»)
export async function getCourseList() {
  const { data, error } = await supabase
    .from("courses")
    .select(COURSE_FIELDS)
    .order("title");
  if (error) throw error;
  return data as unknown as CourseRow[];
}

// Одна дисциплина
export async function getCourseDetails(id: number) {
  const { data, error } = await supabase
    .from("courses")
    .select(COURSE_FIELDS)
    .eq("id", id)
    .single();
  if (error) throw error;
  return data as unknown as CourseRow;
}

// Все преподаватели — кандидаты вести дисциплину
export async function getTeachers() {
  const { data, error } = await supabase
    .from("profiles")
    .select("id, full_name")
    .eq("role", "teacher")
    .order("full_name");
  if (error) throw error;
  return data as Person[];
}

// Код, кредиты, цвет карточки
export type CourseMeta = {
  code: string | null;
  credits: number | null;
  color: string;
  semester_id: number | null;
};

// Создать дисциплину, вернуть её id
export async function createCourse(title: string, teacherId: string | null, meta: CourseMeta) {
  const { data, error } = await supabase
    .from("courses")
    .insert({ title, teacher_id: teacherId, ...meta })
    .select("id")
    .single();
  if (error) throw error;
  return data.id as number;
}

// Переименовать или сменить преподавателя
export async function updateCourse(
  id: number,
  title: string,
  teacherId: string | null,
  meta: CourseMeta,
) {
  const { error } = await supabase
    .from("courses")
    .update({ title, teacher_id: teacherId, ...meta })
    .eq("id", id);
  if (error) throw error;
}

// Удалить дисциплину вместе с парами, заданиями и отметками (on delete cascade)
export async function deleteCourse(id: number) {
  const { error } = await supabase.from("courses").delete().eq("id", id);
  if (error) throw error;
}

// Записать группу: триггер сам запишет всех её студентов
export async function enrollGroup(courseId: number, groupId: number) {
  const { error } = await supabase
    .from("course_groups")
    .insert({ course_id: courseId, group_id: groupId });
  if (error) throw error;
}

// Отписать группу: триггер сам отпишет её студентов
export async function unenrollGroup(courseId: number, groupId: number) {
  const { error } = await supabase
    .from("course_groups")
    .delete()
    .eq("course_id", courseId)
    .eq("group_id", groupId);
  if (error) throw error;
}

// Предстоящие пары дисциплины
export async function getCourseLessons(courseId: number) {
  const { data, error } = await supabase
    .from("lessons")
    .select(
      "id, course_id, starts_at, ends_at, lesson_type, format, room, meet_url, topic, courses(title, color)",
    )
    .eq("course_id", courseId)
    .gte("starts_at", new Date().toISOString())
    .order("starts_at");
  if (error) throw error;
  return data as unknown as LessonWithCourse[];
}

// Удалить одну пару
export async function deleteLesson(id: number) {
  const { error } = await supabase.from("lessons").delete().eq("id", id);
  if (error) throw error;
}

type NewSchedule = {
  courseId: number;
  startDate: Date; // с какого дня
  endDate: Date; // по какой день включительно
  weekdays: number[]; // 1 — пн … 7 — вс
  startTime: string; // "10:00"
  endTime: string; // "10:45"
  lessonType: string;
  format: "offline" | "online";
  room: string;
  meetUrl: string;
};

// «2026-09-01» в часовом поясе телефона (toISOString дал бы дату по UTC)
function localDate(date: Date) {
  const m = String(date.getMonth() + 1).padStart(2, "0");
  const d = String(date.getDate()).padStart(2, "0");
  return `${date.getFullYear()}-${m}-${d}`;
}

// Расписание по дням недели: вторник и четверг, 10:00–10:45, с такого-то по такое-то число
export async function createSchedule(input: NewSchedule) {
  const { data, error } = await supabase.rpc("admin_create_schedule", {
    p_course_id: input.courseId,
    p_start_date: localDate(input.startDate),
    p_end_date: localDate(input.endDate),
    p_weekdays: input.weekdays,
    p_start_time: input.startTime,
    p_end_time: input.endTime,
    // часовой пояс телефона: сервер переведёт местное время в UTC
    p_tz_offset_minutes: input.startDate.getTimezoneOffset(),
    p_lesson_type: input.lessonType,
    p_format: input.format,
    p_room: input.room,
    p_meet_url: input.meetUrl,
  });
  if (error) throw error;
  return data as number;
}

// Семестры — для быстрого выбора «до конца семестра» и привязки дисциплины
export async function getSemesters() {
  const { data, error } = await supabase
    .from("semesters")
    .select("id, title, starts_on, ends_on")
    .order("starts_on", { ascending: false });
  if (error) throw error;
  return data as Semester[];
}

// Новый семестр (только администратор — правило RLS)
export async function createSemester(title: string, startsOn: Date, endsOn: Date) {
  const { error } = await supabase
    .from("semesters")
    .insert({ title, starts_on: localDate(startsOn), ends_on: localDate(endsOn) });
  if (error) throw error;
}
