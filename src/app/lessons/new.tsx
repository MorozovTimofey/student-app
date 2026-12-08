import { BackButton } from "@/components/BackButton";
import { Button } from "@/components/Button";
import { Card } from "@/components/Card";
import { Chip } from "@/components/Chip";
import { DateField } from "@/components/DateField";
import { Screen } from "@/components/Screen";
import { createLessons } from "@/lib/api/adminCourses";
import { getErrorMessage } from "@/lib/errors";
import { addDays, formatDayMonth, formatWeekday, plural } from "@/lib/format";
import { router, useLocalSearchParams } from "expo-router";
import { useState } from "react";
import { Text, TextInput, View } from "react-native";

// Начало пар по звонкам. Пара длится 80 минут
const SLOTS = ["08:30", "10:00", "11:40", "13:10", "14:40", "16:10", "17:40"];
const DURATION = 80;
const LESSON_TYPES = ["Лекция", "Практика", "Лабораторная", "СРСП"];
// 1 — разовая пара, 15 — весь семестр
const WEEK_OPTIONS = [1, 4, 8, 15];

// «08:30» + 80 минут → «09:50»
function addMinutes(time: string, minutes: number) {
  const [h, m] = time.split(":").map(Number);
  const total = h * 60 + m + minutes;
  return `${String(Math.floor(total / 60)).padStart(2, "0")}:${String(total % 60).padStart(2, "0")}`;
}

export default function NewLessonsScreen() {
  const { courseId, title } = useLocalSearchParams<{ courseId: string; title: string }>();

  const [date, setDate] = useState<Date | null>(null);
  const [calendarOpen, setCalendarOpen] = useState(false);
  const [slot, setSlot] = useState(SLOTS[0]);
  const [weeks, setWeeks] = useState(15);
  const [lessonType, setLessonType] = useState(LESSON_TYPES[0]);
  const [format, setFormat] = useState<"offline" | "online">("offline");
  const [room, setRoom] = useState("");
  const [meetUrl, setMeetUrl] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  const lastDate = date ? addDays(date, (weeks - 1) * 7) : null;

  async function handleCreate() {
    if (!date) {
      setError("Выберите дату первой пары");
      return;
    }
    // Дата из календаря + время из звонков, в часовом поясе телефона
    const [h, m] = slot.split(":").map(Number);
    const firstStart = new Date(date.getFullYear(), date.getMonth(), date.getDate(), h, m);

    setError("");
    setBusy(true);
    try {
      await createLessons({
        courseId: Number(courseId),
        firstStart,
        durationMinutes: DURATION,
        weeks,
        lessonType,
        format,
        room,
        meetUrl,
      });
      router.back();
    } catch (e) {
      setError(getErrorMessage(e));
    } finally {
      setBusy(false);
    }
  }

  return (
    <Screen>
      <BackButton />
      <Text className="text-ink text-3xl font-extrabold">Добавить пары</Text>
      <Text className="text-muted -mt-2">{title}</Text>

      <DateField
        label="Первая пара"
        value={date}
        valueText={date ? `${formatWeekday(date)}, ${formatDayMonth(date)}` : null}
        placeholder="Выберите дату"
        open={calendarOpen}
        onToggle={() => setCalendarOpen(!calendarOpen)}
        onChange={setDate}
        minDate={new Date()}
      />

      <View className="gap-2">
        <Text className="text-muted font-semibold">Время</Text>
        <View className="flex-row flex-wrap gap-2">
          {SLOTS.map((item) => (
            <Chip key={item} label={item} selected={item === slot} onPress={() => setSlot(item)} />
          ))}
        </View>
      </View>

      <View className="gap-2">
        <Text className="text-muted font-semibold">Повторять</Text>
        <View className="flex-row flex-wrap gap-2">
          {WEEK_OPTIONS.map((item) => (
            <Chip
              key={item}
              label={item === 1 ? "Один раз" : `${item} недель`}
              selected={item === weeks}
              onPress={() => setWeeks(item)}
            />
          ))}
        </View>
      </View>

      <View className="gap-2">
        <Text className="text-muted font-semibold">Тип занятия</Text>
        <View className="flex-row flex-wrap gap-2">
          {LESSON_TYPES.map((item) => (
            <Chip
              key={item}
              label={item}
              selected={item === lessonType}
              onPress={() => setLessonType(item)}
            />
          ))}
        </View>
      </View>

      <View className="gap-2">
        <Text className="text-muted font-semibold">Формат</Text>
        <View className="flex-row gap-2">
          <Chip label="Офлайн" selected={format === "offline"} onPress={() => setFormat("offline")} />
          <Chip label="Онлайн" selected={format === "online"} onPress={() => setFormat("online")} />
        </View>
      </View>

      {format === "offline" ? (
        <View className="gap-2">
          <Text className="text-muted font-semibold">Аудитория</Text>
          <TextInput
            value={room}
            onChangeText={setRoom}
            placeholder="Например: ауд. 210"
            placeholderTextColor="#8C899E"
            className="bg-white rounded-2xl px-4 py-4 text-ink"
          />
        </View>
      ) : (
        <View className="gap-2">
          <Text className="text-muted font-semibold">Ссылка на Google Meet</Text>
          <TextInput
            value={meetUrl}
            onChangeText={setMeetUrl}
            placeholder="https://meet.google.com/…"
            placeholderTextColor="#8C899E"
            autoCapitalize="none"
            keyboardType="url"
            className="bg-white rounded-2xl px-4 py-4 text-ink"
          />
        </View>
      )}

      {/* Что получится — до нажатия кнопки */}
      {date && lastDate ? (
        <Card className="gap-1 bg-primary-soft">
          <Text className="text-primary-dark font-bold">
            {weeks} {plural(weeks, ["пара", "пары", "пар"])}, {slot}–{addMinutes(slot, DURATION)}
          </Text>
          <Text className="text-primary-dark">
            {weeks === 1
              ? `${formatWeekday(date)}, ${formatDayMonth(date)}`
              : `Каждый ${formatWeekday(date)} с ${formatDayMonth(date)} по ${formatDayMonth(lastDate)}`}
          </Text>
        </Card>
      ) : null}

      {error ? <Text className="text-red-600">{error}</Text> : null}

      <Button title="Создать пары" onPress={handleCreate} loading={busy} />
    </Screen>
  );
}
