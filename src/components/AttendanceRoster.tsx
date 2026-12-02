import { Card } from "@/components/Card";
import { Pill } from "@/components/Pill";
import {
  getLessonRoster,
  markManually,
  unmarkAttendance,
} from "@/lib/api/attendance";
import { formatTime } from "@/lib/format";
import { supabase } from "@/lib/supabase";
import { RosterRow } from "@/types";
import { Ionicons } from "@expo/vector-icons";
import { useCallback, useEffect, useState } from "react";
import { Pressable, Text, View } from "react-native";

const METHOD_LABELS: Record<string, string> = {
  qr: "QR",
  code: "Код",
  manual: "Вручную",
};

type AttendanceRosterProps = {
  lessonId: number;
};

export function AttendanceRoster({ lessonId }: AttendanceRosterProps) {
  const [rows, setRows] = useState<RosterRow[]>([]);

  // Загрузить список заново
  const load = useCallback(() => {
    getLessonRoster(lessonId)
      .then(setRows)
      .catch((e) => console.log("Ошибка:", e.message));
  }, [lessonId]);

  useEffect(() => {
    load();

    // Подписка: сообщай о новых отметках на этой паре
    const channel = supabase
      .channel(`attendance-${lessonId}`)
      .on(
        "postgres_changes",
        {
          event: "INSERT",
          schema: "public",
          table: "attendance",
          filter: `lesson_id=eq.${lessonId}`,
        },
        () => load(),
      )
      .subscribe();

    // Ушли с экрана — отписываемся
    return () => {
      supabase.removeChannel(channel);
    };
  }, [lessonId, load]);

  async function handleManual(studentId: string) {
    try {
      await markManually(lessonId, studentId);
      load();
    } catch (e) {
      console.log("Ошибка:", (e as { message?: string }).message);
    }
  }

  async function handleUnmark(studentId: string) {
    try {
      await unmarkAttendance(lessonId, studentId);
      load();
    } catch (e) {
      console.log("Ошибка:", (e as { message?: string }).message);
    }
  }

  const markedCount = rows.filter((row) => row.marked_at).length;

  return (
    <View className="gap-3">
      <View className="flex-row justify-between items-center">
        <Text className="text-ink text-xl font-extrabold">Отметились</Text>
        <Text className="text-ink text-xl font-extrabold">
          {markedCount} из {rows.length}
        </Text>
      </View>

      <Card className="py-1">
        {rows.map((row, index) => (
          <View
            key={row.student_id}
            className={`flex-row items-center justify-between py-3 gap-3 ${
              index > 0 ? "border-t border-line" : ""
            }`}
          >
            <Text className="text-ink font-semibold flex-1" numberOfLines={1}>
              {row.full_name}
            </Text>

            {row.marked_at ? (
              <View className="flex-row items-center gap-2">
                <Pill
                  label={`${METHOD_LABELS[row.method ?? "manual"]} · ${formatTime(row.marked_at)}`}
                  tone="success"
                />
                <Pressable
                  onPress={() => handleUnmark(row.student_id)}
                  className="w-6 h-6 rounded-full bg-bg items-center justify-center"
                >
                  <Ionicons name="close" size={14} color="#5E5B72" />
                </Pressable>
              </View>
            ) : (
              <Pressable
                onPress={() => handleManual(row.student_id)}
                className="rounded-full px-3 py-1 bg-primary-soft"
              >
                <Text className="text-primary-dark text-xs font-bold">
                  Отметить
                </Text>
              </Pressable>
            )}
          </View>
        ))}
      </Card>
    </View>
  );
}
