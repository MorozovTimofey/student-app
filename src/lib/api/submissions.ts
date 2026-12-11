import { supabase } from "@/lib/supabase";
import { GradeRow, MySubmissionBrief, Submission, SubmissionRow } from "@/types";

// Моя сдача по заданию, или null
export async function getMySubmission(assignmentId: number) {
  const { data, error } = await supabase
    .from("submissions")
    .select(
      "assignment_id, comment, file_path, file_name, submitted_at, score, penalty, final_score, feedback",
    )
    .eq("assignment_id", assignmentId)
    .maybeSingle();
  if (error) throw error;
  return data as Submission | null;
}

// Сдать работу (или пересдать)
export async function submitAssignment(
  assignmentId: number,
  comment: string,
  filePath: string | null,
  fileName: string | null,
) {
  const { error } = await supabase.rpc("submit_assignment", {
    p_assignment_id: assignmentId,
    p_comment: comment,
    p_file_path: filePath,
    p_file_name: fileName,
  });
  if (error) throw error;
}

// Все студенты задания и их сдачи — для преподавателя
export async function getAssignmentSubmissions(assignmentId: number) {
  const { data, error } = await supabase.rpc("get_assignment_submissions", {
    p_assignment_id: assignmentId,
  });
  if (error) throw error;
  return data as SubmissionRow[];
}

export async function gradeSubmission(
  assignmentId: number,
  studentId: string,
  score: number,
  feedback: string,
) {
  const { error } = await supabase.rpc("grade_submission", {
    p_assignment_id: assignmentId,
    p_student_id: studentId,
    p_score: score,
    p_feedback: feedback,
  });
  if (error) throw error;
}

// Все мои сдачи с названием задания — для вкладки «Оценки»
export async function getMyGrades() {
  const { data, error } = await supabase
    .from("submissions")
    .select(
      "assignment_id, score, penalty, final_score, feedback, assignments(title, max_score, course_id)",
    )
    .order("submitted_at", { ascending: false });
  if (error) throw error;
  return data as unknown as GradeRow[];
}

// Мои сдачи коротко: что сдано и с какой оценкой — для статусов на карточках заданий
export async function getMySubmissionsBrief() {
  const { data, error } = await supabase
    .from("submissions")
    .select("assignment_id, submitted_at, final_score");
  if (error) throw error;
  return data as MySubmissionBrief[];
}
