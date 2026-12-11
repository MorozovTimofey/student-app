import { Pressable, Text, View } from "react-native";

const HOURS = Array.from({ length: 14 }, (_, i) => i + 8); // 08–21
const MINUTES = [0, 5, 10, 15, 20, 25, 30, 35, 40, 45, 50, 55];

type TimePickerProps = {
  label: string;
  value: string; // "10:00"
  open: boolean; // эта панель сейчас раскрыта
  onToggle: () => void;
};

const pad = (n: number) => String(n).padStart(2, "0");

// Поле времени: нажал — под полями раскрылась панель часов и минут (TimePanel).
// Ничего печатать не нужно
export function TimePicker({ label, value, open, onToggle }: TimePickerProps) {
  return (
    <View className="flex-1 gap-2">
      <Text className="text-muted dark:text-muted-night font-semibold">{label}</Text>
      <Pressable
        onPress={onToggle}
        className={`bg-card dark:bg-card-night rounded-2xl py-4 items-center ${
          open ? "border border-primary dark:border-primary-night" : ""
        }`}
      >
        <Text className="text-ink dark:text-ink-night text-2xl font-extrabold">{value}</Text>
      </Pressable>
    </View>
  );
}

// Панель выбора часов и минут — под обоими полями, на всю ширину
export function TimePanel({ value, onChange }: { value: string; onChange: (v: string) => void }) {
  const [h, m] = value.split(":").map(Number);

  return (
    <View className="bg-card dark:bg-card-night rounded-2xl p-3 gap-3">
      <Text className="text-muted dark:text-muted-night text-xs font-semibold">Час</Text>
      <View className="flex-row flex-wrap gap-2">
        {HOURS.map((hour) => (
          <Pressable
            key={hour}
            onPress={() => onChange(`${pad(hour)}:${pad(m)}`)}
            className={`w-[13%] py-2 rounded-xl items-center ${
              hour === h ? "bg-primary dark:bg-primary-night" : "bg-bg dark:bg-bg-night"
            }`}
          >
            <Text className={hour === h ? "text-white font-bold" : "text-ink dark:text-ink-night"}>
              {pad(hour)}
            </Text>
          </Pressable>
        ))}
      </View>
      <Text className="text-muted dark:text-muted-night text-xs font-semibold">Минуты</Text>
      <View className="flex-row flex-wrap gap-2">
        {MINUTES.map((minute) => (
          <Pressable
            key={minute}
            onPress={() => onChange(`${pad(h)}:${pad(minute)}`)}
            className={`w-[13%] py-2 rounded-xl items-center ${
              minute === m ? "bg-primary dark:bg-primary-night" : "bg-bg dark:bg-bg-night"
            }`}
          >
            <Text className={minute === m ? "text-white font-bold" : "text-ink dark:text-ink-night"}>
              {pad(minute)}
            </Text>
          </Pressable>
        ))}
      </View>
    </View>
  );
}

// «10:00» + 45 минут → «10:45»
export function addMinutes(time: string, minutes: number) {
  const [h, m] = time.split(":").map(Number);
  const total = Math.min(h * 60 + m + minutes, 23 * 60 + 55);
  return `${pad(Math.floor(total / 60))}:${pad(total % 60)}`;
}
