import { plural } from "@/lib/format";
import { GroupSummaryRow } from "@/types";

// Порог посещаемости: ниже — студент в группе риска.
// Это же число записано в SQL-функции get_group_summary.
export const ATTENDANCE_THRESHOLD = 70;

// Почему студент в группе риска — короткими фразами
export function getRiskReasons(row: GroupSummaryRow) {
  const reasons: string[] = [];
  if (row.attendance_pct !== null && row.attendance_pct < ATTENDANCE_THRESHOLD) {
    reasons.push(`посещаемость ${row.attendance_pct}%`);
  }
  if (row.overdue_count > 0) {
    reasons.push(
      `${row.overdue_count} ${plural(row.overdue_count, ["долг", "долга", "долгов"])}`,
    );
  }
  return reasons;
}

// Среднее по списку, без пустых значений. Нет данных — null
export function average(values: (number | null)[]) {
  const known = values.filter((v): v is number => v !== null);
  if (known.length === 0) return null;
  return Math.round(known.reduce((sum, v) => sum + v, 0) / known.length);
}
