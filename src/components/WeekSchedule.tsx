import { EmptyState } from "@/components/EmptyState";
import { ErrorState } from "@/components/ErrorState";
import { LessonCard } from "@/components/LessonCard";
import { getLessons } from "@/lib/api/lessons";
import { getErrorMessage } from "@/lib/errors";
import {
  addDays,
  formatDayMonth,
  formatWeekday,
  isSameDay,
  startOfWeek,
} from "@/lib/format";
import { LessonWithCourse } from "@/types";
import { Ionicons } from "@expo/vector-icons";
import { useFocusEffect } from "expo-router";
import { useCallback, useState } from "react";
import { Pressable, Text, View } from "react-native";

export function WeekSchedule() {
  const [weekStart, setWeekStart] = useState(startOfWeek(new Date()));
  const [selectedDay, setSelectedDay] = useState(new Date());
  const [lessons, setLessons] = useState<LessonWithCourse[]>([]);
  const [error, setError] = useState("");

  // Загружаем пары недели. Срабатывает при каждой смене недели
  const load = useCallback(() => {
    setError("");
    getLessons(weekStart, addDays(weekStart, 7))
      .then(setLessons)
      .catch((e) => setError(getErrorMessage(e)));
  }, [weekStart]);

  useFocusEffect(
    useCallback(() => {
      load();
    }, [load]),
  );

  // 6 дней: Пн–Сб
  const days = [0, 1, 2, 3, 4, 5].map((i) => addDays(weekStart, i));

  // Пары выбранного дня
  const dayLessons = lessons.filter((l) =>
    isSameDay(new Date(l.starts_at), selectedDay),
  );

  // Переход на другую неделю: step = -1 назад, +1 вперёд
  function changeWeek(step: number) {
    const newStart = addDays(weekStart, step * 7);
    setWeekStart(newStart);
    setSelectedDay(newStart);
  }
  return (
    <View className="gap-4">
      <View className="flex-row items-center justify-between">
        <Pressable
          onPress={() => changeWeek(-1)}
          className="w-11 h-11 rounded-2xl bg-white items-center justify-center"
        >
          <Ionicons name="chevron-back" size={22} color="#15132B" />
        </Pressable>
        <Text className="text-ink font-bold">{formatDayMonth(weekStart)}</Text>
        <Pressable
          onPress={() => changeWeek(1)}
          className="w-11 h-11 rounded-2xl bg-white items-center justify-center"
        >
          <Ionicons name="chevron-forward" size={22} color="#15132B" />
        </Pressable>
      </View>
      <View className="flex-row gap-2">
        {days.map((day) => {
          const selected = isSameDay(day, selectedDay);
          const hasLessons = lessons.some((l) =>
            isSameDay(new Date(l.starts_at), day),
          );

          return (
            <Pressable
              key={day.toISOString()}
              onPress={() => setSelectedDay(day)}
              className={`flex-1 rounded-2xl py-3 items-center ${selected ? "bg-primary" : "bg-white"}`}
            >
              <Text
                className={`text-xs ${selected ? "text-white" : "text-muted"}`}
              >
                {formatWeekday(day)}
              </Text>
              <Text
                className={`text-lg font-extrabold ${selected ? "text-white" : "text-ink"}`}
              >
                {day.getDate()}
              </Text>
              {hasLessons ? (
                <View
                  className={`w-1.5 h-1.5 rounded-full mt-1 ${selected ? "bg-accent" : "bg-primary"}`}
                />
              ) : null}
            </Pressable>
          );
        })}
      </View>
      {error ? (
        <ErrorState text={error} onRetry={load} />
      ) : dayLessons.length === 0 ? (
        <EmptyState title="Пар нет" text="В этот день занятий нет" />
      ) : (
        dayLessons.map((lesson) => (
          <LessonCard key={lesson.id} lesson={lesson} />
        ))
      )}
    </View>
  );
}
