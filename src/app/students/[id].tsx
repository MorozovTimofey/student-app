import { BackButton } from "@/components/BackButton";
import { Button } from "@/components/Button";
import { Card } from "@/components/Card";
import { Pill } from "@/components/Pill";
import { ProgressBar } from "@/components/ProgressBar";
import { Screen } from "@/components/Screen";
import { StatTile } from "@/components/StatTile";
import {
  getStudentAssignments,
  getStudentCourses,
  getStudentProfile,
} from "@/lib/api/advisor";
import { getErrorMessage } from "@/lib/errors";
import { formatDue, plural } from "@/lib/format";
import { ATTENDANCE_THRESHOLD, average } from "@/lib/risk";
import { StudentAssignmentRow, StudentCourseStat, StudentRow } from "@/types";
import { router, useFocusEffect, useLocalSearchParams } from "expo-router";
import { useCallback, useState } from "react";
import { ActivityIndicator, Linking, Text, View } from "react-native";

// Карточка студента для эдвайзера и администратора.
// Данные приходят из SQL-функций, которые сами проверяют право смотреть этого студента.
export default function StudentCardScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();

  const [student, setStudent] = useState<StudentRow | null>(null);
  const [courses, setCourses] = useState<StudentCourseStat[]>([]);
  const [assignments, setAssignments] = useState<StudentAssignmentRow[]>([]);
  const [error, setError] = useState("");

  const load = useCallback(() => {
    setError("");
    Promise.all([getStudentProfile(id), getStudentCourses(id), getStudentAssignments(id)])
      .then(([loadedStudent, loadedCourses, loadedAssignments]) => {
        setStudent(loadedStudent);
        setCourses(loadedCourses);
        setAssignments(loadedAssignments);
      })
      .catch((e) => setError(getErrorMessage(e)));
  }, [id]);

  useFocusEffect(
    useCallback(() => {
      load();
    }, [load]),
  );

  if (!student) {
    return (
      <Screen>
        <BackButton />
        {error ? <Text className="text-red-600">{error}</Text> : <ActivityIndicator />}
      </Screen>
    );
  }

  // Общая посещаемость — по всем парам всех дисциплин, а не среднее процентов
  const total = courses.reduce((sum, c) => sum + c.lessons_total, 0);
  const attended = courses.reduce((sum, c) => sum + c.lessons_attended, 0);
  const attendancePct = total > 0 ? Math.round((attended / total) * 100) : null;
  const avgScore = average(courses.map((c) => c.avg_score_pct));

  const debts = assignments.filter((a) => a.submitted_at === null);
  const grades = assignments.filter((a) => a.final_score !== null);

  const lowAttendance = attendancePct !== null && attendancePct < ATTENDANCE_THRESHOLD;
  const atRisk = lowAttendance || debts.length > 0;

  return (
    <Screen>
      <BackButton />

      <View className="gap-1">
        <Text className="text-ink dark:text-ink-night text-3xl font-extrabold">{student.full_name}</Text>
        <Text className="text-muted dark:text-muted-night">
          {student.groups?.name ?? "Без группы"}
          {student.email ? ` · ${student.email}` : ""}
        </Text>
      </View>

      {atRisk ? (
        <Card className="bg-red-50 gap-1">
          <Text className="text-red-700 font-bold">В группе риска</Text>
          <Text className="text-red-700">
            {[
              lowAttendance ? `посещаемость ${attendancePct}% (норма от ${ATTENDANCE_THRESHOLD}%)` : null,
              debts.length > 0
                ? `${debts.length} ${plural(debts.length, ["просроченное задание", "просроченных задания", "просроченных заданий"])}`
                : null,
            ]
              .filter(Boolean)
              .join(", ")}
          </Text>
        </Card>
      ) : (
        <Pill label="Всё в порядке" tone="success" />
      )}

      <View className="flex-row gap-3">
        <StatTile
          value={attendancePct !== null ? `${attendancePct}%` : "—"}
          label={`посещаемость · ${attended} из ${total}`}
          tone={lowAttendance ? "warning" : "default"}
        />
        <StatTile value={avgScore !== null ? `${avgScore}%` : "—"} label="средний балл" />
        <StatTile
          value={String(debts.length)}
          label="долгов"
          tone={debts.length > 0 ? "warning" : "default"}
        />
      </View>

      <Button
        title="Транскрипт: РК, экзамены, GPA"
        onPress={() =>
          router.push({
            pathname: "/grades",
            params: { studentId: student.id, name: student.full_name },
          })
        }
      />

      {student.email ? (
        <Button
          title="Написать на почту"
          variant="secondary"
          onPress={() => Linking.openURL(`mailto:${student.email}`)}
        />
      ) : null}

      {/* По дисциплинам */}
      <Text className="text-ink dark:text-ink-night text-xl font-extrabold mt-2">Дисциплины</Text>
      {courses.length === 0 ? (
        <Card>
          <Text className="text-muted dark:text-muted-night text-center">Студент не записан ни на одну дисциплину</Text>
        </Card>
      ) : (
        courses.map((course) => {
          const low =
            course.attendance_pct !== null && course.attendance_pct < ATTENDANCE_THRESHOLD;
          return (
            <Card key={course.course_id} className="gap-3">
              <View className="gap-1">
                <Text className="text-ink dark:text-ink-night text-lg font-bold">{course.course_title}</Text>
                <Text className="text-muted dark:text-muted-night text-xs">
                  {course.teacher_name ?? "Преподаватель не назначен"}
                </Text>
              </View>

              <View className="gap-2">
                <View className="flex-row justify-between">
                  <Text className="text-muted dark:text-muted-night">Посещаемость</Text>
                  <Text className="text-ink dark:text-ink-night font-semibold">
                    {course.lessons_total > 0
                      ? `${course.lessons_attended} из ${course.lessons_total} · ${course.attendance_pct}%`
                      : "пар ещё не было"}
                  </Text>
                </View>
                <ProgressBar percent={course.attendance_pct ?? 0} warning={low} />
              </View>

              <View className="flex-row justify-between">
                <Text className="text-muted dark:text-muted-night">Средний балл</Text>
                <Text className="text-ink dark:text-ink-night font-semibold">
                  {course.avg_score_pct !== null ? `${course.avg_score_pct}%` : "нет оценок"}
                </Text>
              </View>

              {course.overdue_count > 0 ? (
                <Pill
                  label={`${course.overdue_count} ${plural(course.overdue_count, ["долг", "долга", "долгов"])}`}
                  tone="danger"
                />
              ) : null}
            </Card>
          );
        })
      )}

      {/* Долги */}
      {debts.length > 0 ? (
        <>
          <Text className="text-ink dark:text-ink-night text-xl font-extrabold mt-2">Долги</Text>
          <Card className="py-1">
            {debts.map((item, index) => (
              <View
                key={item.assignment_id}
                className={`py-3 gap-1 ${index > 0 ? "border-t border-line dark:border-line-night" : ""}`}
              >
                <Text className="text-ink dark:text-ink-night font-semibold">{item.title}</Text>
                <Text className="text-muted dark:text-muted-night text-xs">
                  {item.course_title} · срок был {formatDue(item.due_at)}
                </Text>
              </View>
            ))}
          </Card>
        </>
      ) : null}

      {/* Оценки */}
      <Text className="text-ink dark:text-ink-night text-xl font-extrabold mt-2">Оценки</Text>
      {grades.length === 0 ? (
        <Card>
          <Text className="text-muted dark:text-muted-night text-center">Оценок пока нет</Text>
        </Card>
      ) : (
        <Card className="py-1">
          {grades.map((item, index) => (
            <View
              key={item.assignment_id}
              className={`flex-row items-center py-3 gap-3 ${
                index > 0 ? "border-t border-line dark:border-line-night" : ""
              }`}
            >
              <View className="flex-1">
                <Text className="text-ink dark:text-ink-night font-semibold" numberOfLines={1}>
                  {item.title}
                </Text>
                <Text className="text-muted dark:text-muted-night text-xs">{item.course_title}</Text>
              </View>
              <Text className="text-ink dark:text-ink-night font-bold">
                {item.final_score} / {item.max_score}
              </Text>
            </View>
          ))}
        </Card>
      )}
    </Screen>
  );
}
