import { Card } from "@/components/Card";
import { Pill } from "@/components/Pill";
import { formatTime } from "@/lib/format";
import { LessonWithCourse } from "@/types";
import { router } from "expo-router";
import { Pressable, Text, View } from "react-native";

type LessonCardProps = {
  lesson: LessonWithCourse;
};

export function LessonCard({ lesson }: LessonCardProps) {
  const isOnline = lesson.format === "online";

  return (
    <Pressable
      onPress={() =>
        router.push({
          pathname: "/lesson/[id]",
          params: { id: String(lesson.id) },
        })
      }
    >
      <Card className="gap-1">
        <Text className="text-ink text-lg font-extrabold">
          {lesson.courses?.title}
        </Text>
        <Text className="text-ink font-bold">
          {formatTime(lesson.starts_at)}–{formatTime(lesson.ends_at)}
        </Text>
        <View className="flex-row items-center gap-2">
          <Pill
            label={isOnline ? "Онлайн" : "Офлайн"}
            tone={isOnline ? "accent" : "primary"}
          />
          <Text className="text-muted">
            {lesson.lesson_type}
            {lesson.room ? ` · ${lesson.room}` : ""}
          </Text>
        </View>
      </Card>
    </Pressable>
  );
}
