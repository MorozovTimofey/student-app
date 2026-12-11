import { Card } from "@/components/Card";
import { EmptyState } from "@/components/EmptyState";
import { SkeletonList } from "@/components/Skeleton";
import { ResultCells } from "@/components/ResultCells";
import { StatTile } from "@/components/StatTile";
import { getTranscript } from "@/lib/api/grades";
import { getMyGrades } from "@/lib/api/submissions";
import { average } from "@/lib/risk";
import { GradeRow, TranscriptRow } from "@/types";
import { useEffect, useState } from "react";
import { Text, View } from "react-native";

// Мои оценки по дисциплине
export function CourseGrades({ courseId }: { courseId: number }) {
  const [grades, setGrades] = useState<GradeRow[] | null>(null);
  const [result, setResult] = useState<TranscriptRow | null>(null);

  useEffect(() => {
    getMyGrades()
      .then((all) => setGrades(all.filter((g) => g.assignments?.course_id === courseId)))
      .catch(() => setGrades([]));
    // РК и экзамен по этой дисциплине — из транскрипта
    getTranscript()
      .then((rows) => setResult(rows.find((r) => r.course_id === courseId) ?? null))
      .catch(() => setResult(null));
  }, [courseId]);

  if (grades === null) return <SkeletonList />;

  const graded = grades.filter((g) => g.final_score !== null);
  const avg = average(
    graded.map((g) => Math.round(((g.final_score ?? 0) * 100) / (g.assignments?.max_score ?? 100))),
  );

  return (
    <View className="gap-4">
      {result ? (
        <Card className="gap-2">
          <Text className="text-muted dark:text-muted-night font-semibold">Ведомость</Text>
          <ResultCells rk1={result.rk1} rk2={result.rk2} exam={result.exam} total={result.total} letter={result.letter} />
        </Card>
      ) : null}

      <Text className="text-ink dark:text-ink-night text-lg font-extrabold">Задания</Text>
      <View className="flex-row gap-3">
        <StatTile value={avg !== null ? `${avg}%` : "—"} label="средний балл" />
        <StatTile value={String(graded.length)} label="оценено" />
        <StatTile value={String(grades.length - graded.length)} label="на проверке" />
      </View>

      {grades.length === 0 ? (
        <EmptyState title="Оценок пока нет" text="Сданные работы и оценки появятся здесь" />
      ) : (
        <Card className="py-1">
          {grades.map((grade, index) => (
            <View
              key={grade.assignment_id}
              className={`py-3 gap-1 ${index > 0 ? "border-t border-line dark:border-line-night" : ""}`}
            >
              <View className="flex-row justify-between items-center gap-3">
                <Text className="text-ink dark:text-ink-night flex-1" numberOfLines={2}>
                  {grade.assignments?.title}
                </Text>
                <Text className="text-ink dark:text-ink-night font-bold">
                  {grade.final_score != null
                    ? `${grade.final_score} / ${grade.assignments?.max_score}`
                    : "На проверке"}
                </Text>
              </View>
              {grade.penalty > 0 ? (
                <Text className="text-orange-700 text-xs">−{grade.penalty} за опоздание</Text>
              ) : null}
              {grade.feedback ? (
                <Text className="text-muted dark:text-muted-night text-xs">«{grade.feedback}»</Text>
              ) : null}
            </View>
          ))}
        </Card>
      )}
    </View>
  );
}
