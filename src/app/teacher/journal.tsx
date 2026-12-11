import { SkeletonList } from "@/components/Skeleton";
import { Icon } from "@/components/Icon";
import { Button } from "@/components/Button";
import { Card } from "@/components/Card";
import { Chip } from "@/components/Chip";
import { EmptyState } from "@/components/EmptyState";
import { ErrorState } from "@/components/ErrorState";
import { Screen } from "@/components/Screen";
import { getCourseJournal, getTeacherCourses } from "@/lib/api/courses";
import { useAuth } from "@/lib/auth";
import { getErrorMessage } from "@/lib/errors";
import { formatShortDate } from "@/lib/format";
import { Course, JournalRow } from "@/types";
import { File, Paths } from "expo-file-system";
import { useFocusEffect } from "expo-router";
import * as Sharing from "expo-sharing";
import { useCallback, useEffect, useState } from "react";
import { Platform, ScrollView, Text, View } from "react-native";

export default function TeacherJournal() {
  const { profile } = useAuth();
  const [courses, setCourses] = useState<Course[]>([]);
  const [courseId, setCourseId] = useState<number | null>(null);
  const [rows, setRows] = useState<JournalRow[] | null>(null);
  const [error, setError] = useState("");
  const [exportError, setExportError] = useState(""); // ошибка выгрузки отдельно

  // дисциплины — один раз при открытии; первая выбрана сразу
  const loadCourses = useCallback(() => {
    if (!profile) return;
    setError("");
    getTeacherCourses(profile.id)
      .then((loaded) => {
        setCourses(loaded);
        if (loaded.length > 0) setCourseId(loaded[0].id);
      })
      .catch((e) => setError(getErrorMessage(e)));
  }, [profile?.id]);

  useEffect(() => {
    loadCourses();
  }, [loadCourses]);

  // журнал — при смене дисциплины и при каждом возврате на вкладку
  const loadJournal = useCallback(() => {
    if (!courseId) return;
    setError("");
    setRows(null);
    getCourseJournal(courseId)
      .then(setRows)
      .catch((e) => setError(getErrorMessage(e)));
  }, [courseId]);

  useFocusEffect(
    useCallback(() => {
      loadJournal();
    }, [loadJournal]),
  );

  // Длинный список → таблица
  const lessons = Array.from(
    new Map((rows ?? []).map((r) => [r.lesson_id, r.starts_at])),
  );
  const students = Array.from(
    new Map((rows ?? []).map((r) => [r.student_id, r.full_name])),
  );
  const marked = new Set(
    (rows ?? []).filter((r) => r.marked).map((r) => `${r.student_id}:${r.lesson_id}`),
  );

  function studentPercent(studentId: string) {
    if (lessons.length === 0) return 0;
    const count = lessons.filter(([lessonId]) =>
      marked.has(`${studentId}:${lessonId}`),
    ).length;
    return Math.round((count / lessons.length) * 100);
  }

  function buildCsv() {
    const header = [
      "Студент",
      ...lessons.map(([, startsAt]) => formatShortDate(startsAt)),
      "Посещаемость, %",
    ];
    const lines = students.map(([studentId, fullName]) => [
      fullName,
      ...lessons.map(([lessonId]) =>
        marked.has(`${studentId}:${lessonId}`) ? "+" : "-",
      ),
      String(studentPercent(studentId)),
    ]);
    return (
      "\uFEFF" + [header, ...lines].map((line) => line.join(";")).join("\n")
    );
  }

  async function handleExport() {
    setExportError(""); // убираем прошлую ошибку
    const csv = buildCsv();
    const fileName = `journal-${Date.now()}.csv`;

    if (Platform.OS === "web") {
      // Браузер: скачать файл
      const blob = new Blob([csv], { type: "text/csv;charset=utf-8" });
      const url = URL.createObjectURL(blob);
      const link = document.createElement("a");
      link.href = url;
      link.download = fileName;
      link.click();
      URL.revokeObjectURL(url);
      return;
    }

    // Телефон: записать файл и открыть «Поделиться»
    try {
      const file = new File(Paths.cache, fileName);
      file.create();
      file.write(csv);
      await Sharing.shareAsync(file.uri, { mimeType: "text/csv" });
    } catch (e) {
      setExportError(getErrorMessage(e)); // показываем, а не теряем
    }
  }

  return (
    <Screen>
      <Text className="text-ink dark:text-ink-night text-3xl font-extrabold">Журнал</Text>

      <View className="flex-row flex-wrap gap-2">
        {courses.map((course) => (
          <Chip
            key={course.id}
            label={course.title}
            selected={course.id === courseId}
            onPress={() => setCourseId(course.id)}
          />
        ))}
      </View>

      {/* ошибка проверяется первой */}
      {error ? (
        <ErrorState
          text={error}
          onRetry={courses.length === 0 ? loadCourses : loadJournal}
        />
      ) : rows === null ? (
        <SkeletonList count={2} />
      ) : rows.length === 0 ? (
        <EmptyState
          title="Проведённых пар пока нет"
          text="Журнал заполнится после первой пары"
        />
      ) : (
        <>
          <Card className="py-2">
            <ScrollView horizontal showsHorizontalScrollIndicator={false}>
              <View>
                {/* Шапка: даты пар */}
                <View className="flex-row border-b border-line dark:border-line-night pb-2">
                  <Text className="w-40 text-muted dark:text-muted-night text-xs font-semibold">
                    Студент
                  </Text>
                  {lessons.map(([lessonId, startsAt]) => (
                    <Text
                      key={lessonId}
                      className="w-14 text-muted dark:text-muted-night text-xs font-semibold text-center"
                    >
                      {formatShortDate(startsAt)}
                    </Text>
                  ))}
                  <Text className="w-14 text-muted dark:text-muted-night text-xs font-semibold text-center">
                    %
                  </Text>
                </View>

                {/* Строки студентов */}
                {students.map(([studentId, fullName]) => (
                  <View
                    key={studentId}
                    className="flex-row items-center py-3 border-b border-line dark:border-line-night"
                  >
                    <Text
                      className="w-40 text-ink dark:text-ink-night font-semibold"
                      numberOfLines={1}
                    >
                      {fullName}
                    </Text>
                    {lessons.map(([lessonId]) => (
                      <View key={lessonId} className="w-14 items-center">
                        {marked.has(`${studentId}:${lessonId}`) ? (
                          <Icon
                            name="checkmark-circle"
                            size={20}
                            className="text-green-600"
                          />
                        ) : (
                          <Text className="text-muted dark:text-muted-night">—</Text>
                        )}
                      </View>
                    ))}
                    <Text className="w-14 text-ink dark:text-ink-night font-bold text-center">
                      {studentPercent(studentId)}
                    </Text>
                  </View>
                ))}
              </View>
            </ScrollView>
          </Card>

          <Button
            title="Выгрузить в CSV"
            variant="secondary"
            onPress={handleExport}
          />

          {/* ошибка выгрузки — под кнопкой, таблица остаётся */}
          {exportError ? (
            <Text className="text-red-600">{exportError}</Text>
          ) : null}
        </>
      )}
    </Screen>
  );
}
