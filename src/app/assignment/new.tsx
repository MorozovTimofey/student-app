import { Button } from "@/components/Button";
import { Chip } from "@/components/Chip";
import { Screen } from "@/components/Screen";
import { createAssignment } from "@/lib/api/assignments";
import { getTeacherCourses } from "@/lib/api/courses";
import { useAuth } from "@/lib/auth";
import { addDays, formatDue } from "@/lib/format";
import { Course } from "@/types";
import { Ionicons } from "@expo/vector-icons";
import { router } from "expo-router";
import { useEffect, useState } from "react";
import { Pressable, Text, TextInput, View } from "react-native";

const DUE_OPTIONS = [
  { label: "3 дня", days: 3 },
  { label: "Неделя", days: 7 },
  { label: "2 недели", days: 14 },
];

// Срок: через N дней, в 23:59
function makeDueDate(days: number) {
  const date = addDays(new Date(), days);
  date.setHours(23, 59, 0, 0);
  return date;
}

export default function NewAssignmentScreen() {
  const { profile } = useAuth();
  const [courses, setCourses] = useState<Course[]>([]);
  const [courseId, setCourseId] = useState<number | null>(null);
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [dueDays, setDueDays] = useState(7);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (!profile) return;
    getTeacherCourses(profile.id)
      .then(setCourses)
      .catch((e) => console.log("Ошибка:", e.message));
  }, [profile?.id]);

  const dueDate = makeDueDate(dueDays);

  async function handleSave() {
    if (!courseId) {
      setError("Выберите дисциплину");
      return;
    }
    if (!title.trim()) {
      setError("Введите название задания");
      return;
    }

    setError("");
    setBusy(true);
    try {
      await createAssignment({
        course_id: courseId,
        title: title.trim(),
        description: description.trim(),
        due_at: dueDate.toISOString(),
      });
      router.back();
    } catch (e) {
      setError(
        (e as { message?: string }).message ?? "Не удалось создать задание",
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

      <Text className="text-ink text-3xl font-extrabold">Новое задание</Text>

      <View className="gap-2">
        <Text className="text-muted font-semibold">Дисциплина</Text>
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
      </View>

      <View className="gap-2">
        <Text className="text-muted font-semibold">Название</Text>
        <TextInput
          value={title}
          onChangeText={setTitle}
          placeholder="Например: ER-диаграмма"
          placeholderTextColor="#8C899E"
          className="bg-white rounded-2xl px-4 py-4 text-ink"
        />
      </View>

      <View className="gap-2">
        <Text className="text-muted font-semibold">Описание</Text>
        <TextInput
          value={description}
          onChangeText={setDescription}
          placeholder="Что нужно сделать"
          placeholderTextColor="#8C899E"
          multiline
          textAlignVertical="top"
          className="bg-white rounded-2xl px-4 py-4 text-ink min-h-[120px]"
        />
      </View>

      <View className="gap-2">
        <Text className="text-muted font-semibold">Срок сдачи</Text>
        <View className="flex-row flex-wrap gap-2">
          {DUE_OPTIONS.map((option) => (
            <Chip
              key={option.days}
              label={option.label}
              selected={option.days === dueDays}
              onPress={() => setDueDays(option.days)}
            />
          ))}
        </View>
        <Text className="text-ink">до {formatDue(dueDate.toISOString())}</Text>
      </View>

      {error ? <Text className="text-red-600">{error}</Text> : null}

      <Button title="Создать задание" onPress={handleSave} loading={busy} />
    </Screen>
  );
}
