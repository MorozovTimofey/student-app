import { Button } from "@/components/Button";
import { Card } from "@/components/Card";
import { FileRow } from "@/components/FileRow";
import { Pill } from "@/components/Pill";
import {
  makeFilePath,
  openFile,
  PickedFile,
  pickFile,
  uploadFile,
} from "@/lib/api/files";
import { getMySubmission, submitAssignment } from "@/lib/api/submissions";
import { useAuth } from "@/lib/auth";
import { formatDue, getLateDays } from "@/lib/format";
import { AssignmentWithCourse, Submission } from "@/types";
import { useCallback, useEffect, useState } from "react";
import { Text, TextInput } from "react-native";

type StudentSubmissionProps = {
  assignment: AssignmentWithCourse;
};

export function StudentSubmission({ assignment }: StudentSubmissionProps) {
  const { profile } = useAuth();
  // undefined — ещё грузится, null — не сдавал
  const [submission, setSubmission] = useState<Submission | null | undefined>(
    undefined,
  );
  const [editing, setEditing] = useState(false);
  const [comment, setComment] = useState("");
  const [file, setFile] = useState<PickedFile | null>(null);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  const load = useCallback(() => {
    getMySubmission(assignment.id)
      .then(setSubmission)
      .catch((e) => console.log("Ошибка:", e.message));
  }, [assignment.id]);

  useEffect(() => {
    load();
  }, [load]);

  const now = Date.now();
  const deadline = assignment.close_at ?? assignment.due_at;
  const closed = now > new Date(deadline).getTime();
  const late = now > new Date(assignment.due_at).getTime();

  async function handlePickFile() {
    const picked = await pickFile();
    if (picked) setFile(picked);
  }

  async function handleSubmit() {
    if (!comment.trim() && !file) {
      setError("Напишите ответ или прикрепите файл");
      return;
    }

    setError("");
    setBusy(true);
    try {
      let filePath: string | null = null;
      let fileName: string | null = null;

      if (file) {
        filePath = makeFilePath(
          `submissions/${assignment.id}/${profile!.id}`,
          file.name,
        );
        await uploadFile(filePath, file);
        fileName = file.name;
      }

      await submitAssignment(assignment.id, comment.trim(), filePath, fileName);
      setEditing(false);
      setFile(null);
      load();
    } catch (e) {
      setError(
        (e as { message?: string }).message ?? "Не удалось отправить работу",
      );
    } finally {
      setBusy(false);
    }
  }

  // Ещё грузится
  if (submission === undefined) return null;

  // Уже сдано — показываем
  if (submission && !editing) {
    const lateDays = getLateDays(submission.submitted_at, assignment.due_at);
    return (
      <Card className="gap-3">
        <Text className="text-ink text-lg font-bold">Работа сдана</Text>
        <Pill
          label={lateDays > 0 ? `Опоздание ${lateDays} дн.` : "Вовремя"}
          tone={lateDays > 0 ? "warning" : "success"}
        />
        <Text className="text-muted">
          Отправлено {formatDue(submission.submitted_at)}
        </Text>
        {submission.comment ? (
          <Text className="text-ink">{submission.comment}</Text>
        ) : null}
        {submission.file_path ? (
          <FileRow
            name={submission.file_name ?? "Файл"}
            onPress={() => openFile(submission.file_path!)}
          />
        ) : null}
        {!closed ? (
          <Button
            title="Сдать заново"
            variant="secondary"
            onPress={() => {
              setComment(submission.comment);
              setEditing(true);
            }}
          />
        ) : null}
      </Card>
    );
  }

  // Не сдано, но приём закрыт
  if (closed) {
    return (
      <Card>
        <Text className="text-muted text-center">Приём работ закрыт</Text>
      </Card>
    );
  }

  // Форма сдачи
  return (
    <Card className="gap-3">
      <Text className="text-ink text-lg font-bold">Ваш ответ</Text>

      {late && assignment.late_penalty > 0 ? (
        <Text className="text-orange-700">
          Срок прошёл: −{assignment.late_penalty} за каждый день опоздания
        </Text>
      ) : null}

      <TextInput
        value={comment}
        onChangeText={setComment}
        placeholder="Текст ответа или ссылка"
        placeholderTextColor="#8C899E"
        multiline
        textAlignVertical="top"
        className="bg-bg rounded-2xl px-4 py-4 text-ink min-h-[100px]"
      />

      {file ? (
        <FileRow name={file.name} onRemove={() => setFile(null)} />
      ) : (
        <Button
          title="Прикрепить файл"
          variant="secondary"
          onPress={handlePickFile}
        />
      )}

      {error ? <Text className="text-red-600">{error}</Text> : null}

      <Button title="Отправить" onPress={handleSubmit} loading={busy} />

      {editing ? (
        <Button
          title="Отмена"
          variant="secondary"
          onPress={() => setEditing(false)}
        />
      ) : null}
    </Card>
  );
}
