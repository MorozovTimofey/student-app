import { Button } from "@/components/Button";
import { Chip } from "@/components/Chip";
import { FileRow } from "@/components/FileRow";
import { Screen } from "@/components/Screen";
import {
  createAssignment,
  setAssignmentAttachment,
} from "@/lib/api/assignments";
import { getTeacherCourses } from "@/lib/api/courses";
import {
  makeFilePath,
  PickedFile,
  pickFile,
  uploadFile,
} from "@/lib/api/files";
import { useAuth } from "@/lib/auth";
import { addDays, formatDue } from "@/lib/format";
import { Course } from "@/types";
import { Ionicons } from "@expo/vector-icons";
import { router } from "expo-router";
import { useEffect, useState } from "react";
import { Pressable, Text, TextInput, View } from "react-native";

// когда откроется
const OPEN_OPTIONS = [
  { label: "Сразу", days: 0 },
  { label: "Завтра", days: 1 },
  { label: "Через 3 дня", days: 3 },
];

const DUE_OPTIONS = [
  { label: "3 дня", days: 3 },
  { label: "Неделя", days: 7 },
  { label: "2 недели", days: 14 },
];

// сколько дней принимать после срока
const LATE_OPTIONS = [
  { label: "Нет", days: 0 },
  { label: "+3 дня", days: 3 },
  { label: "+5 дней", days: 5 },
];

// штраф за день
const PENALTY_OPTIONS = [1, 2, 5];

// дата открытия. 0 — прямо сейчас, иначе — начало того дня
function makeOpenDate(days: number) {
  if (days === 0) return new Date();
  const date = addDays(new Date(), days);
  date.setHours(0, 0, 0, 0);
  return date;
}

// Конец дня: 23:59
function endOfDay(date: Date) {
  const result = new Date(date);
  result.setHours(23, 59, 0, 0);
  return result;
}

export default function NewAssignmentScreen() {
  const { profile } = useAuth();
  const [courses, setCourses] = useState<Course[]>([]);
  const [courseId, setCourseId] = useState<number | null>(null);
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [openDays, setOpenDays] = useState(0); // НОВОЕ
  const [dueDays, setDueDays] = useState(7);
  const [lateDays, setLateDays] = useState(0); // НОВОЕ
  const [penalty, setPenalty] = useState(2); // НОВОЕ
  const [file, setFile] = useState<PickedFile | null>(null); // НОВОЕ
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (!profile) return;
    getTeacherCourses(profile.id)
      .then(setCourses)
      .catch((e) => console.log("Ошибка:", e.message));
  }, [profile?.id]);

  // Все даты вычисляются из выбранных чипов — отдельных состояний нет
  const openDate = makeOpenDate(openDays);
  const dueDate = endOfDay(addDays(openDate, dueDays)); // срок — от даты открытия
  const closeDate = lateDays > 0 ? addDays(dueDate, lateDays) : null;

  async function handlePickFile() {
    const picked = await pickFile();
    if (picked) setFile(picked);
  }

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
      // 1. Создаём задание и получаем его id
      const id = await createAssignment({
        course_id: courseId,
        title: title.trim(),
        description: description.trim(),
        available_from: openDate.toISOString(),
        due_at: dueDate.toISOString(),
        close_at: closeDate ? closeDate.toISOString() : null,
        late_penalty: closeDate ? penalty : 0,
      });

      // 2. Если есть файл — загружаем в папку задания и запоминаем путь
      if (file) {
        const path = makeFilePath(`assignments/${id}`, file.name);
        await uploadFile(path, file);
        await setAssignmentAttachment(id, path, file.name);
      }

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

      {/* файл к заданию */}
      <View className="gap-2">
        <Text className="text-muted font-semibold">Файл к заданию</Text>
        {file ? (
          <FileRow name={file.name} onRemove={() => setFile(null)} />
        ) : (
          <Button
            title="Прикрепить файл"
            variant="secondary"
            onPress={handlePickFile}
          />
        )}
      </View>

      {/* открытие */}
      <View className="gap-2">
        <Text className="text-muted font-semibold">Откроется</Text>
        <View className="flex-row flex-wrap gap-2">
          {OPEN_OPTIONS.map((option) => (
            <Chip
              key={option.days}
              label={option.label}
              selected={option.days === openDays}
              onPress={() => setOpenDays(option.days)}
            />
          ))}
        </View>
      </View>

      <View className="gap-2">
        <Text className="text-muted font-semibold">
          Срок сдачи после открытия
        </Text>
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
      </View>

      {/* приём с опозданием */}
      <View className="gap-2">
        <Text className="text-muted font-semibold">Принимать после срока</Text>
        <View className="flex-row flex-wrap gap-2">
          {LATE_OPTIONS.map((option) => (
            <Chip
              key={option.days}
              label={option.label}
              selected={option.days === lateDays}
              onPress={() => setLateDays(option.days)}
            />
          ))}
        </View>
      </View>

      {/* штраф — только если опоздания принимаются */}
      {closeDate ? (
        <View className="gap-2">
          <Text className="text-muted font-semibold">
            Штраф за день опоздания
          </Text>
          <View className="flex-row flex-wrap gap-2">
            {PENALTY_OPTIONS.map((value) => (
              <Chip
                key={value}
                label={`−${value}`}
                selected={value === penalty}
                onPress={() => setPenalty(value)}
              />
            ))}
          </View>
        </View>
      ) : null}

      {/* итог по датам */}
      <View className="bg-primary-soft rounded-2xl p-4 gap-1">
        <Text className="text-primary-dark">
          Откроется:{" "}
          {openDays === 0 ? "сразу" : formatDue(openDate.toISOString())}
        </Text>
        <Text className="text-primary-dark font-bold">
          Срок: {formatDue(dueDate.toISOString())}
        </Text>
        <Text className="text-primary-dark">
          {closeDate
            ? `Приём до ${formatDue(closeDate.toISOString())}, −${penalty} за день`
            : "После срока не принимается"}
        </Text>
      </View>

      {error ? <Text className="text-red-600">{error}</Text> : null}

      <Button title="Создать задание" onPress={handleSave} loading={busy} />
    </Screen>
  );
}
