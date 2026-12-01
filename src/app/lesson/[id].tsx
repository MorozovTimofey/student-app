import { Button } from "@/components/Button";
import { Card } from "@/components/Card";
import { Pill } from "@/components/Pill";
import { Screen } from "@/components/Screen";
import { startAttendance } from "@/lib/api/attendance";
import { getLesson } from "@/lib/api/lessons";
import { useAuth } from "@/lib/auth";
import { formatDayMonth, formatTime } from "@/lib/format";
import { LessonWithCourse } from "@/types";
import { Ionicons } from "@expo/vector-icons";
import { router, useLocalSearchParams } from "expo-router";
import { useEffect, useState } from "react";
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

  useEffect(() => {
    getLesson(Number(id))
      .then(setLesson)
      .catch((e) => console.log("Ошибка:", e.message));
  }, [id]);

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
        params: { id: String(session.id) },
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
        className="w-11 h-11 rounded-2xl bg-white items-center justify-center self-start"
      >
        <Ionicons name="chevron-back" size={22} color="#15132B" />
      </Pressable>
      <Pill
        label={isOnline ? "Онлайн" : "Офлайн"}
        tone={isOnline ? "accent" : "primary"}
      />
      <Text className="text-ink text-3xl font-extrabold">
        {lesson.courses?.title}
      </Text>
      <Card className="py-1">
        <View className="flex-row justify-between py-3">
          <Text className="text-muted">Дата</Text>
          <Text className="text-ink font-semibold">
            {formatDayMonth(new Date(lesson.starts_at))}
          </Text>
        </View>

        <View className="flex-row justify-between py-3 border-t border-line">
          <Text className="text-muted">Время</Text>
          <Text className="text-ink font-semibold">
            {formatTime(lesson.starts_at)}–{formatTime(lesson.ends_at)}
          </Text>
        </View>

        <View className="flex-row justify-between py-3 border-t border-line">
          <Text className="text-muted">Тип</Text>
          <Text className="text-ink font-semibold">{lesson.lesson_type}</Text>
        </View>

        {lesson.room ? (
          <View className="flex-row justify-between py-3 border-t border-line">
            <Text className="text-muted">Аудитория</Text>
            <Text className="text-ink font-semibold">{lesson.room}</Text>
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
        <Button title="Отметиться" onPress={() => {}} disabled />
      ) : (
        <Button
          title="Начать отметку"
          onPress={handleStart}
          loading={starting}
        />
      )}
    </Screen>
  );
}
