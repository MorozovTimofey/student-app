import { Icon } from "@/components/Icon";
import { isSameDay } from "@/lib/format";
import { useState } from "react";
import { Pressable, Text, View } from "react-native";

const MONTH_NAMES = [
  "Январь",
  "Февраль",
  "Март",
  "Апрель",
  "Май",
  "Июнь",
  "Июль",
  "Август",
  "Сентябрь",
  "Октябрь",
  "Ноябрь",
  "Декабрь",
];
const WEEKDAYS = ["Пн", "Вт", "Ср", "Чт", "Пт", "Сб", "Вс"];

type DatePickerProps = {
  value: Date | null;
  onChange: (date: Date) => void;
  minDate?: Date;
};

export function DatePicker({ value, onChange, minDate }: DatePickerProps) {
  // Какой месяц показываем: первое число месяца
  const [month, setMonth] = useState(() => {
    const base = value ?? new Date();
    return new Date(base.getFullYear(), base.getMonth(), 1);
  });

  const year = month.getFullYear();
  const monthIndex = month.getMonth();

  // С какой клетки начинается месяц: Пн = 0 … Вс = 6
  const offset = (new Date(year, monthIndex, 1).getDay() + 6) % 7;
  // Сколько дней в месяце: «нулевое» число следующего месяца = последнее число этого
  const daysInMonth = new Date(year, monthIndex + 1, 0).getDate();

  const cells: (number | null)[] = [
    ...Array(offset).fill(null),
    ...Array.from({ length: daysInMonth }, (_, i) => i + 1),
  ];

  // Минимальная дата без времени — сравниваем только дни
  const min = minDate
    ? new Date(minDate.getFullYear(), minDate.getMonth(), minDate.getDate())
    : null;
  const today = new Date();

  return (
    <View className="bg-card dark:bg-card-night rounded-2xl p-4 gap-3">
      <View className="flex-row items-center justify-between">
        <Pressable
          onPress={() => setMonth(new Date(year, monthIndex - 1, 1))}
          className="w-9 h-9 rounded-xl bg-bg dark:bg-bg-night items-center justify-center"
        >
          <Icon name="chevron-back" size={18} className="text-ink dark:text-ink-night" />
        </Pressable>
        <Text className="text-ink dark:text-ink-night font-bold">
          {MONTH_NAMES[monthIndex]} {year}
        </Text>
        <Pressable
          onPress={() => setMonth(new Date(year, monthIndex + 1, 1))}
          className="w-9 h-9 rounded-xl bg-bg dark:bg-bg-night items-center justify-center"
        >
          <Icon name="chevron-forward" size={18} className="text-ink dark:text-ink-night" />
        </Pressable>
      </View>

      <View className="flex-row">
        {WEEKDAYS.map((name) => (
          <Text
            key={name}
            className="w-[14.28%] text-center text-muted dark:text-muted-night text-xs font-semibold"
          >
            {name}
          </Text>
        ))}
      </View>

      <View className="flex-row flex-wrap">
        {cells.map((day, index) => {
          if (day === null) {
            return <View key={`empty-${index}`} className="w-[14.28%] h-10" />;
          }

          const date = new Date(year, monthIndex, day);
          const disabled = min !== null && date < min;
          const selected = value !== null && isSameDay(date, value);
          const isToday = isSameDay(date, today);

          return (
            <Pressable
              key={day}
              disabled={disabled}
              onPress={() => onChange(date)}
              className="w-[14.28%] h-10 items-center justify-center"
            >
              <View
                className={`w-9 h-9 rounded-full items-center justify-center ${
                  selected
                    ? "bg-primary dark:bg-primary-night"
                    : isToday
                      ? "border border-primary dark:border-primary-night"
                      : ""
                }`}
              >
                <Text
                  className={
                    selected
                      ? "text-white font-bold"
                      : disabled
                        ? "text-line dark:text-line-night"
                        : "text-ink dark:text-ink-night"
                  }
                >
                  {day}
                </Text>
              </View>
            </Pressable>
          );
        })}
      </View>
    </View>
  );
}
