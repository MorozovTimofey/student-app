import { COURSE_COLORS, CourseMetaFields } from "@/components/CourseMetaFields";
import { BackButton } from "@/components/BackButton";
import { Button } from "@/components/Button";
import { PersonPicker } from "@/components/PersonPicker";
import { Screen } from "@/components/Screen";
import { createCourse, getTeachers } from "@/lib/api/adminCourses";
import { getErrorMessage } from "@/lib/errors";
import { Person } from "@/types";
import { router } from "expo-router";
import { useEffect, useState } from "react";
import { Text, TextInput, View } from "react-native";

export default function NewCourseScreen() {
  const [teachers, setTeachers] = useState<Person[]>([]);
  const [title, setTitle] = useState("");
  const [teacherId, setTeacherId] = useState<string | null>(null);
  const [code, setCode] = useState("");
  const [credits, setCredits] = useState<number | null>(5);
  const [semesterId, setSemesterId] = useState<number | null>(null);
  const [color, setColor] = useState(COURSE_COLORS[0]);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    getTeachers()
      .then(setTeachers)
      .catch((e) => setError(getErrorMessage(e)));
  }, []);

  async function handleCreate() {
    if (!title.trim()) {
      setError("Введите название дисциплины");
      return;
    }
    setError("");
    setBusy(true);
    try {
      const id = await createCourse(title.trim(), teacherId, {
        code: code.trim() || null,
        credits,
        color,
        semester_id: semesterId,
      });
      // Сразу открываем дисциплину: записать группы и составить расписание
      router.replace({ pathname: "/courses/[id]", params: { id: String(id) } });
    } catch (e) {
      setError(getErrorMessage(e));
    } finally {
      setBusy(false);
    }
  }

  return (
    <Screen>
      <BackButton />
      <Text className="text-ink dark:text-ink-night text-3xl font-extrabold">Новая дисциплина</Text>

      <View className="gap-2">
        <Text className="text-muted dark:text-muted-night font-semibold">Название</Text>
        <TextInput
          value={title}
          onChangeText={setTitle}
          placeholder="Например: Операционные системы"
          placeholderTextColor="#8C899E"
          className="bg-card dark:bg-card-night rounded-2xl px-4 py-4 text-ink dark:text-ink-night"
        />
      </View>

      <PersonPicker
        label="Преподаватель"
        people={teachers}
        value={teacherId}
        onChange={setTeacherId}
        emptyHint="Преподавателей пока нет — назначьте роль во вкладке «Пользователи»"
      />

      <CourseMetaFields
        code={code}
        onCode={setCode}
        credits={credits}
        onCredits={setCredits}
        color={color}
        onColor={setColor}
        semesterId={semesterId}
        onSemester={setSemesterId}
      />

      {error ? <Text className="text-red-600">{error}</Text> : null}

      <Button title="Создать дисциплину" onPress={handleCreate} loading={busy} />
    </Screen>
  );
}
