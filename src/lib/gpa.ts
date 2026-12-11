import { TranscriptRow } from "@/types";

// Итог по дисциплине: рейтинг допуска (среднее РК1 и РК2) — 60 %, экзамен — 40 %.
// Та же формула, что в SQL-функции final_score: нужна, чтобы преподаватель видел итог,
// пока вводит оценки, ещё до сохранения
export function finalScore(rk1: number | null, rk2: number | null, exam: number | null) {
  if (rk1 === null || rk2 === null || exam === null) return null;
  return Math.round(((rk1 + rk2) / 2) * 0.6 + exam * 0.4);
}

// Буквенная оценка по шкале вузов Казахстана (как letter_grade в SQL)
const SCALE: [number, string, number][] = [
  [95, "A", 4.0], [90, "A-", 3.67], [85, "B+", 3.33], [80, "B", 3.0],
  [75, "B-", 2.67], [70, "C+", 2.33], [65, "C", 2.0], [60, "C-", 1.67],
  [55, "D+", 1.33], [50, "D", 1.0], [0, "F", 0],
];

export function letterGrade(score: number | null) {
  if (score === null) return null;
  const [, letter, points] = SCALE.find(([min]) => score >= min) ?? SCALE[SCALE.length - 1];
  return { letter, points };
}

// Итог семестра: сколько кредитов освоено (итог не ниже 50 %) и GPA —
// среднее баллов, взвешенное по кредитам (дисциплина в 6 кредитов весит больше, чем в 3)
export function semesterSummary(rows: TranscriptRow[]) {
  const totalCredits = rows.reduce((sum, r) => sum + (r.credits ?? 0), 0);
  const graded = rows.filter((r) => r.points !== null && r.credits);
  const earnedCredits = rows
    .filter((r) => r.total !== null && r.total >= 50)
    .reduce((sum, r) => sum + (r.credits ?? 0), 0);
  const gradedCredits = graded.reduce((sum, r) => sum + (r.credits ?? 0), 0);
  const gpa =
    gradedCredits > 0
      ? graded.reduce((sum, r) => sum + (r.points ?? 0) * (r.credits ?? 0), 0) / gradedCredits
      : null;
  return { totalCredits, earnedCredits, gpa };
}

// «Ким Виктория Олеговна» → «Ким В. О.»
export function shortName(fullName: string | null) {
  if (!fullName) return "";
  const [last, ...rest] = fullName.split(" ");
  return [last, ...rest.map((p) => `${p[0]}.`)].join(" ");
}
