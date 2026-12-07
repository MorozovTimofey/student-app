import { Button } from "@/components/Button";
import { Chip } from "@/components/Chip";
import { DateField } from "@/components/DateField";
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
import { getErrorMessage } from "@/lib/errors";
import { addDays, formatDue, isSameDay } from "@/lib/format";
import { Course } from "@/types";
import { Ionicons } from "@expo/vector-icons";
import { router } from "expo-router";
import { useEffect, useState } from "react";
import { Pressable, Text, TextInput, View } from "react-native";

const PENALTY_OPTIONS = [1, 2, 5];

type PickerName = "open" | "due" | "close";

// Начало дня: 00:00
function startOfDay(date: Date) {
  const result = new Date(date);
  result.setHours(0, 0, 0, 0);
  return result;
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
  const [file, setFile] = useState<PickedFile | null>(null);

  // Выбранные ДНИ (без времени) — время добавим при вычислении
  const [openDay, setOpenDay] = useState(() => new Date());
  const [dueDay, setDueDay] = useState(() => addDays(new Date(), 7));
  const [closeDay, setCloseDay] = useState<Date | null>(null);
  const [penalty, setPenalty] = useState(2);

  // Какой календарь сейчас открыт (только один)
  const [activePicker, setActivePicker] = useState<PickerName | null>(null);

  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (!profile) return;
    getTeacherCourses(profile.id)
      .then(setCourses)
      .catch((e) => setError(getErrorMessage(e)));
  }, [profile?.id]);

  // Точные моменты — вычисляются из выбранных дней
  const opensToday = isSameDay(openDay, new Date());
  const openDate = opensToday ? new Date() : startOfDay(openDay);
  const dueDate = endOfDay(dueDay);
  const closeDate = closeDay ? endOfDay(closeDay) : null;

  // Открыть нужный календарь или закрыть, если он уже открыт
  function togglePicker(name: PickerName) {
    setActivePicker(activePicker === name ? null : name);
  }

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
    if (dueDate <= openDate) {
      setError("Срок сдачи должен быть позже открытия");
      return;
    }
    if (closeDate && closeDate <= dueDate) {
      setError("Приём должен закрываться позже срока сдачи");
      return;
    }

    setError("");
    setBusy(true);
    try {
      const id = await createAssignment({
        course_id: courseId,
        title: title.trim(),
        description: description.trim(),
        available_from: openDate.toISOString(),
        due_at: dueDate.toISOString(),
        close_at: closeDate ? closeDate.toISOString() : null,
        late_penalty: closeDate ? penalty : 0,
      });

      if (file) {
        const path = makeFilePath(`assignments/${id}`, file.name);
        await uploadFile(path, file);
        await setAssignmentAttachment(id, path, file.name);
      }

      router.back();
    } catch (e) {
      setError(getErrorMessage(e));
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

      <DateField
        label="Откроется"
        value={openDay}
        valueText={
          opensToday ? "Сегодня, сразу" : formatDue(openDate.toISOString())
        }
        placeholder="Выберите дату"
        open={activePicker === "open"}
        onToggle={() => togglePicker("open")}
        onChange={setOpenDay}
        minDate={new Date()}
      />

      <DateField
        label="Срок сдачи"
        value={dueDay}
        valueText={formatDue(dueDate.toISOString())}
        placeholder="Выберите дату"
        open={activePicker === "due"}
        onToggle={() => togglePicker("due")}
        onChange={setDueDay}
        minDate={openDay}
      />

      <DateField
        label="Приём после срока"
        value={closeDay}
        valueText={
          closeDate ? `до ${formatDue(closeDate.toISOString())}` : null
        }
        placeholder="Не принимать"
        open={activePicker === "close"}
        onToggle={() => togglePicker("close")}
        onChange={setCloseDay}
        minDate={addDays(dueDay, 1)}
        onClear={() => setCloseDay(null)}
      />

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

      {error ? <Text className="text-red-600">{error}</Text> : null}

      <Button title="Создать задание" onPress={handleSave} loading={busy} />
    </Screen>
  );
}
