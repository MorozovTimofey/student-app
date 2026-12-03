import { Card } from "@/components/Card";
import { FileRow } from "@/components/FileRow";
import { Pill } from "@/components/Pill";
import { openFile } from "@/lib/api/files";
import { getAssignmentSubmissions } from "@/lib/api/submissions";
import { getLateDays } from "@/lib/format";
import { SubmissionRow } from "@/types";
import { useCallback, useEffect, useState } from "react";
import { Text, View } from "react-native";

type SubmissionsListProps = {
  assignmentId: number;
  dueAt: string;
};

export function SubmissionsList({ assignmentId, dueAt }: SubmissionsListProps) {
  const [rows, setRows] = useState<SubmissionRow[]>([]);
  const submittedCount = rows.filter((row) => row.submitted_at).length;

  const load = useCallback(() => {
    getAssignmentSubmissions(assignmentId)
      .then(setRows)
      .catch((e) => console.log("Ошибка:", e.message));
  }, [assignmentId]);

  useEffect(() => {
    load();
  }, [load]);

  return (
    <View className="gap-3">
      <View className="flex-row justify-between items-center">
        <Text className="text-ink text-xl font-extrabold">Сданные работы</Text>
        <Text className="text-ink text-xl font-extrabold">
          {submittedCount} из {rows.length}
        </Text>
      </View>
      <Card className="py-1">
        {rows.map((row, index) => {
          const lateDays = row.submitted_at
            ? getLateDays(row.submitted_at, dueAt)
            : 0;

          const status = !row.submitted_at
            ? { label: "Не сдано", tone: "neutral" as const }
            : lateDays > 0
              ? { label: `Опоздание ${lateDays} дн.`, tone: "warning" as const }
              : { label: "Сдано", tone: "success" as const };

          return (
            <View
              key={row.student_id}
              className={`py-3 gap-2 ${index > 0 ? "border-t border-line" : ""}`}
            >
              <View className="flex-row justify-between items-center gap-2">
                <Text
                  className="text-ink font-semibold flex-1"
                  numberOfLines={1}
                >
                  {row.full_name}
                </Text>
                <Pill label={status.label} tone={status.tone} />
              </View>

              {row.comment ? (
                <Text className="text-muted" numberOfLines={3}>
                  {row.comment}
                </Text>
              ) : null}

              {row.file_path ? (
                <FileRow
                  name={row.file_name ?? "Файл"}
                  onPress={() => openFile(row.file_path!)}
                />
              ) : null}
            </View>
          );
        })}
      </Card>
    </View>
  );
}
