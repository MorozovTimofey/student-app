import { AssignmentCard } from "@/components/AssignmentCard";
import { Button } from "@/components/Button";
import { EmptyState } from "@/components/EmptyState";
import { Screen } from "@/components/Screen";
import { getAssignments } from "@/lib/api/assignments";
import { AssignmentWithCourse } from "@/types";
import { router, useFocusEffect } from "expo-router";
import { useCallback, useState } from "react";
import { Text } from "react-native";

export default function TeacherAssignments() {
  const [assignments, setAssignments] = useState<AssignmentWithCourse[]>([]);

  useFocusEffect(
    useCallback(() => {
      getAssignments()
        .then(setAssignments)
        .catch((e) => console.log("Ошибка:", e.message));
    }, []),
  );

  const now = Date.now();
  const active = assignments.filter((a) => new Date(a.due_at).getTime() >= now);
  const past = assignments.filter((a) => new Date(a.due_at).getTime() < now);

  return (
    <Screen>
      <Text className="text-ink text-3xl font-extrabold">Задания</Text>
      <Button
        title="Новое задание"
        onPress={() => router.push("/assignment/new")}
      />

      {assignments.length === 0 ? (
        <EmptyState
          title="Заданий пока нет"
          text="Новые задания появятся здесь"
        />
      ) : (
        <>
          <Text className="text-ink text-xl font-extrabold">Активные</Text>
          {active.map((assignment) => (
            <AssignmentCard key={assignment.id} assignment={assignment} />
          ))}

          {past.length > 0 ? (
            <>
              <Text className="text-ink text-xl font-extrabold mt-2">
                Прошедшие
              </Text>
              {past.map((assignment) => (
                <AssignmentCard key={assignment.id} assignment={assignment} />
              ))}
            </>
          ) : null}
        </>
      )}
    </Screen>
  );
}
