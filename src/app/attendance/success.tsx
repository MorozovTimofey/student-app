import { Icon } from "@/components/Icon";
import { Button } from "@/components/Button";
import { getLesson } from "@/lib/api/lessons";
import { formatTime } from "@/lib/format";
import { LessonWithCourse } from "@/types";
import { router, useLocalSearchParams } from "expo-router";
import { useEffect, useState } from "react";
import { Text, View } from "react-native";

export default function SuccessScreen() {
  const { lessonId } = useLocalSearchParams<{ lessonId: string }>();
  const [lesson, setLesson] = useState<LessonWithCourse | null>(null);

  useEffect(() => {
    getLesson(Number(lessonId))
      .then(setLesson)
      .catch((e) => console.log("Ошибка:", e.message));
  }, [lessonId]);

  return (
    <View className="flex-1 bg-bg dark:bg-bg-night items-center justify-center px-5 gap-4">
      <View className="w-28 h-28 rounded-full bg-accent items-center justify-center">
        <Icon name="checkmark" size={56} className="text-on-accent" />
      </View>
      <Text className="text-ink dark:text-ink-night text-3xl font-extrabold text-center">
        Отметка принята
      </Text>
      {lesson && (
        <Text className="text-muted dark:text-muted-night text-center">
          {lesson.courses?.title} · {formatTime(lesson.starts_at)}
        </Text>
      )}
      <Button
        title="Готово"
        onPress={() => router.back()}
        className="self-stretch mt-4"
      />
    </View>
  );
}
