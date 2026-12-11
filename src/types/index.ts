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
  topic: string | null;
};

export type Role = "student" | "teacher" | "advisor" | "admin";

export type Profile = {
  avatar_path: string | null;
  id: string;
  full_name: string;
  role: Role;
  group_id: number | null;
  groups: { name: string } | null;
};

export type LessonWithCourse = Lesson & {
  courses: { title: string; color?: string } | null;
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

// Дисциплина в списке администратора
export type CourseRow = {
  id: number;
  title: string;
  code: string | null;
  credits: number | null;
  color: string;
  semester_id: number | null;
  teacher_id: string | null;
  teacher: { full_name: string } | null;
  course_groups: { group_id: number; groups: { name: string } | null }[];
  students: { count: number }[];
};

// Человек в выборе (преподаватель, куратор)
export type Person = {
  id: string;
  full_name: string;
};

// Строка сводки эдвайзера по группе
export type GroupSummaryRow = {
  student_id: string;
  full_name: string;
  email: string | null;
  lessons_total: number;
  lessons_attended: number;
  attendance_pct: number | null;
  avg_score_pct: number | null;
  graded_count: number;
  overdue_count: number;
  at_risk: boolean;
};

// Дисциплина в карточке студента
export type StudentCourseStat = {
  course_id: number;
  course_title: string;
  teacher_name: string | null;
  lessons_total: number;
  lessons_attended: number;
  attendance_pct: number | null;
  avg_score_pct: number | null;
  overdue_count: number;
};

// Долг или оценка в карточке студента
export type StudentAssignmentRow = {
  assignment_id: number;
  title: string;
  course_title: string;
  due_at: string;
  submitted_at: string | null;
  final_score: number | null;
  max_score: number;
};

// Объявление в ленте
export type Announcement = {
  id: number;
  scope: "all" | "group" | "course";
  group_id: number | null;
  course_id: number | null;
  title: string;
  body: string;
  created_at: string;
  author_id: string;
  author_name: string;
  target_name: string;
};

// Диалог в списке чатов
export type ConversationRow = {
  id: number;
  kind: "direct" | "group" | "course";
  title: string;
  subtitle: string;
  last_body: string | null;
  last_at: string | null;
  last_author_name: string | null;
  last_is_mine: boolean | null;
  unread: number;
};

// Участник диалога
export type ChatMember = {
  user_id: string;
  full_name: string;
  role: Role;
  avatar_path: string | null;
  last_read_at: string;
};

// Сообщение
export type Message = {
  id: number;
  conversation_id: number;
  author_id: string;
  body: string;
  file_path: string | null;
  file_name: string | null;
  created_at: string;
};

// Кому можно написать
export type ChatContact = {
  user_id: string;
  full_name: string;
  role: Role;
  note: string | null;
};

// Карточка дисциплины (вкладка «Курсы»)
export type CourseCardRow = {
  id: number;
  title: string;
  code: string | null;
  color: string;
  teacher_name: string | null;
  next_lesson_at: string | null;
  pending_count: number;
  students_count: number;
  avg_score_pct: number | null;
  attendance_pct: number | null;
};

// «Главная» дисциплины
export type CourseOverview = {
  id: number;
  title: string;
  code: string | null;
  color: string;
  description: string;
  credits: number | null;
  teacher_id: string | null;
  teacher_name: string | null;
  teacher_email: string | null;
  groups: string | null;
  students_count: number;
};

// Моя посещаемость по паре дисциплины
export type MyLessonAttendance = {
  lesson_id: number;
  starts_at: string;
  lesson_type: string;
  topic: string | null;
  marked_at: string | null;
};

// Моя сдача — коротко, для статуса на карточке задания
export type MySubmissionBrief = {
  assignment_id: number;
  submitted_at: string;
  final_score: number | null;
};

// Сколько сдали и проверено по заданию — для преподавателя
export type AssignmentStats = {
  assignment_id: number;
  submitted: number;
  graded: number;
  students: number;
};

// Учебный семестр
export type Semester = {
  id: number;
  title: string;
  starts_on: string; // "2026-08-31"
  ends_on: string;
};

// Строка транскрипта: дисциплина семестра и её оценки
export type TranscriptRow = {
  semester_id: number | null;
  semester_title: string | null;
  semester_starts: string | null;
  course_id: number;
  title: string;
  code: string | null;
  credits: number | null;
  teacher_name: string | null;
  rk1: number | null;
  rk2: number | null;
  exam: number | null;
  total: number | null; // итог в процентах
  letter: string | null; // A, B+ …
  points: number | null; // баллы GPA: 4.00, 3.33 …
};

// Строка ведомости у преподавателя
export type CourseResultRow = {
  student_id: string;
  full_name: string;
  group_name: string | null;
  rk1: number | null;
  rk2: number | null;
  exam: number | null;
  total: number | null;
  letter: string | null;
};
