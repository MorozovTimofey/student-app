import { AnnouncementsFeed } from "@/components/AnnouncementsFeed";
import { HomeHeader } from "@/components/HomeHeader";
import { EmptyState } from "@/components/EmptyState";
import { ErrorState } from "@/components/ErrorState";
import { LessonCard } from "@/components/LessonCard";
import { Screen } from "@/components/Screen";
import { getUpcomingLessons } from "@/lib/api/lessons";
import { getErrorMessage } from "@/lib/errors";
import { LessonWithCourse } from "@/types";
import { useFocusEffect } from "expo-router";
import { useCallback, useState } from "react";
import { Text } from "react-native";

export default function StudentHome() {
  const [lessons, setLessons] = useState<LessonWithCourse[]>([]);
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
      <AnnouncementsFeed />
      <Text className="text-ink text-lg font-extrabold">Ближайшие пары</Text>

      {error ? (
        <ErrorState text={error} onRetry={load} />
      ) : lessons.length === 0 ? (
        <EmptyState
          title="Пар пока нет"
          text="Когда появится расписание, пары будут здесь"
        />
      ) : (
        lessons.map((lesson) => <LessonCard key={lesson.id} lesson={lesson} />)
      )}
    </Screen>
  );
}
