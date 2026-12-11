import { Button } from "@/components/Button";
import { Card } from "@/components/Card";
import { LessonCard } from "@/components/LessonCard";
import { startDirectChat } from "@/lib/api/chat";
import { getUpcomingCourseLessons, updateCourseDescription } from "@/lib/api/courses";
import { getErrorMessage } from "@/lib/errors";
import { CourseOverview, LessonWithCourse } from "@/types";
import { router } from "expo-router";
import { useEffect, useState } from "react";
import { Linking, Text, TextInput, View } from "react-native";

type Props = {
  course: CourseOverview;
  forTeacher: boolean;
  onChanged: () => void;
};

function Row({ label, value, first }: { label: string; value: string; first?: boolean }) {
  return (
    <View className={`flex-row justify-between py-3 gap-4 ${first ? "" : "border-t border-line dark:border-line-night"}`}>
      <Text className="text-muted dark:text-muted-night">{label}</Text>
      <Text className="text-ink dark:text-ink-night font-semibold flex-1 text-right">{value}</Text>
    </View>
  );
}

// «Главная» дисциплины: о курсе, преподаватель, ближайшие пары
export function CourseHome({ course, forTeacher, onChanged }: Props) {
  const [lessons, setLessons] = useState<LessonWithCourse[]>([]);
  const [editing, setEditing] = useState(false);
  const [description, setDescription] = useState(course.description);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    getUpcomingCourseLessons(course.id, 3)
      .then(setLessons)
      .catch(() => setLessons([]));
  }, [course.id]);

  async function saveDescription() {
    setBusy(true);
    try {
      await updateCourseDescription(course.id, description);
      setEditing(false);
      onChanged();
    } catch (e) {
      setError(getErrorMessage(e));
    } finally {
      setBusy(false);
    }
  }

  async function writeTeacher() {
    if (!course.teacher_id || !course.teacher_name) return;
    try {
      const id = await startDirectChat(course.teacher_id);
      router.push({
        pathname: "/chat/[id]",
        params: { id: String(id), title: course.teacher_name, kind: "direct" },
      });
    } catch (e) {
      setError(getErrorMessage(e));
    }
  }

  return (
    <View className="gap-4">
      {/* Описание курса */}
      {editing ? (
        <View className="gap-2">
          <TextInput
            value={description}
            onChangeText={setDescription}
            multiline
            textAlignVertical="top"
            placeholder="Цель курса, правила оценивания, литература"
            placeholderTextColor="#8C899E"
            className="bg-card dark:bg-card-night rounded-2xl px-4 py-4 text-ink dark:text-ink-night min-h-40"
          />
          <View className="flex-row gap-3">
            <View className="flex-1">
              <Button title="Сохранить" onPress={saveDescription} loading={busy} />
            </View>
            <View className="flex-1">
              <Button title="Отмена" variant="secondary" onPress={() => setEditing(false)} />
            </View>
          </View>
        </View>
      ) : (
        <Card className="gap-2">
          <Text className="text-muted dark:text-muted-night font-semibold">О курсе</Text>
          <Text className="text-ink dark:text-ink-night">
            {course.description || "Описание пока не добавлено"}
          </Text>
          {forTeacher ? (
            <Text
              onPress={() => setEditing(true)}
              className="text-primary dark:text-primary-night font-semibold mt-1"
            >
              Изменить описание
            </Text>
          ) : null}
        </Card>
      )}

      <Card className="py-1">
        <Row first label="Код" value={course.code ?? "—"} />
        {course.credits ? <Row label="Кредиты" value={String(course.credits)} /> : null}
        <Row label="Преподаватель" value={course.teacher_name ?? "не назначен"} />
        <Row label="Группы" value={course.groups ?? "—"} />
        <Row label="Студентов" value={String(course.students_count)} />
      </Card>

      {!forTeacher && course.teacher_id ? (
        <View className="flex-row gap-3">
          <View className="flex-1">
            <Button title="Написать в чат" onPress={writeTeacher} />
          </View>
          {course.teacher_email ? (
            <View className="flex-1">
              <Button
                title="На почту"
                variant="secondary"
                onPress={() => Linking.openURL(`mailto:${course.teacher_email}`)}
              />
            </View>
          ) : null}
        </View>
      ) : null}

      {error ? <Text className="text-red-600">{error}</Text> : null}

      {lessons.length > 0 ? (
        <>
          <Text className="text-ink dark:text-ink-night text-lg font-extrabold">Ближайшие пары</Text>
          {lessons.map((lesson) => (
            <LessonCard key={lesson.id} lesson={lesson} showDate />
          ))}
        </>
      ) : null}
    </View>
  );
}
