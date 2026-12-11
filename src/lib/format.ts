export function formatTime(isoString: string) {
  const date = new Date(isoString);
  const hours = String(date.getHours()).padStart(2, "0");
  const minutes = String(date.getMinutes()).padStart(2, "0");
  return `${hours}:${minutes}`;
}

const DAY_NAMES = ["Вс", "Пн", "Вт", "Ср", "Чт", "Пт", "Сб"];
const MONTHS = [
  "января",
  "февраля",
  "марта",
  "апреля",
  "мая",
  "июня",
  "июля",
  "августа",
  "сентября",
  "октября",
  "ноября",
  "декабря",
];

// Понедельник той недели, в которую попадает дата, в 00:00
export function startOfWeek(date: Date) {
  const d = new Date(date);
  const day = d.getDay(); // 0 — воскресенье, 1 — понедельник, ...
  const diff = day === 0 ? -6 : 1 - day;
  d.setDate(d.getDate() + diff);
  d.setHours(0, 0, 0, 0);
  return d;
}

// Дата + N дней
export function addDays(date: Date, days: number) {
  const d = new Date(date);
  d.setDate(d.getDate() + days);
  return d;
}

// Один и тот же день? Время не важно
export function isSameDay(a: Date, b: Date) {
  return (
    a.getFullYear() === b.getFullYear() &&
    a.getMonth() === b.getMonth() &&
    a.getDate() === b.getDate()
  );
}

// "Пн", "Вт", ...
export function formatWeekday(date: Date) {
  return DAY_NAMES[date.getDay()];
}

// "30 ноября"
export function formatDayMonth(date: Date) {
  return `${date.getDate()} ${MONTHS[date.getMonth()]}`;
}

// «5 декабря, 23:59»
export function formatDue(dueAt: string) {
  return `${formatDayMonth(new Date(dueAt))}, ${formatTime(dueAt)}`;
}

// Какую метку показать у задания
export function getDueStatus(dueAt: string) {
  const hoursLeft = (new Date(dueAt).getTime() - Date.now()) / 3_600_000;

  if (hoursLeft < 0) return { label: "Просрочено", tone: "danger" as const };
  if (hoursLeft < 48) return { label: "Скоро срок", tone: "warning" as const };
  return {
    label: `${Math.ceil(hoursLeft / 24)} дн.`,
    tone: "neutral" as const,
  };
}

// На сколько дней опоздал. Начатый день считается полным
export function getLateDays(submittedAt: string, dueAt: string) {
  const ms = new Date(submittedAt).getTime() - new Date(dueAt).getTime();
  return ms > 0 ? Math.ceil(ms / 86_400_000) : 0;
}

// «03.12»
export function formatShortDate(iso: string) {
  const date = new Date(iso);
  const day = String(date.getDate()).padStart(2, "0");
  const month = String(date.getMonth() + 1).padStart(2, "0");
  return `${day}.${month}`;
}

// Склонение по числу: plural(3, ["студент", "студента", "студентов"]) → "студента"
export function plural(n: number, forms: [string, string, string]) {
  const mod10 = n % 10;
  const mod100 = n % 100;
  if (mod10 === 1 && mod100 !== 11) return forms[0];
  if (mod10 >= 2 && mod10 <= 4 && (mod100 < 12 || mod100 > 14)) return forms[1];
  return forms[2];
}

// Время в списке чатов: сегодня — «14:05», вчера — «вчера», раньше — «03.12»
export function formatChatTime(iso: string) {
  const date = new Date(iso);
  const today = new Date();
  if (isSameDay(date, today)) return formatTime(iso);
  if (isSameDay(date, addDays(today, -1))) return "вчера";
  return formatShortDate(iso);
}

// Заголовок дня в переписке: «Сегодня», «Вчера», «5 декабря»
export function formatChatDay(iso: string) {
  const date = new Date(iso);
  const today = new Date();
  if (isSameDay(date, today)) return "Сегодня";
  if (isSameDay(date, addDays(today, -1))) return "Вчера";
  return formatDayMonth(date);
}

type StatusTone = "primary" | "accent" | "success" | "warning" | "danger" | "neutral";

// Статус задания для студента — с учётом того, сдал ли он работу.
// Раньше «Просрочено» показывалось по одному сроку, даже если работа уже сдана
export function getStudentAssignmentStatus(
  assignment: { due_at: string; close_at: string | null; max_score: number },
  submission: { submitted_at: string; final_score: number | null } | undefined,
): { label: string; tone: StatusTone } {
  if (submission?.final_score != null) {
    return { label: `${submission.final_score} / ${assignment.max_score}`, tone: "success" };
  }
  if (submission) {
    const late = new Date(submission.submitted_at) > new Date(assignment.due_at);
    return { label: late ? "Сдано с опозданием" : "Сдано", tone: late ? "warning" : "success" };
  }
  const now = Date.now();
  const due = new Date(assignment.due_at).getTime();
  const close = assignment.close_at ? new Date(assignment.close_at).getTime() : due;
  if (now > close) return { label: "Не сдано", tone: "danger" };
  if (now > due) return { label: "Можно сдать с опозданием", tone: "warning" };
  return getDueStatus(assignment.due_at);
}

// Статус задания для преподавателя: ему не нужно «Просрочено» — он ничего не сдаёт.
// Важно другое: сколько сдали и сколько ждут проверки
export function getTeacherAssignmentStatus(
  assignment: { due_at: string; available_from: string },
  stats?: { submitted: number; graded: number; students: number },
): { label: string; tone: StatusTone } {
  const now = Date.now();
  if (new Date(assignment.available_from).getTime() > now) {
    return { label: `Откроется ${formatShortDate(assignment.available_from)}`, tone: "neutral" };
  }
  if (stats && stats.submitted > stats.graded) {
    return { label: `${stats.submitted - stats.graded} на проверке`, tone: "warning" };
  }
  if (new Date(assignment.due_at).getTime() < now) {
    return stats
      ? { label: `Сдали ${stats.submitted} из ${stats.students}`, tone: "success" }
      : { label: "Срок прошёл", tone: "neutral" };
  }
  const due = getDueStatus(assignment.due_at);
  return stats ? { label: `Сдали ${stats.submitted}/${stats.students} · ${due.label}`, tone: due.tone } : due;
}
