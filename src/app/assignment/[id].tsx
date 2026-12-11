import { Button } from "@/components/Button";
import { Icon } from "@/components/Icon";
import { Card } from "@/components/Card";
import { FileRow } from "@/components/FileRow";
import { Pill } from "@/components/Pill";
import { Screen } from "@/components/Screen";
import { StudentSubmission } from "@/components/StudentSubmission";
import { SubmissionsList } from "@/components/SubmissionsList";
import { getAssignment } from "@/lib/api/assignments";
import { openFile } from "@/lib/api/files";
import { getMySubmission } from "@/lib/api/submissions";
import { useAuth } from "@/lib/auth";
import { formatDue, getStudentAssignmentStatus, getTeacherAssignmentStatus } from "@/lib/format";
import { AssignmentWithCourse, MySubmissionBrief } from "@/types";
import { router, useFocusEffect, useLocalSearchParams } from "expo-router";
import { useCallback, useState } from "react";
import { ActivityIndicator, Pressable, Text, View } from "react-native";

export default function AssignmentScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { profile } = useAuth();
  const [assignment, setAssignment] = useState<AssignmentWithCourse | null>(
    null,
  );

  // Моя сдача — чтобы статус был «Сдано», а не «Просрочено» (только студенту)
  const [mySubmission, setMySubmission] = useState<MySubmissionBrief | undefined>();

  // useFocusEffect — после изменения задания данные обновятся при возврате
  useFocusEffect(
    useCallback(() => {
      getAssignment(Number(id))
        .then(setAssignment)
        .catch((e) => console.log("Ошибка:", e.message));
      if (profile?.role === "student") {
        getMySubmission(Number(id))
          .then((s) => setMySubmission(s ?? undefined))
          .catch(() => {});
      }
    }, [id, profile?.role]),
  );

  if (!assignment) {
    return (
      <Screen>
        <ActivityIndicator />
      </Screen>
    );
  }

  const status =
    profile?.role === "student"
      ? getStudentAssignmentStatus(assignment, mySubmission)
      : getTeacherAssignmentStatus(assignment);
  const notOpenYet = new Date(assignment.available_from).getTime() > Date.now();
  return (
    <Screen>
      <Pressable
        onPress={() => router.back()}
        className="w-11 h-11 rounded-2xl bg-card dark:bg-card-night items-center justify-center self-start"
      >
        <Icon name="chevron-back" size={22} className="text-ink dark:text-ink-night" />
      </Pressable>

      <Pill label={status.label} tone={status.tone} />
      <Text className="text-ink dark:text-ink-night text-3xl font-extrabold">
        {assignment.title}
      </Text>
      <Card className="py-1">
        <View className="flex-row justify-between py-3 gap-4">
          <Text className="text-muted dark:text-muted-night">Дисциплина</Text>
          <Text className="text-ink dark:text-ink-night font-semibold flex-1 text-right">
            {assignment.courses?.title}
          </Text>
        </View>

        <View className="flex-row justify-between py-3 border-t border-line dark:border-line-night">
          <Text className="text-muted dark:text-muted-night">Срок</Text>
          <Text className="text-ink dark:text-ink-night font-semibold">
            {formatDue(assignment.due_at)}
          </Text>
        </View>

        <View className="flex-row justify-between py-3 border-t border-line dark:border-line-night">
          <Text className="text-muted dark:text-muted-night">Приём до</Text>
          <Text className="text-ink dark:text-ink-night font-semibold">
            {assignment.close_at
              ? formatDue(assignment.close_at)
              : "Только до срока"}
          </Text>
        </View>

        <View className="flex-row justify-between py-3 border-t border-line dark:border-line-night">
          <Text className="text-muted dark:text-muted-night">Штраф</Text>
          <Text className="text-ink dark:text-ink-night font-semibold">
            {assignment.late_penalty > 0
              ? `−${assignment.late_penalty} за день`
              : "Нет"}
          </Text>
        </View>

        {profile?.role === "teacher" && notOpenYet ? (
          <View className="flex-row justify-between py-3 border-t border-line dark:border-line-night">
            <Text className="text-muted dark:text-muted-night">Откроется</Text>
            <Text className="text-ink dark:text-ink-night font-semibold">
              {formatDue(assignment.available_from)}
            </Text>
          </View>
        ) : null}

        <View className="flex-row justify-between py-3 border-t border-line dark:border-line-night">
          <Text className="text-muted dark:text-muted-night">Макс. балл</Text>
          <Text className="text-ink dark:text-ink-night font-semibold">{assignment.max_score}</Text>
        </View>
      </Card>

      {profile?.role === "teacher" ? (
        <Button
          title="Изменить задание"
          variant="secondary"
          onPress={() =>
            router.push({ pathname: "/assignment/new", params: { id: String(assignment.id) } })
          }
        />
      ) : null}

      {assignment.description ? (
        <Card className="gap-2">
          <Text className="text-muted dark:text-muted-night font-semibold">Описание</Text>
          <Text className="text-ink dark:text-ink-night">{assignment.description}</Text>
        </Card>
      ) : null}

      {assignment.attachment_path ? (
        <Card className="gap-2">
          <Text className="text-muted dark:text-muted-night font-semibold">Материалы</Text>
          <FileRow
            name={assignment.attachment_name ?? "Файл"}
            onPress={() => openFile(assignment.attachment_path!)}
          />
        </Card>
      ) : null}

      {profile?.role === "student" ? (
        <StudentSubmission assignment={assignment} />
      ) : profile?.role === "teacher" ? (
        <SubmissionsList
          assignmentId={assignment.id}
          dueAt={assignment.due_at}
          maxScore={assignment.max_score}
        />
      ) : null}
    </Screen>
  );
}
