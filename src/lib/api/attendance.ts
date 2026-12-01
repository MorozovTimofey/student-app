import { supabase } from "@/lib/supabase";
import { AttendanceSession } from "@/types";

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
