import { BackButton } from "@/components/BackButton";
import { Button } from "@/components/Button";
import { Card } from "@/components/Card";
import { Chip } from "@/components/Chip";
import { DateField } from "@/components/DateField";
import { Screen } from "@/components/Screen";
import { isValidTime, TimeInput } from "@/components/TimeInput";
import { createSchedule } from "@/lib/api/adminCourses";
import { getErrorMessage } from "@/lib/errors";
import { addDays, formatDayMonth, formatWeekday, plural } from "@/lib/format";
import { router, useLocalSearchParams } from "expo-router";
import { useState } from "react";
import { Text, TextInput, View } from "react-native";

// Дни недели: номер по ISO (1 — понедельник)
const WEEKDAYS = [
  { n: 1, label: "Пн" },
  { n: 2, label: "Вт" },
  { n: 3, label: "Ср" },
  { n: 4, label: "Чт" },
  { n: 5, label: "Пт" },
  { n: 6, label: "Сб" },
];
// Быстрый выбор времени по звонкам университета
const SLOTS = [
  ["08:30", "09:50"],
  ["10:00", "11:20"],
  ["11:40", "13:00"],
  ["13:10", "14:30"],
  ["14:40", "16:00"],
  ["16:10", "17:30"],
];
const LESSON_TYPES = ["Лекция", "Практика", "Лабораторная", "СРСП"];
const WEEK_OPTIONS = [1, 4, 8, 15];

// ISO-номер дня недели даты: пн = 1 … вс = 7
function isoDay(date: Date) {
  return ((date.getDay() + 6) % 7) + 1;
}

// Сколько пар получится — та же логика, что на сервере
function countLessons(start: Date, weekdays: number[], weeks: number) {
  const monday = addDays(start, 1 - isoDay(start));
  let count = 0;
  for (let w = 0; w < weeks; w++) {
    for (const d of weekdays) {
      if (addDays(monday, w * 7 + d - 1) >= new Date(start.toDateString())) count++;
    }
  }
  return count;
}

export default function NewLessonsScreen() {
  const { courseId, title } = useLocalSearchParams<{ courseId: string; title: string }>();

  const [startDate, setStartDate] = useState<Date | null>(null);
  const [calendarOpen, setCalendarOpen] = useState(false);
  const [weekdays, setWeekdays] = useState<number[]>([]);
  const [startTime, setStartTime] = useState("08:30");
  const [endTime, setEndTime] = useState("09:50");
  const [weeks, setWeeks] = useState(15);
  const [lessonType, setLessonType] = useState(LESSON_TYPES[0]);
  const [format, setFormat] = useState<"offline" | "online">("offline");
  const [room, setRoom] = useState("");
  const [meetUrl, setMeetUrl] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  // Выбрали дату — её день недели отмечается сам (если ещё ничего не выбрано)
  function pickDate(date: Date) {
    setStartDate(date);
    if (weekdays.length === 0) setWeekdays([isoDay(date)]);
  }

  function toggleDay(n: number) {
    setWeekdays((current) =>
      current.includes(n) ? current.filter((d) => d !== n) : [...current, n].sort(),
    );
  }

  const timesValid = isValidTime(startTime) && isValidTime(endTime) && endTime > startTime;
  const total = startDate && weekdays.length > 0 ? countLessons(startDate, weekdays, weeks) : 0;
  const dayNames = WEEKDAYS.filter((d) => weekdays.includes(d.n)).map((d) => d.label).join(", ");

  async function handleCreate() {
    if (!startDate) return setError("Выберите дату начала");
    if (weekdays.length === 0) return setError("Выберите дни недели");
    if (!timesValid) return setError("Проверьте время: формат ЧЧ:ММ, конец позже начала");

    setError("");
    setBusy(true);
    try {
      await createSchedule({
        courseId: Number(courseId),
        startDate,
        weekdays,
        startTime,
        endTime,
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
      <Text className="text-ink dark:text-ink-night text-3xl font-extrabold">Добавить пары</Text>
      <Text className="text-muted dark:text-muted-night -mt-2">{title}</Text>

      <DateField
        label="Начиная с"
        value={startDate}
        valueText={startDate ? `${formatWeekday(startDate)}, ${formatDayMonth(startDate)}` : null}
        placeholder="Выберите дату"
        open={calendarOpen}
        onToggle={() => setCalendarOpen(!calendarOpen)}
        onChange={pickDate}
      />

      <View className="gap-2">
        <Text className="text-muted dark:text-muted-night font-semibold">Дни недели</Text>
        <View className="flex-row flex-wrap gap-2">
          {WEEKDAYS.map((d) => (
            <Chip key={d.n} label={d.label} selected={weekdays.includes(d.n)} onPress={() => toggleDay(d.n)} />
          ))}
        </View>
      </View>

      <View className="gap-2">
        <Text className="text-muted dark:text-muted-night font-semibold">Время</Text>
        <View className="flex-row gap-3">
          <TimeInput label="Начало" value={startTime} onChange={setStartTime} />
          <TimeInput label="Конец" value={endTime} onChange={setEndTime} />
        </View>
        <View className="flex-row flex-wrap gap-2">
          {SLOTS.map(([from, to]) => (
            <Chip
              key={from}
              label={`${from}–${to}`}
              selected={from === startTime && to === endTime}
              onPress={() => {
                setStartTime(from);
                setEndTime(to);
              }}
            />
          ))}
        </View>
      </View>

      <View className="gap-2">
        <Text className="text-muted dark:text-muted-night font-semibold">Сколько недель</Text>
        <View className="flex-row flex-wrap gap-2">
          {WEEK_OPTIONS.map((item) => (
            <Chip
              key={item}
              label={item === 1 ? "Одна неделя" : `${item} недель`}
              selected={item === weeks}
              onPress={() => setWeeks(item)}
            />
          ))}
        </View>
      </View>

      <View className="gap-2">
        <Text className="text-muted dark:text-muted-night font-semibold">Тип занятия</Text>
        <View className="flex-row flex-wrap gap-2">
          {LESSON_TYPES.map((item) => (
            <Chip key={item} label={item} selected={item === lessonType} onPress={() => setLessonType(item)} />
          ))}
        </View>
      </View>

      <View className="gap-2">
        <Text className="text-muted dark:text-muted-night font-semibold">Формат</Text>
        <View className="flex-row gap-2">
          <Chip label="Офлайн" selected={format === "offline"} onPress={() => setFormat("offline")} />
          <Chip label="Онлайн" selected={format === "online"} onPress={() => setFormat("online")} />
        </View>
      </View>

      {format === "offline" ? (
        <View className="gap-2">
          <Text className="text-muted dark:text-muted-night font-semibold">Аудитория</Text>
          <TextInput
            value={room}
            onChangeText={setRoom}
            placeholder="Например: ауд. 210"
            placeholderTextColor="#8C899E"
            className="bg-card dark:bg-card-night rounded-2xl px-4 py-4 text-ink dark:text-ink-night"
          />
        </View>
      ) : (
        <View className="gap-2">
          <Text className="text-muted dark:text-muted-night font-semibold">Ссылка на Google Meet</Text>
          <TextInput
            value={meetUrl}
            onChangeText={setMeetUrl}
            placeholder="https://meet.google.com/…"
            placeholderTextColor="#8C899E"
            autoCapitalize="none"
            keyboardType="url"
            className="bg-card dark:bg-card-night rounded-2xl px-4 py-4 text-ink dark:text-ink-night"
          />
        </View>
      )}

      {/* Что получится — до нажатия кнопки */}
      {total > 0 && startDate ? (
        <Card className="gap-1 bg-primary-soft dark:bg-primary-soft-night">
          <Text className="text-primary-dark dark:text-primary-dark-night font-bold">
            {total} {plural(total, ["пара", "пары", "пар"])}
            {timesValid ? `, ${startTime}–${endTime}` : ""}
          </Text>
          <Text className="text-primary-dark dark:text-primary-dark-night">
            {dayNames} · с {formatDayMonth(startDate)} по{" "}
            {formatDayMonth(addDays(startDate, weeks * 7 - 1))}
          </Text>
        </Card>
      ) : null}

      {error ? <Text className="text-red-600">{error}</Text> : null}

      <Button title="Создать пары" onPress={handleCreate} loading={busy} />
    </Screen>
  );
}
