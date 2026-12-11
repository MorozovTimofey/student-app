import { Card } from "@/components/Card";
import { Pill } from "@/components/Pill";
import { formatDayMonth, formatTime, formatWeekday } from "@/lib/format";
import { LessonWithCourse } from "@/types";
import { router } from "expo-router";
import { Pressable, Text, View } from "react-native";

type LessonCardProps = {
  lesson: LessonWithCourse;
  showDate?: boolean; // в списках на несколько дней — показать дату
  pressable?: boolean; // админу карточка не открывается (экран пары — для студента и преподавателя)
};

export function LessonCard({ lesson, showDate = false, pressable = true }: LessonCardProps) {
  const isOnline = lesson.format === "online";
  const start = new Date(lesson.starts_at);
  const color = lesson.courses?.color ?? "#4B3BF0";

  const content = (
    <Card className="flex-row gap-3">
      {/* Цветная полоска дисциплины */}
      <View style={{ backgroundColor: color, width: 4, borderRadius: 2 }} />
      <View className="flex-1 gap-1">
        <Text className="text-muted dark:text-muted-night text-xs font-semibold">
          {showDate ? `${formatWeekday(start)}, ${formatDayMonth(start)} · ` : ""}
          {formatTime(lesson.starts_at)}–{formatTime(lesson.ends_at)}
        </Text>
        <Text className="text-ink dark:text-ink-night text-lg font-extrabold">
          {lesson.courses?.title}
        </Text>
        {lesson.topic ? (
          <Text className="text-ink dark:text-ink-night" numberOfLines={2}>
            {lesson.topic}
          </Text>
        ) : null}
        <View className="flex-row items-center gap-2 mt-1">
          <Pill label={isOnline ? "Онлайн" : "Офлайн"} tone={isOnline ? "accent" : "primary"} />
          <Text className="text-muted dark:text-muted-night">
            {lesson.lesson_type}
            {lesson.room ? ` · ${lesson.room}` : ""}
          </Text>
        </View>
      </View>
    </Card>
  );

  if (!pressable) return content;

  return (
    <Pressable
      onPress={() =>
        router.push({
          pathname: "/lesson/[id]",
          params: { id: String(lesson.id) },
        })
      }
    >
      {content}
    </Pressable>
  );
}
