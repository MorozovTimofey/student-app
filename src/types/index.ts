export type Course = {
  id: number;
  title: string;
};

export type Lesson = {
  id: number;
  course_id: number;
  starts_at: string;
  ends_at: string;
  lesson_type: string;
  format: "offline" | "online";
  room: string | null;
  meet_url: string | null;
};

export type Role = "student" | "teacher" | "advisor" | "admin";

export type Profile = {
  id: string;
  full_name: string;
  role: Role;
  group_id: number | null;
  groups: { name: string } | null;
};

export type LessonWithCourse = Lesson & {
  courses: { title: string } | null;
};

export type AttendanceSession = {
  id: number;
  lesson_id: number;
  code: string;
  code_expires_at: string;
  is_open: boolean;
  short_code: string | null;
};

export type RosterRow = {
  student_id: string;
  full_name: string;
  marked_at: string | null;
  method: "qr" | "code" | "manual" | null;
};

export type Assignment = {
  id: number;
  course_id: number;
  title: string;
  description: string;
  due_at: string;
  max_score: number;
  available_from: string;
  close_at: string | null;
  late_penalty: number;
  attachment_path: string | null;
  attachment_name: string | null;
};

export type AssignmentWithCourse = Assignment & {
  courses: { title: string } | null;
};

export type Submission = {
  assignment_id: number;
  comment: string;
  file_path: string | null;
  file_name: string | null;
  submitted_at: string;
  score: number | null;
  penalty: number;
  final_score: number | null;
  feedback: string;
};

export type SubmissionRow = {
  student_id: string;
  full_name: string;
  submitted_at: string | null;
  comment: string | null;
  file_path: string | null;
  file_name: string | null;
  score: number | null;
  penalty: number | null;
  final_score: number | null;
  feedback: string | null;
};

export type AttendanceStat = {
  course_id: number;
  course_title: string;
  total: number;
  attended: number;
};

export type GradeRow = {
  assignment_id: number;
  score: number | null;
  penalty: number;
  final_score: number | null;
  feedback: string;
  assignments: { title: string; max_score: number; course_id: number } | null;
};

export type JournalRow = {
  student_id: string;
  full_name: string;
  lesson_id: number;
  starts_at: string;
  marked: boolean;
};

export type Group = {
  id: number;
  name: string;
};

// Пользователь в списке администратора
export type UserRow = {
  id: string;
  full_name: string;
  email: string | null;
  role: Role;
  group_id: number | null;
  groups: { name: string } | null;
};

// Группа в списке администратора
export type GroupRow = {
  id: number;
  name: string;
  advisor_id: string | null;
  advisor: { full_name: string } | null;
  students: { count: number }[];
};

// Студент в составе группы
export type StudentRow = {
  id: string;
  full_name: string;
  email: string | null;
  group_id: number | null;
  groups: { name: string } | null;
};
