import { BackButton } from "@/components/BackButton";
import { Button } from "@/components/Button";
import { Card } from "@/components/Card";
import { Chip } from "@/components/Chip";
import { DateField } from "@/components/DateField";
import { Screen } from "@/components/Screen";
import { addMinutes, TimePanel, TimePicker } from "@/components/TimePicker";
import { createSchedule, getSemesters } from "@/lib/api/adminCourses";
import { getErrorMessage } from "@/lib/errors";
import { addDays, formatDayMonth, formatWeekday, plural } from "@/lib/format";
import { Semester } from "@/types";
import { router, useLocalSearchParams } from "expo-router";
import { useEffect, useState } from "react";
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
// Быстрый выбор: звонки университета
const SLOTS = [
  ["08:30", "09:50"],
  ["10:00", "11:20"],
  ["11:40", "13:00"],
  ["13:10", "14:30"],
  ["14:40", "16:00"],
  ["16:10", "17:30"],
];
// Длительность — подставляет конец пары от начала
const DURATIONS = [45, 50, 80, 90];
const LESSON_TYPES = ["Лекция", "Практика", "Лабораторная", "СРСП"];

// ISO-номер дня недели: пн = 1 … вс = 7
function isoDay(date: Date) {
  return ((date.getDay() + 6) % 7) + 1;
}

// «2027-01-10» → дата в часовом поясе телефона
function parseDate(value: string) {
  const [y, m, d] = value.split("-").map(Number);
  return new Date(y, m - 1, d);
}

// Сколько пар получится: каждый день периода с выбранным днём недели
function countLessons(from: Date, to: Date, weekdays: number[]) {
  let count = 0;
  for (let day = new Date(from); day <= to; day = addDays(day, 1)) {
    if (weekdays.includes(isoDay(day))) count++;
  }
  return count;
}

export default function NewLessonsScreen() {
  const { courseId, title } = useLocalSearchParams<{ courseId: string; title: string }>();

  const [semesters, setSemesters] = useState<Semester[]>([]);
  const [startDate, setStartDate] = useState<Date | null>(null);
  const [endDate, setEndDate] = useState<Date | null>(null);
  const [openPicker, setOpenPicker] = useState<"start" | "end" | "from" | "to" | null>(null);
  const [weekdays, setWeekdays] = useState<number[]>([]);
  const [startTime, setStartTime] = useState("08:30");
  const [endTime, setEndTime] = useState("09:50");
  const [lessonType, setLessonType] = useState(LESSON_TYPES[0]);
  const [format, setFormat] = useState<"offline" | "online">("offline");
  const [room, setRoom] = useState("");
  const [meetUrl, setMeetUrl] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    getSemesters()
      .then(setSemesters)
      .catch(() => setSemesters([]));
  }, []);

  // Семестр, в который попадает дата начала, — для кнопки «до конца семестра»
  const semester = startDate
    ? semesters.find((s) => parseDate(s.starts_on) <= startDate && startDate <= parseDate(s.ends_on))
    : undefined;

  function toggle(name: "start" | "end" | "from" | "to") {
    setOpenPicker(openPicker === name ? null : name);
  }

  // Выбрали дату начала — её день недели отмечается сам (если ещё ничего не выбрано)
  function pickStart(date: Date) {
    setStartDate(date);
    if (weekdays.length === 0) setWeekdays([isoDay(date)]);
    if (endDate && endDate < date) setEndDate(null);
  }

  function toggleDay(n: number) {
    setWeekdays((current) =>
      current.includes(n) ? current.filter((d) => d !== n) : [...current, n].sort(),
    );
  }

  // Поменяли начало — конец сдвигается, чтобы длительность пары сохранилась
  function changeStart(value: string) {
    const [sh, sm] = startTime.split(":").map(Number);
    const [eh, em] = endTime.split(":").map(Number);
    const duration = Math.max(eh * 60 + em - (sh * 60 + sm), 45);
    setStartTime(value);
    setEndTime(addMinutes(value, duration));
  }

  const timesValid = endTime > startTime;
  const total =
    startDate && endDate && weekdays.length > 0 ? countLessons(startDate, endDate, weekdays) : 0;
  const dayNames = WEEKDAYS.filter((d) => weekdays.includes(d.n)).map((d) => d.label).join(", ");

  async function handleCreate() {
    if (!startDate || !endDate) return setError("Выберите, с какого и по какое число");
    if (weekdays.length === 0) return setError("Выберите дни недели");
    if (!timesValid) return setError("Конец пары должен быть позже начала");

    setError("");
    setBusy(true);
    try {
      await createSchedule({
        courseId: Number(courseId),
        startDate,
        endDate,
        weekdays,
        startTime,
        endTime,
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

      {/* Период */}
      <DateField
        label="С какого числа"
        value={startDate}
        valueText={startDate ? `${formatWeekday(startDate)}, ${formatDayMonth(startDate)}` : null}
        placeholder="Выберите дату"
        open={openPicker === "from"}
        onToggle={() => toggle("from")}
        onChange={pickStart}
      />
      <DateField
        label="По какое число"
        value={endDate}
        valueText={endDate ? `${formatWeekday(endDate)}, ${formatDayMonth(endDate)}` : null}
        placeholder="Выберите дату"
        open={openPicker === "to"}
        onToggle={() => toggle("to")}
        onChange={setEndDate}
        minDate={startDate ?? undefined}
      />
      {startDate && semester ? (
        <View className="flex-row flex-wrap gap-2 -mt-2">
          <Chip
            label={`До конца семестра (${formatDayMonth(parseDate(semester.ends_on))})`}
            selected={!!endDate && endDate.getTime() === parseDate(semester.ends_on).getTime()}
            onPress={() => setEndDate(parseDate(semester.ends_on))}
          />
        </View>
      ) : null}

      {/* Дни недели */}
      <View className="gap-2">
        <Text className="text-muted dark:text-muted-night font-semibold">Дни недели</Text>
        <View className="flex-row flex-wrap gap-2">
          {WEEKDAYS.map((d) => (
            <Chip key={d.n} label={d.label} selected={weekdays.includes(d.n)} onPress={() => toggleDay(d.n)} />
          ))}
        </View>
      </View>

      {/* Время: нажать на поле — выбрать час и минуты */}
      <View className="gap-2">
        <View className="flex-row gap-3">
          <TimePicker label="Начало" value={startTime} open={openPicker === "start"} onToggle={() => toggle("start")} />
          <TimePicker label="Конец" value={endTime} open={openPicker === "end"} onToggle={() => toggle("end")} />
        </View>
        {openPicker === "start" ? <TimePanel value={startTime} onChange={changeStart} /> : null}
        {openPicker === "end" ? <TimePanel value={endTime} onChange={setEndTime} /> : null}

        <Text className="text-muted dark:text-muted-night text-xs mt-1">Длительность</Text>
        <View className="flex-row flex-wrap gap-2">
          {DURATIONS.map((min) => (
            <Chip
              key={min}
              label={`${min} мин`}
              selected={addMinutes(startTime, min) === endTime}
              onPress={() => setEndTime(addMinutes(startTime, min))}
            />
          ))}
        </View>
        <Text className="text-muted dark:text-muted-night text-xs mt-1">Или по звонкам</Text>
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
      {total > 0 && startDate && endDate ? (
        <Card className="gap-1 bg-primary-soft dark:bg-primary-soft-night">
          <Text className="text-primary-dark dark:text-primary-dark-night font-bold">
            {total} {plural(total, ["пара", "пары", "пар"])}, {startTime}–{endTime}
          </Text>
          <Text className="text-primary-dark dark:text-primary-dark-night">
            {dayNames} · с {formatDayMonth(startDate)} по {formatDayMonth(endDate)}
          </Text>
        </Card>
      ) : null}

      {error ? <Text className="text-red-600">{error}</Text> : null}

      <Button title="Создать пары" onPress={handleCreate} loading={busy} />
    </Screen>
  );
}
