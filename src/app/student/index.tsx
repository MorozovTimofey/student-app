import { EmptyState } from "@/components/EmptyState";
import { LessonCard } from "@/components/LessonCard";
import { Screen } from "@/components/Screen";
import { getUpcomingLessons } from "@/lib/api/lessons";
import { useAuth } from "@/lib/auth";
import { LessonWithCourse } from "@/types";
import { useEffect, useState } from "react";
import { Text } from "react-native";

export default function StudentHome() {
  const [lessons, setLessons] = useState<LessonWithCourse[]>([]);

  const { profile } = useAuth();
  const firstName = profile?.full_name.split(" ")[1] ?? "";

  useEffect(() => {
    getUpcomingLessons()
      .then(setLessons)
      .catch((e) => console.log("Ошибка:", e.message));
  }, []);

  return (
    <Screen>
      <Text className="text-ink text-2xl font-extrabold">
        Привет, {firstName}
      </Text>
      <Text className="text-ink text-lg font-extrabold">Ближайшие пары</Text>

      {lessons.length === 0 ? (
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
