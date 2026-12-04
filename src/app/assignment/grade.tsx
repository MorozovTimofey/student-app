import { Button } from "@/components/Button";
import { Card } from "@/components/Card";
import { FileRow } from "@/components/FileRow";
import { Pill } from "@/components/Pill";
import { Screen } from "@/components/Screen";
import { getAssignment } from "@/lib/api/assignments";
import { openFile } from "@/lib/api/files";
import {
  getAssignmentSubmissions,
  gradeSubmission,
} from "@/lib/api/submissions";
import { formatDue, getLateDays } from "@/lib/format";
import { AssignmentWithCourse, SubmissionRow } from "@/types";
import { Ionicons } from "@expo/vector-icons";
import { router, useLocalSearchParams } from "expo-router";
import { useEffect, useState } from "react";
import {
  ActivityIndicator,
  Pressable,
  Text,
  TextInput,
  View,
} from "react-native";

export default function GradeScreen() {
  const { assignmentId, studentId } = useLocalSearchParams<{
    assignmentId: string;
    studentId: string;
  }>();
  const [assignment, setAssignment] = useState<AssignmentWithCourse | null>(
    null,
  );
  const [row, setRow] = useState<SubmissionRow | null>(null);
  const [score, setScore] = useState("");
  const [feedback, setFeedback] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    const id = Number(assignmentId);
    Promise.all([getAssignment(id), getAssignmentSubmissions(id)])
      .then(([loadedAssignment, rows]) => {
        const found = rows.find((r) => r.student_id === studentId) ?? null;
        setAssignment(loadedAssignment);
        setRow(found);
        // Если уже оценено — подставляем прошлую оценку
        if (found?.score != null) setScore(String(found.score));
        if (found?.feedback) setFeedback(found.feedback);
      })
      .catch((e) => console.log("Ошибка:", e.message));
  }, [assignmentId, studentId]);

  if (!assignment || !row?.submitted_at) {
    return (
      <Screen>
        <ActivityIndicator />
      </Screen>
    );
  }

  // Предпросмотр итога — сервер посчитает так же и сохранит
  const lateDays = getLateDays(row.submitted_at, assignment.due_at);
  const penaltyPoints = lateDays * assignment.late_penalty;
  const scoreNumber = Number(score);
  const finalPreview = Math.max(scoreNumber - penaltyPoints, 0);

  async function handleSave() {
    if (score === "" || !Number.isInteger(scoreNumber)) {
      setError("Введите целый балл");
      return;
    }
    if (scoreNumber < 0 || scoreNumber > assignment!.max_score) {
      setError(`Балл должен быть от 0 до ${assignment!.max_score}`);
      return;
    }

    setError("");
    setBusy(true);
    try {
      await gradeSubmission(
        assignment!.id,
        row!.student_id,
        scoreNumber,
        feedback.trim(),
      );
      router.back();
    } catch (e) {
      setError(
        (e as { message?: string }).message ?? "Не удалось сохранить оценку",
      );
    } finally {
      setBusy(false);
    }
  }

  return (
    <Screen>
      <Pressable
        onPress={() => router.back()}
        className="w-11 h-11 rounded-2xl bg-white items-center justify-center self-start"
      >
        <Ionicons name="chevron-back" size={22} color="#15132B" />
      </Pressable>

      <View className="gap-1">
        <Text className="text-ink text-3xl font-extrabold">
          {row.full_name}
        </Text>
        <Text className="text-muted">{assignment.title}</Text>
      </View>

      <Card className="gap-3">
        <Pill
          label={lateDays > 0 ? `Опоздание ${lateDays} дн.` : "Вовремя"}
          tone={lateDays > 0 ? "warning" : "success"}
        />
        <Text className="text-muted">
          Отправлено {formatDue(row.submitted_at)}
        </Text>
        {row.comment ? <Text className="text-ink">{row.comment}</Text> : null}
        {row.file_path ? (
          <FileRow
            name={row.file_name ?? "Файл"}
            onPress={() => openFile(row.file_path!)}
          />
        ) : null}
      </Card>

      <Card className="gap-3">
        <Text className="text-muted font-semibold">
          Балл из {assignment.max_score}
        </Text>
        <TextInput
          value={score}
          onChangeText={(text) => {
            setScore(text);
            setError("");
          }}
          keyboardType="number-pad"
          maxLength={3}
          placeholder="0"
          placeholderTextColor="#8C899E"
          className="bg-bg rounded-2xl py-4 text-center text-3xl font-extrabold text-ink"
        />

        {penaltyPoints > 0 ? (
          <Text className="text-orange-700">
            Штраф за опоздание: −{penaltyPoints} ({lateDays} дн. ×{" "}
            {assignment.late_penalty})
          </Text>
        ) : null}

        <View className="flex-row justify-between items-center">
          <Text className="text-ink font-semibold">Итог</Text>
          <Text className="text-ink text-2xl font-extrabold">
            {score === "" ? "—" : finalPreview} / {assignment.max_score}
          </Text>
        </View>

        <TextInput
          value={feedback}
          onChangeText={setFeedback}
          placeholder="Комментарий для студента"
          placeholderTextColor="#8C899E"
          multiline
          textAlignVertical="top"
          className="bg-bg rounded-2xl px-4 py-4 text-ink min-h-[100px]"
        />
      </Card>

      {error ? <Text className="text-red-600">{error}</Text> : null}

      <Button title="Сохранить оценку" onPress={handleSave} loading={busy} />
    </Screen>
  );
}
