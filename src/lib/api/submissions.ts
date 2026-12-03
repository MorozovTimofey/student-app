import { supabase } from "@/lib/supabase";
import { Submission, SubmissionRow } from "@/types";

// Моя сдача по заданию, или null
export async function getMySubmission(assignmentId: number) {
  const { data, error } = await supabase
    .from("submissions")
    .select("assignment_id, comment, file_path, file_name, submitted_at")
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
