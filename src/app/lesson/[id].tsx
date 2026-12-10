import { Icon } from "@/components/Icon";
import { Button } from "@/components/Button";
import { Card } from "@/components/Card";
import { Pill } from "@/components/Pill";
import { Screen } from "@/components/Screen";
import { getMyAttendance, startAttendance } from "@/lib/api/attendance";
import { getLesson } from "@/lib/api/lessons";
import { useAuth } from "@/lib/auth";
import { formatDayMonth, formatTime } from "@/lib/format";
import { LessonWithCourse } from "@/types";
import { router, useFocusEffect, useLocalSearchParams } from "expo-router";
import { useCallback, useEffect, useState } from "react";
import {
  ActivityIndicator,
  Linking,
  Pressable,
  Text,
  View,
} from "react-native";

export default function LessonScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { profile } = useAuth();
  const [lesson, setLesson] = useState<LessonWithCourse | null>(null);
  const [starting, setStarting] = useState(false);
  const [myAttendance, setMyAttendance] = useState<{
    marked_at: string;
  } | null>(null);

  useEffect(() => {
    getLesson(Number(id))
      .then(setLesson)
      .catch((e) => console.log("Ошибка:", e.message));
  }, [id]);

  useFocusEffect(
    useCallback(() => {
      if (profile?.role !== "student") return;
      getMyAttendance(Number(id))
        .then(setMyAttendance)
        .catch((e) => console.log("Ошибка:", e.message));
    }, [id, profile?.role]),
  );

  if (!lesson) {
    return (
      <Screen>
        <ActivityIndicator />
      </Screen>
    );
  }

  const isOnline = lesson.format === "online";

  async function handleStart() {
    setStarting(true);
    try {
      const session = await startAttendance(lesson!.id);
      router.push({
        pathname: "/attendance/[id]",
        params: { id: String(session.id), format: lesson!.format },
      });
    } catch (e) {
      console.log("Ошибка:", e);
    } finally {
      setStarting(false);
    }
  }

  return (
    <Screen>
      <Pressable
        onPress={() => router.back()}
        className="w-11 h-11 rounded-2xl bg-card dark:bg-card-night items-center justify-center self-start"
      >
        <Icon name="chevron-back" size={22} className="text-ink dark:text-ink-night" />
      </Pressable>
      <Pill
        label={isOnline ? "Онлайн" : "Офлайн"}
        tone={isOnline ? "accent" : "primary"}
      />
      <Text className="text-ink dark:text-ink-night text-3xl font-extrabold">
        {lesson.courses?.title}
      </Text>
      <Card className="py-1">
        <View className="flex-row justify-between py-3">
          <Text className="text-muted dark:text-muted-night">Дата</Text>
          <Text className="text-ink dark:text-ink-night font-semibold">
            {formatDayMonth(new Date(lesson.starts_at))}
          </Text>
        </View>

        <View className="flex-row justify-between py-3 border-t border-line dark:border-line-night">
          <Text className="text-muted dark:text-muted-night">Время</Text>
          <Text className="text-ink dark:text-ink-night font-semibold">
            {formatTime(lesson.starts_at)}–{formatTime(lesson.ends_at)}
          </Text>
        </View>

        <View className="flex-row justify-between py-3 border-t border-line dark:border-line-night">
          <Text className="text-muted dark:text-muted-night">Тип</Text>
          <Text className="text-ink dark:text-ink-night font-semibold">{lesson.lesson_type}</Text>
        </View>

        {lesson.room ? (
          <View className="flex-row justify-between py-3 border-t border-line dark:border-line-night">
            <Text className="text-muted dark:text-muted-night">Аудитория</Text>
            <Text className="text-ink dark:text-ink-night font-semibold">{lesson.room}</Text>
          </View>
        ) : null}
      </Card>

      {isOnline ? (
        <Button
          title="Войти в Google Meet"
          onPress={() => Linking.openURL(lesson.meet_url!)}
          variant="accent"
        />
      ) : null}

      {profile?.role === "student" ? (
        myAttendance ? (
          <Pill
            label={`Вы отмечены в ${formatTime(myAttendance.marked_at)}`}
            tone="success"
          />
        ) : isOnline ? (
          <View className="gap-2">
            <Text className="text-muted dark:text-muted-night font-semibold">Отметиться на паре</Text>

            <View className="flex-row gap-3">
              <Pressable
                onPress={() => router.push("/attendance/code")}
                className="flex-1 flex-row bg-primary dark:bg-primary-night rounded-2xl py-4 items-center justify-center gap-2"
              >
                <Icon name="keypad-outline" size={20} className="text-white" />
                <Text className="text-white font-bold" numberOfLines={1}>
                  Ввести код
                </Text>
              </Pressable>

              <Pressable
                onPress={() => router.push("/attendance/scan")}
                className="flex-1 flex-row bg-card dark:bg-card-night rounded-2xl py-4 items-center justify-center gap-2"
              >
                <Icon name="qr-code-outline" size={20} className="text-primary dark:text-primary-night" />
                <Text className="text-ink dark:text-ink-night font-bold" numberOfLines={1}>
                  Сканировать
                </Text>
              </Pressable>
            </View>
          </View>
        ) : (
          <Button
            title="Отметиться"
            onPress={() => router.push("/attendance/scan")}
          />
        )
      ) : profile?.role === "teacher" ? (
        <Button
          title="Начать отметку"
          onPress={handleStart}
          loading={starting}
        />
      ) : null}
    </Screen>
  );
}
