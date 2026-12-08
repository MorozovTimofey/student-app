import { AssignmentCard } from "@/components/AssignmentCard";
import { Button } from "@/components/Button";
import { EmptyState } from "@/components/EmptyState";
import { Screen } from "@/components/Screen";
import { getAssignments } from "@/lib/api/assignments";
import { getErrorMessage } from "@/lib/errors";
import { AssignmentWithCourse } from "@/types";
import { router, useFocusEffect } from "expo-router";
import { useCallback, useState } from "react";
import { Text } from "react-native";
import { ErrorState } from "./ErrorState";

type AssignmentsScreenProps = {
  canCreate: boolean;
};

export function AssignmentsScreen({ canCreate }: AssignmentsScreenProps) {
  const [assignments, setAssignments] = useState<AssignmentWithCourse[]>([]);
  const [error, setError] = useState("");

  const load = useCallback(() => {
    setError("");
    return getAssignments()
      .then(setAssignments)
      .catch((e) => setError(getErrorMessage(e)));
  }, []);

  useFocusEffect(
    useCallback(() => {
      load();
    }, [load]),
  );

  const now = Date.now();
  const active = assignments.filter((a) => new Date(a.due_at).getTime() >= now);
  const past = assignments.filter((a) => new Date(a.due_at).getTime() < now);

  return (
    <Screen onRefresh={load}>
      <Text className="text-ink text-3xl font-extrabold">Задания</Text>
      {canCreate ? (
        <Button
          title="Новое задание"
          onPress={() => router.push("/assignment/new")}
        />
      ) : null}

      {error ? (
        <ErrorState text={error} onRetry={load} />
      ) : assignments.length === 0 ? (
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
