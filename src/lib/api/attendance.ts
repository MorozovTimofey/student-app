import { supabase } from "@/lib/supabase";
import { AttendanceSession, AttendanceStat, RosterRow } from "@/types";

export async function startAttendance(lessonId: number) {
  const { data, error } = await supabase.rpc("start_attendance", {
    p_lesson_id: lessonId,
  });
  if (error) throw error;
  return data as AttendanceSession;
}

export async function refreshAttendanceCode(sessionId: number) {
  const { data, error } = await supabase.rpc("refresh_attendance_code", {
    p_session_id: sessionId,
  });
  if (error) throw error;
  return data as AttendanceSession;
}

export async function closeAttendance(sessionId: number) {
  const { error } = await supabase.rpc("close_attendance", {
    p_session_id: sessionId,
  });
  if (error) throw error;
}

// Отметиться по коду из QR. Возвращает номер пары
export async function markAttendance(code: string) {
  const { data, error } = await supabase.rpc("mark_attendance", {
    p_code: code,
  });
  if (error) throw error;
  if (data === null) throw new Error("Код недействителен или устарел");
  return data as number;
}

// Моя отметка на паре, или null, если не отмечался
export async function getMyAttendance(lessonId: number) {
  const { data, error } = await supabase
    .from("attendance")
    .select("marked_at, method")
    .eq("lesson_id", lessonId)
    .maybeSingle();
  if (error) throw error;
  return data as { marked_at: string; method: string } | null;
}

// Все студенты пары и их отметки
export async function getLessonRoster(lessonId: number) {
  const { data, error } = await supabase.rpc("get_lesson_roster", {
    p_lesson_id: lessonId,
  });
  if (error) throw error;
  return data as RosterRow[];
}

// Преподаватель отмечает студента вручную
export async function markManually(lessonId: number, studentId: string) {
  const { error } = await supabase.rpc("mark_manually", {
    p_lesson_id: lessonId,
    p_student_id: studentId,
  });
  if (error) throw error;
}

// Преподаватель отменяет отметку студента
export async function unmarkAttendance(lessonId: number, studentId: string) {
  const { error } = await supabase.rpc("unmark_attendance", {
    p_lesson_id: lessonId,
    p_student_id: studentId,
  });
  if (error) throw error;
}

export async function getMyAttendanceStats() {
  const { data, error } = await supabase.rpc("get_my_attendance_stats");
  if (error) throw error;
  return data as AttendanceStat[];
}
