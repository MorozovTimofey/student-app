import { BackButton } from "@/components/BackButton";
import { Card } from "@/components/Card";
import { EmptyState } from "@/components/EmptyState";
import { ErrorState } from "@/components/ErrorState";
import { Screen } from "@/components/Screen";
import { getMyAttendanceStats } from "@/lib/api/attendance";
import { getMyGrades } from "@/lib/api/submissions";
import { getErrorMessage } from "@/lib/errors";
import { AttendanceStat, GradeRow } from "@/types";
import { useFocusEffect } from "expo-router";
import { useCallback, useState } from "react";
import { Text, View } from "react-native";

export default function StudentGrades() {
  const [stats, setStats] = useState<AttendanceStat[]>([]);
  const [grades, setGrades] = useState<GradeRow[]>([]);
  const [error, setError] = useState("");

  const load = useCallback(() => {
    setError("");
    return Promise.all([getMyAttendanceStats(), getMyGrades()])
      .then(([loadedStats, loadedGrades]) => {
        setStats(loadedStats);
        setGrades(loadedGrades);
      })
      .catch((e) => setError(getErrorMessage(e)));
  }, []);

  useFocusEffect(
    useCallback(() => {
      load();
    }, [load]),
  );

  return (
    <Screen onRefresh={load}>
      <BackButton />
      <Text className="text-ink dark:text-ink-night text-3xl font-extrabold">Успеваемость</Text>

      {error ? (
        <ErrorState text={error} onRetry={load} />
      ) : stats.length === 0 ? (
        <EmptyState title="Дисциплин пока нет" />
      ) : (
        stats.map((stat) => {
          const percent =
            stat.total > 0 ? Math.round((stat.attended / stat.total) * 100) : 0;
          const courseGrades = grades.filter(
            (grade) => grade.assignments?.course_id === stat.course_id,
          );

          return (
            <Card key={stat.course_id} className="gap-4">
              <Text className="text-ink dark:text-ink-night text-lg font-bold">
                {stat.course_title}
              </Text>

              {/* Посещаемость */}
              <View className="gap-2">
                <View className="flex-row justify-between">
                  <Text className="text-muted dark:text-muted-night">Посещаемость</Text>
                  <Text className="text-ink dark:text-ink-night font-semibold">
                    {stat.attended} из {stat.total} · {percent}%
                  </Text>
                </View>
                <View className="h-2 rounded-full bg-line dark:bg-line-night overflow-hidden">
                  <View
                    className={`h-2 rounded-full ${percent >= 70 ? "bg-primary dark:bg-primary-night" : "bg-orange-400"}`}
                    style={{ width: `${percent}%` }}
                  />
                </View>
              </View>

              {/* Оценки */}
              {courseGrades.length === 0 ? (
                <Text className="text-muted dark:text-muted-night">Оценок пока нет</Text>
              ) : (
                courseGrades.map((grade, index) => (
                  <View
                    key={grade.assignment_id}
                    className={`gap-1 pt-3 ${index > 0 ? "border-t border-line dark:border-line-night" : ""}`}
                  >
                    <View className="flex-row justify-between items-center gap-3">
                      <Text className="text-ink dark:text-ink-night flex-1" numberOfLines={1}>
                        {grade.assignments?.title}
                      </Text>
                      <Text className="text-ink dark:text-ink-night font-bold">
                        {grade.final_score != null
                          ? `${grade.final_score} / ${grade.assignments?.max_score}`
                          : "На проверке"}
                      </Text>
                    </View>
                    {grade.penalty > 0 ? (
                      <Text className="text-orange-700 text-xs">
                        −{grade.penalty} за опоздание
                      </Text>
                    ) : null}
                  </View>
                ))
              )}
            </Card>
          );
        })
      )}
    </Screen>
  );
}
