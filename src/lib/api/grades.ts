import { supabase } from "@/lib/supabase";
import { CourseResultRow, TranscriptRow } from "@/types";

// numeric из Postgres приходит строкой («85.00») — приводим к числу
const num = (v: unknown) => (v === null || v === undefined ? null : Number(v));

// Транскрипт: свой (без studentId) или студента своей группы (эдвайзер, админ)
export async function getTranscript(studentId?: string) {
  const { data, error } = await supabase.rpc("get_transcript", {
    p_student_id: studentId ?? null,
  });
  if (error) throw error;
  return (data as TranscriptRow[]).map((r) => ({
    ...r,
    rk1: num(r.rk1),
    rk2: num(r.rk2),
    exam: num(r.exam),
    total: num(r.total),
    points: num(r.points),
  }));
}

// Ведомость дисциплины — для преподавателя
export async function getCourseResults(courseId: number) {
  const { data, error } = await supabase.rpc("get_course_results", { p_course_id: courseId });
  if (error) throw error;
  return (data as CourseResultRow[]).map((r) => ({
    ...r,
    rk1: num(r.rk1),
    rk2: num(r.rk2),
    exam: num(r.exam),
    total: num(r.total),
  }));
}

// Сохранить ведомость целиком
export async function saveCourseResults(
  courseId: number,
  rows: { student_id: string; rk1: number | null; rk2: number | null; exam: number | null }[],
) {
  const { error } = await supabase.rpc("save_course_results", {
    p_course_id: courseId,
    p_rows: rows,
  });
  if (error) throw error;
}
