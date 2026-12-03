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

export type Profile = {
  id: string;
  full_name: string;
  role: "student" | "teacher";
  group_name: string | null;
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
};

export type AssignmentWithCourse = Assignment & {
  courses: { title: string } | null;
};
