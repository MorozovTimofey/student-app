import { Icon } from "@/components/Icon";
import { Button } from "@/components/Button";
import { Chip } from "@/components/Chip";
import { DateField } from "@/components/DateField";
import { FileRow } from "@/components/FileRow";
import { Screen } from "@/components/Screen";
import {
  createAssignment,
  getAssignment,
  setAssignmentAttachment,
  updateAssignment,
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
import { router, useLocalSearchParams } from "expo-router";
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

// Один экран на создание и изменение задания:
// /assignment/new — новое, /assignment/new?id=5 — изменить, ?courseId=3 — дисциплина выбрана заранее
export default function NewAssignmentScreen() {
  const params = useLocalSearchParams<{ id?: string; courseId?: string }>();
  const editId = params.id ? Number(params.id) : null;
  const { profile } = useAuth();
  const [courses, setCourses] = useState<Course[]>([]);
  const [courseId, setCourseId] = useState<number | null>(
    params.courseId ? Number(params.courseId) : null,
  );
  // При изменении: когда задание открылось на самом деле и какой файл уже прикреплён
  const [originalOpen, setOriginalOpen] = useState<Date | null>(null);
  const [existingFile, setExistingFile] = useState<string | null>(null);
  const [loaded, setLoaded] = useState(editId === null);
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

  // Режим изменения: заполняем форму данными задания
  useEffect(() => {
    if (editId === null) return;
    getAssignment(editId)
      .then((a) => {
        setCourseId(a.course_id);
        setTitle(a.title);
        setDescription(a.description);
        setOpenDay(new Date(a.available_from));
        setOriginalOpen(new Date(a.available_from));
        setDueDay(new Date(a.due_at));
        setCloseDay(a.close_at ? new Date(a.close_at) : null);
        if (a.late_penalty > 0) setPenalty(a.late_penalty);
        setExistingFile(a.attachment_name);
        setLoaded(true);
      })
      .catch((e) => setError(getErrorMessage(e)));
  }, [editId]);

  // Точные моменты — вычисляются из выбранных дней
  const opensToday = isSameDay(openDay, new Date());
  // Задание уже открыто и день открытия не меняли — оставляем исходное время
  const keepOriginalOpen =
    originalOpen !== null && originalOpen <= new Date() && isSameDay(openDay, originalOpen);
  const openDate = keepOriginalOpen
    ? originalOpen
    : opensToday
      ? new Date()
      : startOfDay(openDay);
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
      const fields = {
        course_id: courseId,
        title: title.trim(),
        description: description.trim(),
        available_from: openDate.toISOString(),
        due_at: dueDate.toISOString(),
        close_at: closeDate ? closeDate.toISOString() : null,
        late_penalty: closeDate ? penalty : 0,
      };
      let id = editId;
      if (id === null) {
        id = await createAssignment(fields);
      } else {
        await updateAssignment(id, fields);
      }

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
        className="w-11 h-11 rounded-2xl bg-card dark:bg-card-night items-center justify-center self-start"
      >
        <Icon name="chevron-back" size={22} className="text-ink dark:text-ink-night" />
      </Pressable>

      <Text className="text-ink dark:text-ink-night text-3xl font-extrabold">
        {editId === null ? "Новое задание" : "Изменить задание"}
      </Text>

      <View className="gap-2">
        <Text className="text-muted dark:text-muted-night font-semibold">Дисциплина</Text>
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
        <Text className="text-muted dark:text-muted-night font-semibold">Название</Text>
        <TextInput
          value={title}
          onChangeText={setTitle}
          placeholder="Например: ER-диаграмма"
          placeholderTextColor="#8C899E"
          className="bg-card dark:bg-card-night rounded-2xl px-4 py-4 text-ink dark:text-ink-night"
        />
      </View>

      <View className="gap-2">
        <Text className="text-muted dark:text-muted-night font-semibold">Описание</Text>
        <TextInput
          value={description}
          onChangeText={setDescription}
          placeholder="Что нужно сделать"
          placeholderTextColor="#8C899E"
          multiline
          textAlignVertical="top"
          className="bg-card dark:bg-card-night rounded-2xl px-4 py-4 text-ink dark:text-ink-night min-h-[120px]"
        />
      </View>

      <View className="gap-2">
        <Text className="text-muted dark:text-muted-night font-semibold">Файл к заданию</Text>
        {file ? (
          <FileRow name={file.name} onRemove={() => setFile(null)} />
        ) : existingFile ? (
          <View className="gap-2">
            <FileRow name={existingFile} />
            <Button title="Заменить файл" variant="secondary" onPress={handlePickFile} />
          </View>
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
        minDate={editId === null ? new Date() : undefined}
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
          <Text className="text-muted dark:text-muted-night font-semibold">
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

      <Button
        title={editId === null ? "Создать задание" : "Сохранить изменения"}
        onPress={handleSave}
        loading={busy}
        disabled={!loaded}
      />
    </Screen>
  );
}
