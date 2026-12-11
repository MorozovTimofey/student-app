import { SkeletonList } from "@/components/Skeleton";
import { Icon } from "@/components/Icon";
import { AnnouncementsFeed } from "@/components/AnnouncementsFeed";
import { HomeHeader } from "@/components/HomeHeader";
import { EmptyState } from "@/components/EmptyState";
import { ErrorState } from "@/components/ErrorState";
import { LessonCard } from "@/components/LessonCard";
import { Screen } from "@/components/Screen";
import { getUpcomingLessons } from "@/lib/api/lessons";
import { getErrorMessage } from "@/lib/errors";
import { LessonWithCourse } from "@/types";
import { router, useFocusEffect } from "expo-router";
import { useCallback, useState } from "react";
import { Pressable, Text, View } from "react-native";

export default function StudentHome() {
  const [lessons, setLessons] = useState<LessonWithCourse[] | null>(null);
  const [error, setError] = useState("");

  const load = useCallback(() => {
    setError("");
    return getUpcomingLessons()
      .then(setLessons)
      .catch((e) => setError(getErrorMessage(e)));
  }, []);

  useFocusEffect(
    useCallback(() => {
      load();
    }, [load]),
  );

  return (
    <Screen onRefresh={load}>
      <HomeHeader title="Главная" />
      {/* Вход в общую успеваемость: оценки и посещаемость по всем дисциплинам */}
      <Pressable
        onPress={() => router.push("/grades")}
        className="flex-row items-center gap-3 bg-primary dark:bg-primary-night rounded-2xl p-4"
      >
        <Icon name="stats-chart" size={22} className="text-white" />
        <View className="flex-1">
          <Text className="text-white font-bold">Моя успеваемость</Text>
          <Text className="text-white/80 text-xs">РК, экзамены и GPA по всем семестрам</Text>
        </View>
        <Icon name="chevron-forward" size={18} className="text-white" />
      </Pressable>

      <AnnouncementsFeed />
      <Text className="text-ink dark:text-ink-night text-lg font-extrabold">Ближайшие пары</Text>

      {error ? (
        <ErrorState text={error} onRetry={load} />
      ) : lessons === null ? (
        <SkeletonList count={2} />
      ) : lessons.length === 0 ? (
        <EmptyState
          title="Пар пока нет"
          text="Когда появится расписание, пары будут здесь"
        />
      ) : (
        lessons.map((lesson) => <LessonCard key={lesson.id} lesson={lesson} showDate />)
      )}
    </Screen>
  );
}
