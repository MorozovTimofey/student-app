import { Card } from "@/components/Card";
import { FileRow } from "@/components/FileRow";
import { Pill } from "@/components/Pill";
import { Screen } from "@/components/Screen";
import { StudentSubmission } from "@/components/StudentSubmission";
import { SubmissionsList } from "@/components/SubmissionsList";
import { getAssignment } from "@/lib/api/assignments";
import { openFile } from "@/lib/api/files";
import { useAuth } from "@/lib/auth";
import { formatDue, getDueStatus } from "@/lib/format";
import { AssignmentWithCourse } from "@/types";
import { Ionicons } from "@expo/vector-icons";
import { router, useLocalSearchParams } from "expo-router";
import { useEffect, useState } from "react";
import { ActivityIndicator, Pressable, Text, View } from "react-native";

export default function AssignmentScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { profile } = useAuth();
  const [assignment, setAssignment] = useState<AssignmentWithCourse | null>(
    null,
  );

  useEffect(() => {
    getAssignment(Number(id))
      .then(setAssignment)
      .catch((e) => console.log("Ошибка:", e.message));
  }, [id]);

  if (!assignment) {
    return (
      <Screen>
        <ActivityIndicator />
      </Screen>
    );
  }

  const status = getDueStatus(assignment.due_at);
  const notOpenYet = new Date(assignment.available_from).getTime() > Date.now();
  return (
    <Screen>
      <Pressable
        onPress={() => router.back()}
        className="w-11 h-11 rounded-2xl bg-white items-center justify-center self-start"
      >
        <Ionicons name="chevron-back" size={22} color="#15132B" />
      </Pressable>

      <Pill label={status.label} tone={status.tone} />
      <Text className="text-ink text-3xl font-extrabold">
        {assignment.title}
      </Text>
      <Card className="py-1">
        <View className="flex-row justify-between py-3 gap-4">
          <Text className="text-muted">Дисциплина</Text>
          <Text className="text-ink font-semibold flex-1 text-right">
            {assignment.courses?.title}
          </Text>
        </View>

        <View className="flex-row justify-between py-3 border-t border-line">
          <Text className="text-muted">Срок</Text>
          <Text className="text-ink font-semibold">
            {formatDue(assignment.due_at)}
          </Text>
        </View>

        <View className="flex-row justify-between py-3 border-t border-line">
          <Text className="text-muted">Приём до</Text>
          <Text className="text-ink font-semibold">
            {assignment.close_at
              ? formatDue(assignment.close_at)
              : "Только до срока"}
          </Text>
        </View>

        <View className="flex-row justify-between py-3 border-t border-line">
          <Text className="text-muted">Штраф</Text>
          <Text className="text-ink font-semibold">
            {assignment.late_penalty > 0
              ? `−${assignment.late_penalty} за день`
              : "Нет"}
          </Text>
        </View>

        {profile?.role === "teacher" && notOpenYet ? (
          <View className="flex-row justify-between py-3 border-t border-line">
            <Text className="text-muted">Откроется</Text>
            <Text className="text-ink font-semibold">
              {formatDue(assignment.available_from)}
            </Text>
          </View>
        ) : null}

        <View className="flex-row justify-between py-3 border-t border-line">
          <Text className="text-muted">Макс. балл</Text>
          <Text className="text-ink font-semibold">{assignment.max_score}</Text>
        </View>
      </Card>

      {assignment.description ? (
        <Card className="gap-2">
          <Text className="text-muted font-semibold">Описание</Text>
          <Text className="text-ink">{assignment.description}</Text>
        </Card>
      ) : null}

      {assignment.attachment_path ? (
        <Card className="gap-2">
          <Text className="text-muted font-semibold">Материалы</Text>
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
