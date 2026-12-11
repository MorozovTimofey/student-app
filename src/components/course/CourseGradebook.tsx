import { Button } from "@/components/Button";
import { Card } from "@/components/Card";
import { EmptyState } from "@/components/EmptyState";
import { SkeletonList } from "@/components/Skeleton";
import { getCourseResults, saveCourseResults } from "@/lib/api/grades";
import { getErrorMessage } from "@/lib/errors";
import { finalScore, letterGrade } from "@/lib/gpa";
import { CourseResultRow } from "@/types";
import { useEffect, useState } from "react";
import { Text, TextInput, View } from "react-native";

type Field = "rk1" | "rk2" | "exam";
const FIELDS: [Field, string][] = [
  ["rk1", "РК1"],
  ["rk2", "РК2"],
  ["exam", "Экз."],
];

// Пока вводим — храним текст поля, а не число («8» на пути к «85»)
type Draft = Record<string, Record<Field, string>>;

const toText = (v: number | null) => (v === null ? "" : String(Math.round(v)));
const toNumber = (t: string) => (t.trim() === "" ? null : Number(t));

// Ведомость дисциплины для преподавателя: РК1, РК2, экзамен у каждого студента
export function CourseGradebook({ courseId }: { courseId: number }) {
  const [rows, setRows] = useState<CourseResultRow[] | null>(null);
  const [draft, setDraft] = useState<Draft>({});
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<{ text: string; ok: boolean } | null>(null);

  useEffect(() => {
    getCourseResults(courseId)
      .then((loaded) => {
        setRows(loaded);
        setDraft(
          Object.fromEntries(
            loaded.map((r) => [r.student_id, { rk1: toText(r.rk1), rk2: toText(r.rk2), exam: toText(r.exam) }]),
          ),
        );
      })
      .catch((e) => setMessage({ text: getErrorMessage(e), ok: false }));
  }, [courseId]);

  function change(studentId: string, field: Field, text: string) {
    const digits = text.replace(/\D/g, "").slice(0, 3);
    setDraft((d) => ({ ...d, [studentId]: { ...d[studentId], [field]: digits } }));
    setMessage(null);
  }

  async function save() {
    if (!rows) return;
    const payload = rows.map((r) => ({
      student_id: r.student_id,
      rk1: toNumber(draft[r.student_id].rk1),
      rk2: toNumber(draft[r.student_id].rk2),
      exam: toNumber(draft[r.student_id].exam),
    }));
    if (payload.some((p) => [p.rk1, p.rk2, p.exam].some((v) => v !== null && v > 100))) {
      setMessage({ text: "Оценка должна быть от 0 до 100", ok: false });
      return;
    }
    setBusy(true);
    try {
      await saveCourseResults(courseId, payload);
      setMessage({ text: "Ведомость сохранена", ok: true });
    } catch (e) {
      setMessage({ text: getErrorMessage(e), ok: false });
    } finally {
      setBusy(false);
    }
  }

  if (rows === null) return message ? <Text className="text-red-600">{message.text}</Text> : <SkeletonList />;
  if (rows.length === 0) return <EmptyState title="На дисциплину ещё никто не записан" />;

  return (
    <View className="gap-4">
      <Text className="text-muted dark:text-muted-night text-xs">
        Оценки от 0 до 100. Итог = 60 % среднего РК1 и РК2 + 40 % экзамена — считается сам.
      </Text>

      <Card className="py-1">
        {rows.map((row, index) => {
          const d = draft[row.student_id];
          const total = finalScore(toNumber(d.rk1), toNumber(d.rk2), toNumber(d.exam));
          const grade = letterGrade(total);
          return (
            <View
              key={row.student_id}
              className={`py-3 gap-2 ${index > 0 ? "border-t border-line dark:border-line-night" : ""}`}
            >
              <View className="flex-row justify-between gap-2">
                <Text className="text-ink dark:text-ink-night font-semibold flex-1" numberOfLines={1}>
                  {row.full_name}
                </Text>
                <Text className="text-muted dark:text-muted-night text-xs">{row.group_name}</Text>
              </View>
              <View className="flex-row gap-2 items-end">
                {FIELDS.map(([field, label]) => (
                  <View key={field} className="flex-1 gap-1">
                    <Text className="text-muted dark:text-muted-night text-[10px] font-semibold text-center">
                      {label}
                    </Text>
                    <TextInput
                      value={d[field]}
                      onChangeText={(t) => change(row.student_id, field, t)}
                      keyboardType="number-pad"
                      maxLength={3}
                      placeholder="—"
                      placeholderTextColor="#8C899E"
                      className="bg-bg dark:bg-bg-night rounded-xl py-2 text-center text-ink dark:text-ink-night font-bold"
                    />
                  </View>
                ))}
                <View className="flex-1 items-center py-2">
                  <Text className="text-ink dark:text-ink-night font-extrabold">
                    {total === null ? "—" : `${total} ${grade?.letter}`}
                  </Text>
                </View>
              </View>
            </View>
          );
        })}
      </Card>

      {message ? (
        <Text className={message.ok ? "text-green-600 text-center" : "text-red-600 text-center"}>{message.text}</Text>
      ) : null}
      <Button title="Сохранить ведомость" onPress={save} loading={busy} />
    </View>
  );
}
