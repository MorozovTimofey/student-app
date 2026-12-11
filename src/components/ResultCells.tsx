import { Text, View } from "react-native";

type Props = {
  rk1: number | null;
  rk2: number | null;
  exam: number | null;
  total: number | null;
  letter: string | null;
};

const show = (v: number | null) => (v === null ? "—" : String(Math.round(v)));

// Строка ведомости: РК1 · РК2 · Экзамен · Итог (как столбцы в АСУ)
export function ResultCells({ rk1, rk2, exam, total, letter }: Props) {
  const cells: [string, string][] = [
    ["РК1", show(rk1)],
    ["РК2", show(rk2)],
    ["Экзамен", show(exam)],
  ];
  return (
    <View className="flex-row gap-2">
      {cells.map(([label, value]) => (
        <View key={label} className="flex-1 bg-bg dark:bg-bg-night rounded-xl py-2 items-center">
          <Text className="text-muted dark:text-muted-night text-[10px] font-semibold">{label}</Text>
          <Text className="text-ink dark:text-ink-night font-extrabold">{value}</Text>
        </View>
      ))}
      <View
        className={`flex-1 rounded-xl py-2 items-center ${
          total === null ? "bg-bg dark:bg-bg-night" : total >= 50 ? "bg-primary dark:bg-primary-night" : "bg-red-500"
        }`}
      >
        <Text className={`text-[10px] font-semibold ${total === null ? "text-muted dark:text-muted-night" : "text-white/80"}`}>
          Итог
        </Text>
        <Text className={`font-extrabold ${total === null ? "text-ink dark:text-ink-night" : "text-white"}`}>
          {total === null ? "—" : `${total} ${letter ?? ""}`}
        </Text>
      </View>
    </View>
  );
}
