import { Card } from "@/components/Card";
import { EmptyState } from "@/components/EmptyState";
import { Icon } from "@/components/Icon";
import { ProgressBar } from "@/components/ProgressBar";
import { SkeletonList } from "@/components/Skeleton";
import { getMyCourseAttendance } from "@/lib/api/courses";
import { formatDayMonth, formatTime } from "@/lib/format";
import { ATTENDANCE_THRESHOLD } from "@/lib/risk";
import { MyLessonAttendance } from "@/types";
import { useEffect, useState } from "react";
import { Text, View } from "react-native";

// Моя посещаемость по каждой прошедшей паре
export function CourseAttendance({ courseId }: { courseId: number }) {
  const [rows, setRows] = useState<MyLessonAttendance[] | null>(null);

  useEffect(() => {
    getMyCourseAttendance(courseId)
      .then(setRows)
      .catch(() => setRows([]));
  }, [courseId]);

  if (rows === null) return <SkeletonList />;
  if (rows.length === 0) return <EmptyState title="Пар ещё не было" />;

  const attended = rows.filter((r) => r.marked_at).length;
  const pct = Math.round((attended * 100) / rows.length);

  return (
    <View className="gap-4">
      <Card className="gap-2">
        <View className="flex-row justify-between">
          <Text className="text-muted dark:text-muted-night">Посещаемость</Text>
          <Text className="text-ink dark:text-ink-night font-bold">
            {attended} из {rows.length} · {pct}%
          </Text>
        </View>
        <ProgressBar percent={pct} warning={pct < ATTENDANCE_THRESHOLD} />
      </Card>

      <Card className="py-1">
        {rows.map((row, index) => (
          <View
            key={row.lesson_id}
            className={`flex-row items-center gap-3 py-3 ${index > 0 ? "border-t border-line dark:border-line-night" : ""}`}
          >
            <Icon
              name={row.marked_at ? "checkmark-circle" : "close-circle"}
              size={20}
              className={row.marked_at ? "text-green-600" : "text-red-500"}
            />
            <View className="flex-1">
              <Text className="text-ink dark:text-ink-night font-semibold" numberOfLines={1}>
                {row.topic ?? row.lesson_type}
              </Text>
              <Text className="text-muted dark:text-muted-night text-xs">
                {formatDayMonth(new Date(row.starts_at))}, {formatTime(row.starts_at)} · {row.lesson_type}
              </Text>
            </View>
            <Text className={`text-xs font-semibold ${row.marked_at ? "text-green-600" : "text-red-500"}`}>
              {row.marked_at ? "был" : "пропуск"}
            </Text>
          </View>
        ))}
      </Card>
    </View>
  );
}
