import { AssignmentCard } from "@/components/AssignmentCard";
import { Button } from "@/components/Button";
import { EmptyState } from "@/components/EmptyState";
import { SkeletonList } from "@/components/Skeleton";
import { getCourseAssignments } from "@/lib/api/courses";
import { getMySubmissionsBrief } from "@/lib/api/submissions";
import { AssignmentWithCourse, MySubmissionBrief } from "@/types";
import { router, useFocusEffect } from "expo-router";
import { useCallback, useState } from "react";
import { Text, View } from "react-native";

// Задания дисциплины: сначала текущие, потом прошедшие
export function CourseAssignments({ courseId, forTeacher }: { courseId: number; forTeacher: boolean }) {
  const [items, setItems] = useState<AssignmentWithCourse[] | null>(null);
  const [subs, setSubs] = useState<Record<number, MySubmissionBrief>>({});

  useFocusEffect(
    useCallback(() => {
      getCourseAssignments(courseId)
        .then(setItems)
        .catch(() => setItems([]));
      if (!forTeacher) {
        getMySubmissionsBrief()
          .then((list) => setSubs(Object.fromEntries(list.map((s) => [s.assignment_id, s]))))
          .catch(() => {});
      }
    }, [courseId, forTeacher]),
  );

  if (items === null) return <SkeletonList />;

  const now = Date.now();
  const current = items.filter((a) => new Date(a.close_at ?? a.due_at).getTime() >= now);
  const past = items.filter((a) => new Date(a.close_at ?? a.due_at).getTime() < now).reverse();

  return (
    <View className="gap-4">
      {forTeacher ? (
        <Button
          title="Новое задание"
          onPress={() =>
            router.push({ pathname: "/assignment/new", params: { courseId: String(courseId) } })
          }
        />
      ) : null}

      {items.length === 0 ? <EmptyState title="Заданий пока нет" /> : null}

      {current.map((a) => (
        <AssignmentCard key={a.id} assignment={a} submission={subs[a.id]} forStudent={!forTeacher} showCourse={false} />
      ))}

      {past.length > 0 ? (
        <Text className="text-ink dark:text-ink-night text-lg font-extrabold mt-2">Прошедшие</Text>
      ) : null}
      {past.map((a) => (
        <AssignmentCard key={a.id} assignment={a} submission={subs[a.id]} forStudent={!forTeacher} showCourse={false} />
      ))}
    </View>
  );
}
