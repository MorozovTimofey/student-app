import { BackButton } from "@/components/BackButton";
import { Card } from "@/components/Card";
import { EmptyState } from "@/components/EmptyState";
import { ErrorState } from "@/components/ErrorState";
import { ResultCells } from "@/components/ResultCells";
import { Screen } from "@/components/Screen";
import { SkeletonList } from "@/components/Skeleton";
import { StatTile } from "@/components/StatTile";
import { getTranscript } from "@/lib/api/grades";
import { getErrorMessage } from "@/lib/errors";
import { semesterSummary, shortName } from "@/lib/gpa";
import { TranscriptRow } from "@/types";
import { useFocusEffect, useLocalSearchParams } from "expo-router";
import { useCallback, useState } from "react";
import { Text, View } from "react-native";

// Успеваемость (транскрипт): все семестры, по каждой дисциплине РК1, РК2, экзамен, итог.
// Студент видит свой; эдвайзер и администратор открывают со studentId
export default function TranscriptScreen() {
  const { studentId, name } = useLocalSearchParams<{ studentId?: string; name?: string }>();
  const [rows, setRows] = useState<TranscriptRow[] | null>(null);
  const [error, setError] = useState("");

  const load = useCallback(() => {
    setError("");
    return getTranscript(studentId)
      .then(setRows)
      .catch((e) => setError(getErrorMessage(e)));
  }, [studentId]);

  useFocusEffect(
    useCallback(() => {
      load();
    }, [load]),
  );

  // Группируем по семестрам — новые сверху (так их отдаёт сервер)
  const semesters: { title: string; rows: TranscriptRow[] }[] = [];
  for (const row of rows ?? []) {
    const title = row.semester_title ?? "Без семестра";
    const last = semesters[semesters.length - 1];
    if (last && last.title === title) last.rows.push(row);
    else semesters.push({ title, rows: [row] });
  }

  // Итог за всё обучение — по всем оценённым дисциплинам
  const overall = semesterSummary(rows ?? []);

  return (
    <Screen onRefresh={load}>
      <BackButton />
      <Text className="text-ink dark:text-ink-night text-3xl font-extrabold">Успеваемость</Text>
      {name ? <Text className="text-muted dark:text-muted-night -mt-2">{name}</Text> : null}

      {error ? (
        <ErrorState text={error} onRetry={load} />
      ) : rows === null ? (
        <SkeletonList count={3} />
      ) : rows.length === 0 ? (
        <EmptyState title="Дисциплин пока нет" />
      ) : (
        <>
          <View className="flex-row gap-3">
            <StatTile value={overall.gpa !== null ? overall.gpa.toFixed(2) : "—"} label="GPA за всё время" />
            <StatTile value={String(overall.earnedCredits)} label="кредитов освоено" />
          </View>
          <Text className="text-muted dark:text-muted-night text-xs">
            Итог = 60 % рейтинга допуска (среднее РК1 и РК2) + 40 % экзамена.
            Дисциплина освоена при итоге от 50 %.
          </Text>

          {semesters.map((sem) => {
            const summary = semesterSummary(sem.rows);
            return (
              <View key={sem.title} className="gap-3">
                <Text className="text-ink dark:text-ink-night text-lg font-extrabold mt-2">{sem.title}</Text>
                {sem.rows.map((row) => (
                  <Card key={row.course_id} className="gap-3">
                    <View className="gap-0.5">
                      <Text className="text-ink dark:text-ink-night font-bold">{row.title}</Text>
                      <Text className="text-muted dark:text-muted-night text-xs">
                        {[row.code, row.credits ? `${row.credits} кр.` : null, shortName(row.teacher_name)]
                          .filter(Boolean)
                          .join(" · ")}
                      </Text>
                    </View>
                    <ResultCells rk1={row.rk1} rk2={row.rk2} exam={row.exam} total={row.total} letter={row.letter} />
                  </Card>
                ))}
                <View className="flex-row justify-between px-1">
                  <Text className="text-muted dark:text-muted-night">
                    Освоено {summary.earnedCredits}/{summary.totalCredits} кр.
                  </Text>
                  <Text className="text-ink dark:text-ink-night font-bold">
                    GPA {summary.gpa !== null ? summary.gpa.toFixed(2) : "—"}
                  </Text>
                </View>
              </View>
            );
          })}
        </>
      )}
    </Screen>
  );
}
