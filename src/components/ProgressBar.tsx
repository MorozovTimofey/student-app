import { View } from "react-native";

type ProgressBarProps = {
  percent: number;
  warning?: boolean; // оранжевая полоса — ниже нормы
};

// Тонкая полоса прогресса: посещаемость, средний балл
export function ProgressBar({ percent, warning = false }: ProgressBarProps) {
  const width = Math.max(0, Math.min(100, percent));
  return (
    <View className="h-2 rounded-full bg-line dark:bg-line-night overflow-hidden">
      <View
        className={`h-2 rounded-full ${warning ? "bg-orange-400" : "bg-primary dark:bg-primary-night"}`}
        style={{ width: `${width}%` }}
      />
    </View>
  );
}
