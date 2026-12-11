import { Chip } from "@/components/Chip";
import { EmptyState } from "@/components/EmptyState";
import { ErrorState } from "@/components/ErrorState";
import { Icon } from "@/components/Icon";
import { LessonCard } from "@/components/LessonCard";
import { SkeletonList } from "@/components/Skeleton";
import { getErrorMessage } from "@/lib/errors";
import { addDays, formatDayMonth, formatWeekday, isSameDay, plural, startOfWeek } from "@/lib/format";
import { LessonWithCourse } from "@/types";
import { useFocusEffect } from "expo-router";
import { useCallback, useState } from "react";
import { Pressable, Text, View } from "react-native";

type Mode = "day" | "week" | "month";

const MONTHS = [
  "Январь", "Февраль", "Март", "Апрель", "Май", "Июнь",
  "Июль", "Август", "Сентябрь", "Октябрь", "Ноябрь", "Декабрь",
];
const WEEKDAY_NAMES = ["Пн", "Вт", "Ср", "Чт", "Пт", "Сб", "Вс"];

type ScheduleCalendarProps = {
  // Откуда брать пары за период [from, to): мои, группы — решает экран
  load: (from: Date, to: Date) => Promise<LessonWithCourse[]>;
  pressable?: boolean; // можно ли открыть пару
};

// Период, который нужно загрузить для режима
function rangeFor(mode: Mode, anchor: Date): [Date, Date] {
  if (mode === "month") {
    const first = new Date(anchor.getFullYear(), anchor.getMonth(), 1);
    const last = new Date(anchor.getFullYear(), anchor.getMonth() + 1, 0);
    return [startOfWeek(first), addDays(startOfWeek(last), 7)];
  }
  const monday = startOfWeek(anchor);
  return [monday, addDays(monday, 7)];
}

// Расписание: день, неделя или месяц
export function ScheduleCalendar({ load, pressable = true }: ScheduleCalendarProps) {
  const [mode, setMode] = useState<Mode>("day");
  const [selected, setSelected] = useState(() => new Date()); // выбранный день
  const [lessons, setLessons] = useState<LessonWithCourse[] | null>(null);
  const [error, setError] = useState("");

  const [from, to] = rangeFor(mode, selected);
  const fromKey = from.toDateString();

  const fetchLessons = useCallback(() => {
    setError("");
    setLessons(null);
    const [f, t] = rangeFor(mode, selected);
    load(f, t)
      .then(setLessons)
      .catch((e) => setError(getErrorMessage(e)));
    // перезагружаем только при смене периода, а не при каждом выборе дня внутри него
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [mode, fromKey, load]);

  useFocusEffect(
    useCallback(() => {
      fetchLessons();
    }, [fetchLessons]),
  );

  const dayLessons = (day: Date) =>
    (lessons ?? []).filter((l) => isSameDay(new Date(l.starts_at), day));

  // Шаг назад / вперёд: на день, неделю или месяц
  function shift(step: number) {
    if (mode === "month") {
      setSelected(new Date(selected.getFullYear(), selected.getMonth() + step, 1));
    } else {
      setSelected(addDays(selected, step * 7));
    }
  }

  const title =
    mode === "month"
      ? `${MONTHS[selected.getMonth()]} ${selected.getFullYear()}`
      : `${formatDayMonth(from)} – ${formatDayMonth(addDays(from, 6))}`;

  function renderLessons(list: LessonWithCourse[], showDate = false) {
    return list.map((lesson) => (
      <LessonCard key={lesson.id} lesson={lesson} showDate={showDate} pressable={pressable} />
    ));
  }

  // --- Режим «День»: полоска недели + пары выбранного дня
  function renderDay() {
    const days = [0, 1, 2, 3, 4, 5].map((i) => addDays(from, i));
    const list = dayLessons(selected);
    return (
      <>
        <View className="flex-row gap-2">
          {days.map((day) => {
            const isSel = isSameDay(day, selected);
            const has = dayLessons(day).length > 0;
            return (
              <Pressable
                key={day.toISOString()}
                onPress={() => setSelected(day)}
                className={`flex-1 rounded-2xl py-3 items-center ${isSel ? "bg-primary dark:bg-primary-night" : "bg-card dark:bg-card-night"}`}
              >
                <Text className={`text-xs ${isSel ? "text-white" : "text-muted dark:text-muted-night"}`}>
                  {formatWeekday(day)}
                </Text>
                <Text className={`text-lg font-extrabold ${isSel ? "text-white" : "text-ink dark:text-ink-night"}`}>
                  {day.getDate()}
                </Text>
                {has ? (
                  <View className={`w-1.5 h-1.5 rounded-full mt-1 ${isSel ? "bg-accent" : "bg-primary dark:bg-primary-night"}`} />
                ) : null}
              </Pressable>
            );
          })}
        </View>
        {list.length === 0 ? (
          <EmptyState title="Пар нет" text="В этот день занятий нет" />
        ) : (
          renderLessons(list)
        )}
      </>
    );
  }

  // --- Режим «Неделя»: все пары недели, по дням
  function renderWeek() {
    const days = [0, 1, 2, 3, 4, 5, 6].map((i) => addDays(from, i)).filter((d) => dayLessons(d).length > 0);
    if (days.length === 0) return <EmptyState title="На этой неделе пар нет" />;
    return days.map((day) => (
      <View key={day.toISOString()} className="gap-3">
        <Text className="text-ink dark:text-ink-night font-extrabold mt-1">
          {formatWeekday(day)}, {formatDayMonth(day)}
          <Text className="text-muted dark:text-muted-night font-normal">
            {"  "}
            {dayLessons(day).length} {plural(dayLessons(day).length, ["пара", "пары", "пар"])}
          </Text>
        </Text>
        {renderLessons(dayLessons(day))}
      </View>
    ));
  }

  // --- Режим «Месяц»: сетка с точками в цветах дисциплин + пары выбранного дня
  function renderMonth() {
    const cells = Array.from({ length: Math.round((to.getTime() - from.getTime()) / 86_400_000) }, (_, i) =>
      addDays(from, i),
    );
    const today = new Date();
    const list = dayLessons(selected);
    return (
      <>
        <View className="bg-card dark:bg-card-night rounded-2xl p-3">
          <View className="flex-row">
            {WEEKDAY_NAMES.map((name) => (
              <Text key={name} className="w-[14.28%] text-center text-muted dark:text-muted-night text-xs font-semibold mb-1">
                {name}
              </Text>
            ))}
          </View>
          <View className="flex-row flex-wrap">
            {cells.map((day) => {
              const inMonth = day.getMonth() === selected.getMonth();
              const isSel = isSameDay(day, selected);
              const colors = [...new Set(dayLessons(day).map((l) => l.courses?.color ?? "#4B3BF0"))].slice(0, 3);
              return (
                <Pressable
                  key={day.toISOString()}
                  onPress={() => setSelected(day)}
                  className="w-[14.28%] h-12 items-center justify-center"
                >
                  <View
                    className={`w-9 h-9 rounded-full items-center justify-center ${
                      isSel ? "bg-primary dark:bg-primary-night" : isSameDay(day, today) ? "border border-primary dark:border-primary-night" : ""
                    }`}
                  >
                    <Text
                      className={
                        isSel
                          ? "text-white font-bold"
                          : inMonth
                            ? "text-ink dark:text-ink-night"
                            : "text-line dark:text-line-night"
                      }
                    >
                      {day.getDate()}
                    </Text>
                  </View>
                  <View className="flex-row gap-0.5 h-1.5 mt-0.5">
                    {colors.map((c) => (
                      <View key={c} style={{ backgroundColor: c }} className="w-1.5 h-1.5 rounded-full" />
                    ))}
                  </View>
                </Pressable>
              );
            })}
          </View>
        </View>
        <Text className="text-ink dark:text-ink-night font-extrabold">
          {formatWeekday(selected)}, {formatDayMonth(selected)}
        </Text>
        {list.length === 0 ? (
          <Text className="text-muted dark:text-muted-night">Пар нет</Text>
        ) : (
          renderLessons(list)
        )}
      </>
    );
  }

  return (
    <View className="gap-4">
      {/* Режим */}
      <View className="flex-row gap-2">
        <Chip label="День" selected={mode === "day"} onPress={() => setMode("day")} />
        <Chip label="Неделя" selected={mode === "week"} onPress={() => setMode("week")} />
        <Chip label="Месяц" selected={mode === "month"} onPress={() => setMode("month")} />
      </View>

      {/* Период и стрелки */}
      <View className="flex-row items-center justify-between">
        <Pressable
          onPress={() => shift(-1)}
          className="w-11 h-11 rounded-2xl bg-card dark:bg-card-night items-center justify-center"
        >
          <Icon name="chevron-back" size={22} className="text-ink dark:text-ink-night" />
        </Pressable>
        <Pressable onPress={() => setSelected(new Date())} hitSlop={8} className="items-center">
          <Text className="text-ink dark:text-ink-night font-bold">{title}</Text>
          <Text className="text-primary dark:text-primary-night text-xs">Сегодня</Text>
        </Pressable>
        <Pressable
          onPress={() => shift(1)}
          className="w-11 h-11 rounded-2xl bg-card dark:bg-card-night items-center justify-center"
        >
          <Icon name="chevron-forward" size={22} className="text-ink dark:text-ink-night" />
        </Pressable>
      </View>

      {error ? (
        <ErrorState text={error} onRetry={fetchLessons} />
      ) : lessons === null ? (
        <SkeletonList count={2} />
      ) : mode === "day" ? (
        renderDay()
      ) : mode === "week" ? (
        renderWeek()
      ) : (
        renderMonth()
      )}
    </View>
  );
}
