import { AssignmentCard } from "@/components/AssignmentCard";
import { Button } from "@/components/Button";
import { CourseCard } from "@/components/CourseCard";
import { EmptyState } from "@/components/EmptyState";
import { ErrorState } from "@/components/ErrorState";
import { Screen } from "@/components/Screen";
import { SkeletonList } from "@/components/Skeleton";
import { getAssignments } from "@/lib/api/assignments";
import { getMyCourses } from "@/lib/api/courses";
import { getMySubmissionsBrief } from "@/lib/api/submissions";
import { useAuth } from "@/lib/auth";
import { getErrorMessage } from "@/lib/errors";
import { AssignmentWithCourse, CourseCardRow, MySubmissionBrief } from "@/types";
import { router, useFocusEffect } from "expo-router";
import { useCallback, useState } from "react";
import { Text } from "react-native";

// Вкладка «Курсы»: карточки дисциплин (как в Canvas).
// Студенту ниже — задания, которые ждут сдачи во всех дисциплинах.
export function CoursesTab() {
  const { profile } = useAuth();
  const forTeacher = profile?.role === "teacher";

  const [courses, setCourses] = useState<CourseCardRow[] | null>(null);
  const [todo, setTodo] = useState<AssignmentWithCourse[]>([]);
  const [error, setError] = useState("");

  const load = useCallback(() => {
    setError("");
    const requests: Promise<unknown>[] = [getMyCourses().then(setCourses)];
    if (!forTeacher) {
      requests.push(
        Promise.all([getAssignments(), getMySubmissionsBrief()]).then(([all, subs]) => {
          const submitted = new Set(subs.map((s) => s.assignment_id));
          const now = Date.now();
          // ждут сдачи: не сдано и приём ещё открыт
          setTodo(
            all
              .filter(
                (a) =>
                  !submitted.has(a.id) &&
                  new Date(a.close_at ?? a.due_at).getTime() >= now,
              )
              .slice(0, 5),
          );
        }),
      );
    }
    return Promise.all(requests).catch((e) => setError(getErrorMessage(e)));
  }, [forTeacher]);

  useFocusEffect(
    useCallback(() => {
      load();
    }, [load]),
  );

  return (
    <Screen onRefresh={load}>
      <Text className="text-ink dark:text-ink-night text-3xl font-extrabold">Курсы</Text>

      {forTeacher ? (
        <Button title="Новое задание" onPress={() => router.push("/assignment/new")} />
      ) : null}

      {error ? (
        <ErrorState text={error} onRetry={load} />
      ) : courses === null ? (
        <SkeletonList count={3} />
      ) : courses.length === 0 ? (
        <EmptyState title="Дисциплин пока нет" text="Когда вас запишут на дисциплину, она появится здесь" />
      ) : (
        courses.map((course) => (
          <CourseCard key={course.id} course={course} forTeacher={forTeacher} />
        ))
      )}

      {!forTeacher && todo.length > 0 ? (
        <>
          <Text className="text-ink dark:text-ink-night text-xl font-extrabold mt-2">
            Ждут сдачи
          </Text>
          {todo.map((assignment) => (
            <AssignmentCard key={assignment.id} assignment={assignment} forStudent />
          ))}
        </>
      ) : null}
    </Screen>
  );
}
