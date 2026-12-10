import { EmptyState } from "@/components/EmptyState";
import { LessonCard } from "@/components/LessonCard";
import { SkeletonList } from "@/components/Skeleton";
import { getUpcomingCourseLessons } from "@/lib/api/courses";
import { LessonWithCourse } from "@/types";
import { useEffect, useState } from "react";
import { View } from "react-native";

// Ближайшие пары дисциплины
export function CourseSchedule({ courseId }: { courseId: number }) {
  const [lessons, setLessons] = useState<LessonWithCourse[] | null>(null);

  useEffect(() => {
    getUpcomingCourseLessons(courseId, 20)
      .then(setLessons)
      .catch(() => setLessons([]));
  }, [courseId]);

  if (lessons === null) return <SkeletonList />;
  if (lessons.length === 0) return <EmptyState title="Пар впереди нет" />;

  return (
    <View className="gap-3">
      {lessons.map((lesson) => (
        <LessonCard key={lesson.id} lesson={lesson} showDate />
      ))}
    </View>
  );
}
