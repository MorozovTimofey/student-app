import { Pill } from "@/components/Pill";
import { formatDayMonth, formatTime, formatWeekday, plural } from "@/lib/format";
import { CourseCardRow } from "@/types";
import { router } from "expo-router";
import { Pressable, Text, View } from "react-native";
import Animated, { FadeIn } from "react-native-reanimated";

type CourseCardProps = {
  course: CourseCardRow;
  forTeacher: boolean;
};

// Карточка дисциплины в стиле Canvas: цветная шапка, название, главное о курсе
export function CourseCard({ course, forTeacher }: CourseCardProps) {
  const next = course.next_lesson_at ? new Date(course.next_lesson_at) : null;

  return (
    <Animated.View entering={FadeIn.duration(220)}>
      <Pressable
        onPress={() =>
          router.push({ pathname: "/course/[id]", params: { id: String(course.id) } })
        }
        className="bg-card dark:bg-card-night rounded-2xl overflow-hidden"
      >
        {/* Цветная шапка */}
        <View style={{ backgroundColor: course.color }} className="h-20 px-4 py-3 justify-between">
          <View className="flex-row justify-between items-start">
            <Text className="text-white/90 text-xs font-bold tracking-wider">
              {course.code ?? ""}
            </Text>
            {course.pending_count > 0 ? (
              <View className="bg-white rounded-full px-2.5 py-0.5">
                <Text className="text-xs font-extrabold" style={{ color: course.color }}>
                  {forTeacher
                    ? `${course.pending_count} на проверке`
                    : `${course.pending_count} ${plural(course.pending_count, ["задание", "задания", "заданий"])}`}
                </Text>
              </View>
            ) : null}
          </View>
        </View>

        <View className="p-4 gap-2">
          <Text className="text-ink dark:text-ink-night text-lg font-extrabold" numberOfLines={2}>
            {course.title}
          </Text>
          <Text className="text-muted dark:text-muted-night text-xs" numberOfLines={1}>
            {forTeacher
              ? `${course.students_count} ${plural(course.students_count, ["студент", "студента", "студентов"])}`
              : (course.teacher_name ?? "Преподаватель не назначен")}
          </Text>

          <View className="flex-row flex-wrap gap-2 mt-1">
            {next ? (
              <Pill
                label={`${formatWeekday(next)}, ${formatDayMonth(next)} · ${formatTime(course.next_lesson_at!)}`}
                tone="primary"
              />
            ) : null}
            {!forTeacher && course.attendance_pct !== null ? (
              <Pill
                label={`Посещаемость ${course.attendance_pct}%`}
                tone={course.attendance_pct < 70 ? "warning" : "neutral"}
              />
            ) : null}
            {!forTeacher && course.avg_score_pct !== null ? (
              <Pill label={`Балл ${course.avg_score_pct}%`} tone="neutral" />
            ) : null}
          </View>
        </View>
      </Pressable>
    </Animated.View>
  );
}
